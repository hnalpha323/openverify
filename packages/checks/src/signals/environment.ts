/**
 * Workflow 12L wave 2 (web signal parity): pure readings of the web environment member, the
 * WebView markers, the device-local hour and the browser languages against an IP country.
 *
 * - **WebView markers**: the Android WebView token `; wv)` or its `Version/x.y Chrome/` form; an
 *   in-app browser's own token (`FBAN`, `FBAV`, `Instagram`, `Line/`); an `X-Requested-With` header
 *   naming a host package (Android WebViews send it; `XMLHttpRequest`, which scripts send, is not a
 *   marker). A WebView can send any user agent, so no marker never reads "not a WebView".
 * - **Local hour**: the session start in the page's IANA time zone; UTC-like zones are
 *   uninformative (privacy browsers report UTC), so they give no hour.
 * - **Languages and country**: a browser language fits a country when its region is that country
 *   or its language is the country's likely language (ICU likely subtags, `Intl.Locale#maximize`).
 */
import type { SignalBodyInput } from './inputs.js';
import type { SignalEvidenceReason } from './vocabulary.js';

/** The WebView markers, in the order a value lists them. */
export type WebviewMarker = Extract<
  SignalEvidenceReason,
  'webview_ua_token' | 'in_app_browser_marker' | 'x_requested_with'
>;

const WEBVIEW_TOKEN = /; wv\)|Version\/\d+\.\d+ Chrome\/\d/;
const IN_APP_BROWSER = /\bFBAN\/|\bFBAV\/|\bInstagram\b|\bLine\//;

/** The WebView markers of a user agent and the request facts' `X-Requested-With` values. */
export function webviewMarkers(
  userAgent: string | null,
  requestedWith: readonly string[],
): WebviewMarker[] {
  const agent = userAgent ?? '';
  return [
    ...(WEBVIEW_TOKEN.test(agent) ? (['webview_ua_token'] as const) : []),
    ...(IN_APP_BROWSER.test(agent) ? (['in_app_browser_marker'] as const) : []),
    ...(requestedWith.some((value) => value.toLowerCase() !== 'xmlhttprequest')
      ? (['x_requested_with'] as const)
      : []),
  ];
}

/** The `X-Requested-With` values the bodies' request facts recorded. */
export function requestedWithValues(bodies: readonly SignalBodyInput[]): string[] {
  return bodies.flatMap((body) => {
    const value = body.requestHeaders?.requestedWith;
    return value === undefined ? [] : [value];
  });
}

const UNINFORMATIVE_ZONE = /^(?:Etc\/.*|UTC|UCT|GMT|Universal|Zulu|Greenwich)$/i;

/** The hour (0-23) of `at` in `timeZone`; `null` for an unknown or UTC-like zone. */
export function localHour(timeZone: string, at: Date): number | null {
  if (UNINFORMATIVE_ZONE.test(timeZone)) {
    return null;
  }
  try {
    const hour = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(at)
      .find(({ type }) => type === 'hour')?.value;
    return hour === undefined ? null : Number(hour) % 24;
  } catch {
    return null;
  }
}

function maximized(tag: string): Intl.Locale | null {
  try {
    return new Intl.Locale(tag).maximize();
  } catch {
    return null;
  }
}

/**
 * Whether any of `languages` fits the ISO alpha-2 `countryCode` (see the module comment); `null`
 * without a language or for a country ICU does not know.
 */
export function languagesFitCountry(
  languages: readonly string[],
  countryCode: string,
): boolean | null {
  if (languages.length === 0 || !/^[A-Z]{2}$/.test(countryCode)) {
    return null;
  }
  const likely = maximized(`und-${countryCode}`);
  if (likely?.region !== countryCode) {
    return null;
  }
  return languages.some((tag) => {
    let locale: Intl.Locale;
    try {
      locale = new Intl.Locale(tag.replace(/_/g, '-'));
    } catch {
      return false;
    }
    return locale.region === countryCode || locale.language === likely.language;
  });
}
