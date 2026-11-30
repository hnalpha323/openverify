/**
 * Web signal parity, wave 2 (Workflow 12L): environment, WebView, address-change, shortcut,
 * off-hours and language signals, appended after the wave-1 entries and before the list count.
 */
import { describe, expect, it } from 'vitest';
import { signalBinOf } from './analytics/signal-bins.js';
import {
  SIGNAL_NAMES,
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

const WAVE_2 = [
  'inquiry/virtual_camera_suspected',
  'inquiry/web_emulator_suspected',
  'inquiry/webview_detected',
  'inquiry/ip_changed_mid_session',
  'inquiry/shortcut_usage',
  'inquiry/off_hours_activity',
  'inquiry/language_country_mismatch',
] as const;

describe('the web signal parity entries, wave 2 (12L)', () => {
  it('sit after timezone_ip_mismatch and before the list count, in this order', () => {
    const at = SIGNAL_NAMES.indexOf('inquiry/timezone_ip_mismatch');
    expect(SIGNAL_NAMES.slice(at + 1)).toEqual([...WAVE_2, 'inquiry/list_match_count']);
  });

  it('records tier, stage, collection tier, layer, type and version of each', () => {
    expect(
      WAVE_2.map((name) => {
        const { tier, stage, collectionTier, layer, valueType, version, neverFalse } = entry(name);
        return [
          name.slice('inquiry/'.length),
          tier,
          stage,
          collectionTier,
          layer,
          valueType,
          version,
          neverFalse,
        ];
      }),
    ).toEqual([
      ['virtual_camera_suspected', 'H', 'beta', 'session-integrity', 'device', 'boolean', 1, true],
      ['web_emulator_suspected', 'H', 'beta', 'session-integrity', 'device', 'boolean', 1, true],
      ['webview_detected', 'R', 'ga', 'server', 'device', 'boolean', 1, true],
      ['ip_changed_mid_session', 'R', 'ga', 'server', 'network', 'boolean', 1, false],
      ['shortcut_usage', 'R', 'ga', 'session-integrity', 'behaviour', 'integer', 1, false],
      ['off_hours_activity', 'H', 'beta', 'session-integrity', 'behaviour', 'boolean', 1, false],
      [
        'language_country_mismatch',
        'H',
        'beta',
        'session-integrity',
        'ensemble',
        'boolean',
        1,
        false,
      ],
    ]);
  });

  it('never lets the heuristics decide alone', () => {
    expect(signalsNotDecisiveAlone(WAVE_2)).toEqual([
      'inquiry/virtual_camera_suspected',
      'inquiry/web_emulator_suspected',
      'inquiry/off_hours_activity',
      'inquiry/language_country_mismatch',
    ]);
  });

  it('names the inputs each reads', () => {
    expect(Object.fromEntries(WAVE_2.map((name) => [name, entry(name).inputs]))).toEqual({
      'inquiry/virtual_camera_suspected': ['environment'],
      'inquiry/web_emulator_suspected': ['environment'],
      'inquiry/webview_detected': ['user-agent', 'request-headers'],
      'inquiry/ip_changed_mid_session': ['request-address'],
      'inquiry/shortcut_usage': ['environment'],
      'inquiry/off_hours_activity': ['integrity'],
      'inquiry/language_country_mismatch': ['integrity', 'network', 'dbip-country-lite'],
    });
  });

  it('serves the provisional constants the heuristics apply', () => {
    expect(signalThresholdValues(entry('inquiry/virtual_camera_suspected'))).toEqual({
      'virtual-camera-confidence': 0.5,
    });
    expect(signalThresholdValues(entry('inquiry/web_emulator_suspected'))).toEqual({
      'web-emulator-confidence-one-indicator': 0.4,
      'web-emulator-confidence-two-indicators': 0.6,
    });
    expect(signalThresholdValues(entry('inquiry/off_hours_activity'))).toEqual({
      'off-hours-start-hour': 0,
      'off-hours-end-hour': 5,
      'off-hours-confidence': 0.3,
    });
    expect(signalThresholdValues(entry('inquiry/language_country_mismatch'))).toEqual({
      'language-country-confidence': 0.4,
    });
  });

  it('bins each value', () => {
    expect(signalBinOf('inquiry/shortcut_usage', 3)).toBe('1-4');
    expect(signalBinOf('inquiry/webview_detected', true)).toBe('true');
    expect(signalBinOf('inquiry/ip_changed_mid_session', false)).toBe('false');
    expect(signalBinOf('inquiry/off_hours_activity', null)).toBe('not-evaluated');
  });
});
