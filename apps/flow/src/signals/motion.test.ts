/**
 * Workflow 12L (web signal parity): the motion collector. It samples `devicemotion` and
 * `deviceorientation` for about 3 s and keeps only aggregates: two sample counts, two bucketed
 * standard deviations, whether gravity is present, and a verdict. Raw samples never leave it.
 */
import { flowMotionSignalsSchema } from '@openverify/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MOTION_SAMPLE_MS,
  needsMotionPermission,
  noiseBucket,
  requestMotionPermission,
  sampleMotion,
  summariseMotion,
  type MotionSample,
  type MotionWindow,
} from './motion';

const REST = { x: 0.01, y: -0.02, z: 0.015 };
const GRAVITY = { x: 0.1, y: 0.2, z: 9.8 };

/** A sample at rest: tiny sensor noise around zero, gravity on z. */
function resting(index: number): MotionSample {
  const jitter = ((index % 5) - 2) * 0.004;
  return {
    acceleration: { x: REST.x + jitter, y: REST.y - jitter, z: REST.z + jitter },
    accelerationIncludingGravity: { x: GRAVITY.x, y: GRAVITY.y, z: GRAVITY.z + jitter },
    rotationRate: { alpha: jitter * 10, beta: -jitter * 10, gamma: jitter * 5 },
  };
}

/** A sample in a hand: tremor of about 0.2 m/s² and a few degrees a second. */
function handheld(index: number): MotionSample {
  const wave = Math.sin(index * 1.3);
  return {
    acceleration: { x: 0.25 * wave, y: -0.2 * wave, z: 0.15 * Math.cos(index) },
    accelerationIncludingGravity: { x: 1 + wave, y: 2, z: 9.4 },
    rotationRate: { alpha: 4 * wave, beta: -3 * Math.cos(index), gamma: 2 * wave },
  };
}

const many = (count: number, make: (index: number) => MotionSample) =>
  Array.from({ length: count }, (_, index) => make(index));

describe('noiseBucket (thresholds documented in motion.ts)', () => {
  it('buckets acceleration (m/s²) and rotation (°/s) standard deviations', () => {
    expect(noiseBucket(0.01, 'acceleration')).toBe('low');
    expect(noiseBucket(0.2, 'acceleration')).toBe('normal');
    expect(noiseBucket(2, 'acceleration')).toBe('high');
    expect(noiseBucket(0.1, 'rotation')).toBe('low');
    expect(noiseBucket(3, 'rotation')).toBe('normal');
    expect(noiseBucket(40, 'rotation')).toBe('high');
  });
});

describe('summariseMotion: the verdicts (12L)', () => {
  it('says handheld for a phone in a hand, with gravity present', () => {
    const summary = summariseMotion({ motion: many(60, handheld), orientationCount: 60 });
    expect(flowMotionSignalsSchema.parse(summary)).toEqual(summary);
    expect(summary).toEqual({
      verdict: 'handheld',
      'motion-sample-count': 60,
      'orientation-sample-count': 60,
      'acceleration-noise': 'normal',
      'rotation-noise': 'normal',
      'gravity-present': true,
    });
  });

  it('says resting for a phone on a table: low noise, gravity present', () => {
    expect(summariseMotion({ motion: many(60, resting), orientationCount: 0 })).toMatchObject({
      verdict: 'resting',
      'acceleration-noise': 'low',
      'rotation-noise': 'low',
      'gravity-present': true,
    });
  });

  it('says flat-constant for bit-identical readings with gravity (an emulator’s sensors)', () => {
    const constant: MotionSample = {
      acceleration: { x: 0, y: 0, z: 0 },
      accelerationIncludingGravity: { x: 0, y: 9.81, z: 0 },
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
    };
    expect(summariseMotion({ motion: many(30, () => constant), orientationCount: 30 })).toEqual({
      verdict: 'flat-constant',
      'motion-sample-count': 30,
      'orientation-sample-count': 30,
      'acceleration-noise': 'zero',
      'rotation-noise': 'zero',
      'gravity-present': true,
    });
  });

  it('falls back to accelerationIncludingGravity when acceleration is null', () => {
    const summary = summariseMotion({
      motion: many(20, (index) => ({ ...handheld(index), acceleration: null, rotationRate: null })),
      orientationCount: 0,
    });
    expect(summary['acceleration-noise']).toBe('high');
    expect(summary['rotation-noise']).toBe('zero');
    expect(summary.verdict).toBe('handheld');
  });

  it('says insufficient under 10 samples, and unsupported with none', () => {
    expect(summariseMotion({ motion: many(9, handheld), orientationCount: 0 }).verdict).toBe(
      'insufficient',
    );
    expect(summariseMotion({ motion: [], orientationCount: 0 })).toMatchObject({
      verdict: 'unsupported',
      'gravity-present': false,
    });
  });

  it('reads no gravity outside 9.0–10.6 m/s²', () => {
    const light = many(20, (index) => ({
      ...handheld(index),
      accelerationIncludingGravity: { x: 0, y: 0, z: 3 },
    }));
    expect(summariseMotion({ motion: light, orientationCount: 0 })['gravity-present']).toBe(false);
  });
});

/** A window with motion events the test fires by hand. */
function fakeWindow(options: { permission?: () => Promise<string> } = {}) {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  const DeviceMotionEvent =
    options.permission === undefined ? {} : { requestPermission: options.permission };
  const win: MotionWindow = {
    DeviceMotionEvent,
    addEventListener: (type: string, listener: (event: Event) => void) => {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, listener: (event: Event) => void) => {
      listeners.get(type)?.delete(listener);
    },
  };
  const fire = (type: string, event: object) => {
    for (const listener of listeners.get(type) ?? []) {
      listener(event as Event);
    }
  };
  return { win, fire, listeners };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sampleMotion', () => {
  it('listens for about 3 s, then removes its listeners and answers the aggregates', async () => {
    const { win, fire, listeners } = fakeWindow();
    const result = sampleMotion({ window: win });
    for (let index = 0; index < 30; index += 1) {
      fire('devicemotion', handheld(index));
      fire('deviceorientation', { alpha: index, beta: 1, gamma: 2 });
    }
    // An event without any reading (a desktop browser's) is not a sample.
    fire('devicemotion', {
      acceleration: null,
      accelerationIncludingGravity: null,
      rotationRate: null,
    });
    await vi.advanceTimersByTimeAsync(MOTION_SAMPLE_MS);
    await expect(result).resolves.toMatchObject({
      verdict: 'handheld',
      'motion-sample-count': 30,
      'orientation-sample-count': 30,
    });
    expect([...listeners.values()].every((set) => set.size === 0)).toBe(true);
  });

  it('answers unsupported at once without DeviceMotionEvent, and denied when refused', async () => {
    await expect(
      sampleMotion({ window: { addEventListener: vi.fn(), removeEventListener: vi.fn() } }),
    ).resolves.toMatchObject({ verdict: 'unsupported', 'motion-sample-count': 0 });
    await expect(
      sampleMotion({ window: fakeWindow().win, permission: 'denied' }),
    ).resolves.toMatchObject({ verdict: 'denied' });
  });

  it('can be stopped early, removing its listeners', async () => {
    const { win, listeners } = fakeWindow();
    const controller = new AbortController();
    const result = sampleMotion({ window: win, signal: controller.signal });
    controller.abort();
    await expect(result).resolves.toMatchObject({ verdict: 'unsupported' });
    expect([...listeners.values()].every((set) => set.size === 0)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the iOS motion permission', () => {
  it('needs it only where DeviceMotionEvent.requestPermission exists, and maps the answer', async () => {
    expect(needsMotionPermission(fakeWindow().win)).toBe(false);
    await expect(requestMotionPermission(fakeWindow().win)).resolves.toBe('granted');
    const granted = fakeWindow({ permission: () => Promise.resolve('granted') }).win;
    expect(needsMotionPermission(granted)).toBe(true);
    await expect(requestMotionPermission(granted)).resolves.toBe('granted');
    const refused = fakeWindow({ permission: () => Promise.resolve('denied') }).win;
    await expect(requestMotionPermission(refused)).resolves.toBe('denied');
    const failing = fakeWindow({ permission: () => Promise.reject(new Error('no gesture')) }).win;
    await expect(requestMotionPermission(failing)).resolves.toBe('denied');
  });
});
