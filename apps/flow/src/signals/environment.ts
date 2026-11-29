/**
 * Workflow 12L wave 2: the environment facts the flow derives on the device, under session
 * integrity, for the `environment` member. Loaded lazily by the signal collection, outside the
 * 4 KB session-integrity entry (whose bundle test forbids WebGL probes of this kind).
 *
 * - `software-renderer`: WebGL's unmasked renderer (`WEBGL_debug_renderer_info`) names a software
 *   rasteriser (SwiftShader, llvmpipe, softpipe, Microsoft Basic Render, "software"); `null` when
 *   WebGL or the extension is unavailable. The GPU string itself never leaves this function.
 * - `mobile-without-touch`: the client hints or the user agent say mobile, yet
 *   `navigator.maxTouchPoints` is 0.
 * - `shortcut-count`: keydown events with Ctrl or Meta since collection started; only the count,
 *   never which key.
 */
import type { FlowEnvironmentSignals } from '@openverify/contracts';
import { isMobileDevice, type MobileNavigatorLike } from './camera-facts';

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|microsoft basic render|software/i;
const MAX_COUNT = 1_000_000;

/** The parts of a WebGL context the probe reads. */
export interface GlLike {
  getExtension(name: string): unknown;
  getParameter(parameter: number): unknown;
}

export interface CanvasDocumentLike {
  createElement(tag: 'canvas'): unknown;
}

export interface EnvironmentWindow {
  readonly document: CanvasDocumentLike & {
    addEventListener(type: 'keydown', listener: (event: Event) => void, options?: object): void;
    removeEventListener(type: 'keydown', listener: (event: Event) => void, options?: object): void;
  };
  readonly navigator: MobileNavigatorLike;
}

export type EnvironmentFacts = Omit<
  FlowEnvironmentSignals,
  'virtual-camera-suspected' | 'camera-capture'
>;

export interface EnvironmentTracker {
  read(): EnvironmentFacts;
  stop(): void;
}

/** Whether WebGL renders in software; `null` when it cannot tell. */
export function softwareRenderer(doc: CanvasDocumentLike): boolean | null {
  try {
    const canvas = doc.createElement('canvas') as {
      getContext?: (kind: string) => GlLike | null;
    };
    const gl = canvas.getContext?.('webgl') ?? canvas.getContext?.('experimental-webgl') ?? null;
    if (gl === null) {
      return null;
    }
    const extension = gl.getExtension('WEBGL_debug_renderer_info') as {
      UNMASKED_RENDERER_WEBGL?: number;
    } | null;
    if (extension?.UNMASKED_RENDERER_WEBGL === undefined) {
      return null;
    }
    const renderer = gl.getParameter(extension.UNMASKED_RENDERER_WEBGL);
    return typeof renderer === 'string' ? SOFTWARE_RENDERER.test(renderer) : null;
  } catch {
    return null;
  }
}

/** A mobile user agent on a device without a single touch point. */
export function mobileWithoutTouch(navigator: MobileNavigatorLike): boolean {
  return isMobileDevice(navigator) && navigator.maxTouchPoints === 0;
}

/**
 * Reads the static facts once and counts shortcuts until `stop`; `onChange` hears each one. The
 * WebGL renderer is a device-recognition read (C94.4, P14): it is read only when `readRenderer` is
 * set, which the collector does only under that tier; otherwise `software-renderer` is null.
 */
export function startEnvironment(
  win: EnvironmentWindow = globalThis,
  onChange: () => void = () => undefined,
  readRenderer = false,
): EnvironmentTracker {
  const renderer = readRenderer ? softwareRenderer(win.document) : null;
  const mobile = mobileWithoutTouch(win.navigator);
  let shortcuts = 0;
  const listener = (event: Event) => {
    const key = event as KeyboardEvent;
    if ((key.ctrlKey || key.metaKey) && shortcuts < MAX_COUNT) {
      shortcuts += 1;
      onChange();
    }
  };
  win.document.addEventListener('keydown', listener, { capture: true, passive: true });
  return {
    read: () => ({
      'software-renderer': renderer,
      'mobile-without-touch': mobile,
      'shortcut-count': shortcuts,
    }),
    stop: () => {
      win.document.removeEventListener('keydown', listener, { capture: true });
    },
  };
}
