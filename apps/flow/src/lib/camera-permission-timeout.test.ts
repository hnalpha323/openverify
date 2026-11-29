/**
 * Workflow 12L (real-device test): on a Pixel 9, `getUserMedia` never settled while another app
 * held the camera, so the capture screen spun for ever. `requestCamera` now gives up with the
 * existing `camera-in-use` error (NotReadable's screen) after 12 s once permission is granted,
 * or 90 s while the browser's prompt may be open; the timer restarts on a grant, and a stream that
 * arrives late is stopped so the camera light goes off.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAMERA_START_TIMEOUTS,
  requestCamera,
  type CameraPermissionStatusLike,
  type MediaDevicesLike,
} from './camera-permission';

function pending() {
  let resolve: (stream: MediaStream) => void = () => undefined;
  const mediaDevices: MediaDevicesLike = {
    getUserMedia: vi.fn(
      () =>
        new Promise<MediaStream>((settle) => {
          resolve = settle;
        }),
    ),
  };
  return {
    mediaDevices,
    resolve: (stream: MediaStream) => {
      resolve(stream);
    },
  };
}

function permissions(state: PermissionState) {
  const listeners: (() => void)[] = [];
  const status: CameraPermissionStatusLike = {
    state,
    addEventListener: (_type: 'change', listener: () => void) => {
      listeners.push(listener);
    },
    removeEventListener: vi.fn(),
  };
  return {
    permissions: { query: vi.fn(() => Promise.resolve(status)) },
    grant() {
      (status as { state: PermissionState }).state = 'granted';
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

function stream() {
  const stop = vi.fn();
  return { stop, stream: { getTracks: () => [{ stop }] } as unknown as MediaStream };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('requestCamera: a camera that never starts (12L)', () => {
  it('answers camera-in-use after 12 s when permission is already granted, and stops a late stream', async () => {
    const { mediaDevices, resolve } = pending();
    const settled = vi.fn();
    const access = requestCamera({ mediaDevices, permissions: permissions('granted').permissions });
    void access.then(settled);
    await vi.advanceTimersByTimeAsync(CAMERA_START_TIMEOUTS.grantedMs - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(access).resolves.toMatchObject({ ok: false, error: { code: 'camera-in-use' } });

    const late = stream();
    resolve(late.stream);
    await vi.advanceTimersByTimeAsync(0);
    expect(late.stop).toHaveBeenCalledTimes(1);
  });

  it('waits up to 90 s while the prompt shows, and restarts the 12 s timer on the grant', async () => {
    const { mediaDevices } = pending();
    const permission = permissions('prompt');
    const settled = vi.fn();
    void requestCamera({ mediaDevices, permissions: permission.permissions }).then(settled);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(settled).not.toHaveBeenCalled();
    permission.grant();
    await vi.advanceTimersByTimeAsync(CAMERA_START_TIMEOUTS.grantedMs - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled.mock.calls[0]?.[0]).toMatchObject({
      ok: false,
      error: { code: 'camera-in-use' },
    });
  });

  it('gives up after the 90 s prompt cap without the Permissions API', async () => {
    const { mediaDevices } = pending();
    const settled = vi.fn();
    void requestCamera({ mediaDevices, permissions: null }).then(settled);
    await vi.advanceTimersByTimeAsync(CAMERA_START_TIMEOUTS.promptMs - 1);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it('returns a stream in time and leaves no timer behind; a rejecting query is no grant', async () => {
    const { mediaDevices, resolve } = pending();
    const fresh = stream();
    const access = requestCamera({
      mediaDevices,
      permissions: {
        query: () => Promise.reject(new TypeError('camera is not a permission name')),
      },
    });
    await vi.advanceTimersByTimeAsync(1_000);
    resolve(fresh.stream);
    await expect(access).resolves.toEqual({ ok: true, stream: fresh.stream });
    expect(fresh.stop).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
