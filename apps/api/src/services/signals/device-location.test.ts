/**
 * Workflow 12L: the device location a session serves, from its stored bodies. Coordinates are
 * synthetic open ocean (C111.1).
 */
import { describe, expect, it } from 'vitest';
import { deviceLocationOf } from './device-location.js';

const reading = (latitude: number, accuracy: number) => ({
  latitude,
  longitude: -140.25,
  'accuracy-meters': accuracy,
  'altitude-present': true,
  'age-seconds': 0.4,
  source: 'high-accuracy',
});

const fix = (...readings: ReturnType<typeof reading>[]) => ({
  components: { location: { outcome: 'fix', readings, 'prompt-seconds': null } },
});

describe('deviceLocationOf (12L)', () => {
  it('takes the reading with the smallest radius over every fix, the first on a tie', () => {
    expect(
      deviceLocationOf([fix(reading(-30.1, 50)), fix(reading(-30.2, 7), reading(-30.3, 7))]),
    ).toEqual({ latitude: -30.2, longitude: -140.25, precisionMeters: 7 });
  });

  it('rounds the radius up to whole metres', () => {
    expect(deviceLocationOf([fix(reading(-30.1, 0.2))])?.precisionMeters).toBe(1);
  });

  it('reads no location from a refused prompt, a body without one, or cleared components', () => {
    expect(
      deviceLocationOf([
        { components: { location: { outcome: 'denied', readings: [], 'prompt-seconds': 1 } } },
        { components: { motion: { verdict: 'handheld' } } },
        // After the component retention (C91.7) or a redaction.
        { components: null },
      ]),
    ).toBeNull();
    expect(deviceLocationOf([])).toBeNull();
  });
});
