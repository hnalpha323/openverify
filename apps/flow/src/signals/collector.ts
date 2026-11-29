/**
 * The flow's signal hook (plan C94.3, C94.4, C94.6, F06): `FlowRenderer` calls it after consent
 * with the tiers `GET /api/v1/flow/session` reports, and a `send` that posts to
 * `POST /api/v1/flow/signals`. It runs the browser collector of `@openverify/signals/browser`:
 * under session integrity, one body of integrity artefacts and behaviour aggregates per screen,
 * sent when the screen closes (the next screen, or `stop`); under device recognition, the device
 * components once, in their own body.
 *
 * Workflow 12L (web signal parity) adds, outside the collector's 4 KB entry:
 * - `client-epoch-ms` (the device clock) on every body;
 * - under session integrity, the motion aggregates of one ~3 s window (`motion.ts`, loaded
 *   lazily), on the next screen body; where the browser asks first (iOS), only once the location
 *   screen's tap granted it (`motionPermission`);
 * - under the location tier, the location member once, in its own body (`location`).
 * The flow numbers every body itself (from `firstSequence`), so its own bodies never collide with
 * the collector's.
 *
 * With `tiers: null` (the session may not collect), or every tier off, it reads, listens to and
 * sends nothing (P14). The collector makes no request itself, uses no storage, and swallows every
 * failure, including a rejected `send`: the person never sees one.
 */
import type {
  FlowEnvironmentSignals,
  FlowLocationSignals,
  FlowMotionSignals,
  FlowSessionSignals,
  FlowSignals,
} from '@openverify/contracts';
// The collector's entry has no runtime dependency of its own, so the flow bundles exactly the
// measured code (the `@openverify/source` condition resolves it to its TypeScript source).
import { COLLECTOR_VERSION, startCollector } from '@openverify/signals/browser';
import { currentCameraFacts, onCameraFacts } from './camera-facts';
import type { EnvironmentTracker } from './environment';
import { needsMotionPermission, type MotionPermission } from './motion-permission';

export interface SignalCollectionOptions {
  /** The session's collector tiers, or `null` while it may not collect. */
  readonly tiers: FlowSessionSignals | null;
  /** Posts one body; a failure is swallowed by the collector, never shown to the person. */
  readonly send: (body: FlowSignals) => Promise<void>;
  readonly platform: 'web';
  /** K7A-7: the session's `next-sequence`: the first body's number after a reload. */
  readonly firstSequence?: number;
  /** 12L: samples one motion window; the lazily loaded `sampleMotion` by default. */
  readonly sampleMotion?: (
    permission: MotionPermission | undefined,
    signal: AbortSignal,
  ) => Promise<FlowMotionSignals>;
  /** 12L: whether motion waits for the tap's permission; the browser's answer by default. */
  readonly motionNeedsPermission?: boolean;
  /**
   * 12L wave 2: starts the environment facts (`environment.ts`, loaded lazily by default);
   * `onChange` hears each shortcut.
   */
  readonly startEnvironment?: (
    onChange: () => void,
    readRenderer: boolean,
  ) => Promise<EnvironmentTracker> | EnvironmentTracker;
}

export interface SignalCollection {
  /** Whether a tier is on: the collector listens and sends only then. */
  readonly collecting: boolean;
  /** The flow moved to the step `stepId`: the previous screen closes and its body is sent. */
  screen(stepId: string): void;
  /** Closes the current screen (sending its body) and removes every listener; idempotent. */
  stop(): void;
  /**
   * Closes the current screen, sends its body and settles once every body sent so far has
   * settled; the flow calls it before a submission that can end the inquiry (C90.5).
   */
  flush(): Promise<void>;
  /** 12L: sends the location member once, in its own body, under the location tier only. */
  location(member: FlowLocationSignals): void;
  /** 12L: the location tap's answer to the motion permission; starts the one motion window. */
  motionPermission(permission: MotionPermission): void;
}

const lazySampleMotion = async (permission: MotionPermission | undefined, signal: AbortSignal) =>
  (await import('./motion')).sampleMotion({
    signal,
    ...(permission === undefined ? {} : { permission }),
  });

const lazyStartEnvironment = async (onChange: () => void, readRenderer: boolean) =>
  (await import('./environment')).startEnvironment(undefined, onChange, readRenderer);

/**
 * Starts collection for one session under its reported tiers. The collector's handle is the
 * flow's: its bodies are `FlowSignals` (its own test asserts the schema parses each).
 */
export function startSignalCollection(options: SignalCollectionOptions): SignalCollection {
  const { tiers, send } = options;
  const integrity = tiers?.integrity === true;
  const locationTier = tiers?.location === true;
  const recognitionTier = tiers?.recognition === true;
  const sample = options.sampleMotion ?? lazySampleMotion;
  const inflight = new Set<Promise<void>>();
  const motionWindow = new AbortController();
  let sequence = options.firstSequence ?? 0;
  let stopped = false;
  let motionStarted = false;
  let pendingMotion: FlowMotionSignals | undefined;
  let lastScreen: string | null = null;
  let heldLocation: FlowLocationSignals | undefined;
  let locationSent = false;
  let environment: EnvironmentTracker | null = null;
  /** 12L wave 2: whether the environment changed since a body last carried it. */
  let environmentChanged = false;
  let stopCameraFacts: () => void = () => undefined;

  /** The environment member, when it changed since a body last carried it. */
  const takeEnvironment = (): FlowEnvironmentSignals | undefined => {
    if (environment === null || !environmentChanged) {
      return undefined;
    }
    environmentChanged = false;
    return { ...environment.read(), ...currentCameraFacts() };
  };

  /** Numbers and stamps one body, and sends it; the promise rejects when the send does. */
  const post = (body: FlowSignals): Promise<void> =>
    send({ ...body, sequence: sequence++, 'client-epoch-ms': Date.now() });

  const collector = startCollector({
    tiers,
    send: (body) => {
      const screenBody = body.integrity !== undefined;
      const motion = screenBody ? pendingMotion : undefined;
      if (motion !== undefined) {
        pendingMotion = undefined;
      }
      const facts = screenBody ? takeEnvironment() : undefined;
      return post({
        ...body,
        ...(motion === undefined ? {} : { motion }),
        ...(facts === undefined ? {} : { environment: facts }),
      }).catch((error: unknown) => {
        // The next screen body carries them again; the collector swallows the failure.
        pendingMotion ??= motion;
        if (facts !== undefined) {
          environmentChanged = true;
        }
        throw error;
      });
    },
  });

  const startMotion = (permission?: MotionPermission) => {
    if (!integrity || motionStarted || stopped) {
      return;
    }
    motionStarted = true;
    void sample(permission, motionWindow.signal).then(
      (motion) => {
        pendingMotion = motion;
      },
      () => undefined,
    );
  };

  const sendLocation = () => {
    if (heldLocation === undefined || lastScreen === null || stopped) {
      return;
    }
    const body: FlowSignals = {
      platform: 'web',
      'collector-version': COLLECTOR_VERSION,
      screen: lastScreen,
      sequence: 0,
      location: heldLocation,
    };
    heldLocation = undefined;
    locationSent = true;
    const sent = post(body).catch(() => undefined);
    inflight.add(sent);
    void sent.then(() => inflight.delete(sent));
  };

  if (!(options.motionNeedsPermission ?? needsMotionPermission())) {
    startMotion();
  }

  if (integrity) {
    const changed = () => {
      environmentChanged = true;
    };
    stopCameraFacts = onCameraFacts(changed);
    let starting: Promise<EnvironmentTracker>;
    try {
      starting = Promise.resolve(
        (options.startEnvironment ?? lazyStartEnvironment)(changed, recognitionTier),
      );
    } catch (error: unknown) {
      starting = Promise.reject(error instanceof Error ? error : new Error('environment'));
    }
    void starting.then(
      (tracker) => {
        if (stopped) {
          tracker.stop();
          return;
        }
        environment = tracker;
        environmentChanged = true;
      },
      () => undefined,
    );
  }

  return {
    collecting: collector.collecting || locationTier,
    screen(stepId) {
      if (stopped) {
        return;
      }
      lastScreen = stepId;
      sendLocation();
      collector.screen(stepId);
    },
    flush() {
      return Promise.all([collector.flush(), ...inflight]).then(() => undefined);
    },
    stop() {
      collector.stop();
      stopped = true;
      motionWindow.abort();
      stopCameraFacts();
      environment?.stop();
    },
    location(member) {
      if (!locationTier || locationSent || stopped) {
        return;
      }
      heldLocation = member;
      sendLocation();
    },
    motionPermission(permission) {
      startMotion(permission);
    },
  };
}
