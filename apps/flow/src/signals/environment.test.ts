/**
 * Workflow 12L wave 2: the environment facts the flow derives on the device. Only booleans and a
 * count leave it: never the GPU string, a key's identity or a device label.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  mobileWithoutTouch,
  softwareRenderer,
  startEnvironment,
  type EnvironmentWindow,
  type GlLike,
} from './environment';

const UNMASKED_RENDERER = 0x9246;

function canvasWith(gl: GlLike | null) {
  return {
    createElement: vi.fn(() => ({ getContext: vi.fn(() => gl) })),
  };
}

function gl(renderer: string | null): GlLike {
  return {
    getExtension: (name: string) =>
      name === 'WEBGL_debug_renderer_info' && renderer !== null
        ? { UNMASKED_RENDERER_WEBGL: UNMASKED_RENDERER }
        : null,
    getParameter: (parameter: number) => (parameter === UNMASKED_RENDERER ? renderer : null),
  };
}

describe('softwareRenderer', () => {
  it('names a software rasteriser, and nothing else', () => {
    for (const renderer of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'softpipe',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)',
      'Software Rasterizer',
    ]) {
      expect(softwareRenderer(canvasWith(gl(renderer))), renderer).toBe(true);
    }
    expect(softwareRenderer(canvasWith(gl('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)')))).toBe(false);
    expect(softwareRenderer(canvasWith(gl('Mali-G715')))).toBe(false);
  });

  it('is null without WebGL, without the extension, or when reading throws', () => {
    expect(softwareRenderer(canvasWith(null))).toBeNull();
    expect(softwareRenderer(canvasWith(gl(null)))).toBeNull();
    expect(
      softwareRenderer({
        createElement: () => {
          throw new Error('blocked');
        },
      }),
    ).toBeNull();
  });
});

describe('mobileWithoutTouch', () => {
  it('is true when the client hints or the UA say mobile and no touch point exists', () => {
    expect(mobileWithoutTouch({ userAgentData: { mobile: true }, maxTouchPoints: 0 })).toBe(true);
    expect(
      mobileWithoutTouch({
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari/537.36',
        maxTouchPoints: 0,
      }),
    ).toBe(true);
    expect(
      mobileWithoutTouch({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
        maxTouchPoints: 5,
      }),
    ).toBe(false);
    expect(
      mobileWithoutTouch({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        maxTouchPoints: 0,
      }),
    ).toBe(false);
    expect(mobileWithoutTouch({})).toBe(false);
  });
});

describe('startEnvironment: the shortcut count', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function fakeWindow() {
    const listeners = new Set<(event: Event) => void>();
    const win: EnvironmentWindow = {
      document: {
        ...canvasWith(gl('Adreno (TM) 750')),
        addEventListener: (_type: string, listener: (event: Event) => void) => {
          listeners.add(listener);
        },
        removeEventListener: (_type: string, listener: (event: Event) => void) => {
          listeners.delete(listener);
        },
      },
      navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 0 },
    };
    const key = (init: KeyboardEventInit) => {
      for (const listener of listeners) {
        listener(new KeyboardEvent('keydown', init));
      }
    };
    return { win, key, listeners };
  }

  it('counts Ctrl and Meta combinations only, tells each change, and stops listening', () => {
    const { win, key, listeners } = fakeWindow();
    const changed = vi.fn();
    const environment = startEnvironment(win, changed, true);
    expect(environment.read()).toEqual({
      'software-renderer': false,
      'mobile-without-touch': false,
      'shortcut-count': 0,
    });
    key({ key: 'v', ctrlKey: true });
    key({ key: 'a' });
    key({ key: 'c', metaKey: true });
    key({ key: 'Shift', shiftKey: true });
    expect(environment.read()['shortcut-count']).toBe(2);
    expect(changed).toHaveBeenCalledTimes(2);
    environment.stop();
    expect(listeners.size).toBe(0);
    key({ key: 'v', ctrlKey: true });
    expect(environment.read()['shortcut-count']).toBe(2);
  });

  it('reads no WebGL context unless the device-recognition tier asks (C94.4, P14)', () => {
    const { win } = fakeWindow();
    const createElement = vi.spyOn(win.document, 'createElement');
    const environment = startEnvironment(win);
    expect(environment.read()['software-renderer']).toBeNull();
    expect(createElement).not.toHaveBeenCalled();
    environment.stop();
  });
});
