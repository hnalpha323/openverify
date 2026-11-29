/**
 * Workflow 12L (web signal parity; ADR 0006 amendment): one session's device location, motion and
 * clock readings, from its stored bodies, for `computeInquirySignals`. Pure; the constants are the
 * registry's `LOCATION_SIGNAL_CONSTANTS`.
 *
 * - **Location.** Every reading of every `fix` the session sent, in `sequence` order; without a fix,
 *   the latest outcome's reason: `permission_denied` for a refused prompt, `sensor_unavailable` for
 *   a timeout, no fix or an unsupported browser; `collector_missing` without any location member.
 * - **Mock-location indicators** (`inquiry/gps_mock_suspected`), each with innocent causes, so the
 *   signal is true or `null`, never false, and never decisive alone: two bit-identical readings; a
 *   high-accuracy reading tighter than 20 m with no altitude; two readings more than 5 km apart in
 *   the collector's short window; a high-accuracy reading (a fresh request) older than 60 s.
 * - **Motion.** The device-side verdict: any `flat-constant` body reads `false` (sensors present but
 *   bit-identical, emulator-like), else any `handheld` reads `true`; otherwise the latest verdict's
 *   reason (`device_resting`, `insufficient_samples`, `sensor_unavailable`, `permission_denied`).
 * - **Clock.** The largest |client clock - server receive time| over the bodies, in whole seconds;
 *   network latency adds to it, so a skew of a second or two says nothing.
 *
 * Nothing returned here carries a coordinate.
 */
import { LOCATION_SIGNAL_CONSTANTS } from '@openverify/core';
import { haversineMeters } from './distance.js';
import type { LocationInput, LocationReadingInput, SignalBodyInput } from './inputs.js';
import { constantValue } from './network-facts.js';
import type { SignalEvidenceReason, SignalNullReason } from './vocabulary.js';

/** The mock-location indicators, in the order a value lists them. */
export const GPS_MOCK_INDICATORS = [
  'gps_identical_readings',
  'gps_accurate_without_altitude',
  'gps_implausible_jump',
  'gps_stale_reading',
] as const satisfies readonly SignalEvidenceReason[];
export type GpsMockIndicator = (typeof GPS_MOCK_INDICATORS)[number];

/** A session's location: its readings, or why there are none. */
export type SessionLocation =
  | { readonly readings: readonly LocationReadingInput[]; readonly reason: null }
  | { readonly readings: null; readonly reason: SignalNullReason };

const bySequence = (bodies: readonly SignalBodyInput[]): SignalBodyInput[] =>
  [...bodies].sort((a, b) => a.sequence - b.sequence);

const outcomeReason = (outcome: LocationInput['outcome']): SignalNullReason =>
  outcome === 'denied' ? 'permission_denied' : 'sensor_unavailable';

/** The session's readings from its location members (see the module comment). */
export function sessionLocation(bodies: readonly SignalBodyInput[]): SessionLocation {
  const members = bySequence(bodies).flatMap((body) => (body.location ? [body.location] : []));
  const readings = members.flatMap((member) => (member.outcome === 'fix' ? member.readings : []));
  if (readings.length > 0) {
    return { readings, reason: null };
  }
  const latest = members.at(-1);
  return {
    readings: null,
    reason: latest === undefined ? 'collector_missing' : outcomeReason(latest.outcome),
  };
}

/** The reading with the smallest accuracy radius, the first on a tie. */
export function bestReading(readings: readonly LocationReadingInput[]): LocationReadingInput {
  const [first, ...rest] = readings;
  if (first === undefined) {
    throw new RangeError('a best reading needs at least one reading');
  }
  return rest.reduce(
    (best, next) => (next['accuracy-meters'] < best['accuracy-meters'] ? next : best),
    first,
  );
}

const limit = (key: string): number => constantValue(LOCATION_SIGNAL_CONSTANTS, key);

const identical = (a: LocationReadingInput, b: LocationReadingInput): boolean =>
  a.latitude === b.latitude &&
  a.longitude === b.longitude &&
  a['accuracy-meters'] === b['accuracy-meters'];

const pairs = <T>(items: readonly T[]): [T, T][] =>
  items.flatMap((a, i) => items.slice(i + 1).map((b): [T, T] => [a, b]));

/** The mock-location indicators the readings show, in {@link GPS_MOCK_INDICATORS} order. */
export function gpsMockIndicators(readings: readonly LocationReadingInput[]): GpsMockIndicator[] {
  const all = pairs(readings);
  const tight = limit('mock-accurate-without-altitude-meters');
  const jumpMeters = limit('mock-jump-km') * 1000;
  const stale = limit('mock-stale-seconds');
  const found: Record<GpsMockIndicator, boolean> = {
    gps_identical_readings: all.some(([a, b]) => identical(a, b)),
    gps_accurate_without_altitude: readings.some(
      (reading) => reading['accuracy-meters'] < tight && !reading['altitude-present'],
    ),
    gps_implausible_jump: all.some(([a, b]) => haversineMeters(a, b) > jumpMeters),
    gps_stale_reading: readings.some(
      (reading) => reading.source === 'high-accuracy' && reading['age-seconds'] > stale,
    ),
  };
  return GPS_MOCK_INDICATORS.filter((indicator) => found[indicator]);
}

/** The confidence of a mock-location value with `count` indicators. */
export function gpsMockConfidence(count: number): number {
  const key =
    count >= 3
      ? 'mock-confidence-three-indicators'
      : count === 2
        ? 'mock-confidence-two-indicators'
        : 'mock-confidence-one-indicator';
  return limit(key);
}

/** A session's motion reading: a value with its evidence, or why there is none. */
export type MotionReading =
  | {
      readonly value: boolean;
      readonly reason: null;
      readonly evidence: 'motion_handheld' | 'motion_flat_constant';
    }
  | { readonly value: null; readonly reason: SignalNullReason };

const MOTION_REASONS: Readonly<Record<string, SignalNullReason>> = Object.freeze({
  resting: 'device_resting',
  insufficient: 'insufficient_samples',
  unsupported: 'sensor_unavailable',
  denied: 'permission_denied',
});

/** The session's motion verdict over its bodies (see the module comment). */
export function motionReading(bodies: readonly SignalBodyInput[]): MotionReading {
  const verdicts = bySequence(bodies).flatMap((body) => (body.motion ? [body.motion.verdict] : []));
  if (verdicts.includes('flat-constant')) {
    return { value: false, reason: null, evidence: 'motion_flat_constant' };
  }
  if (verdicts.includes('handheld')) {
    return { value: true, reason: null, evidence: 'motion_handheld' };
  }
  const latest = verdicts.at(-1);
  return {
    value: null,
    reason: latest === undefined ? 'input_missing' : (MOTION_REASONS[latest] ?? 'input_missing'),
  };
}

/** The largest clock skew over the bodies, in whole seconds; `null` when none carried a clock. */
export function clockSkewSeconds(bodies: readonly SignalBodyInput[]): number | null {
  const skews = bodies.flatMap((body) =>
    body.clock
      ? [Math.round(Math.abs(body.clock['client-epoch-ms'] - body.clock['received-at-ms']) / 1000)]
      : [],
  );
  return skews.length === 0 ? null : Math.max(...skews);
}
