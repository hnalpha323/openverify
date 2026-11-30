/**
 * Workflow 12L (web signal parity): the device location a session serves as `gps-latitude`,
 * `gps-longitude` and `gps-precision` (C91.1), read from its stored signal bodies.
 *
 * `POST /flow/signals` keeps a body's `location` member only under the location tier (the
 * template's `collect-location` opt-in after consent), sealed with the other components
 * (`keptSignals`), so nothing here re-checks the tier: a session without the tier has no member to
 * read. A body whose components the retention pass (C91.7) or a redaction cleared reads as no
 * location, so the attributes go `null` with it.
 *
 * The point is the best reading over every fix the session sent, the smallest accuracy radius, as
 * `inquiry/gps_precision_meters` chooses it (`bestReading`); the precision is that radius rounded
 * up to whole metres, as the signal reports it. The coordinates are PII, masked by the caller
 * without `pii:view` (C91.6); they are never logged.
 */
import { bestReading, type LocationInput, type LocationReadingInput } from '@openverify/checks';
import { listSessionSignalBodies, type Db, type SessionSignalBody } from '@openverify/db';

/** A session's device-reported location, before masking. */
export interface SessionDeviceLocation {
  latitude: number;
  longitude: number;
  /** The best reading's accuracy radius in whole metres, rounded up. */
  precisionMeters: number;
}

/** The fix readings of one body's `location` member, or none. */
function fixReadings(body: Pick<SessionSignalBody, 'components'>): readonly LocationReadingInput[] {
  // The member was validated by `flowSignalsSchema` before it was sealed (C94.2).
  const location = body.components?.location as LocationInput | undefined;
  return location?.outcome === 'fix' ? location.readings : [];
}

/** The device location of one session's bodies; `null` without a fix. */
export function deviceLocationOf(
  bodies: readonly Pick<SessionSignalBody, 'components'>[],
): SessionDeviceLocation | null {
  const readings = bodies.flatMap(fixReadings);
  if (readings.length === 0) {
    return null;
  }
  const best = bestReading(readings);
  return {
    latitude: best.latitude,
    longitude: best.longitude,
    precisionMeters: Math.ceil(best['accuracy-meters']),
  };
}

/** The device location of each of `sessionIds` that has one, by session id. */
export async function listSessionDeviceLocations(
  db: Db,
  environmentId: string,
  sessionIds: readonly string[],
): Promise<Map<string, SessionDeviceLocation>> {
  const bodies = new Map<string, SessionSignalBody[]>();
  for (const body of await listSessionSignalBodies(db, environmentId, sessionIds)) {
    bodies.set(body.inquirySessionId, [...(bodies.get(body.inquirySessionId) ?? []), body]);
  }
  const locations = new Map<string, SessionDeviceLocation>();
  for (const [sessionId, ofSession] of bodies) {
    const location = deviceLocationOf(ofSession);
    if (location !== null) {
      locations.set(sessionId, location);
    }
  }
  return locations;
}
