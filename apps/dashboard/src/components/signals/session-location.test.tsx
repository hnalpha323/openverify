/**
 * Web signal parity (12L): a session's device location (`gps-latitude`, `gps-longitude`,
 * `gps-precision`) as a compact coordinate block. The sessions go through the contract schema, as
 * the console's API client parses them, so a point the API serves must parse.
 */
import type { InquirySessionResource } from '@openverify/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ActionResult } from '../../lib/action-state';
import { SIGNAL_IDS as IDS, device, network, phase7Session } from '../../testing/signals-fixtures';
import { InquirySessions } from '../lifecycle/inquiry-sessions';
import { ToastProvider } from '../toasts';
import { SessionLocation, hasDeviceLocation } from './session-parts';

/** A fictional open-ocean point, as `POINT` in the fixtures. */
const GPS = { 'gps-latitude': -30.123456, 'gps-longitude': -140.654321, 'gps-precision': 17 };

/** A session with `gps` members, parsed by the contract schema (as the API client does). */
const withGps = (gps: Partial<InquirySessionResource['attributes']>): InquirySessionResource =>
  phase7Session(gps);

const group = () => screen.getByRole('group', { name: 'Device location' });
const value = (term: string) =>
  within(group()).getByText(term, { selector: 'dt' }).nextElementSibling as HTMLElement;

describe('SessionLocation (12L)', () => {
  it('shows the device-reported coordinates and their precision', () => {
    render(<SessionLocation session={withGps(GPS)} masked={false} />);

    expect(value('Latitude')).toHaveTextContent('-30.12346');
    expect(value('Longitude')).toHaveTextContent('-140.65432');
    expect(value('Precision')).toHaveTextContent('±17 m');
    expect(group()).toHaveTextContent(/reported by the device/i);
  });

  it('hides the coordinates without pii:view and still shows the precision, which is not PII', () => {
    render(
      <SessionLocation
        session={withGps({ 'gps-latitude': null, 'gps-longitude': null, 'gps-precision': 17 })}
        masked
      />,
    );

    expect(value('Latitude')).toHaveTextContent('Hidden');
    expect(value('Longitude')).toHaveTextContent('Hidden');
    expect(value('Precision')).toHaveTextContent('±17 m');
  });

  it('says the precision is unknown rather than inventing one', () => {
    render(<SessionLocation session={withGps({ ...GPS, 'gps-precision': null })} masked={false} />);

    expect(value('Precision')).toHaveTextContent('Unknown');
  });

  it('knows whether a session carries a device location', () => {
    expect(hasDeviceLocation(phase7Session())).toBe(false);
    expect(hasDeviceLocation(withGps(GPS))).toBe(true);
    expect(hasDeviceLocation(withGps({ 'gps-precision': 40 }))).toBe(true);
  });
});

describe('the session card (12L)', () => {
  const done = () => Promise.resolve({ ok: true, data: undefined } as ActionResult);
  const renderCard = (session: InquirySessionResource) => {
    render(
      <ToastProvider>
        <InquirySessions
          inquiryId={IDS.inquiry}
          sessions={[session]}
          included={[device(), network()]}
          masked={false}
          canExpire={false}
          expire={vi.fn(done)}
          expireAll={vi.fn(() => Promise.resolve({ ok: true as const, data: { expiredCount: 0 } }))}
        />
      </ToastProvider>,
    );
  };

  it('shows the device location block when the session has one', () => {
    renderCard(withGps(GPS));

    expect(group()).toHaveTextContent('±17 m');
  });

  it('shows no device location block for a session without one', () => {
    renderCard(phase7Session());

    expect(screen.queryByRole('group', { name: 'Device location' })).toBeNull();
  });
});
