/**
 * Workflow 12L (web signal parity): the device-location collector, run from the location screen's
 * tap under the location tier only (a template opt-in). It lives outside the session-integrity
 * collector's 4 KB entry and is loaded lazily, when the screen shows.
 *
 * Lessons from the real-device test (Chrome on Android), each a bug it found:
 * - the 15 s fix timeout starts only once permission is granted: while the browser's prompt is
 *   open (`permissions.query` says `prompt`) it waits for the grant (the status's `change` event,
 *   or the first position where no event fires), up to a 90 s cap;
 * - a high-accuracy watch can find nothing indoors: it then asks once for a coarse position
 *   (`enableHighAccuracy: false`, up to 10 minutes old, 8 s), marked `coarse-fallback`;
 * - errors map onto the contract: code 1 is `denied`, 2 `unavailable`, 3 `timeout`; no API or an
 *   insecure page is `unsupported`.
 *
 * It never throws, and answers only the contract's member: up to three readings, rounded.
 */
import type { FlowLocationReading, FlowLocationSignals } from '@openverify/contracts';

export const LOCATION_TIMINGS = Object.freeze({
  /** After the grant: how long the high-accuracy watch may look for readings. */
  fixMs: 15_000,
  /** How long the browser's permission prompt may stay open. */
  promptCapMs: 90_000,
  /** The coarse fallback's own `timeout`, and how old its reading may be. */
  fallbackTimeoutMs: 8_000,
  fallbackMaxAgeMs: 600_000,
  /** A fallback that never calls back gives up after this long. */
  fallbackGuardMs: 10_000,
  /** At most this many readings (the contract allows five). */
  maxReadings: 3,
});

export type GeolocationLike = Pick<
  Geolocation,
  'watchPosition' | 'clearWatch' | 'getCurrentPosition'
>;

export interface PermissionStatusLike {
  readonly state: PermissionState;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

export interface PermissionsLike {
  query(descriptor: { name: 'geolocation' }): Promise<PermissionStatusLike>;
}

export interface LocationEnvironment {
  /** Defaults to `navigator.geolocation`; `null` means the browser has none. */
  readonly geolocation?: GeolocationLike | null;
  /** Defaults to `navigator.permissions`; `null` means the browser has none. */
  readonly permissions?: PermissionsLike | null;
  /** Defaults to `isSecureContext`; only an explicit `false` counts as insecure. */
  readonly secure?: boolean;
}

/** What the screen shows while the request runs. */
export type LocationProgress =
  | { readonly phase: 'waiting-permission' }
  | { readonly phase: 'locating'; readonly accuracyMeters: number | null };

export interface LocationRequestOptions {
  readonly onProgress?: (progress: LocationProgress) => void;
  readonly environment?: LocationEnvironment;
}

export interface LocationRequest {
  /** Settles once with the member; never rejects. */
  readonly result: Promise<FlowLocationSignals>;
  /** Stops the watch and every timer; the result then never settles. */
  cancel(): void;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function browserEnvironment(): Required<LocationEnvironment> {
  const nav = globalThis.navigator as Partial<Navigator> | undefined;
  return {
    geolocation: nav?.geolocation ?? null,
    permissions: (nav?.permissions as PermissionsLike | undefined) ?? null,
    secure: (globalThis as Partial<WindowOrWorkerGlobalScope>).isSecureContext !== false,
  };
}

/** One position in the contract's shape; `age-seconds` is when it arrived minus its timestamp. */
export function toReading(
  position: GeolocationPosition,
  receivedAt: number,
  source: FlowLocationReading['source'],
): FlowLocationReading {
  const { coords } = position;
  return {
    latitude: clamp(coords.latitude, -90, 90),
    longitude: clamp(coords.longitude, -180, 180),
    'accuracy-meters': round1(clamp(coords.accuracy, 0, 1_000_000)),
    'altitude-present': typeof coords.altitude === 'number',
    'age-seconds': round1(clamp((receivedAt - position.timestamp) / 1000, 0, 86_400)),
    source,
  };
}

const OUTCOME_BY_CODE = new Map<number, FlowLocationSignals['outcome']>([
  [1, 'denied'],
  [2, 'unavailable'],
  [3, 'timeout'],
]);

/** Asks for the device's location. Call it from the person's tap. */
export function requestLocation(options: LocationRequestOptions = {}): LocationRequest {
  const environment = { ...browserEnvironment(), ...options.environment };
  const { geolocation, permissions } = environment;
  const onProgress = options.onProgress ?? (() => undefined);
  let settle: (member: FlowLocationSignals) => void = () => undefined;
  const result = new Promise<FlowLocationSignals>((resolve) => {
    settle = resolve;
  });

  if (geolocation === null || !environment.secure) {
    settle({ outcome: 'unsupported', readings: [], 'prompt-seconds': null });
    return { result, cancel: () => undefined };
  }

  const startedAt = Date.now();
  const readings: FlowLocationReading[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let done = false;
  let watchId: number | null = null;
  let granted = false;
  /** Whether the browser's prompt was showing (the permission was `prompt`). */
  let prompted = false;
  let promptSeconds: number | null = null;
  let fallingBack = false;
  let status: PermissionStatusLike | null = null;

  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };

  const cleanUp = () => {
    done = true;
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
    if (watchId !== null) {
      geolocation.clearWatch(watchId);
      watchId = null;
    }
    status?.removeEventListener('change', onChange);
  };

  const finish = (outcome: FlowLocationSignals['outcome']) => {
    if (done) {
      return;
    }
    cleanUp();
    const fix = readings.length > 0;
    settle({
      outcome: fix ? 'fix' : outcome === 'fix' ? 'unavailable' : outcome,
      readings: fix ? readings.slice(0, LOCATION_TIMINGS.maxReadings) : [],
      'prompt-seconds': promptSeconds,
    });
  };

  const closePrompt = () => {
    if (prompted && promptSeconds === null) {
      promptSeconds = round1((Date.now() - startedAt) / 1000);
    }
  };

  const fallback = () => {
    if (done || fallingBack) {
      return;
    }
    if (readings.length > 0) {
      finish('fix');
      return;
    }
    fallingBack = true;
    if (watchId !== null) {
      geolocation.clearWatch(watchId);
      watchId = null;
    }
    later(LOCATION_TIMINGS.fallbackGuardMs, () => {
      finish('timeout');
    });
    try {
      geolocation.getCurrentPosition(
        (position) => {
          if (!done) {
            readings.push(toReading(position, Date.now(), 'coarse-fallback'));
            finish('fix');
          }
        },
        (error) => {
          finish(OUTCOME_BY_CODE.get(error.code) ?? 'unavailable');
        },
        {
          enableHighAccuracy: false,
          maximumAge: LOCATION_TIMINGS.fallbackMaxAgeMs,
          timeout: LOCATION_TIMINGS.fallbackTimeoutMs,
        },
      );
    } catch {
      finish('unavailable');
    }
  };

  /** Permission is granted: the fix timer starts now, never during the prompt. */
  const grant = () => {
    if (granted || done) {
      return;
    }
    granted = true;
    closePrompt();
    onProgress({ phase: 'locating', accuracyMeters: null });
    later(LOCATION_TIMINGS.fixMs, fallback);
  };

  function onChange() {
    if (status?.state === 'granted') {
      grant();
    } else if (status?.state === 'denied') {
      closePrompt();
      finish('denied');
    }
  }

  try {
    watchId = geolocation.watchPosition(
      (position) => {
        if (done || fallingBack) {
          return;
        }
        grant();
        readings.push(toReading(position, Date.now(), 'high-accuracy'));
        onProgress({
          phase: 'locating',
          accuracyMeters: readings.at(-1)?.['accuracy-meters'] ?? null,
        });
        if (readings.length >= LOCATION_TIMINGS.maxReadings) {
          finish('fix');
        }
      },
      (error) => {
        if (done || fallingBack) {
          return;
        }
        if (error.code === 1) {
          closePrompt();
          finish('denied');
        } else {
          grant();
          fallback();
        }
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  } catch {
    finish('unsupported');
    return { result, cancel: () => undefined };
  }

  // Until the permission is known, the prompt may be open: only the cap runs.
  later(LOCATION_TIMINGS.promptCapMs, () => {
    if (!granted) {
      closePrompt();
      finish('timeout');
    }
  });

  const query = permissions === null ? null : permissions.query({ name: 'geolocation' });
  if (query === null) {
    onProgress({ phase: 'waiting-permission' });
  } else {
    query.then(
      (answer) => {
        if (done) {
          return;
        }
        status = answer;
        if (answer.state === 'granted') {
          grant();
        } else if (answer.state === 'denied') {
          finish('denied');
        } else {
          prompted = true;
          answer.addEventListener('change', onChange);
          if (!granted) {
            onProgress({ phase: 'waiting-permission' });
          }
        }
      },
      () => {
        if (!done && !granted) {
          onProgress({ phase: 'waiting-permission' });
        }
      },
    );
  }

  return { result, cancel: cleanUp };
}
