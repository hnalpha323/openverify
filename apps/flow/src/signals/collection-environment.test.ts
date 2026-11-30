/**
 * Workflow 12L wave 2: the `environment` member rides the next session-integrity body after each
 * change (the first reading, a shortcut, a capture camera), and again after a failed send.
 */
import { flowSignalsSchema, type FlowSignals } from '@openverify/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportCaptureCamera, resetCameraFacts } from './camera-facts';
import { startSignalCollection, type SignalCollectionOptions } from './collector';

type StartEnvironment = NonNullable<SignalCollectionOptions['startEnvironment']>;

function fakeEnvironment() {
  let shortcuts = 0;
  let changed: () => void = () => undefined;
  const stop = vi.fn();
  const start = vi.fn<StartEnvironment>((onChange) => {
    changed = onChange;
    return Promise.resolve({
      read: () => ({
        'software-renderer': true,
        'mobile-without-touch': false,
        'shortcut-count': shortcuts,
      }),
      stop,
    });
  });
  return {
    start,
    stop,
    shortcut() {
      shortcuts += 1;
      changed();
    },
  };
}

const DESKTOP = { userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 0 };

function collect(environment: ReturnType<typeof fakeEnvironment>, failFirst = false) {
  const bodies: FlowSignals[] = [];
  let calls = 0;
  const collection = startSignalCollection({
    tiers: { integrity: true, recognition: false },
    send: (body) => {
      bodies.push(body);
      calls += 1;
      return failFirst && calls === 1 ? Promise.reject(new Error('offline')) : Promise.resolve();
    },
    platform: 'web',
    sampleMotion: () => new Promise(() => undefined),
    startEnvironment: environment.start,
  });
  return { bodies, collection };
}

afterEach(() => {
  resetCameraFacts();
});

describe('startSignalCollection: environment (12L wave 2)', () => {
  it('asks for the WebGL renderer only under the device-recognition tier (C94.4, P14)', async () => {
    const environment = fakeEnvironment();
    collect(environment);
    await vi.waitFor(() => {
      expect(environment.start).toHaveBeenCalledWith(expect.any(Function), false);
    });
  });

  it('sends it with the first screen body, then only after a change', async () => {
    const environment = fakeEnvironment();
    const { bodies, collection } = collect(environment);
    await Promise.resolve();
    collection.screen('government_id');
    collection.screen('selfie');
    await collection.flush();
    environment.shortcut();
    reportCaptureCamera(
      'document',
      { label: 'OBS Virtual Camera', getSettings: () => ({}) },
      DESKTOP,
    );
    collection.screen('done');
    await collection.flush();

    expect(bodies.map((body) => body.environment)).toEqual([
      {
        'software-renderer': true,
        'mobile-without-touch': false,
        'shortcut-count': 0,
        'virtual-camera-suspected': null,
        'camera-capture': 'none',
      },
      undefined,
      {
        'software-renderer': true,
        'mobile-without-touch': false,
        'shortcut-count': 1,
        'virtual-camera-suspected': true,
        'camera-capture': 'document',
      },
    ]);
    for (const body of bodies) {
      expect(flowSignalsSchema.parse(body)).toEqual(body);
    }
    collection.stop();
    expect(environment.stop).toHaveBeenCalledTimes(1);
  });

  it('sends it again after the send that carried it failed', async () => {
    const environment = fakeEnvironment();
    const { bodies, collection } = collect(environment, true);
    await Promise.resolve();
    collection.screen('government_id');
    await collection.flush();
    collection.screen('selfie');
    await collection.flush();
    expect(bodies.map((body) => body.environment?.['shortcut-count'])).toEqual([0, 0]);
    collection.stop();
  });

  it('reads nothing without session integrity', () => {
    const environment = fakeEnvironment();
    startSignalCollection({
      tiers: { integrity: false, recognition: true },
      send: () => Promise.resolve(),
      platform: 'web',
      startEnvironment: environment.start,
    }).stop();
    expect(environment.start).not.toHaveBeenCalled();
  });
});
