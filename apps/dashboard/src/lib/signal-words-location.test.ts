/**
 * Web signal parity (12L): the location, motion and clock signals in words. The names are coded
 * against the slice brief; the registry entries land with the server half of the slice.
 */
import {
  SIGNAL_NULL_REASONS,
  type SignalDetail,
  type SignalNullReason,
} from '@openverify/contracts';
import { describe, expect, it } from 'vitest';
import {
  LOCATION_SIGNAL_NAMES,
  SIGNAL_DESCRIPTIONS,
  SIGNAL_LABELS,
  notEvaluatedText,
  signalValueText,
} from './signal-words';

const VERDICTS = /\b(no|false|safe|human|clean|pass|passed|failed|declined)\b/i;

const detail = (overrides: Partial<SignalDetail> = {}): SignalDetail =>
  ({
    tier: 'H',
    stage: 'beta',
    version: 1,
    confidence: 0.5,
    thresholds: {},
    'null-reason': null,
    reasons: [],
    'computed-at': '2026-11-29T10:00:00.000Z',
    ...overrides,
  }) as SignalDetail;

describe('the location, motion and clock signals in words (12L)', () => {
  it('lists the new signals', () => {
    expect(LOCATION_SIGNAL_NAMES).toEqual([
      'inquiry/gps_precision_meters',
      'inquiry/gps_ip_distance_km',
      'inquiry/gps_mock_suspected',
      'inquiry/device_motion_plausible',
      'inquiry/clock_skew_seconds',
      'inquiry/timezone_ip_mismatch',
    ]);
  });

  it.each(LOCATION_SIGNAL_NAMES)('labels %s and says what it measures', (name) => {
    expect(SIGNAL_LABELS[name]).toMatch(/^[A-Z]/);
    expect(SIGNAL_DESCRIPTIONS[name]).toMatch(/^[A-Z].+\.$/);
  });

  it('uses the console labels the slice fixes', () => {
    expect(SIGNAL_LABELS['inquiry/gps_precision_meters']).toBe('GPS precision');
    expect(SIGNAL_LABELS['inquiry/gps_ip_distance_km']).toBe('GPS to IP distance');
    expect(SIGNAL_LABELS['inquiry/gps_mock_suspected']).toBe('Mock location suspected');
    expect(SIGNAL_LABELS['inquiry/device_motion_plausible']).toBe('Device motion looks handheld');
    expect(SIGNAL_LABELS['inquiry/clock_skew_seconds']).toBe('Clock skew');
  });

  it('reads the precision as a radius in whole metres', () => {
    expect(signalValueText('inquiry/gps_precision_meters', 17, detail())).toBe('±17 m');
    expect(signalValueText('inquiry/gps_precision_meters', 1234.4, detail())).toBe('±1,234 m');
  });

  it('reads the GPS to IP distance in kilometres, to one decimal', () => {
    expect(signalValueText('inquiry/gps_ip_distance_km', 5.94, detail())).toBe(
      '5.9 km (IP location is approximate)',
    );
    expect(signalValueText('inquiry/gps_ip_distance_km', 0, detail())).toBe(
      '0 km (IP location is approximate)',
    );
  });

  it('reads the clock skew in seconds, to one decimal, keeping its sign', () => {
    expect(signalValueText('inquiry/clock_skew_seconds', 3.8, detail())).toBe('3.8 s');
    expect(signalValueText('inquiry/clock_skew_seconds', -120.25, detail())).toBe('-120.3 s');
  });

  it('reads a suspected mock location as found; it is never false', () => {
    expect(signalValueText('inquiry/gps_mock_suspected', true, detail())).toBe('Yes');
  });

  it('reads device motion in words that are not a verdict', () => {
    expect(signalValueText('inquiry/device_motion_plausible', true, detail())).toBe(
      'Yes: the motion looks like a hand-held device',
    );
    const still = signalValueText('inquiry/device_motion_plausible', false, detail());
    expect(still).toBe('Checked: the motion did not look like a hand-held device');
    expect(still).not.toMatch(VERDICTS);
  });

  it('reads a time zone mismatch as found or checked', () => {
    expect(signalValueText('inquiry/timezone_ip_mismatch', true, detail())).toBe('Yes');
    expect(signalValueText('inquiry/timezone_ip_mismatch', false, detail())).toBe(
      'Checked: not found',
    );
  });

  it.each(LOCATION_SIGNAL_NAMES)(
    'reads a null %s as not evaluated with its reason, never a verdict',
    (name) => {
      for (const code of SIGNAL_NULL_REASONS) {
        const text = signalValueText(name, null, detail({ 'null-reason': code, confidence: null }));
        expect(text).toBe(notEvaluatedText(code));
        expect(text).not.toMatch(/^(No|False|Safe|Human|Pass)\b/);
      }
    },
  );

  it('names a reason the console has no words for yet by its code, never a blank', () => {
    const text = notEvaluatedText('location_permission_denied' as SignalNullReason);
    expect(text).toBe('Not evaluated: location permission denied');
  });
});
