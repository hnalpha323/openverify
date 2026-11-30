/**
 * Web signal parity (Workflow 12L) through `computeInquirySignals`: the GPS signals read the
 * template's `collect-location` opt-in and the consented sessions' location members; motion, clock
 * and time zone read the session-integrity collector. Points are synthetic open ocean (C111.1).
 */
import { describe, expect, it } from 'vitest';
import { computeInquirySignals } from './compute.js';
import type { InquirySignalsInput, LocationReadingInput, SignalBodyInput } from './inputs.js';
import { cleanNetwork, integrity, session, webBody } from './testing.js';
import type { InquirySignalsResult } from './vocabulary.js';

const COMPUTED_AT = new Date('2026-10-30T12:30:00.000Z');

const run = (overrides: Partial<InquirySignalsInput> = {}): InquirySignalsResult =>
  computeInquirySignals({
    environment: 'production',
    collect: 'default',
    computedAt: COMPUTED_AT,
    sessions: [],
    governmentIdCountry: null,
    ...overrides,
  });

const read = (result: InquirySignalsResult, name: `inquiry/${string}`) => ({
  value: result.signals.find((signal) => signal.name === name)?.value,
  detail: result.details[name],
});

const reading = (overrides: Partial<LocationReadingInput> = {}): LocationReadingInput => ({
  latitude: -30.5,
  longitude: -140.25,
  'accuracy-meters': 35.2,
  'altitude-present': true,
  'age-seconds': 1,
  source: 'high-accuracy',
  ...overrides,
});

const located = (...readings: LocationReadingInput[]): SignalBodyInput =>
  webBody(1, { location: { outcome: 'fix', readings, 'prompt-seconds': 3 } });

describe('inquiry/gps_precision_meters', () => {
  it('reads collection_disabled when the template does not opt in', () => {
    const result = run({ sessions: [session('iqse_a', { bodies: [located(reading())] })] });
    expect(read(result, 'inquiry/gps_precision_meters')).toMatchObject({
      value: null,
      detail: { 'null-reason': 'collection_disabled' },
    });
  });

  it('reads consent_not_given without a consented session', () => {
    const result = run({
      collectLocation: true,
      sessions: [session('iqse_a', { consented: false })],
    });
    expect(read(result, 'inquiry/gps_precision_meters').detail).toMatchObject({
      'null-reason': 'consent_not_given',
    });
  });

  it('is the best accuracy over the sessions, rounded up to whole metres', () => {
    const result = run({
      collectLocation: true,
      sessions: [
        session('iqse_a', {
          bodies: [located(reading({ 'accuracy-meters': 900, source: 'coarse-fallback' }))],
        }),
        session('iqse_b', { bodies: [located(reading())] }, 5),
      ],
    });
    expect(read(result, 'inquiry/gps_precision_meters')).toMatchObject({
      value: 36,
      detail: { tier: 'R', stage: 'ga', 'null-reason': null },
    });
  });

  it('tells a refusal from a missing collector', () => {
    const denied = run({
      collectLocation: true,
      sessions: [
        session('iqse_a', {
          bodies: [
            webBody(1, { location: { outcome: 'denied', readings: [], 'prompt-seconds': 4 } }),
          ],
        }),
      ],
    });
    expect(read(denied, 'inquiry/gps_precision_meters').detail).toMatchObject({
      'null-reason': 'permission_denied',
    });
    const missing = run({ collectLocation: true, sessions: [session('iqse_a')] });
    expect(read(missing, 'inquiry/gps_precision_meters').detail).toMatchObject({
      'null-reason': 'collector_missing',
    });
  });
});

describe('inquiry/gps_ip_distance_km', () => {
  it('is the kilometres from the best reading to the session IP point, approximate', () => {
    const result = run({
      collectLocation: true,
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ latitude: -31.5, longitude: -140.25 }),
          bodies: [located(reading())],
        }),
      ],
    });
    const { value, detail } = read(result, 'inquiry/gps_ip_distance_km');
    expect(value).toBe(111);
    expect(detail).toMatchObject({
      tier: 'H',
      stage: 'beta',
      confidence: 0.5,
      reasons: ['approximate'],
      thresholds: { 'gps-ip-distance-confidence': 0.5, 'ip-city-uncertainty-meters': 50_000 },
    });
  });

  it('names the network reason when City Lite gave no point', () => {
    const result = run({
      collectLocation: true,
      sessions: [session('iqse_a', { bodies: [located(reading())] })],
    });
    expect(read(result, 'inquiry/gps_ip_distance_km').detail).toMatchObject({
      'null-reason': 'list_unavailable',
      confidence: null,
    });
  });

  it('names the location reason when there is no fix', () => {
    const result = run({
      collectLocation: true,
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ latitude: -31.5, longitude: -140.25 }),
          bodies: [
            webBody(1, { location: { outcome: 'timeout', readings: [], 'prompt-seconds': 9 } }),
          ],
        }),
      ],
    });
    expect(read(result, 'inquiry/gps_ip_distance_km').detail).toMatchObject({
      'null-reason': 'sensor_unavailable',
    });
  });
});

describe('inquiry/gps_mock_suspected', () => {
  it('is true with its indicators as reasons, never false', () => {
    const suspect = run({
      collectLocation: true,
      sessions: [session('iqse_a', { bodies: [located(reading(), reading())] })],
    });
    expect(read(suspect, 'inquiry/gps_mock_suspected')).toMatchObject({
      value: true,
      detail: { confidence: 0.4, reasons: ['gps_identical_readings'] },
    });
    const clean = run({
      collectLocation: true,
      sessions: [session('iqse_a', { bodies: [located(reading())] })],
    });
    expect(read(clean, 'inquiry/gps_mock_suspected')).toMatchObject({
      value: null,
      detail: { 'null-reason': 'no_indicator_found' },
    });
  });
});

describe('inquiry/device_motion_plausible', () => {
  const motion = (verdict: 'handheld' | 'flat-constant' | 'resting') =>
    webBody(1, {
      motion: {
        verdict,
        'motion-sample-count': 50,
        'orientation-sample-count': 50,
        'acceleration-noise': verdict === 'flat-constant' ? 'zero' : 'normal',
        'rotation-noise': verdict === 'flat-constant' ? 'zero' : 'normal',
        'gravity-present': true,
      },
    });

  it('reads the verdict of the session-integrity collector', () => {
    const handheld = run({ sessions: [session('iqse_a', { bodies: [motion('handheld')] })] });
    expect(read(handheld, 'inquiry/device_motion_plausible')).toMatchObject({
      value: true,
      detail: { confidence: 0.5, reasons: ['motion_handheld'] },
    });
    const flat = run({
      sessions: [
        session('iqse_a', { bodies: [motion('handheld')] }),
        session('iqse_b', { bodies: [motion('flat-constant')] }, 3),
      ],
    });
    expect(read(flat, 'inquiry/device_motion_plausible')).toMatchObject({
      value: false,
      detail: { reasons: ['motion_flat_constant'] },
    });
    const resting = run({ sessions: [session('iqse_a', { bodies: [motion('resting')] })] });
    expect(read(resting, 'inquiry/device_motion_plausible').detail).toMatchObject({
      'null-reason': 'device_resting',
    });
  });

  it('reads collection_disabled without the session-integrity tier', () => {
    const result = run({
      sessions: [session('iqse_a', { signalsCollected: [], bodies: [motion('handheld')] })],
    });
    expect(read(result, 'inquiry/device_motion_plausible').detail).toMatchObject({
      'null-reason': 'collection_disabled',
    });
  });
});

describe('inquiry/clock_skew_seconds', () => {
  it('is the largest skew over the consented sessions, R-tier without a confidence', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          bodies: [webBody(1, { clock: { 'client-epoch-ms': 10_000, 'received-at-ms': 70_000 } })],
        }),
        session('iqse_b', {}, 2),
      ],
    });
    const { value, detail } = read(result, 'inquiry/clock_skew_seconds');
    expect(value).toBe(60);
    expect(detail).toMatchObject({ tier: 'R', reasons: ['partial_sessions'] });
    expect(detail).not.toHaveProperty('confidence');
  });

  it('reads input_missing when a payload carried no clock', () => {
    const result = run({ sessions: [session('iqse_a', { bodies: [webBody(1)] })] });
    expect(read(result, 'inquiry/clock_skew_seconds').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});

describe('inquiry/timezone_ip_mismatch', () => {
  const zoned = (timezone: string | null) => [webBody(1, { integrity: integrity({ timezone }) })];

  it('is true when the page zone has none of the IP country offsets', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP' }),
          bodies: zoned('America/New_York'),
        }),
      ],
    });
    expect(read(result, 'inquiry/timezone_ip_mismatch')).toMatchObject({
      value: true,
      detail: { confidence: 0.5, reasons: ['timezone_country_mismatch'] },
    });
  });

  it('is false when every session fits', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP' }),
          bodies: zoned('Asia/Tokyo'),
        }),
      ],
    });
    expect(read(result, 'inquiry/timezone_ip_mismatch')).toMatchObject({
      value: false,
      detail: { confidence: 0.5 },
    });
  });

  it('refuses an anonymised IP country and a missing or uninformative zone', () => {
    const vpn = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP', isVpn: true }),
          bodies: zoned('America/New_York'),
        }),
      ],
    });
    expect(read(vpn, 'inquiry/timezone_ip_mismatch').detail).toMatchObject({
      'null-reason': 'ip_country_unreliable',
    });
    const utc = run({
      sessions: [
        session('iqse_a', { network: cleanNetwork({ countryCode: 'JP' }), bodies: zoned('UTC') }),
      ],
    });
    expect(read(utc, 'inquiry/timezone_ip_mismatch').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});
