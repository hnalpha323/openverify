/**
 * Web signal parity (Workflow 12L): the location, motion and client-clock members of
 * `POST /flow/signals`, and the session's `location` tier. Coordinates are synthetic open ocean.
 */
import { describe, expect, it } from 'vitest';
import {
  LOCATION_MAX_READINGS,
  LOCATION_NOTICE_TEXT_KEY,
  flowLocationSignalsSchema,
  flowMotionSignalsSchema,
  flowSessionSignalsSchema,
  flowSignalsSchema,
} from './flow-signals.js';

const READING = {
  latitude: -30.5,
  longitude: -140.25,
  'accuracy-meters': 12.5,
  'altitude-present': true,
  'age-seconds': 0.4,
  source: 'high-accuracy',
};

const BASE = { platform: 'web', 'collector-version': 1, screen: 'consent', sequence: 0 };

describe('flowLocationSignalsSchema (12L)', () => {
  it('takes a fix with readings, and any other outcome with none', () => {
    expect(
      flowLocationSignalsSchema.safeParse({
        outcome: 'fix',
        readings: [READING],
        'prompt-seconds': 2,
      }).success,
    ).toBe(true);
    expect(
      flowLocationSignalsSchema.safeParse({
        outcome: 'denied',
        readings: [],
        'prompt-seconds': null,
      }).success,
    ).toBe(true);
  });

  it('refuses a fix without readings, readings without a fix, and too many readings', () => {
    expect(
      flowLocationSignalsSchema.safeParse({ outcome: 'fix', readings: [], 'prompt-seconds': 1 })
        .success,
    ).toBe(false);
    expect(
      flowLocationSignalsSchema.safeParse({
        outcome: 'timeout',
        readings: [READING],
        'prompt-seconds': 1,
      }).success,
    ).toBe(false);
    expect(
      flowLocationSignalsSchema.safeParse({
        outcome: 'fix',
        readings: Array.from({ length: LOCATION_MAX_READINGS + 1 }, () => READING),
        'prompt-seconds': 1,
      }).success,
    ).toBe(false);
  });

  it('refuses an out-of-range coordinate and an unknown member', () => {
    for (const reading of [
      { ...READING, latitude: 91 },
      { ...READING, longitude: -181 },
      { ...READING, 'accuracy-meters': -1 },
      { ...READING, altitude: 12 },
    ]) {
      expect(
        flowLocationSignalsSchema.safeParse({
          outcome: 'fix',
          readings: [reading],
          'prompt-seconds': 1,
        }).success,
      ).toBe(false);
    }
  });
});

describe('flowMotionSignalsSchema (12L)', () => {
  it('takes the verdict and the bucketed aggregates, never raw samples', () => {
    const motion = {
      verdict: 'flat-constant',
      'motion-sample-count': 40,
      'orientation-sample-count': 0,
      'acceleration-noise': 'zero',
      'rotation-noise': 'zero',
      'gravity-present': true,
    };
    expect(flowMotionSignalsSchema.safeParse(motion).success).toBe(true);
    expect(flowMotionSignalsSchema.safeParse({ ...motion, samples: [1, 2, 3] }).success).toBe(
      false,
    );
    expect(flowMotionSignalsSchema.safeParse({ ...motion, verdict: 'walking' }).success).toBe(
      false,
    );
  });
});

describe('the body and the session (12L)', () => {
  it('takes client-epoch-ms as a non-negative integer', () => {
    expect(
      flowSignalsSchema.safeParse({ ...BASE, 'client-epoch-ms': 1_700_000_000_000 }).success,
    ).toBe(true);
    expect(flowSignalsSchema.safeParse({ ...BASE, 'client-epoch-ms': 1.5 }).success).toBe(false);
    expect(flowSignalsSchema.safeParse({ ...BASE, 'client-epoch-ms': -1 }).success).toBe(false);
  });

  it('reports location as an optional tier, absent meaning off', () => {
    expect(
      flowSessionSignalsSchema.safeParse({ integrity: true, recognition: false }).success,
    ).toBe(true);
    expect(
      flowSessionSignalsSchema.safeParse({ integrity: false, recognition: false, location: true })
        .success,
    ).toBe(true);
    expect(LOCATION_NOTICE_TEXT_KEY).toBe('notice.location');
  });
});

describe('the environment member (12L wave 2)', () => {
  const ENVIRONMENT = {
    'software-renderer': null,
    'mobile-without-touch': false,
    'shortcut-count': 1,
    'virtual-camera-suspected': null,
    'camera-capture': 'none',
  };

  it('is web-only: the Android SDK may not send it', () => {
    expect(flowSignalsSchema.safeParse({ ...BASE, environment: ENVIRONMENT }).success).toBe(true);
    expect(
      flowSignalsSchema.safeParse({ ...BASE, platform: 'android', environment: ENVIRONMENT })
        .success,
    ).toBe(false);
  });
});
