/**
 * Web signal parity (Workflow 12L): the pure location, motion and clock readings of one session.
 * Every point is synthetic open ocean (C111.1).
 */
import { describe, expect, it } from 'vitest';
import type { LocationInput, LocationReadingInput } from './inputs.js';
import {
  bestReading,
  clockSkewSeconds,
  gpsMockIndicators,
  motionReading,
  sessionLocation,
} from './location.js';
import { webBody } from './testing.js';

const reading = (overrides: Partial<LocationReadingInput> = {}): LocationReadingInput => ({
  latitude: -30.5,
  longitude: -140.25,
  'accuracy-meters': 35,
  'altitude-present': true,
  'age-seconds': 1,
  source: 'high-accuracy',
  ...overrides,
});

const fix = (...readings: LocationReadingInput[]): LocationInput => ({
  outcome: 'fix',
  readings,
  'prompt-seconds': 2,
});

describe('sessionLocation', () => {
  it('reads collector_missing without a location member', () => {
    expect(sessionLocation([webBody(1)])).toEqual({ readings: null, reason: 'collector_missing' });
  });

  it('gathers the readings of every fix, in sequence order', () => {
    const first = reading({ latitude: -30.1 });
    const second = reading({ latitude: -30.2 });
    expect(
      sessionLocation([
        webBody(2, { location: fix(second) }),
        webBody(1, { location: fix(first) }),
      ]),
    ).toEqual({ readings: [first, second], reason: null });
  });

  it('names a refusal permission_denied and every other outcome sensor_unavailable', () => {
    const ended = (outcome: LocationInput['outcome']) =>
      sessionLocation([
        webBody(1, { location: { outcome, readings: [], 'prompt-seconds': null } }),
      ]);
    expect(ended('denied')).toEqual({ readings: null, reason: 'permission_denied' });
    expect(ended('timeout')).toEqual({ readings: null, reason: 'sensor_unavailable' });
    expect(ended('unavailable')).toEqual({ readings: null, reason: 'sensor_unavailable' });
    expect(ended('unsupported')).toEqual({ readings: null, reason: 'sensor_unavailable' });
  });
});

describe('bestReading', () => {
  it('is the smallest accuracy, the first on a tie', () => {
    const coarse = reading({ 'accuracy-meters': 900, source: 'coarse-fallback' });
    const fine = reading({ 'accuracy-meters': 12.4 });
    const tie = reading({ 'accuracy-meters': 12.4, latitude: -31 });
    expect(bestReading([coarse, fine, tie])).toBe(fine);
  });
});

describe('gpsMockIndicators', () => {
  it('finds nothing in an ordinary GNSS fix', () => {
    expect(
      gpsMockIndicators([reading(), reading({ latitude: -30.5001, 'accuracy-meters': 30 })]),
    ).toEqual([]);
  });

  it('flags bit-identical readings', () => {
    expect(gpsMockIndicators([reading(), reading()])).toEqual(['gps_identical_readings']);
  });

  it('flags a high-accuracy reading under 20 m without an altitude', () => {
    expect(
      gpsMockIndicators([reading({ 'accuracy-meters': 5, 'altitude-present': false })]),
    ).toEqual(['gps_accurate_without_altitude']);
    expect(
      gpsMockIndicators([reading({ 'accuracy-meters': 20, 'altitude-present': false })]),
    ).toEqual([]);
  });

  it('flags a jump of more than 5 km between two readings', () => {
    expect(gpsMockIndicators([reading(), reading({ latitude: -30.6 })])).toEqual([
      'gps_implausible_jump',
    ]);
    expect(gpsMockIndicators([reading(), reading({ latitude: -30.54 })])).toEqual([]);
  });

  it('flags a fresh high-accuracy request answered with a reading older than 60 s', () => {
    expect(gpsMockIndicators([reading({ 'age-seconds': 61 })])).toEqual(['gps_stale_reading']);
    expect(gpsMockIndicators([reading({ 'age-seconds': 600, source: 'coarse-fallback' })])).toEqual(
      [],
    );
  });

  it('lists several indicators in a fixed order', () => {
    const odd = reading({ 'accuracy-meters': 3, 'altitude-present': false, 'age-seconds': 120 });
    expect(gpsMockIndicators([odd, odd])).toEqual([
      'gps_identical_readings',
      'gps_accurate_without_altitude',
      'gps_stale_reading',
    ]);
  });
});

describe('motionReading', () => {
  const motion = (
    verdict: 'handheld' | 'resting' | 'flat-constant' | 'insufficient' | 'unsupported' | 'denied',
  ) => ({
    verdict,
    'motion-sample-count': 40,
    'orientation-sample-count': 40,
    'acceleration-noise': 'normal' as const,
    'rotation-noise': 'normal' as const,
    'gravity-present': true,
  });

  it('reads input_missing without a motion member', () => {
    expect(motionReading([webBody(1)])).toEqual({ value: null, reason: 'input_missing' });
  });

  it('reads handheld as true and flat-constant as false', () => {
    expect(motionReading([webBody(1, { motion: motion('handheld') })])).toEqual({
      value: true,
      reason: null,
      evidence: 'motion_handheld',
    });
    expect(motionReading([webBody(1, { motion: motion('flat-constant') })])).toEqual({
      value: false,
      reason: null,
      evidence: 'motion_flat_constant',
    });
  });

  it('lets one flat-constant body outweigh a handheld one', () => {
    expect(
      motionReading([
        webBody(1, { motion: motion('handheld') }),
        webBody(2, { motion: motion('flat-constant') }),
      ]).value,
    ).toBe(false);
  });

  it('names every other verdict, the latest one', () => {
    const only = (verdict: Parameters<typeof motion>[0]) =>
      motionReading([webBody(1, { motion: motion(verdict) })]);
    expect(only('resting')).toEqual({ value: null, reason: 'device_resting' });
    expect(only('insufficient')).toEqual({ value: null, reason: 'insufficient_samples' });
    expect(only('unsupported')).toEqual({ value: null, reason: 'sensor_unavailable' });
    expect(only('denied')).toEqual({ value: null, reason: 'permission_denied' });
    expect(
      motionReading([
        webBody(2, { motion: motion('resting') }),
        webBody(1, { motion: motion('denied') }),
      ]),
    ).toEqual({ value: null, reason: 'device_resting' });
  });
});

describe('clockSkewSeconds', () => {
  it('is null without a clock, else the largest skew in whole seconds', () => {
    expect(clockSkewSeconds([webBody(1)])).toBeNull();
    expect(
      clockSkewSeconds([
        webBody(1, { clock: { 'client-epoch-ms': 1_000_000, 'received-at-ms': 1_000_400 } }),
        webBody(2, { clock: { 'client-epoch-ms': 1_100_000, 'received-at-ms': 1_000_000 } }),
      ]),
    ).toBe(100);
  });
});
