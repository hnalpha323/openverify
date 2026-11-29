/**
 * Web signal parity (12L, wave 2): the camera, emulator, WebView, address and behaviour signals in
 * words. Coded against the slice brief's names; the registry entries land with the server half.
 */
import {
  SIGNAL_NULL_REASONS,
  type SignalDetail,
  type SignalNullReason,
} from '@openverify/contracts';
import { describe, expect, it } from 'vitest';
import {
  INTEGRITY_SIGNAL_NAMES,
  SIGNAL_DESCRIPTIONS,
  SIGNAL_LABELS,
  nullReasonWords,
  notEvaluatedText,
  signalValueText,
} from './signal-words';

const detail = (overrides: Partial<SignalDetail> = {}): SignalDetail =>
  ({
    tier: 'H',
    stage: 'beta',
    version: 1,
    confidence: 0.5,
    thresholds: {},
    'null-reason': null,
    reasons: [],
    'computed-at': '2026-11-29T11:30:00.000Z',
    ...overrides,
  }) as SignalDetail;

describe('the wave 2 signals in words (12L)', () => {
  it('lists them', () => {
    expect(INTEGRITY_SIGNAL_NAMES).toEqual([
      'inquiry/virtual_camera_suspected',
      'inquiry/web_emulator_suspected',
      'inquiry/webview_detected',
      'inquiry/ip_velocity_24h',
      'inquiry/ip_changed_mid_session',
      'inquiry/shortcut_usage',
      'inquiry/off_hours_activity',
      'inquiry/language_country_mismatch',
    ]);
  });

  it.each(INTEGRITY_SIGNAL_NAMES)('labels %s and says what it measures', (name) => {
    expect(SIGNAL_LABELS[name]).toMatch(/^[A-Z]/);
    expect(SIGNAL_DESCRIPTIONS[name]).toMatch(/^[A-Z].+\.$/);
  });

  it('uses labels an operator reads without the wire name', () => {
    expect(SIGNAL_LABELS['inquiry/virtual_camera_suspected']).toBe('Virtual camera suspected');
    expect(SIGNAL_LABELS['inquiry/web_emulator_suspected']).toBe('Emulated browser suspected');
    expect(SIGNAL_LABELS['inquiry/webview_detected']).toBe('In-app browser (WebView)');
    expect(SIGNAL_LABELS['inquiry/ip_velocity_24h']).toBe('IP addresses in 24 hours');
    expect(SIGNAL_LABELS['inquiry/ip_changed_mid_session']).toBe('IP address changed mid-session');
    expect(SIGNAL_LABELS['inquiry/shortcut_usage']).toBe('Keyboard shortcuts used');
    expect(SIGNAL_LABELS['inquiry/off_hours_activity']).toBe('Activity at unusual local hours');
    expect(SIGNAL_LABELS['inquiry/language_country_mismatch']).toBe(
      'Browser language far from the IP country',
    );
  });

  it('reads the counts as their number', () => {
    expect(signalValueText('inquiry/ip_velocity_24h', 3, detail())).toBe('3');
    expect(signalValueText('inquiry/shortcut_usage', 1200, detail())).toBe('1,200');
  });

  it('reads a suspected camera or emulator as found; neither is ever false', () => {
    expect(signalValueText('inquiry/virtual_camera_suspected', true, detail())).toBe('Yes');
    expect(signalValueText('inquiry/web_emulator_suspected', true, detail())).toBe('Yes');
  });

  it('reads the flags as found or checked', () => {
    for (const name of [
      'inquiry/webview_detected',
      'inquiry/ip_changed_mid_session',
      'inquiry/off_hours_activity',
      'inquiry/language_country_mismatch',
    ]) {
      expect(signalValueText(name, true, detail())).toBe('Yes');
      expect(signalValueText(name, false, detail())).toBe('Checked: not found');
    }
  });

  it.each(INTEGRITY_SIGNAL_NAMES)('reads a null %s as not evaluated with its reason', (name) => {
    for (const code of SIGNAL_NULL_REASONS) {
      const text = signalValueText(name, null, detail({ 'null-reason': code, confidence: null }));
      expect(text).toBe(notEvaluatedText(code));
      expect(text).not.toMatch(/^(No|False|Safe|Human|Pass)\b/);
    }
  });
});

describe('nullReasonWords', () => {
  it('says a known reason in words', () => {
    expect(nullReasonWords('consent_not_given')).toBe(
      'the end user did not consent to this collection',
    );
  });

  it('says a reason the console has no words for yet by its code, never undefined', () => {
    expect(nullReasonWords('camera_label_unavailable' as SignalNullReason)).toBe(
      'camera label unavailable',
    );
  });
});
