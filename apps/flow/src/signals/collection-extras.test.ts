/**
 * Workflow 12L (web signal parity): what the flow's signal collection adds around the browser
 * collector, outside its 4 KB entry. Every body carries the device clock (`client-epoch-ms`); the
 * motion aggregates ride the next session-integrity body; the location member goes once, in its
 * own body, under the location tier only. The flow numbers every body itself, so its own bodies
 * never collide with the collector's.
 */
import {
  flowSignalsSchema,
  type FlowLocationSignals,
  type FlowMotionSignals,
  type FlowSignals,
} from '@openverify/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startSignalCollection, type SignalCollectionOptions } from './collector';

const NOW = 1_800_000_000_000;

type SampleMotion = NonNullable<SignalCollectionOptions['sampleMotion']>;

const MOTION: FlowMotionSignals = {
  verdict: 'handheld',
  'motion-sample-count': 60,
  'orientation-sample-count': 60,
  'acceleration-noise': 'normal',
  'rotation-noise': 'normal',
  'gravity-present': true,
};

const LOCATION: FlowLocationSignals = {
  outcome: 'fix',
  readings: [
    {
      latitude: 48.85,
      longitude: 2.35,
      'accuracy-meters': 12,
      'altitude-present': true,
      'age-seconds': 0.4,
      source: 'high-accuracy',
    },
  ],
  'prompt-seconds': 3.2,
};

function recorder(fail = false) {
  const bodies: FlowSignals[] = [];
  const send = vi.fn<SignalCollectionOptions['send']>((body) => {
    bodies.push(body);
    return fail ? Promise.reject(new Error('offline')) : Promise.resolve();
  });
  return { bodies, send };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('startSignalCollection: the device clock (12L)', () => {
  it('stamps every body with client-epoch-ms', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    const { send, bodies } = recorder();
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false },
      send,
      platform: 'web',
      sampleMotion: () => new Promise(() => undefined),
    });
    collection.screen('government_id');
    await collection.flush();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.['client-epoch-ms']).toBe(NOW);
    expect(flowSignalsSchema.parse(bodies[0])).toEqual(bodies[0]);
    collection.stop();
  });
});

describe('startSignalCollection: motion (12L)', () => {
  it('samples motion once under session integrity and attaches it to the next screen body only', async () => {
    const { send, bodies } = recorder();
    const sampleMotion = vi.fn(() => Promise.resolve(MOTION));
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false },
      send,
      platform: 'web',
      sampleMotion,
    });
    collection.screen('government_id');
    await Promise.resolve();
    collection.screen('selfie');
    collection.screen('done');
    await collection.flush();

    expect(sampleMotion).toHaveBeenCalledTimes(1);
    expect(bodies.map((body) => [body.screen, body.sequence, body.motion?.verdict])).toEqual([
      ['government_id', 0, 'handheld'],
      ['selfie', 1, undefined],
      ['done', 2, undefined],
    ]);
    collection.stop();
  });

  it('sends motion again with a later body when the send that carried it failed', async () => {
    let fail = true;
    const bodies: FlowSignals[] = [];
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false },
      send: (body) => {
        bodies.push(body);
        return fail ? Promise.reject(new Error('offline')) : Promise.resolve();
      },
      platform: 'web',
      sampleMotion: () => Promise.resolve(MOTION),
    });
    collection.screen('government_id');
    await Promise.resolve();
    collection.screen('selfie');
    await collection.flush();
    fail = false;
    collection.screen('done');
    await collection.flush();
    expect(bodies.map((body) => body.motion?.verdict)).toEqual(['handheld', undefined, 'handheld']);
    collection.stop();
  });

  it('samples nothing without session integrity, and waits for the tap where permission is needed', async () => {
    const sampleMotion = vi.fn<SampleMotion>(() => Promise.resolve(MOTION));
    const { send } = recorder();
    startSignalCollection({
      tiers: { integrity: false, recognition: true },
      send,
      platform: 'web',
      sampleMotion,
    }).stop();
    expect(sampleMotion).not.toHaveBeenCalled();

    const { send: sendIos, bodies } = recorder();
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false },
      send: sendIos,
      platform: 'web',
      sampleMotion,
      motionNeedsPermission: true,
    });
    expect(sampleMotion).not.toHaveBeenCalled();
    collection.motionPermission('granted');
    collection.motionPermission('granted');
    expect(sampleMotion).toHaveBeenCalledTimes(1);
    expect(sampleMotion.mock.calls[0]?.[0]).toBe('granted');
    collection.screen('government_id');
    await collection.flush();
    expect(bodies[0]?.motion).toEqual(MOTION);
    collection.stop();
  });
});

describe('startSignalCollection: motion when the flow stops', () => {
  it('ends the motion window early on stop', () => {
    const signals: AbortSignal[] = [];
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false },
      send: () => Promise.resolve(),
      platform: 'web',
      sampleMotion: (_permission, signal) => {
        signals.push(signal);
        return new Promise(() => undefined);
      },
    });
    expect(signals[0]?.aborted).toBe(false);
    collection.stop();
    expect(signals[0]?.aborted).toBe(true);
  });
});

describe('startSignalCollection: location (12L)', () => {
  it('sends the location member once, in its own numbered body, under the location tier', async () => {
    const { send, bodies } = recorder();
    const collection = startSignalCollection({
      tiers: { integrity: true, recognition: false, location: true, 'next-sequence': 4 },
      firstSequence: 4,
      send,
      platform: 'web',
      sampleMotion: () => new Promise(() => undefined),
    });
    collection.screen('government_id');
    collection.location(LOCATION);
    collection.location(LOCATION);
    collection.screen('selfie');
    await collection.flush();

    expect(bodies.map((body) => [body.screen, body.sequence, body.location?.outcome])).toEqual([
      ['government_id', 4, 'fix'],
      ['government_id', 5, undefined],
      ['selfie', 6, undefined],
    ]);
    expect(bodies[0]?.integrity).toBeUndefined();
    expect(flowSignalsSchema.parse(bodies[0])).toEqual(bodies[0]);
    collection.stop();
  });

  it('holds the member until a screen is known, and sends it without any other tier', async () => {
    const { send, bodies } = recorder();
    const collection = startSignalCollection({
      tiers: { integrity: false, recognition: false, location: true },
      send,
      platform: 'web',
    });
    collection.location(LOCATION);
    expect(bodies).toEqual([]);
    collection.screen('government_id');
    await collection.flush();
    expect(bodies.map((body) => [body.screen, body.location?.outcome])).toEqual([
      ['government_id', 'fix'],
    ]);
    collection.stop();
  });

  it('sends no location body without the location tier, or after stop', async () => {
    const { send, bodies } = recorder();
    const off = startSignalCollection({
      tiers: { integrity: false, recognition: false },
      send,
      platform: 'web',
    });
    off.screen('government_id');
    off.location(LOCATION);
    await off.flush();
    const stopped = startSignalCollection({
      tiers: { integrity: false, recognition: false, location: true },
      send,
      platform: 'web',
    });
    stopped.screen('government_id');
    stopped.stop();
    stopped.location(LOCATION);
    await stopped.flush();
    expect(bodies).toEqual([]);
  });

  it('swallows a failed location send', async () => {
    const { send } = recorder(true);
    const collection = startSignalCollection({
      tiers: { integrity: false, recognition: false, location: true },
      send,
      platform: 'web',
    });
    collection.screen('government_id');
    collection.location(LOCATION);
    await expect(collection.flush()).resolves.toBeUndefined();
    collection.stop();
  });
});
