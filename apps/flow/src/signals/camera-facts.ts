/**
 * Workflow 12L wave 2: the capture camera's facts for the `environment` member. The selfie submit
 * and the document capture report their track here; only the verdict is kept (the label never
 * leaves this module) and the latest capture wins. The signal collection listens while it runs.
 *
 * `virtual-camera-suspected` is true when the track's label names a known virtual-camera product
 * (OBS, ManyCam, Snap Camera, XSplit, CamTwist, e2eSoft VCam, Logi Capture's virtual camera,
 * NVIDIA Broadcast, DroidCam, Iriun, v4l2loopback's default, or any "virtual"), or when a mobile
 * device's camera reports capabilities but none of the physical ones (focus, exposure, white
 * balance, torch, zoom). It is `null` until a capture happened. A heuristic, never decisive alone.
 */
import type { FlowEnvironmentSignals } from '@openverify/contracts';
import type { CameraTrackLike } from '../selfie/device-snapshot';

export type CameraFacts = Pick<
  FlowEnvironmentSignals,
  'virtual-camera-suspected' | 'camera-capture'
>;

/** What the facts read of the browser's navigator. */
export interface MobileNavigatorLike {
  readonly userAgent?: string;
  readonly userAgentData?: { readonly mobile?: boolean } | undefined;
  readonly maxTouchPoints?: number;
}

const VIRTUAL_CAMERA_LABELS: readonly RegExp[] = [
  /\bobs\b/i,
  /obs-camera/i,
  /manycam/i,
  /snap camera/i,
  /xsplit/i,
  /camtwist/i,
  /e2esoft/i,
  /\bvcam\b/i,
  /logi capture/i,
  /nvidia broadcast/i,
  /droidcam/i,
  /iriun/i,
  /virtual/i,
  /^dummy video device/i,
];

const PHYSICAL_CAPABILITIES = ['focusMode', 'exposureMode', 'whiteBalanceMode', 'torch', 'zoom'];

/** The client hints or the user agent say this is a phone or a tablet. */
export function isMobileDevice(navigator: MobileNavigatorLike): boolean {
  return (
    navigator.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|Mobile/.test(navigator.userAgent ?? '')
  );
}

/** Whether `track` looks like a virtual camera (rules above). */
export function virtualCameraSuspected(
  track: CameraTrackLike,
  navigator: MobileNavigatorLike,
): boolean {
  const label = track.label.trim();
  if (VIRTUAL_CAMERA_LABELS.some((pattern) => pattern.test(label))) {
    return true;
  }
  const capabilities = track.getCapabilities?.() as Readonly<Record<string, unknown>> | undefined;
  return (
    capabilities !== undefined &&
    isMobileDevice(navigator) &&
    !PHYSICAL_CAPABILITIES.some((name) => capabilities[name] !== undefined)
  );
}

const NONE: CameraFacts = { 'virtual-camera-suspected': null, 'camera-capture': 'none' };
let facts: CameraFacts = NONE;
const listeners = new Set<() => void>();

/** A capture used `track`: its facts replace the previous capture's. Never throws. */
export function reportCaptureCamera(
  capture: 'selfie' | 'document',
  track: CameraTrackLike,
  navigator: MobileNavigatorLike = globalThis.navigator,
): void {
  try {
    facts = {
      'virtual-camera-suspected': virtualCameraSuspected(track, navigator),
      'camera-capture': capture,
    };
  } catch {
    return;
  }
  for (const listener of listeners) {
    listener();
  }
}

/** The latest capture's facts (`none` before any). */
export function currentCameraFacts(): CameraFacts {
  return facts;
}

/** Calls `listener` after each report; answers the function that stops it. */
export function onCameraFacts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Back to no capture (tests, and a new page). */
export function resetCameraFacts(): void {
  facts = NONE;
}
