/**
 * Workflow 12L (web signal parity): the "Share your location" screen. It explains why, shows
 * `notice.location`, asks from the tap (with the iOS motion permission in the same gesture), shows
 * the live states (waiting for permission, locating with accuracy, located or not available with a
 * retry), and never blocks the inquiry: "Continue without location" is always there.
 */
import type { FlowLocationSignals } from '@openverify/contracts';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { LocationProgress, LocationRequestOptions } from '../signals/location';
import { renderWithFlow } from '../test-utils';
import { LocationStep } from './location-step';

const FIX: FlowLocationSignals = {
  outcome: 'fix',
  readings: [
    {
      latitude: 1,
      longitude: 2,
      'accuracy-meters': 14.6,
      'altitude-present': false,
      'age-seconds': 0,
      source: 'high-accuracy',
    },
  ],
  'prompt-seconds': 2,
};

function controlledRequest() {
  let progress: (step: LocationProgress) => void = () => undefined;
  let settle: (result: FlowLocationSignals) => void = () => undefined;
  const cancel = vi.fn();
  const requestLocation = vi.fn((options: LocationRequestOptions) => {
    progress = options.onProgress ?? progress;
    return {
      result: new Promise<FlowLocationSignals>((resolve) => {
        settle = resolve;
      }),
      cancel,
    };
  });
  return {
    requestLocation,
    cancel,
    progress: (step: LocationProgress) => {
      act(() => {
        progress(step);
      });
    },
    settle: async (result: FlowLocationSignals) => {
      await act(async () => {
        settle(result);
        await Promise.resolve();
      });
    },
  };
}

function renderStep(language: 'en' | 'ar' = 'en') {
  const request = controlledRequest();
  const requestMotionPermission = vi.fn(() => Promise.resolve('granted' as const));
  const onDone = vi.fn();
  const onMotionPermission = vi.fn();
  renderWithFlow(<LocationStep onDone={onDone} onMotionPermission={onMotionPermission} />, {
    language,
    environment: { requestLocation: request.requestLocation, requestMotionPermission },
  });
  return { request, requestMotionPermission, onDone, onMotionPermission };
}

describe('LocationStep (12L)', () => {
  it('explains the comparison, shows the location notice, and offers both actions', () => {
    renderStep();
    expect(screen.getByRole('heading', { level: 1, name: 'Share your location' })).toBeVisible();
    expect(
      screen.getByText(/compare your device’s location with the location of your network/),
    ).toBeVisible();
    expect(
      screen.getByText(/this page asks your browser for this device's location once/),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Share location' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continue without location' })).toBeEnabled();
  });

  it('asks for motion and location from the same tap, then shows each live state up to located', async () => {
    const { request, requestMotionPermission, onDone, onMotionPermission } = renderStep();
    await userEvent.click(screen.getByRole('button', { name: 'Share location' }));
    expect(requestMotionPermission).toHaveBeenCalledTimes(1);
    expect(request.requestLocation).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(onMotionPermission).toHaveBeenCalledWith('granted');
    });

    request.progress({ phase: 'waiting-permission' });
    expect(screen.getByRole('status')).toHaveTextContent('Waiting for your permission');
    expect(screen.getByRole('button', { name: 'Share location' })).toBeDisabled();

    request.progress({ phase: 'locating', accuracyMeters: null });
    expect(screen.getByRole('status')).toHaveTextContent('Finding your location…');
    request.progress({ phase: 'locating', accuracyMeters: 48.2 });
    expect(screen.getByRole('status')).toHaveTextContent('±48 m');

    await request.settle(FIX);
    expect(screen.getByRole('status')).toHaveTextContent('Location shared, accurate to ±15 m.');
    expect(screen.queryByRole('button', { name: 'Continue without location' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onDone).toHaveBeenCalledWith(FIX);
  });

  it('says why a request failed, retries, and lets the person go on without a location', async () => {
    const { request, onDone } = renderStep();
    await userEvent.click(screen.getByRole('button', { name: 'Share location' }));
    const denied: FlowLocationSignals = { outcome: 'denied', readings: [], 'prompt-seconds': 1 };
    await request.settle(denied);
    expect(screen.getByRole('alert')).toHaveTextContent('Location access was not allowed');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(request.requestLocation).toHaveBeenCalledTimes(2);
    const timeout: FlowLocationSignals = {
      outcome: 'timeout',
      readings: [],
      'prompt-seconds': null,
    };
    await request.settle(timeout);
    expect(screen.getByRole('alert')).toHaveTextContent('took too long');

    await userEvent.click(screen.getByRole('button', { name: 'Continue without location' }));
    expect(onDone).toHaveBeenCalledWith(timeout);
  });

  it('offers no retry where the browser cannot share a location', async () => {
    const { request } = renderStep();
    await userEvent.click(screen.getByRole('button', { name: 'Share location' }));
    await request.settle({ outcome: 'unsupported', readings: [], 'prompt-seconds': null });
    expect(screen.getByRole('alert')).toHaveTextContent('cannot share a location');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('never blocks: skipping before or during a request sends no result and stops the request', async () => {
    const first = renderStep();
    await userEvent.click(screen.getByRole('button', { name: 'Continue without location' }));
    expect(first.onDone).toHaveBeenCalledWith(null);
    expect(first.request.requestLocation).not.toHaveBeenCalled();
  });

  it('stops a running request when the person skips', async () => {
    const { request, onDone } = renderStep();
    await userEvent.click(screen.getByRole('button', { name: 'Share location' }));
    request.progress({ phase: 'waiting-permission' });
    await userEvent.click(screen.getByRole('button', { name: 'Continue without location' }));
    expect(request.cancel).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(null);
  });

  it('is translated and isolates the accuracy in Arabic (right to left)', async () => {
    const { request } = renderStep('ar');
    const share = screen.getAllByRole('button').at(-1);
    if (share === undefined) {
      throw new Error('the screen has no button');
    }
    expect(share.textContent).not.toBe('Share location');
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe('Share your location');
    await userEvent.click(share);
    await request.settle(FIX);
    const status = screen.getByRole('status');
    expect(status.querySelector('bdi')?.textContent).toMatch(/±/);
    expect(status.textContent).not.toContain('Location shared');
  });
});
