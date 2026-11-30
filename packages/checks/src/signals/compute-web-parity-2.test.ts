/**
 * Web signal parity, wave 2 (Workflow 12L), through `computeInquirySignals`: the environment
 * member, the WebView markers, the address-change flag, shortcuts, off-hours and language.
 */
import { describe, expect, it } from 'vitest';
import { computeInquirySignals } from './compute.js';
import type { EnvironmentInput, InquirySignalsInput, SignalBodyInput } from './inputs.js';
import { cleanNetwork, integrity, session, webBody } from './testing.js';
import type { InquirySignalsResult } from './vocabulary.js';

const run = (overrides: Partial<InquirySignalsInput> = {}): InquirySignalsResult =>
  computeInquirySignals({
    environment: 'production',
    collect: 'default',
    computedAt: new Date('2026-10-30T12:30:00.000Z'),
    sessions: [],
    governmentIdCountry: null,
    ...overrides,
  });

const read = (result: InquirySignalsResult, name: `inquiry/${string}`) => ({
  value: result.signals.find((signal) => signal.name === name)?.value,
  detail: result.details[name],
});

const environment = (overrides: Partial<EnvironmentInput> = {}): EnvironmentInput => ({
  'software-renderer': false,
  'mobile-without-touch': false,
  'shortcut-count': 0,
  'virtual-camera-suspected': false,
  'camera-capture': 'none',
  ...overrides,
});

const withEnvironment = (...members: EnvironmentInput[]): SignalBodyInput[] =>
  members.map((member, index) => webBody(index + 1, { environment: member }));

const ANDROID_WEBVIEW =
  'Mozilla/5.0 (Linux; Android 14; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36';
const INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0';

describe('inquiry/virtual_camera_suspected', () => {
  it('is true when any body says so, and never false', () => {
    const suspect = run({
      sessions: [
        session('iqse_a', {
          bodies: withEnvironment(
            environment(),
            environment({ 'virtual-camera-suspected': true, 'camera-capture': 'selfie' }),
          ),
        }),
      ],
    });
    expect(read(suspect, 'inquiry/virtual_camera_suspected')).toMatchObject({
      value: true,
      detail: { confidence: 0.5, reasons: ['virtual_camera_label'] },
    });
    const clean = run({
      sessions: [session('iqse_a', { bodies: withEnvironment(environment()) })],
    });
    expect(read(clean, 'inquiry/virtual_camera_suspected')).toMatchObject({
      value: null,
      detail: { 'null-reason': 'no_indicator_found' },
    });
    const none = run({ sessions: [session('iqse_a', { bodies: [webBody(1)] })] });
    expect(read(none, 'inquiry/virtual_camera_suspected').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});

describe('inquiry/web_emulator_suspected', () => {
  it('reads a software renderer or a mobile device without touch', () => {
    const both = run({
      sessions: [
        session('iqse_a', {
          bodies: withEnvironment(
            environment({ 'software-renderer': true, 'mobile-without-touch': true }),
          ),
        }),
      ],
    });
    expect(read(both, 'inquiry/web_emulator_suspected')).toMatchObject({
      value: true,
      detail: { confidence: 0.6, reasons: ['software_renderer', 'mobile_without_touch'] },
    });
    const clean = run({
      sessions: [
        session('iqse_a', { bodies: withEnvironment(environment({ 'software-renderer': null })) }),
      ],
    });
    expect(read(clean, 'inquiry/web_emulator_suspected').detail).toMatchObject({
      'null-reason': 'no_indicator_found',
    });
  });

  it('is null with not_web for an Android SDK session', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          bodies: [{ screen: 's', screenType: null, sequence: 1, platform: 'android' }],
        }),
      ],
    });
    expect(read(result, 'inquiry/web_emulator_suspected').detail).toMatchObject({
      'null-reason': 'not_web',
    });
  });
});

describe('inquiry/webview_detected', () => {
  it('reads the WebView token, in-app browser markers and X-Requested-With', () => {
    const wv = run({ sessions: [session('iqse_a', { userAgent: ANDROID_WEBVIEW })] });
    expect(read(wv, 'inquiry/webview_detected')).toMatchObject({
      value: true,
      detail: { tier: 'R', reasons: ['webview_ua_token'] },
    });
    const ig = run({ sessions: [session('iqse_a', { userAgent: INSTAGRAM })] });
    expect(read(ig, 'inquiry/webview_detected').detail).toMatchObject({
      reasons: ['in_app_browser_marker'],
    });
    const header = run({
      sessions: [
        session('iqse_a', {
          bodies: [
            webBody(1, {
              requestHeaders: {
                acceptLanguages: [],
                clientHints: null,
                requestedWith: 'com.example.app',
              },
            }),
          ],
        }),
      ],
    });
    expect(read(header, 'inquiry/webview_detected').detail).toMatchObject({
      reasons: ['x_requested_with'],
    });
  });

  it('is null, never false, for an ordinary browser, and needs a user agent', () => {
    const plain = run({ sessions: [session('iqse_a')] });
    expect(read(plain, 'inquiry/webview_detected')).toMatchObject({
      value: null,
      detail: { 'null-reason': 'no_indicator_found' },
    });
    const none = run({ sessions: [session('iqse_a', { userAgent: null })] });
    expect(read(none, 'inquiry/webview_detected').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});

describe('inquiry/ip_changed_mid_session', () => {
  it('is true when any body came from another address than the session started with', () => {
    const changed = run({
      sessions: [
        session('iqse_a', {
          bodies: [webBody(1, { addressChanged: false }), webBody(2, { addressChanged: true })],
        }),
      ],
    });
    expect(read(changed, 'inquiry/ip_changed_mid_session')).toMatchObject({
      value: true,
      detail: { reasons: ['address_changed'] },
    });
    const same = run({
      sessions: [session('iqse_a', { bodies: [webBody(1, { addressChanged: false })] })],
    });
    expect(read(same, 'inquiry/ip_changed_mid_session').value).toBe(false);
    const unknown = run({ sessions: [session('iqse_a', { bodies: [webBody(1)] })] });
    expect(read(unknown, 'inquiry/ip_changed_mid_session').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});

describe('inquiry/shortcut_usage', () => {
  it('sums the shortcut counts over the bodies', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          bodies: withEnvironment(
            environment({ 'shortcut-count': 2 }),
            environment({ 'shortcut-count': 3 }),
          ),
        }),
      ],
    });
    expect(read(result, 'inquiry/shortcut_usage')).toMatchObject({ value: 5 });
  });
});

describe('inquiry/off_hours_activity', () => {
  const zoned = (timezone: string | null) => [webBody(1, { integrity: integrity({ timezone }) })];

  it('reads the session start in the device time zone', () => {
    // The session starts at 12:00 UTC: 21:00 in Tokyo, 02:00 in Honolulu (UTC-10).
    const night = run({ sessions: [session('iqse_a', { bodies: zoned('Pacific/Honolulu') })] });
    expect(read(night, 'inquiry/off_hours_activity')).toMatchObject({
      value: true,
      detail: { confidence: 0.3, reasons: ['off_hours_local_time'] },
    });
    const evening = run({ sessions: [session('iqse_a', { bodies: zoned('Asia/Tokyo') })] });
    expect(read(evening, 'inquiry/off_hours_activity').value).toBe(false);
  });

  it('is null without an informative time zone', () => {
    const utc = run({ sessions: [session('iqse_a', { bodies: zoned('UTC') })] });
    expect(read(utc, 'inquiry/off_hours_activity').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});

describe('inquiry/language_country_mismatch', () => {
  const speaking = (...languages: string[]) => [
    webBody(1, { integrity: integrity({ languages }) }),
  ];

  it('is true when no browser language fits the IP country', () => {
    const result = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP' }),
          bodies: speaking('pt-BR'),
        }),
      ],
    });
    expect(read(result, 'inquiry/language_country_mismatch')).toMatchObject({
      value: true,
      detail: { confidence: 0.4, reasons: ['language_country_mismatch'] },
    });
  });

  it('is false for the country region or its likely language', () => {
    const region = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP' }),
          bodies: speaking('en-JP', 'en'),
        }),
      ],
    });
    expect(read(region, 'inquiry/language_country_mismatch').value).toBe(false);
    const language = run({
      sessions: [
        session('iqse_a', { network: cleanNetwork({ countryCode: 'JP' }), bodies: speaking('ja') }),
      ],
    });
    expect(read(language, 'inquiry/language_country_mismatch').value).toBe(false);
  });

  it('refuses an anonymised country and a session without languages', () => {
    const vpn = run({
      sessions: [
        session('iqse_a', {
          network: cleanNetwork({ countryCode: 'JP', isVpn: true }),
          bodies: speaking('pt-BR'),
        }),
      ],
    });
    expect(read(vpn, 'inquiry/language_country_mismatch').detail).toMatchObject({
      'null-reason': 'ip_country_unreliable',
    });
    const none = run({ sessions: [session('iqse_a', { bodies: speaking() })] });
    expect(read(none, 'inquiry/language_country_mismatch').detail).toMatchObject({
      'null-reason': 'input_missing',
    });
  });
});
