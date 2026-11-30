/**
 * Web signal parity (Workflow 12L; ADR 0006 amendment): the device-location tier and the motion and
 * clock members of `POST /api/v1/flow/signals`.
 *
 * - `GET /flow/session` reports `signals.location: true` only when the pinned version's resolved
 *   `signal-config` sets `collect-location: true` and the session consented; otherwise the member is
 *   left out (absent means off).
 * - `POST /flow/signals` keeps `location` only under that tier (dropped silently otherwise, like
 *   `recognition`), sealed with the other components; `motion` under session integrity; and the
 *   body's `client-epoch-ms` beside the server's receive time.
 *
 * Every body and coordinate is synthetic (open ocean, C111.1).
 */
import { defaultInquiryTemplateAttributes, type FlowSignals } from '@openverify/contracts';
import type { Permission } from '@openverify/core';
import { openSessionSignalBodies } from '@openverify/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createInquiryTestApi,
  type InquiryTestApi,
} from '../../services/inquiries.test-support.js';
import {
  bearer,
  createInquiry,
  createTemplate,
  expectStatus,
  resumeInquiry,
} from '../../test-support/harness.js';

let api: InquiryTestApi;

beforeAll(async () => {
  api = await createInquiryTestApi();
});

afterAll(async () => {
  await api.close();
});

const KEYS = ['consent.processing', 'notice.session-integrity'];

function template(textKeys: string[]) {
  const attributes = defaultInquiryTemplateAttributes();
  attributes.flow.steps = attributes.flow.steps.map((step) =>
    step.type === 'consent' ? { ...step, textKeys } : step,
  );
  return attributes;
}

/** A session on a fresh template whose pinned version's stored signal-config is `signalConfig`. */
async function openSession(signalConfig: Record<string, unknown>, textKeys = KEYS) {
  const templateId = await createTemplate(api, api.token, template(textKeys));
  const inquiryId = await createInquiry(api, { token: api.token, templateId });
  await api.database.db.execute(sql`
    update inquiry_template_versions set signal_config = ${JSON.stringify(signalConfig)}::jsonb
     where id = (select inquiry_template_version_id from inquiries where id = ${inquiryId})`);
  const sessionToken = await resumeInquiry(api, inquiryId, api.token);
  await flowSession(sessionToken);
  const sessions = expectStatus(
    await api.app.inject({
      method: 'GET',
      url: `/api/v1/inquiry-sessions?filter[inquiry-id]=${inquiryId}`,
      headers: bearer(api.token),
    }),
    200,
  ) as unknown as { data: { id: string }[] };
  return { sessionToken, sessionId: sessions.data[0]?.id ?? '' };
}

async function flowSession(sessionToken: string) {
  const document = expectStatus(
    await api.app.inject({
      method: 'GET',
      url: '/api/v1/flow/session',
      headers: bearer(sessionToken),
    }),
    200,
  ) as unknown as { signals: Record<string, unknown> | null };
  return document.signals;
}

async function consent(sessionToken: string, textKeys = KEYS) {
  expectStatus(
    await api.app.inject({
      method: 'POST',
      url: '/api/v1/flow/consent',
      headers: bearer(sessionToken),
      payload: { accepted: true, 'text-keys': textKeys, locale: 'en' },
    }),
    201,
  );
}

const LOCATION = {
  outcome: 'fix',
  readings: [
    {
      latitude: -30.5,
      longitude: -140.25,
      'accuracy-meters': 12.5,
      'altitude-present': true,
      'age-seconds': 0.4,
      source: 'high-accuracy',
    },
  ],
  'prompt-seconds': 2.5,
} satisfies FlowSignals['location'];

const MOTION = {
  verdict: 'handheld',
  'motion-sample-count': 60,
  'orientation-sample-count': 60,
  'acceleration-noise': 'normal',
  'rotation-noise': 'low',
  'gravity-present': true,
} satisfies FlowSignals['motion'];

const body = (sequence: number, extra: Partial<FlowSignals> = {}): FlowSignals => ({
  platform: 'web',
  'collector-version': 1,
  screen: 'consent',
  sequence,
  ...extra,
});

const post = (sessionToken: string, payload: FlowSignals) =>
  api.app.inject({
    method: 'POST',
    url: '/api/v1/flow/signals',
    headers: bearer(sessionToken),
    payload: payload as unknown as Record<string, unknown>,
  });

describe('GET /flow/session: the device-location tier (12L)', () => {
  it('reports location: true after consent when the version opts in', async () => {
    const opened = await openSession({ 'collect-location': true });
    expect(await flowSession(opened.sessionToken)).toBeNull();
    await consent(opened.sessionToken);
    expect(await flowSession(opened.sessionToken)).toEqual({
      integrity: true,
      recognition: false,
      location: true,
      'next-sequence': 0,
    });
  });

  it('leaves location out when the version does not opt in', async () => {
    const opened = await openSession({});
    await consent(opened.sessionToken);
    expect(await flowSession(opened.sessionToken)).toEqual({
      integrity: true,
      recognition: false,
      'next-sequence': 0,
    });
  });

  it('opts in without session integrity, and then accepts a location-only body', async () => {
    const opened = await openSession({ 'collect-location': true }, ['consent.processing']);
    await consent(opened.sessionToken, ['consent.processing']);
    expect(await flowSession(opened.sessionToken)).toMatchObject({
      integrity: false,
      location: true,
    });
    expectStatus(await post(opened.sessionToken, body(0, { location: LOCATION })), 202);
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    expect(stored?.components).toEqual({ location: LOCATION, 'address-changed': false });
  });
});

describe('POST /flow/signals: location, motion and the client clock (12L)', () => {
  it('keeps location under its tier, motion and the clock under integrity, sealed', async () => {
    const opened = await openSession({ 'collect-location': true });
    await consent(opened.sessionToken);
    expectStatus(
      await post(
        opened.sessionToken,
        body(0, { location: LOCATION, motion: MOTION, 'client-epoch-ms': 1_700_000_000_000 }),
      ),
      202,
    );
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    const components = stored?.components as Record<string, unknown>;
    expect(components.location).toEqual(LOCATION);
    expect(components.motion).toEqual(MOTION);
    const clock = components.clock as { 'client-epoch-ms': number; 'received-at-ms': number };
    expect(clock['client-epoch-ms']).toBe(1_700_000_000_000);
    // The API's clock (fixed in tests) stamps the receive time, never the client's.
    expect(Number.isSafeInteger(clock['received-at-ms'])).toBe(true);
    expect(clock['received-at-ms']).not.toBe(1_700_000_000_000);
  });

  it('drops location silently without the tier, keeping the rest', async () => {
    const opened = await openSession({});
    await consent(opened.sessionToken);
    expectStatus(
      await post(opened.sessionToken, body(0, { location: LOCATION, motion: MOTION })),
      202,
    );
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    expect(stored?.components).toEqual({ motion: MOTION, 'address-changed': false });
  });

  it('drops motion and the clock without session integrity', async () => {
    const opened = await openSession({ 'collect-location': true }, ['consent.processing']);
    await consent(opened.sessionToken, ['consent.processing']);
    expectStatus(
      await post(
        opened.sessionToken,
        body(0, { motion: MOTION, 'client-epoch-ms': 1_700_000_000_000 }),
      ),
      202,
    );
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    expect(stored?.components).toEqual({ 'address-changed': false });
  });

  it('still refuses every body before consent', async () => {
    const opened = await openSession({ 'collect-location': true });
    const response = await post(opened.sessionToken, body(0, { location: LOCATION }));
    expect(response.statusCode).toBe(409);
  });
});

describe('POST /flow/signals: the environment member, X-Requested-With and the address (12L wave 2)', () => {
  const ENVIRONMENT = {
    'software-renderer': true,
    'mobile-without-touch': false,
    'shortcut-count': 2,
    'virtual-camera-suspected': null,
    'camera-capture': 'none',
  } satisfies FlowSignals['environment'];

  it('keeps the environment under integrity, with X-Requested-With and an unchanged address', async () => {
    const opened = await openSession({});
    await consent(opened.sessionToken);
    expectStatus(
      await api.app.inject({
        method: 'POST',
        url: '/api/v1/flow/signals',
        headers: { ...bearer(opened.sessionToken), 'x-requested-with': 'com.example.host' },
        payload: body(0, { environment: ENVIRONMENT }) as unknown as Record<string, unknown>,
      }),
      202,
    );
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    const components = stored?.components as Record<string, unknown>;
    expect(components.environment).toEqual(ENVIRONMENT);
    expect(components['address-changed']).toBe(false);
  });

  it('records that a body came from another address, never the address itself', async () => {
    const opened = await openSession({});
    await consent(opened.sessionToken);
    expectStatus(
      await api.app.inject({
        method: 'POST',
        url: '/api/v1/flow/signals',
        headers: bearer(opened.sessionToken),
        remoteAddress: '198.51.100.7',
        payload: body(0) as unknown as Record<string, unknown>,
      }),
      202,
    );
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    expect(stored?.components).toEqual({ 'address-changed': true });
    expect(JSON.stringify(stored?.components)).not.toContain('198.51.100.7');
  });

  it('drops the environment without session integrity', async () => {
    const opened = await openSession({ 'collect-location': true }, ['consent.processing']);
    await consent(opened.sessionToken, ['consent.processing']);
    expectStatus(await post(opened.sessionToken, body(0, { environment: ENVIRONMENT })), 202);
    const [stored] = await openSessionSignalBodies(
      api.database.db,
      api.environmentId,
      opened.sessionId,
    );
    expect(stored?.components).toEqual({ 'address-changed': false });
  });
});

describe('GET /inquiry-sessions: the device location the flow recorded (12L)', () => {
  const reading = (latitude: number, longitude: number, accuracy: number) => ({
    latitude,
    longitude,
    'accuracy-meters': accuracy,
    'altitude-present': true,
    'age-seconds': 0.4,
    source: 'high-accuracy' as const,
  });

  const read = async (sessionId: string, permissions: readonly Permission[]) => {
    const token = api.newUserToken(api.environmentId, { permissions });
    const single = expectStatus(
      await api.app.inject({
        method: 'GET',
        url: `/api/v1/inquiry-sessions/${sessionId}`,
        headers: bearer(token),
      }),
      200,
    ) as unknown as { data: { attributes: Record<string, unknown> } };
    return single.data.attributes;
  };

  const gps = (attributes: Record<string, unknown>) => ({
    'gps-latitude': attributes['gps-latitude'],
    'gps-longitude': attributes['gps-longitude'],
    'gps-precision': attributes['gps-precision'],
    'gps-country-code': attributes['gps-country-code'],
  });

  it("serves the best reading's point, and its radius rounded up to whole metres", async () => {
    const opened = await openSession({ 'collect-location': true });
    await consent(opened.sessionToken);
    expectStatus(await post(opened.sessionToken, body(0, { location: LOCATION })), 202);
    expectStatus(
      await post(
        opened.sessionToken,
        body(1, {
          location: {
            outcome: 'fix',
            readings: [reading(-30.75, -140.5, 40), reading(-30.625, -140.375, 8.2)],
            'prompt-seconds': null,
          },
        }),
      ),
      202,
    );

    const attributes = await read(opened.sessionId, ['inquiry-sessions:read', 'pii:view']);
    expect(gps(attributes)).toEqual({
      'gps-latitude': -30.625,
      'gps-longitude': -140.375,
      'gps-precision': 9,
      'gps-country-code': null,
    });
  });

  it('hides the coordinates without pii:view and still serves the precision', async () => {
    const opened = await openSession({ 'collect-location': true });
    await consent(opened.sessionToken);
    expectStatus(await post(opened.sessionToken, body(0, { location: LOCATION })), 202);

    expect(gps(await read(opened.sessionId, ['inquiry-sessions:read']))).toEqual({
      'gps-latitude': null,
      'gps-longitude': null,
      'gps-precision': 13,
      'gps-country-code': null,
    });
  });

  it('serves the point on the list too', async () => {
    const opened = await openSession({ 'collect-location': true });
    await consent(opened.sessionToken);
    expectStatus(await post(opened.sessionToken, body(0, { location: LOCATION })), 202);
    const token = api.newUserToken(api.environmentId, {
      permissions: ['inquiry-sessions:read', 'pii:view'],
    });
    const list = expectStatus(
      await api.app.inject({
        method: 'GET',
        url: '/api/v1/inquiry-sessions?page[size]=100',
        headers: bearer(token),
      }),
      200,
    ) as unknown as { data: { id: string; attributes: Record<string, unknown> }[] };
    const listed = list.data.find((session) => session.id === opened.sessionId);
    expect(listed?.attributes['gps-latitude']).toBe(-30.5);
    expect(listed?.attributes['gps-precision']).toBe(13);
  });

  it('serves null without a fix: a refused prompt, or no location member at all', async () => {
    const denied = await openSession({ 'collect-location': true });
    await consent(denied.sessionToken);
    expectStatus(
      await post(
        denied.sessionToken,
        body(0, { location: { outcome: 'denied', readings: [], 'prompt-seconds': 1 } }),
      ),
      202,
    );
    const none = await openSession({ 'collect-location': true });
    await consent(none.sessionToken);
    expectStatus(await post(none.sessionToken, body(0, { motion: MOTION })), 202);

    const empty = {
      'gps-latitude': null,
      'gps-longitude': null,
      'gps-precision': null,
      'gps-country-code': null,
    };
    const reader: Permission[] = ['inquiry-sessions:read', 'pii:view'];
    expect(gps(await read(denied.sessionId, reader))).toEqual(empty);
    expect(gps(await read(none.sessionId, reader))).toEqual(empty);
  });

  it('serves null when the template did not opt in, since the body was never kept', async () => {
    const opened = await openSession({});
    await consent(opened.sessionToken);
    expectStatus(await post(opened.sessionToken, body(0, { location: LOCATION })), 202);

    const attributes = await read(opened.sessionId, ['inquiry-sessions:read', 'pii:view']);
    expect(attributes['gps-latitude']).toBeNull();
    expect(attributes['gps-precision']).toBeNull();
  });
});
