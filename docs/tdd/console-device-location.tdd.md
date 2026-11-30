# Console device location: the session's `gps-*` attributes (TDD evidence)

Slice: make the operator console's Device location block (the session card, and the case view's
Location module in `apps/dashboard`) render real data. It closes the 12L server-side open item
"the session attributes `gps-latitude`, `gps-longitude`, `gps-precision` stay `null`".

## Where the reading lives

- The flow's location step posts a `location` member to `POST /api/v1/flow/signals`
  (`flowLocationSignalsSchema`: an outcome and up to five readings).
- `keptSignals` (`apps/api/src/services/signals/flow-signals.ts`) keeps it only under the location
  tier (the template version's `signal-config.collect-location` after consent), and
  `storeSessionSignalBody` seals it with the other components in
  `inquiry_session_signals.components_sealed`.
- The signal job reads it back with `listSessionSignalBodies`, and
  `inquiry/gps_precision_meters` uses `bestReading` (the smallest accuracy radius) and rounds it up
  to whole metres.
- The session serializer (`inquirySessionResource`) read only the session row, and the contract's
  `sessionNetworkAttributes` hardcoded every `gps-*` member to `null` (`z.null()` in the schema).
  The console's API client (`@openverify/node`) parses sessions with that schema, so a non-null
  point would not even have parsed.

## Design

- **Contract** (`packages/contracts/src/networks.ts`): `gps-latitude` and `gps-longitude` are PII
  numbers in range (nullable, masked without `pii:view`, already in `PII_NETWORK_ATTRIBUTES`);
  `gps-precision` is a nullable integer of metres, not PII; `gps-country-code` stays `z.null()`
  (the API does no reverse geocoding). `SessionNetworkRecord` gains optional `gpsLatitude`,
  `gpsLongitude` and `gpsPrecision`, so other builders of the record compile unchanged.
- **API** (`apps/api/src/services/signals/device-location.ts`): `listSessionDeviceLocations` opens
  the sessions' bodies and takes `bestReading` over every `fix`, with `Math.ceil` of its radius:
  the same reading the `gps_precision_meters` signal reports. The session's list, single read,
  expire and webhook payloads pass it to `inquirySessionResource`, which masks as before.
- **No new column.** Reading the sealed bodies at read time means the template opt-in and consent
  already decided what exists, and the component retention pass (`retention.ts`) and redaction
  (`redaction.ts`), which both set `components_sealed` to `null`, clear the point with the bodies.
  The cost is one more query per read (at most 200 bodies per session, P23).
- **Console** (`components/signals/session-parts.tsx`): the members are now typed numbers, so the
  `unknown` read (`gpsNumber`) is gone. No new copy; the existing "Device location" strings are
  unchanged.

## RED

The tests were written first: the contract accepts a point and an integer precision, and the
record's values reach the attributes; the API serves the best reading (with and without
`pii:view`, on the list, and `null` without a fix or without the opt-in); the console's tests build
sessions through the contract schema (`phase7Session`) instead of widening them after parsing.

```text
$ pnpm --filter @openverify/contracts exec vitest run --coverage.enabled=false src/networks.test.ts src/inquiry-sessions.test.ts
     × carries the device-reported location (12L): a point and its precision in whole metres
     × serves the record's device location, and null for a record without one
     × serves the device's reported location when the record carries one (12L)
 FAIL  src/networks.test.ts > the session network attributes (C91.1) > carries the device-reported location (12L): a point and its precision in whole metres
AssertionError: expected false to be true // Object.is equality
 FAIL  src/networks.test.ts > the session network attributes (C91.1) > serves the record's device location, and null for a record without one
AssertionError: expected { 'is-tor': false, …(18) } to match object { 'gps-latitude': -30.5, …(3) }
 FAIL  src/inquiry-sessions.test.ts > ... > serves the device's reported location when the record carries one (12L)
AssertionError: expected { status: 'active', …(24) } to match object { 'gps-latitude': -30.5, …(3) }
 Test Files  2 failed (2)
      Tests  3 failed | 22 passed (25)

$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false src/routes/flow/signals-location.test.ts
     × serves the best reading's point, and its radius rounded up to whole metres
     × hides the coordinates without pii:view and still serves the precision
     × serves the point on the list too
AssertionError: expected { 'gps-latitude': null, …(3) } to deeply equal { 'gps-latitude': -30.625, …(3) }
AssertionError: expected { 'gps-latitude': null, …(3) } to deeply equal { 'gps-latitude': null, …(3) }
AssertionError: expected null to be -30.5 // Object.is equality
 Test Files  1 failed (1)
      Tests  3 failed | 12 passed (15)

$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/components/signals/session-location.test.tsx src/components/cases/reviewer/case-modules-location.test.tsx
     × shows the device-reported coordinates and their precision
     × hides the coordinates without pii:view and still shows the precision, which is not PII
     × says the precision is unknown rather than inventing one
     × knows whether a session carries a device location
     × shows the device location block when the session has one
     × shows a session's device location beside its network facts
     × hides the coordinates without pii:view
ZodError: [ { "expected": "null", "code": "invalid_type",
              "path": [ "attributes", "gps-latitude" ],
              "message": "Invalid input: expected null, received number" }, ...
 Test Files  2 failed (2)
      Tests  7 failed | 2 passed (9)
```

The two API cases that expect `null` (no fix, no opt-in) passed at RED, as they should: they guard
the GREEN change from serving a point it must not.

## GREEN

After widening the contract, adding `device-location.ts` and passing its result through the
serializer:

```text
$ pnpm --filter @openverify/contracts exec vitest run --coverage.enabled=false src/networks.test.ts src/inquiry-sessions.test.ts
 Test Files  2 passed (2)
      Tests  25 passed (25)

$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false src/routes/flow/signals-location.test.ts
 Test Files  1 passed (1)
      Tests  15 passed (15)

$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false src/services/signals/device-location.test.ts
 Test Files  1 passed (1)
      Tests  3 passed (3)

$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/components/signals/session-location.test.tsx src/components/cases/reviewer/case-modules-location.test.tsx
 Test Files  2 passed (2)
      Tests  9 passed (9)
```

`device-location.test.ts` covers the cases the route tests cannot reach cheaply: a tie between two
readings (the first wins), a sub-metre radius (rounds up to 1), and bodies whose components were
cleared by retention or redaction (no location).

## Refactor

`session-parts.tsx` reads `gps-latitude`, `gps-longitude` and `gps-precision` straight from the
typed attributes; the nine console tests stay green.

## Full gates

Run on Windows from a short-path clone (Node 22.22.0); CI runs the same gates on Linux.

```text
$ pnpm --filter @openverify/contracts test          # with coverage, threshold 80%
 Test Files  122 passed (122)
      Tests  4921 passed (4921)
All files          |   98.98 |    92.36 |   98.24 |   98.98 |

$ pnpm --filter @openverify/dashboard test
 Test Files  2 failed | 636 passed (638)
      Tests  2 failed | 7545 passed (7547)
```

The two dashboard failures are Windows path separators in files this slice does not touch
(`server.test.ts` expects `apps/dashboard` and gets `C:\...\apps\dashboard`;
`src/security/origin-checks.test.ts` lists route files with `\`). They pass on Linux CI.

```text
$ pnpm --filter @openverify/contracts --filter @openverify/api --filter @openverify/dashboard typecheck
packages/contracts typecheck: Done
apps/dashboard typecheck: Done
apps/api typecheck: Done

$ pnpm --filter @openverify/contracts --filter @openverify/api --filter @openverify/dashboard lint
packages/contracts lint: Done
apps/dashboard lint: Done
apps/api lint: Done

$ pnpm exec prettier --check <changed files>
All matched files use Prettier code style!

$ OPENVERIFY_OPENAPI_WRITE=1 pnpm exec vitest run src/openapi.test.ts --coverage.enabled=false   # in apps/api
 Test Files  1 passed (1)
      Tests  15 passed (15)
```

`docs/api/openapi.json` changes only the three `gps-*` members of the session attributes (in the
single-session and list documents and the session webhooks): `number` in range for the point, an
integer of metres for the precision, each nullable.

`docs/migration/from-persona.md` is generated: its coverage note was edited at its source,
`docs/research/persona-surface.md`, and re-rendered with `docs-tools render catalog` (the route
table is unchanged, so the `routes` step, which does not run on Windows, was not needed). The
docs-tools suite then passes but for `route-table.test.ts > reads the collector's table`, the same
Windows-only ESM URL failure (`Received protocol 'c:'`).

The API's full sharded suite and its 80% coverage gate run in CI (`unit-api`, `unit-api-coverage`).
