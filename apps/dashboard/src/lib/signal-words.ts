/**
 * Signals in words (C90, C108; ADR 0006). The console shows what the API recorded, never a
 * verdict: a `null` value reads "Not evaluated" with its reason, never "no"; a low score reads "no
 * automation artefacts found" and a low threat level "no listed risk found", never "human" or
 * "safe". Each vocabulary's test iterates the contracts' list first, so a code added without words
 * fails it.
 */
import type {
  SIGNAL_REVIEW_CAUSES,
  SignalDetail,
  SignalEvidenceReason,
  SignalNullReason,
  SignalValue,
} from '@openverify/contracts';
import { getSignalDefinition, type SignalLayer, type SignalName } from '@openverify/core';

export type SignalReviewCause = (typeof SIGNAL_REVIEW_CAUSES)[number];

/** C90.2: each catalogue signal, in the words the console shows beside its wire name. */
export const SIGNAL_LABELS: Readonly<Record<SignalName, string>> = Object.freeze({
  'inquiry/bot_score': 'Bot score',
  'inquiry/behavior_threat_level': 'Behaviour threat level',
  'inquiry/automation_artefact_count': 'Automation artefacts',
  'inquiry/session_count': 'Sessions',
  'inquiry/network_threat_level': 'Network threat level',
  'inquiry/tor_detected': 'Tor exit',
  'inquiry/datacenter_detected': 'Cloud provider address',
  'inquiry/vpn_detected': 'VPN network',
  'inquiry/proxy_detected': 'Proxy',
  'inquiry/country_from_session': 'Country of the session address',
  'inquiry/country_comparison': 'Session country against the ID',
  'inquiry/max_session_distance': 'Farthest distance between sessions',
  'inquiry/handoff_count': 'Device handoffs',
  'inquiry/list_match_count': 'Open list matches',
  'inquiry/device_emulated': 'Emulator indicators',
  'inquiry/device_rooted': 'Root indicators',
  'inquiry/device_hooked': 'Hooking indicators',
  'inquiry/device_integrity_level': 'Device integrity (Play Integrity)',
  'inquiry/app_recognized': 'App recognized (Play Integrity)',
  // Web signal parity (12L).
  'inquiry/gps_precision_meters': 'GPS precision',
  'inquiry/gps_ip_distance_km': 'GPS to IP distance',
  'inquiry/gps_mock_suspected': 'Mock location suspected',
  'inquiry/device_motion_plausible': 'Device motion looks handheld',
  'inquiry/clock_skew_seconds': 'Clock skew',
  'inquiry/timezone_ip_mismatch': 'Time zone far from the IP country',
  // Web signal parity, wave 2 (12L).
  'inquiry/virtual_camera_suspected': 'Virtual camera suspected',
  'inquiry/web_emulator_suspected': 'Emulated browser suspected',
  'inquiry/webview_detected': 'In-app browser (WebView)',
  'inquiry/ip_velocity_24h': 'IP addresses in 24 hours',
  'inquiry/ip_changed_mid_session': 'IP address changed mid-session',
  'inquiry/shortcut_usage': 'Keyboard shortcuts used',
  'inquiry/off_hours_activity': 'Activity at unusual local hours',
  'inquiry/language_country_mismatch': 'Browser language far from the IP country',
});

/** Web signal parity, wave 2 (12L): the camera, emulator, WebView, address and behaviour signals. */
export const INTEGRITY_SIGNAL_NAMES = Object.freeze([
  'inquiry/virtual_camera_suspected',
  'inquiry/web_emulator_suspected',
  'inquiry/webview_detected',
  'inquiry/ip_velocity_24h',
  'inquiry/ip_changed_mid_session',
  'inquiry/shortcut_usage',
  'inquiry/off_hours_activity',
  'inquiry/language_country_mismatch',
] as const satisfies readonly SignalName[]);

/**
 * Web signal parity (12L): the location, motion and clock signals. Coded against the slice's names
 * before their registry entries landed; the words here cover them either way.
 */
export const LOCATION_SIGNAL_NAMES = Object.freeze([
  'inquiry/gps_precision_meters',
  'inquiry/gps_ip_distance_km',
  'inquiry/gps_mock_suspected',
  'inquiry/device_motion_plausible',
  'inquiry/clock_skew_seconds',
  'inquiry/timezone_ip_mismatch',
] as const satisfies readonly SignalName[]);

/** What a signal measures, shown under its label where the label alone does not say. */
export const SIGNAL_DESCRIPTIONS: Readonly<Partial<Record<SignalName, string>>> = Object.freeze({
  'inquiry/gps_precision_meters':
    'The accuracy radius the device reported for its location fix; smaller is more precise.',
  'inquiry/gps_ip_distance_km':
    "How far the device's reported location is from the location of its IP address.",
  'inquiry/gps_mock_suspected':
    'The location readings look simulated, for example by a mock-location tool. It is never false: no check proves a location is real.',
  'inquiry/device_motion_plausible':
    'Whether the motion sensors reported the small movements of a device held in a hand.',
  'inquiry/clock_skew_seconds':
    "How far the device's clock was from the server's clock, in seconds.",
  'inquiry/timezone_ip_mismatch':
    "The browser's time zone is far from the country of its IP address.",
  'inquiry/virtual_camera_suspected':
    'The camera the flow used looks like a virtual camera (software that feeds a video in). It is never false: no check proves a camera is real.',
  'inquiry/web_emulator_suspected':
    'The browser reports properties of an emulated device rather than the device it claims to be. It is never false.',
  'inquiry/webview_detected':
    'The flow ran inside an app’s embedded browser (a WebView) rather than a standalone browser.',
  'inquiry/ip_velocity_24h':
    'How many different IP addresses the inquiry’s sessions used within 24 hours.',
  'inquiry/ip_changed_mid_session':
    'The IP address changed during one session, between two of its requests.',
  'inquiry/shortcut_usage':
    'How many keyboard shortcuts (such as paste or select all) the person used in the flow.',
  'inquiry/off_hours_activity':
    'The session ran at night in the local time of the browser’s time zone.',
  'inquiry/language_country_mismatch':
    "The browser's preferred languages are not usual for the country of its IP address.",
});

/** C90.1: the layers the Signals section groups by. */
export const SIGNAL_LAYER_LABELS: Readonly<Record<SignalLayer, string>> = Object.freeze({
  network: 'Network',
  device: 'Device',
  behaviour: 'Behaviour',
  handoff: 'Handoff',
  list: 'Lists',
  ensemble: 'Combined',
});

/** C90.3: why a value is `null`, after "Not evaluated:". Never a verdict. */
export const SIGNAL_NULL_REASON_WORDS: Readonly<Record<SignalNullReason, string>> = Object.freeze({
  signals_not_collected: 'no flow session collected signals (an inquiry made through the API)',
  collector_missing: 'the session consented but its collector sent nothing',
  collection_disabled: 'collection is switched off for this environment or template',
  consent_not_given: 'the end user did not consent to this collection',
  list_unavailable: 'the data source is not available',
  list_stale: 'the data source is out of date',
  provider_not_configured: 'no provider is configured',
  not_in_known_ranges: 'not in the lists we hold',
  not_in_provider_data: "not in the provider's data",
  client_address_untrusted:
    'the client address cannot be trusted (the proxy setting trusts every forwarded address)',
  address_not_public: 'the address is not a public address',
  ipv6_not_covered: 'the list does not cover IPv6 addresses',
  location_too_coarse: 'the location is too coarse (no city point)',
  input_missing: 'the input it reads is missing',
  fingerprint_randomised: 'the browser randomises its fingerprint',
  insufficient_behaviour: 'too little behaviour was recorded',
  insufficient_sessions: 'fewer than two sessions have a location',
  sessions_not_evaluated: 'some sessions could not be evaluated',
  ip_country_unreliable: 'the IP country is unreliable for an anonymised connection',
  list_screening_pending: 'the list screening has not finished',
  list_unscreened: 'some lists were not screened',
  no_lists_selected: 'no list is selected for screening',
  not_yet_collected: 'the session had sent no browser data yet when the flow read it',
  no_indicator_found:
    'the device checks found no indicator, which says nothing certain about the device',
  not_android: 'the session did not come from the Android SDK',
  integrity_token_unavailable: 'the app gave no integrity token',
  integrity_unevaluated:
    'the integrity service did not evaluate the device, often because it did not meet integrity',
  integrity_decode_failed: 'the integrity token could not be decoded',
  // Device location and motion (12L).
  permission_denied: "the person declined the browser's location or motion prompt",
  sensor_unavailable:
    'the sensor or the location fix was unavailable (a timeout, no hardware or an unsupported browser)',
  insufficient_samples: 'too few motion samples were recorded',
  not_web: 'the session came from the Android SDK, and this signal reads only a web browser',
  device_resting: 'the device was lying still, so its motion says nothing about how it was held',
});

/** C90.3: the reasons that accompany a value. */
export const SIGNAL_EVIDENCE_REASON_WORDS: Readonly<Record<SignalEvidenceReason, string>> =
  Object.freeze({
    tor_exit_listed: 'listed as a Tor exit',
    provider_range: "in a cloud provider's published ranges",
    hosting_asn: 'the network (ASN) is a hosting network',
    vpn_asn: 'the network (ASN) is a VPN network',
    proxy_flagged: 'flagged as a proxy by the provider',
    adapter_negative: "the provider's data records it as not a proxy",
    vpn_list_not_exhaustive: 'the VPN list is not exhaustive',
    proxy_not_evaluated: 'proxies were not evaluated (no provider)',
    approximate: 'approximate (from the IP address)',
    no_artefact_found: 'no automation artefacts found',
    partial_sessions: 'some sessions sent nothing or had no location',
    sandbox_outcome: 'a sandbox value',
    webdriver: 'the browser reports automation (webdriver)',
    driver_globals: 'automation driver globals',
    ua_headless_marker: 'a headless browser marker',
    untrusted_events: 'input events the user did not make',
    zero_window_with_focus: 'a zero-sized window with focus',
    plugins_inconsistent: 'inconsistent plugins',
    mime_inconsistent: 'inconsistent MIME types',
    native_function_tampered: 'browser functions were altered',
    ua_client_hints_mismatch: 'the user agent and client hints disagree',
    language_mismatch: 'the languages disagree with the request',
    timezone_country_mismatch: 'the time zone is far from the IP country',
    uniform_typing_cadence: 'a uniform typing rhythm',
    fast_screens: 'screens finished very fast',
    no_pointer_travel: 'clicks without pointer movement',
    paste_into_identity_field: 'pasted into an identity field',
    autofill_into_identity_field: 'autofilled an identity field',
    many_focus_losses: 'many focus losses',
    long_hidden_periods: 'long periods with the page hidden',
    build_hardware_goldfish_or_ranchu: 'an emulator hardware name',
    build_product_sdk: 'an SDK build product',
    build_model_emulator: 'an emulator model name',
    qemu_property: 'an emulator system property',
    qemu_device_file: 'an emulator device file',
    no_telephony_and_generic_board: 'no telephony on a generic board',
    su_binary_on_path: 'an su binary on the path',
    build_tags_test_keys: 'a build signed with test keys',
    system_mounted_rw: 'the system partition mounted writable',
    magisk_mount_trace: 'a Magisk mount trace',
    ro_debuggable_and_not_secure: 'a debuggable, insecure system build',
    frida_in_process_maps: 'a Frida library in the memory map of the app',
    frida_thread_name: 'a Frida thread in the app',
    xposed_bridge_loadable: 'the Xposed bridge loadable',
    xposed_in_stack_trace: 'a stack trace naming Xposed',
    unexpected_native_library: 'an unexpected native library in the app',
    android_debugger_connected: 'a debugger attached to the app',
    android_app_debuggable: 'a debuggable build of the app',
    // Device location and motion (12L).
    gps_identical_readings: 'the location readings were identical, which a real fix rarely is',
    gps_accurate_without_altitude: 'a very precise fix that carried no altitude',
    gps_implausible_jump: 'the location jumped farther than the device could have moved',
    gps_stale_reading: 'a location reading much older than the request',
    motion_handheld: 'the motion sensors reported the small movements of a hand-held device',
    motion_flat_constant: 'the motion sensors reported flat, constant values',
    // Wave 2 (12L).
    virtual_camera_label: 'the camera reports the name of a virtual camera',
    software_renderer: 'the browser draws with a software renderer, as emulators do',
    mobile_without_touch: 'a mobile device that reports no touch screen',
    webview_ua_token: 'the user agent carries a WebView marker',
    in_app_browser_marker: "an app's in-app browser marker",
    x_requested_with: 'the request names the app that embeds the browser (X-Requested-With)',
    address_changed: "the session's IP address changed between its requests",
    off_hours_local_time: 'the local time was in the night hours',
    language_country_mismatch: 'the browser languages are not usual for the IP country',
  });

/** C90.7: what the signals job recorded about review (`signal-details.review.cause`). */
export const SIGNAL_REVIEW_CAUSE_WORDS: Readonly<Record<SignalReviewCause, string>> = Object.freeze(
  {
    signal_rule: 'A review rule matched a signal, so the inquiry was marked for review',
    signal_unevaluated:
      "A rule's signal could not be evaluated and its on-null sends it to review, so the inquiry was marked for review",
    inquiry_already_decided:
      'A review rule matched, but the inquiry was already decided, so it was not changed',
  },
);

/** "Not evaluated: <reason>", or "Not evaluated" without one. */
export function notEvaluatedText(reason: SignalNullReason | null): string {
  return reason === null ? 'Not evaluated' : `Not evaluated: ${nullReasonWords(reason)}`;
}

/**
 * A null reason in words. A code the console has no words for yet (a server ahead of it) reads as
 * its code with spaces, never blank or "undefined".
 */
export function nullReasonWords(reason: SignalNullReason): string {
  return Object.hasOwn(SIGNAL_NULL_REASON_WORDS, reason)
    ? SIGNAL_NULL_REASON_WORDS[reason]
    : reason.replaceAll('_', ' ');
}

const NO_ARTEFACT = SIGNAL_EVIDENCE_REASON_WORDS.no_artefact_found;
const LEVEL_WORDS: Readonly<Record<string, string>> = Object.freeze({
  low: 'Low: no listed risk found',
  medium: 'Medium',
  high: 'High',
});
const COMPARISON_WORDS: Readonly<Record<string, string>> = Object.freeze({
  same: 'Same country',
  different: 'Different country',
});

const decimal = (value: number, digits: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: digits });

/** 12L: the signals whose unit or wording the registry's `unit` cannot carry. */
const LOCATION_VALUE_TEXT: Readonly<Record<string, (value: number | boolean) => string | null>> =
  Object.freeze({
    'inquiry/gps_precision_meters': (value) =>
      typeof value === 'number' ? `±${decimal(value, 0)} m` : null,
    'inquiry/gps_ip_distance_km': (value) =>
      typeof value === 'number' ? `${decimal(value, 1)} km (IP location is approximate)` : null,
    'inquiry/clock_skew_seconds': (value) =>
      typeof value === 'number' ? `${decimal(value, 1)} s` : null,
    'inquiry/device_motion_plausible': (value) => {
      if (typeof value !== 'boolean') {
        return null;
      }
      return value
        ? 'Yes: the motion looks like a hand-held device'
        : 'Checked: the motion did not look like a hand-held device';
    },
  });

const wordOf = (words: Readonly<Record<string, string>>, value: string) =>
  Object.hasOwn(words, value) ? (words[value] ?? value) : value;

/** A signal's value in words, from its registry entry and its `signal-details` entry. */
export function signalValueText(
  name: string,
  value: SignalValue['value'],
  detail: SignalDetail | undefined,
): string {
  if (value === null) {
    return notEvaluatedText(detail?.['null-reason'] ?? null);
  }
  const location = typeof value === 'string' ? undefined : LOCATION_VALUE_TEXT[name]?.(value);
  if (location !== undefined && location !== null) {
    return location;
  }
  const definition = getSignalDefinition(name);
  const found = detail?.reasons.includes('no_artefact_found') === true;
  if (typeof value === 'boolean') {
    // `false` appears only where the data is exhaustive for the question (C90.3).
    return value ? 'Yes' : 'Checked: not found';
  }
  if (typeof value === 'number') {
    const number = value.toLocaleString('en-US');
    if (definition?.unit === 'meters') {
      return `${number} m (approximate)`;
    }
    const scaled =
      definition?.range?.max === 100 && definition.valueType === 'integer'
        ? `${number} of 100`
        : number;
    return found ? `${scaled}: ${NO_ARTEFACT}` : scaled;
  }
  if (name.endsWith('_threat_level')) {
    return wordOf(LEVEL_WORDS, value);
  }
  if (name === 'inquiry/country_comparison') {
    return wordOf(COMPARISON_WORDS, value);
  }
  return value;
}

/** One applied threshold in words: "Fast screen floor seconds: 2". */
export function thresholdText(key: string, value: number): string {
  const words = key.replaceAll('-', ' ');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}: ${value.toLocaleString('en-US')}`;
}
