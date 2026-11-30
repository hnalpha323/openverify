/**
 * Web signal parity (12L): the reviewer case view's Location module carries each session's
 * device location block beside its network facts, as the inquiry's session card does.
 */
import type { CaseLayoutModule } from '@openverify/core';
import type { InquirySessionResource } from '@openverify/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ActionResult, ActionState } from '../../../lib/action-state';
import { network, phase7Session } from '../../../testing/signals-fixtures';
import { CaseModules } from './case-modules';

type Action = (state: ActionState, formData: FormData) => Promise<ActionResult>;

const GPS = { 'gps-latitude': -30.123456, 'gps-longitude': -140.654321, 'gps-precision': 17 };

/** A session with `gps` members, parsed by the contract schema (as the API client does). */
const withGps = (gps: Partial<InquirySessionResource['attributes']>): InquirySessionResource =>
  phase7Session(gps);

function renderLocation(session: InquirySessionResource, piiView = true) {
  render(
    <CaseModules
      caseId="case_01JB0000000000000000000001"
      data={{
        inquiry: null,
        listMatches: undefined,
        graph: undefined,
        sessions: { kind: 'ready', data: { sessions: [session], included: [network()] } },
        transaction: undefined,
      }}
      modules={new Set<CaseLayoutModule>(['location'])}
      piiView={piiView}
      listsRead={false}
      listsWrite={false}
      dismissListMatch={vi.fn<Action>()}
    />,
  );
}

const section = () => screen.getByRole('region', { name: 'Location' });

describe('the case view Location module (12L)', () => {
  it("shows a session's device location beside its network facts", () => {
    renderLocation(withGps(GPS));

    const block = within(section()).getByRole('group', { name: 'Device location' });
    expect(block).toHaveTextContent('-30.12346');
    expect(block).toHaveTextContent('±17 m');
    expect(within(section()).getByRole('group', { name: 'Network' })).toBeVisible();
  });

  it('hides the coordinates without pii:view', () => {
    renderLocation(
      withGps({ 'gps-latitude': null, 'gps-longitude': null, 'gps-precision': 17 }),
      false,
    );

    const block = within(section()).getByRole('group', { name: 'Device location' });
    expect(block).toHaveTextContent('Hidden');
    expect(block).toHaveTextContent('±17 m');
  });

  it('shows no device location block for a session without one', () => {
    renderLocation(phase7Session());

    expect(within(section()).queryByRole('group', { name: 'Device location' })).toBeNull();
  });
});
