/**
 * Workflow 12L wave 2: the capture camera's facts for the `environment` member. A selfie or a
 * document capture reports its track; the label is matched against known virtual-camera products
 * on the device, and only the verdict travels (`virtual-camera-suspected`, `camera-capture`).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  currentCameraFacts,
  onCameraFacts,
  reportCaptureCamera,
  resetCameraFacts,
  virtualCameraSuspected,
} from './camera-facts';

const DESKTOP = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0 };
const PHONE = { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile', maxTouchPoints: 5 };

const track = (label: string, capabilities?: MediaTrackCapabilities) => ({
  label,
  getSettings: () => ({}),
  ...(capabilities === undefined ? {} : { getCapabilities: () => capabilities }),
});

afterEach(() => {
  resetCameraFacts();
});

describe('virtualCameraSuspected', () => {
  it('matches the known virtual-camera products, case-insensitively', () => {
    for (const label of [
      'OBS Virtual Camera',
      'obs-camera',
      'ManyCam Virtual Webcam',
      'Snap Camera',
      'XSplit VCam',
      'CamTwist',
      'e2eSoft VCam',
      'Logi Capture virtual camera',
      'NVIDIA Broadcast',
      'DroidCam Source 3',
      'Iriun Webcam',
      'Some Virtual Device',
      'Dummy video device (0x0000)',
    ]) {
      expect(virtualCameraSuspected(track(label), DESKTOP), label).toBe(true);
    }
    expect(virtualCameraSuspected(track('Integrated Webcam (0bda:5532)'), DESKTOP)).toBe(false);
    expect(virtualCameraSuspected(track('Globus HD Camera'), DESKTOP)).toBe(false);
  });

  it('suspects a phone camera that reports none of the physical capabilities', () => {
    const flat = track('camera2 1, facing front', { width: { max: 1920 } });
    expect(virtualCameraSuspected(flat, PHONE)).toBe(true);
    expect(virtualCameraSuspected(flat, DESKTOP)).toBe(false);
    const real = track('camera2 1, facing front', {
      width: { max: 1920 },
      zoom: { min: 1, max: 8 },
    } as MediaTrackCapabilities);
    expect(virtualCameraSuspected(real, PHONE)).toBe(false);
    expect(virtualCameraSuspected(track('camera2 1, facing front'), PHONE)).toBe(false);
  });
});

describe('reportCaptureCamera', () => {
  it('starts at none, takes the latest capture, and tells each listener', () => {
    expect(currentCameraFacts()).toEqual({
      'virtual-camera-suspected': null,
      'camera-capture': 'none',
    });
    const listener = vi.fn();
    const stop = onCameraFacts(listener);
    reportCaptureCamera('document', track('OBS Virtual Camera'), DESKTOP);
    expect(currentCameraFacts()).toEqual({
      'virtual-camera-suspected': true,
      'camera-capture': 'document',
    });
    reportCaptureCamera('selfie', track('FaceTime HD Camera'), DESKTOP);
    expect(currentCameraFacts()).toEqual({
      'virtual-camera-suspected': false,
      'camera-capture': 'selfie',
    });
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    reportCaptureCamera('selfie', track('OBS Virtual Camera'), DESKTOP);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('never throws on a track that does', () => {
    const broken = {
      get label(): string {
        throw new Error('ended');
      },
      getSettings: () => ({}),
    };
    expect(() => {
      reportCaptureCamera('selfie', broken, DESKTOP);
    }).not.toThrow();
    expect(currentCameraFacts()['camera-capture']).toBe('none');
  });
});
