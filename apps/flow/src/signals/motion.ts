/**
 * Workflow 12L (web signal parity): the motion collector. It listens to `devicemotion` and
 * `deviceorientation` for about 3 s and keeps only aggregates, which ride the next
 * session-integrity body as the `motion` member; raw samples never leave the device. Loaded
 * lazily by the flow, outside the 4 KB session-integrity entry.
 *
 * Aggregates:
 * - acceleration noise: the standard deviation of `acceleration` (gravity excluded), or of
 *   `accelerationIncludingGravity` where the browser gives no `acceleration`, as the root of the
 *   summed per-axis variances, in m/s²;
 * - rotation noise: the same over `rotationRate` (°/s); where no sample has one, over the
 *   `deviceorientation` angles (°);
 * - `zero` means every sample was bit-identical (an emulator's constant sensors).
 *
 * Buckets (`noiseBucket`), from a phone's accelerometer floor of about 0.01–0.03 m/s² at rest and
 * 0.05–0.5 m/s² in a hand: acceleration `low` < 0.04 ≤ `normal` < 0.6 ≤ `high`; rotation
 * `low` < 0.5 ≤ `normal` < 10 ≤ `high` (°/s). Gravity is present when the mean magnitude of
 * `accelerationIncludingGravity` is within 9.0–10.6 m/s².
 *
 * Verdicts: no events `unsupported`; the iOS permission refused `denied`; under 10 motion samples
 * `insufficient`; bit-identical acceleration with gravity `flat-constant`; both noises at most
 * `low` `resting`; otherwise `handheld`.
 */
import type { FlowMotionSignals } from '@openverify/contracts';
import type { MotionPermission, MotionPermissionWindow } from './motion-permission';

export { needsMotionPermission, requestMotionPermission } from './motion-permission';

export const MOTION_SAMPLE_MS = 3_000;
export const MOTION_MIN_SAMPLES = 10;
const MAX_SAMPLES = 1_000;

const THRESHOLDS = {
  acceleration: { low: 0.04, normal: 0.6 },
  rotation: { low: 0.5, normal: 10 },
} as const;

const GRAVITY_RANGE = { low: 9.0, high: 10.6 } as const;

interface Vector {
  readonly x?: number | null;
  readonly y?: number | null;
  readonly z?: number | null;
}

interface Rotation {
  readonly alpha?: number | null;
  readonly beta?: number | null;
  readonly gamma?: number | null;
}

/** The fields of one `devicemotion` event the aggregates read. */
export interface MotionSample {
  readonly acceleration: Vector | null;
  readonly accelerationIncludingGravity: Vector | null;
  readonly rotationRate: Rotation | null;
}

export interface MotionWindow extends MotionPermissionWindow {
  addEventListener(type: string, listener: (event: Event) => void, options?: object): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
}

type Triple = readonly [number, number, number];

const finite = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function vector(value: Vector | null | undefined): Triple | null {
  return value !== null &&
    value !== undefined &&
    finite(value.x) &&
    finite(value.y) &&
    finite(value.z)
    ? [value.x, value.y, value.z]
    : null;
}

function rotation(value: Rotation | null | undefined): Triple | null {
  return value !== null &&
    value !== undefined &&
    finite(value.alpha) &&
    finite(value.beta) &&
    finite(value.gamma)
    ? [value.alpha, value.beta, value.gamma]
    : null;
}

/** The standard deviation of a vector series, or `null` when every sample is bit-identical. */
function spread(series: readonly Triple[]): number | null {
  const first = series[0];
  if (first === undefined) {
    return 0;
  }
  if (
    series.every((item) => item[0] === first[0] && item[1] === first[1] && item[2] === first[2])
  ) {
    return null;
  }
  let variance = 0;
  for (const axis of [0, 1, 2] as const) {
    const mean = series.reduce((sum, item) => sum + item[axis], 0) / series.length;
    variance += series.reduce((sum, item) => sum + (item[axis] - mean) ** 2, 0) / series.length;
  }
  return Math.sqrt(variance);
}

/** A standard deviation's bucket (thresholds above). */
export function noiseBucket(
  deviation: number,
  kind: keyof typeof THRESHOLDS,
): FlowMotionSignals['acceleration-noise'] {
  const limits = THRESHOLDS[kind];
  if (deviation < limits.low) {
    return 'low';
  }
  return deviation < limits.normal ? 'normal' : 'high';
}

const bucketOf = (deviation: number | null, kind: keyof typeof THRESHOLDS, empty: boolean) =>
  deviation === null || empty ? 'zero' : noiseBucket(deviation, kind);

export interface MotionWindowSamples {
  readonly motion: readonly MotionSample[];
  readonly orientationCount: number;
  /** The `deviceorientation` angles, the rotation's fallback. */
  readonly orientation?: readonly Triple[];
  readonly permission?: MotionPermission;
}

const QUIET = { low: true, zero: true, normal: false, high: false } as const;

/** The aggregates of one sampling window (pure). */
export function summariseMotion(samples: MotionWindowSamples): FlowMotionSignals {
  const { motion, orientationCount } = samples;
  const linear = motion.map((sample) => vector(sample.acceleration));
  const withGravity = motion.map((sample) => vector(sample.accelerationIncludingGravity));
  const accelerations = (linear.some((item) => item !== null) ? linear : withGravity).filter(
    (item): item is Triple => item !== null,
  );
  const rates = motion
    .map((sample) => rotation(sample.rotationRate))
    .filter((item): item is Triple => item !== null);
  const rotations = rates.length > 0 ? rates : (samples.orientation ?? []);
  const gravities = withGravity.filter((item): item is Triple => item !== null);
  const meanGravity =
    gravities.reduce((sum, [x, y, z]) => sum + Math.hypot(x, y, z), 0) / (gravities.length || 1);
  const gravityPresent =
    gravities.length > 0 && meanGravity >= GRAVITY_RANGE.low && meanGravity <= GRAVITY_RANGE.high;

  const accelerationDeviation = spread(accelerations);
  const accelerationNoise = bucketOf(
    accelerationDeviation,
    'acceleration',
    accelerations.length === 0,
  );
  const rotationNoise = bucketOf(spread(rotations), 'rotation', rotations.length === 0);

  let verdict: FlowMotionSignals['verdict'];
  if (samples.permission === 'denied') {
    verdict = 'denied';
  } else if (motion.length === 0 && orientationCount === 0) {
    verdict = 'unsupported';
  } else if (motion.length < MOTION_MIN_SAMPLES) {
    verdict = 'insufficient';
  } else if (accelerationDeviation === null && gravityPresent) {
    verdict = 'flat-constant';
  } else if (QUIET[accelerationNoise] && QUIET[rotationNoise]) {
    verdict = 'resting';
  } else {
    verdict = 'handheld';
  }
  return {
    verdict,
    'motion-sample-count': Math.min(motion.length, MAX_SAMPLES),
    'orientation-sample-count': Math.min(orientationCount, MAX_SAMPLES),
    'acceleration-noise': accelerationNoise,
    'rotation-noise': rotationNoise,
    'gravity-present': gravityPresent,
  };
}

export interface SampleMotionOptions {
  /** Defaults to the page's window. */
  readonly window?: MotionWindow;
  /** The iOS permission's answer, when the tap asked for it. */
  readonly permission?: MotionPermission;
  readonly durationMs?: number;
  /** Ends the window early (the flow stopped). */
  readonly signal?: AbortSignal;
}

/** Samples the motion sensors for about 3 s; never rejects. */
export function sampleMotion(options: SampleMotionOptions = {}): Promise<FlowMotionSignals> {
  const win = options.window ?? (globalThis as unknown as MotionWindow);
  if (options.permission === 'denied') {
    return Promise.resolve(
      summariseMotion({ motion: [], orientationCount: 0, permission: 'denied' }),
    );
  }
  if (win.DeviceMotionEvent === undefined) {
    return Promise.resolve(summariseMotion({ motion: [], orientationCount: 0 }));
  }
  const motion: MotionSample[] = [];
  const orientation: Triple[] = [];
  let orientationCount = 0;
  const onMotion = (event: Event) => {
    const sample = event as unknown as Partial<MotionSample>;
    const kept: MotionSample = {
      acceleration: sample.acceleration ?? null,
      accelerationIncludingGravity: sample.accelerationIncludingGravity ?? null,
      rotationRate: sample.rotationRate ?? null,
    };
    const any =
      vector(kept.acceleration) ??
      vector(kept.accelerationIncludingGravity) ??
      rotation(kept.rotationRate);
    if (any !== null && motion.length < MAX_SAMPLES) {
      motion.push(kept);
    }
  };
  const onOrientation = (event: Event) => {
    const angles = rotation(event as unknown as Rotation);
    if (angles !== null && orientationCount < MAX_SAMPLES) {
      orientationCount += 1;
      orientation.push(angles);
    }
  };
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      win.removeEventListener('devicemotion', onMotion);
      win.removeEventListener('deviceorientation', onOrientation);
      options.signal?.removeEventListener('abort', finish);
      resolve(summariseMotion({ motion, orientationCount, orientation }));
    };
    const timer = setTimeout(finish, options.durationMs ?? MOTION_SAMPLE_MS);
    win.addEventListener('devicemotion', onMotion, { passive: true });
    win.addEventListener('deviceorientation', onOrientation, { passive: true });
    if (options.signal?.aborted === true) {
      finish();
    } else {
      options.signal?.addEventListener('abort', finish);
    }
  });
}
