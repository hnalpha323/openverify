/**
 * Web signal parity (12L): the Signals section shows the location, motion and clock signals with
 * their labels, units, what each measures, and an honest null. The documents are built here, not
 * through the contract's inquiry schema, because the registry entries land with the server half of
 * the slice.
 */
import type { SignalValue } from '@openverify/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InquirySignals } from './inquiry-signals';

const AT = '2026-11-29T10:00:00.000Z';
const heuristic = { tier: 'H', stage: 'beta', version: 1, reasons: [], 'computed-at': AT } as const;

function show(signals: readonly SignalValue[], details: Record<string, unknown>) {
  render(<InquirySignals signals={signals} details={{ 'computed-at': AT, ...details }} />);
}

const row = (label: string) => {
  const header = screen.getByRole('rowheader', { name: new RegExp(label) });
  const found = header.closest('tr');
  if (found === null) throw new Error(`No row for ${label}`);
  return found;
};

const VALUES: readonly SignalValue[] = [
  { name: 'inquiry/gps_precision_meters', value: 17 },
  { name: 'inquiry/gps_ip_distance_km', value: 5.9 },
  { name: 'inquiry/gps_mock_suspected', value: true },
  { name: 'inquiry/device_motion_plausible', value: true },
  { name: 'inquiry/clock_skew_seconds', value: 3.8 },
];
const DETAILS = Object.fromEntries(
  VALUES.map(({ name }) => [
    name,
    { ...heuristic, confidence: 0.5, thresholds: {}, 'null-reason': null },
  ]),
);

describe('the location, motion and clock signals (12L)', () => {
  it('shows each with its label, wire name and unit', () => {
    show(VALUES, DETAILS);

    expect(row('GPS precision')).toHaveTextContent('±17 m');
    expect(row('GPS precision')).toHaveTextContent('inquiry/gps_precision_meters');
    expect(row('GPS to IP distance')).toHaveTextContent('5.9 km');
    expect(row('Mock location suspected')).toHaveTextContent('Yes');
    expect(row('Device motion looks handheld')).toHaveTextContent(
      'Yes: the motion looks like a hand-held device',
    );
    expect(row('Clock skew')).toHaveTextContent('3.8 s');
  });

  it('says what each measures, as text the row header describes', () => {
    show(VALUES, DETAILS);

    const header = within(row('GPS precision')).getByRole('rowheader');
    expect(header).toHaveTextContent(/accuracy radius/i);
    expect(within(row('Clock skew')).getByRole('rowheader')).toHaveTextContent(/clock/i);
  });

  it('reads a null as not evaluated with its reason, never as a pass', () => {
    show([{ name: 'inquiry/gps_mock_suspected', value: null }], {
      'inquiry/gps_mock_suspected': {
        ...heuristic,
        confidence: null,
        thresholds: {},
        'null-reason': 'consent_not_given',
      },
    });

    const mock = row('Mock location suspected');
    expect(mock).toHaveTextContent(
      'Not evaluated: the end user did not consent to this collection',
    );
    expect(mock).not.toHaveTextContent(/pass|checked/i);
  });

  it('carries the DB-IP line beside a distance from an IP location', () => {
    show([{ name: 'inquiry/gps_ip_distance_km', value: 5.9 }], {
      'inquiry/gps_ip_distance_km': DETAILS['inquiry/gps_ip_distance_km'],
    });

    expect(screen.getByRole('link', { name: 'IP geolocation by DB-IP' })).toBeVisible();
  });

  it("words each session's own null reason, and names one it has no words for by its code", () => {
    show([{ name: 'inquiry/device_motion_plausible', value: null }], {
      'inquiry/device_motion_plausible': {
        ...heuristic,
        confidence: null,
        thresholds: {},
        'null-reason': 'sessions_not_evaluated',
        sessions: [
          { 'session-id': 'iqse_01JB0000000000000000000001', 'null-reason': 'device_resting' },
          { 'session-id': 'iqse_01JB0000000000000000000002', 'null-reason': 'gyro_unreadable' },
        ],
      },
    });

    const motion = row('Device motion looks handheld');
    expect(motion).toHaveTextContent(
      'session iqse_01JB0000000000000000000001: the device was lying still',
    );
    expect(motion).toHaveTextContent('session iqse_01JB0000000000000000000002: gyro unreadable');
    expect(motion).not.toHaveTextContent('undefined');
  });
});
