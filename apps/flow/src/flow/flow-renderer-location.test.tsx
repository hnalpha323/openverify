/**
 * Workflow 12L (web signal parity): `FlowRenderer` shows the location screen after consent only
 * when the session reports `signals.location: true` (a template opt-in, default off), sends the
 * result once through the signal collection, and goes on to the inquiry's step either way.
 */
import type { FlowLocationSignals } from '@openverify/contracts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCamera } from '../testing/fake-camera';
import { FakeFlowApi } from '../testing/fake-flow-api';
import { INQUIRY_ID } from '../testing/flow-fixtures';
import { renderWithFlow } from '../test-utils';
import { FlowRenderer } from './flow-renderer';

const FIX: FlowLocationSignals = {
  outcome: 'fix',
  readings: [
    {
      latitude: 48.85,
      longitude: 2.35,
      'accuracy-meters': 9,
      'altitude-present': true,
      'age-seconds': 0,
      source: 'high-accuracy',
    },
  ],
  'prompt-seconds': 1.5,
};

beforeEach(() => {
  sessionStorage.clear();
});

function renderFlow(api: FakeFlowApi) {
  const camera = fakeCamera();
  const requestLocation = vi.fn(() => ({ result: Promise.resolve(FIX), cancel: vi.fn() }));
  const view = renderWithFlow(<FlowRenderer client={api.client} inquiryId={INQUIRY_ID} />, {
    environment: {
      ...camera.environment,
      requestLocation,
      requestMotionPermission: () => Promise.resolve('granted'),
    },
  });
  return { requestLocation, unmount: view.unmount };
}

async function giveConsent() {
  await userEvent.click(await screen.findByRole('checkbox', { name: /^I agree/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

describe('FlowRenderer: the location screen (12L)', () => {
  it('is not shown when the template does not opt in', async () => {
    const api = new FakeFlowApi();
    api.signalTiers = { integrity: true, recognition: false };
    renderFlow(api);
    await giveConsent();
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    expect(screen.queryByRole('heading', { name: 'Share your location' })).toBeNull();
  });

  it('shows after consent and goes on without a location; nothing is sent', async () => {
    const api = new FakeFlowApi();
    api.signalTiers = { integrity: false, recognition: false, location: true };
    const { requestLocation } = renderFlow(api);
    await giveConsent();
    await screen.findByRole('heading', { level: 1, name: 'Share your location' });
    await userEvent.click(screen.getByRole('button', { name: 'Continue without location' }));
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    expect(requestLocation).not.toHaveBeenCalled();
    expect(api.signalBodies.filter((body) => body.location !== undefined)).toEqual([]);
  });

  it('sends the location once, in its own body, and continues to the inquiry’s step', async () => {
    const api = new FakeFlowApi();
    api.signalTiers = { integrity: false, recognition: false, location: true };
    renderFlow(api);
    await giveConsent();
    await userEvent.click(await screen.findByRole('button', { name: 'Share location' }));
    await vi.waitFor(() => {
      expect(screen.getByText(/^Location shared/)).toHaveTextContent(
        'Location shared, accurate to ±9 m.',
      );
    });
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });

    await vi.waitFor(() => {
      expect(api.signalBodies.filter((body) => body.location !== undefined)).toHaveLength(1);
    });
    const [body] = api.signalBodies;
    expect(body).toMatchObject({ platform: 'web', screen: 'government_id', location: FIX });
    expect(body?.['client-epoch-ms']).toEqual(expect.any(Number));
  });

  it('does not ask again, nor send a second location body, after a reload of the same inquiry', async () => {
    const api = new FakeFlowApi();
    api.signalTiers = { integrity: false, recognition: false, location: true };
    const first = renderFlow(api);
    await giveConsent();
    await userEvent.click(await screen.findByRole('button', { name: 'Continue without location' }));
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    first.unmount();

    const second = renderFlow(api);
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    expect(screen.queryByRole('heading', { name: 'Share your location' })).toBeNull();
    expect(second.requestLocation).not.toHaveBeenCalled();
    expect(api.signalBodies.filter((body) => body.location !== undefined)).toEqual([]);
  });

  it('still asks when the tab cannot store the answer', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const api = new FakeFlowApi();
    api.signalTiers = { integrity: false, recognition: false, location: true };
    renderFlow(api);
    await giveConsent();
    await userEvent.click(await screen.findByRole('button', { name: 'Continue without location' }));
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    vi.restoreAllMocks();
  });
});
