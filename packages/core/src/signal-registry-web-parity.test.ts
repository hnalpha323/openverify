/**
 * Web signal parity (Workflow 12L): device location, motion, clock and time-zone signals, appended
 * before `inquiry/list_match_count`. The GPS ones read the template's `collect-location` opt-in
 * (collection tier `device-location`); motion, clock and time zone ride session integrity.
 */
import { describe, expect, it } from 'vitest';
import { signalBinOf } from './analytics/signal-bins.js';
import {
  LOCATION_SIGNAL_CONSTANTS,
  SIGNAL_NAMES,
  SIGNAL_REGISTRY,
  getSignalDefinition,
  signalThresholdValues,
  signalsNotDecisiveAlone,
  type SignalDefinition,
} from './signal-registry.js';

const entry = (name: string): SignalDefinition => {
  const found = getSignalDefinition(name);
  if (found === undefined) {
    throw new Error(`no ${name}`);
  }
  return found;
};

const PARITY = [
  'inquiry/gps_precision_meters',
  'inquiry/gps_ip_distance_km',
  'inquiry/gps_mock_suspected',
  'inquiry/device_motion_plausible',
  'inquiry/clock_skew_seconds',
  'inquiry/timezone_ip_mismatch',
] as const;

describe('the web signal parity entries (12L)', () => {
  it('sit right after app_recognized, in this order', () => {
    const at = SIGNAL_NAMES.indexOf('inquiry/app_recognized');
    expect(SIGNAL_NAMES.slice(at + 1, at + 1 + PARITY.length)).toEqual([...PARITY]);
  });

  it('records tier, stage, collection tier and layer of each', () => {
    expect(
      PARITY.map((name) => {
        const { tier, stage, collectionTier, layer, valueType, version } = entry(name);
        return [
          name.slice('inquiry/'.length),
          tier,
          stage,
          collectionTier,
          layer,
          valueType,
          version,
        ];
      }),
    ).toEqual([
      ['gps_precision_meters', 'R', 'ga', 'device-location', 'device', 'integer', 1],
      ['gps_ip_distance_km', 'H', 'beta', 'device-location', 'ensemble', 'integer', 1],
      ['gps_mock_suspected', 'H', 'beta', 'device-location', 'device', 'boolean', 1],
      ['device_motion_plausible', 'H', 'beta', 'session-integrity', 'device', 'boolean', 1],
      ['clock_skew_seconds', 'R', 'ga', 'session-integrity', 'device', 'integer', 1],
      ['timezone_ip_mismatch', 'H', 'beta', 'session-integrity', 'ensemble', 'boolean', 1],
    ]);
  });

  it('types gps_mock_suspected true-or-null, and only it among them', () => {
    expect(PARITY.filter((name) => entry(name).neverFalse)).toEqual(['inquiry/gps_mock_suspected']);
  });

  it('never lets the heuristics decide alone (C210.5)', () => {
    expect(signalsNotDecisiveAlone(PARITY)).toEqual([
      'inquiry/gps_ip_distance_km',
      'inquiry/gps_mock_suspected',
      'inquiry/device_motion_plausible',
      'inquiry/timezone_ip_mismatch',
    ]);
  });

  it('are flow-provisional, review-rule capable and in the default set', () => {
    for (const name of PARITY) {
      expect(entry(name), name).toMatchObject({
        flowProvisional: true,
        reviewRule: true,
        default: true,
        public: false,
      });
    }
  });

  it('names the inputs each reads', () => {
    expect(Object.fromEntries(PARITY.map((name) => [name, entry(name).inputs]))).toEqual({
      'inquiry/gps_precision_meters': ['location'],
      'inquiry/gps_ip_distance_km': ['location', 'network', 'dbip-city-lite'],
      'inquiry/gps_mock_suspected': ['location'],
      'inquiry/device_motion_plausible': ['motion'],
      'inquiry/clock_skew_seconds': ['client-clock'],
      'inquiry/timezone_ip_mismatch': ['integrity', 'network', 'dbip-country-lite'],
    });
  });

  it('gives the IP-distance kilometres and marks it approximate', () => {
    expect(entry('inquiry/gps_ip_distance_km')).toMatchObject({
      unit: 'kilometers',
      approximate: true,
      range: { min: 0, max: null },
    });
    expect(entry('inquiry/gps_precision_meters').unit).toBeNull();
    expect(entry('inquiry/clock_skew_seconds').range).toEqual({ min: 0, max: null });
  });

  it('serves the provisional location constants the heuristics apply', () => {
    for (const constant of Object.values(LOCATION_SIGNAL_CONSTANTS)) {
      expect(constant.basis).toBe('provisional');
    }
    expect(signalThresholdValues(entry('inquiry/gps_mock_suspected'))).toEqual({
      'mock-accurate-without-altitude-meters': 20,
      'mock-jump-km': 5,
      'mock-stale-seconds': 60,
      'mock-confidence-one-indicator': 0.4,
      'mock-confidence-two-indicators': 0.6,
      'mock-confidence-three-indicators': 0.75,
    });
    expect(signalThresholdValues(entry('inquiry/gps_ip_distance_km'))).toEqual({
      'gps-ip-distance-confidence': 0.5,
      'ip-city-uncertainty-meters': 50_000,
    });
    expect(signalThresholdValues(entry('inquiry/device_motion_plausible'))).toEqual({
      'motion-confidence': 0.5,
    });
    expect(signalThresholdValues(entry('inquiry/timezone_ip_mismatch'))).toEqual({
      'timezone-ip-confidence': 0.5,
    });
    expect(signalThresholdValues(entry('inquiry/gps_precision_meters'))).toEqual({});
    expect(signalThresholdValues(entry('inquiry/clock_skew_seconds'))).toEqual({});
  });

  it('keeps the registry at 32 entries (wave 2 adds seven)', () => {
    expect(SIGNAL_REGISTRY).toHaveLength(32);
  });

  it('bins each value as stored, never dividing the kilometres again', () => {
    expect(signalBinOf('inquiry/gps_precision_meters', 12)).toBe('10-49');
    expect(signalBinOf('inquiry/gps_ip_distance_km', 120)).toBe('50-499');
    expect(signalBinOf('inquiry/clock_skew_seconds', 4000)).toBe('600+');
    expect(signalBinOf('inquiry/gps_mock_suspected', true)).toBe('true');
    expect(signalBinOf('inquiry/device_motion_plausible', false)).toBe('false');
    expect(signalBinOf('inquiry/timezone_ip_mismatch', null)).toBe('not-evaluated');
  });
});
