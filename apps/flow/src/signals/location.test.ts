/**
 * Workflow 12L (web signal parity): the location collector. Each case is a bug the real-device
 * test (Chrome on Android) found: the fix timeout must start only after permission is granted, a
 * high-accuracy watch that yields nothing falls back to one coarse reading, and errors map onto the
 * contract's outcomes. Readings take the contract's shape (`age-seconds` = received − timestamp).
 */
import { flowLocationSignalsSchema } from '@openverify/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOCATION_TIMINGS,
  requestLocation,
  type GeolocationLike,
  type LocationProgress,
  type PermissionStatusLike,
} from './location';

const START = 1_800_000_000_000;

interface Watch {
  readonly success: PositionCallback;
  readonly error: PositionErrorCallback | null | undefined;
  readonly options: PositionOptions | undefined;
}

function fakeGeolocation() {
  const watches: Watch[] = [];
  const singles: Watch[] = [];
  const cleared: number[] = [];
  const geolocation: GeolocationLike = {
    watchPosition: vi.fn(
      (
        success: PositionCallback,
        error?: PositionErrorCallback | null,
        options?: PositionOptions,
      ) => {
        watches.push({ success, error, options });
        return watches.length;
      },
    ),
    clearWatch: vi.fn((id: number) => {
      cleared.push(id);
    }),
    getCurrentPosition: vi.fn(
      (
        success: PositionCallback,
        error?: PositionErrorCallback | null,
        options?: PositionOptions,
      ) => {
        singles.push({ success, error, options });
      },
    ),
  };
  return { geolocation, watches, singles, cleared };
}

function position(
  accuracy: number,
  { ageMs = 0, altitude = null as number | null } = {},
): GeolocationPosition {
  return {
    timestamp: Date.now() - ageMs,
    coords: {
      latitude: 48.8566,
      longitude: 2.3522,
      accuracy,
      altitude,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
  } as unknown as GeolocationPosition;
}

function positionError(code: 1 | 2 | 3): GeolocationPositionError {
  return { code, message: 'synthetic' } as unknown as GeolocationPositionError;
}

function fakePermission(state: PermissionState) {
  const listeners: (() => void)[] = [];
  const status: PermissionStatusLike = {
    state,
    addEventListener: (_type: 'change', listener: () => void) => {
      listeners.push(listener);
    },
    removeEventListener: vi.fn(),
  };
  return {
    permissions: { query: vi.fn(() => Promise.resolve(status)) },
    change(next: PermissionState) {
      (status as { state: PermissionState }).state = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ now: START });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('requestLocation: unsupported (12L)', () => {
  it('answers unsupported without a Geolocation API, or on an insecure page', async () => {
    const none = requestLocation({ environment: { geolocation: null } });
    await expect(none.result).resolves.toEqual({
      outcome: 'unsupported',
      readings: [],
      'prompt-seconds': null,
    });
    const { geolocation } = fakeGeolocation();
    const insecure = requestLocation({ environment: { geolocation, secure: false } });
    await expect(insecure.result).resolves.toMatchObject({ outcome: 'unsupported' });
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });
});

describe('requestLocation: already granted', () => {
  it('watches with high accuracy and answers a fix after three readings, in the contract’s shape', async () => {
    const { geolocation, watches, cleared } = fakeGeolocation();
    const progress: LocationProgress[] = [];
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
      onProgress: (step) => progress.push(step),
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(watches[0]?.options).toMatchObject({ enableHighAccuracy: true, maximumAge: 0 });

    watches[0]?.success(position(40, { ageMs: 1500, altitude: 35 }));
    watches[0]?.success(position(18));
    watches[0]?.success(position(12.345));
    const result = await request.result;

    expect(flowLocationSignalsSchema.parse(result)).toEqual(result);
    expect(result.outcome).toBe('fix');
    expect(result['prompt-seconds']).toBeNull();
    expect(result.readings).toHaveLength(LOCATION_TIMINGS.maxReadings);
    expect(result.readings[0]).toEqual({
      latitude: 48.8566,
      longitude: 2.3522,
      'accuracy-meters': 40,
      'altitude-present': true,
      'age-seconds': 1.5,
      source: 'high-accuracy',
    });
    expect(result.readings[2]).toMatchObject({
      'accuracy-meters': 12.3,
      'altitude-present': false,
    });
    expect(cleared).toEqual([1]);
    expect(progress).toEqual([
      { phase: 'locating', accuracyMeters: null },
      { phase: 'locating', accuracyMeters: 40 },
      { phase: 'locating', accuracyMeters: 18 },
      { phase: 'locating', accuracyMeters: 12.3 },
    ]);
  });

  it('answers a fix with the readings it has when the 15 s fix timeout ends', async () => {
    const { geolocation, watches } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
    });
    await vi.advanceTimersByTimeAsync(0);
    watches[0]?.success(position(900));
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs);
    await expect(request.result).resolves.toMatchObject({ outcome: 'fix', readings: [{}] });
  });
});

describe('requestLocation: the permission prompt (real-device bug: the timer ran during the prompt)', () => {
  it('starts the 15 s fix timer only on grant, and records how long the prompt was open', async () => {
    const { geolocation, watches, singles } = fakeGeolocation();
    const permission = fakePermission('prompt');
    const progress: LocationProgress[] = [];
    const request = requestLocation({
      environment: { geolocation, permissions: permission.permissions },
      onProgress: (step) => progress.push(step),
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(progress).toEqual([{ phase: 'waiting-permission' }]);

    // The person reads the prompt for 40 s: longer than the fix timeout, and nothing gives up.
    await vi.advanceTimersByTimeAsync(40_000);
    expect(singles).toHaveLength(0);
    permission.change('granted');
    expect(progress.at(-1)).toEqual({ phase: 'locating', accuracyMeters: null });
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs - 1);
    expect(singles).toHaveLength(0);
    watches[0]?.success(position(25));
    await vi.advanceTimersByTimeAsync(1);

    const result = await request.result;
    expect(result.outcome).toBe('fix');
    expect(result['prompt-seconds']).toBe(40);
  });

  it('takes the first position as the grant where no change event fires', async () => {
    const { geolocation, watches } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('prompt').permissions },
    });
    await vi.advanceTimersByTimeAsync(7_000);
    watches[0]?.success(position(30));
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs);
    await expect(request.result).resolves.toMatchObject({ outcome: 'fix', 'prompt-seconds': 7 });
  });

  it('gives up with timeout when the prompt stays open for 90 s', async () => {
    const { geolocation, cleared } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('prompt').permissions },
    });
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.promptCapMs);
    await expect(request.result).resolves.toEqual({
      outcome: 'timeout',
      readings: [],
      'prompt-seconds': 90,
    });
    expect(cleared).toEqual([1]);
  });

  it('answers denied when the person refuses (error code 1), with the prompt’s time', async () => {
    const { geolocation, watches } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('prompt').permissions },
    });
    await vi.advanceTimersByTimeAsync(3_000);
    watches[0]?.error?.(positionError(1));
    await expect(request.result).resolves.toEqual({
      outcome: 'denied',
      readings: [],
      'prompt-seconds': 3,
    });
  });

  it('works without the Permissions API: it waits up to the prompt cap for a first position', async () => {
    const { geolocation, watches } = fakeGeolocation();
    const request = requestLocation({ environment: { geolocation, permissions: null } });
    await vi.advanceTimersByTimeAsync(30_000);
    watches[0]?.success(position(15));
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs);
    await expect(request.result).resolves.toMatchObject({ outcome: 'fix', 'prompt-seconds': null });
  });

  it('answers denied at once when the permission is already denied', async () => {
    const { geolocation } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('denied').permissions },
    });
    await expect(request.result).resolves.toMatchObject({
      outcome: 'denied',
      'prompt-seconds': null,
    });
  });
});

describe('requestLocation: the coarse fallback (real-device bug: high accuracy found nothing indoors)', () => {
  it('asks once for a coarse position when the watch yields nothing, and marks it coarse-fallback', async () => {
    const { geolocation, singles } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
    });
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs);
    expect(singles).toHaveLength(1);
    expect(singles[0]?.options).toEqual({
      enableHighAccuracy: false,
      maximumAge: 600_000,
      timeout: 8_000,
    });
    singles[0]?.success(position(1200, { ageMs: 120_000 }));
    const result = await request.result;
    expect(result).toMatchObject({ outcome: 'fix' });
    expect(result.readings).toEqual([
      expect.objectContaining({
        source: 'coarse-fallback',
        'age-seconds': 120,
        'accuracy-meters': 1200,
      }),
    ]);
  });

  it('falls back on a watch error 2 or 3 as well, and maps the fallback’s own errors', async () => {
    for (const [watchCode, fallbackCode, outcome] of [
      [2, 2, 'unavailable'],
      [3, 3, 'timeout'],
      [2, 1, 'denied'],
    ] as const) {
      const { geolocation, watches, singles } = fakeGeolocation();
      const request = requestLocation({
        environment: { geolocation, permissions: fakePermission('granted').permissions },
      });
      await vi.advanceTimersByTimeAsync(0);
      watches[0]?.error?.(positionError(watchCode));
      expect(singles).toHaveLength(1);
      singles[0]?.error?.(positionError(fallbackCode));
      await expect(request.result).resolves.toMatchObject({ outcome, readings: [] });
    }
  });

  it('answers timeout when the fallback never calls back', async () => {
    const { geolocation } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
    });
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.fixMs + LOCATION_TIMINGS.fallbackGuardMs);
    await expect(request.result).resolves.toMatchObject({ outcome: 'timeout' });
  });

  it('keeps the readings it has when an error comes after them', async () => {
    const { geolocation, watches } = fakeGeolocation();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
    });
    await vi.advanceTimersByTimeAsync(0);
    watches[0]?.success(position(50));
    watches[0]?.error?.(positionError(2));
    await expect(request.result).resolves.toMatchObject({ outcome: 'fix', readings: [{}] });
  });
});

describe('requestLocation: cancel', () => {
  it('stops the watch and every timer, and answers nothing more', async () => {
    const { geolocation, watches, cleared } = fakeGeolocation();
    const settled = vi.fn();
    const request = requestLocation({
      environment: { geolocation, permissions: fakePermission('granted').permissions },
    });
    void request.result.then(settled);
    await vi.advanceTimersByTimeAsync(0);
    request.cancel();
    watches[0]?.success(position(10));
    await vi.advanceTimersByTimeAsync(LOCATION_TIMINGS.promptCapMs);
    expect(settled).not.toHaveBeenCalled();
    expect(cleared).toEqual([1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('survives a throwing Permissions API and a watch that throws', async () => {
    const throwing: GeolocationLike = {
      watchPosition: () => {
        throw new Error('blocked by policy');
      },
      clearWatch: vi.fn(),
      getCurrentPosition: vi.fn(),
    };
    const request = requestLocation({
      environment: {
        geolocation: throwing,
        permissions: { query: () => Promise.reject(new Error('unsupported name')) },
      },
    });
    await expect(request.result).resolves.toMatchObject({ outcome: 'unsupported' });
  });
});
