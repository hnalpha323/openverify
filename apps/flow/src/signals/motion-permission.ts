/**
 * Workflow 12L: the motion-sensor permission. Only iOS Safari asks for it
 * (`DeviceMotionEvent.requestPermission`), and only from a user gesture, so the location screen's
 * tap calls it; everywhere else motion needs no permission. Kept tiny and apart from the sampler
 * (`motion.ts`), which the flow loads lazily.
 */
export type MotionPermission = 'granted' | 'denied';

export interface MotionPermissionWindow {
  readonly DeviceMotionEvent?: { readonly requestPermission?: () => Promise<string> } | undefined;
}

const browserWindow = () => globalThis as MotionPermissionWindow;

/** Whether the browser asks before it sends motion events (iOS 13 and later). */
export function needsMotionPermission(win: MotionPermissionWindow = browserWindow()): boolean {
  return typeof win.DeviceMotionEvent?.requestPermission === 'function';
}

/** Asks for motion events where the browser needs it; call it inside the tap. Never rejects. */
export async function requestMotionPermission(
  win: MotionPermissionWindow = browserWindow(),
): Promise<MotionPermission> {
  const request = win.DeviceMotionEvent?.requestPermission;
  if (typeof request !== 'function') {
    return 'granted';
  }
  try {
    return (await request.call(win.DeviceMotionEvent)) === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
