/**
 * Workflow 12L wave 2: whether this tab already answered the location screen for an inquiry, so a
 * reload neither asks again nor sends a second location body. Kept in this tab's sessionStorage
 * (as the session credentials are, `session-bootstrap.ts`); it holds no location, only `"1"`. A
 * browser that refuses storage simply asks again.
 */
const PREFIX = 'openverify.flow.location-answered.';

export function locationAnswered(inquiryId: string): boolean {
  try {
    return globalThis.sessionStorage.getItem(PREFIX + inquiryId) === '1';
  } catch {
    return false;
  }
}

export function rememberLocationAnswered(inquiryId: string): void {
  try {
    globalThis.sessionStorage.setItem(PREFIX + inquiryId, '1');
  } catch {
    // Not remembered: a reload shows the screen again.
  }
}
