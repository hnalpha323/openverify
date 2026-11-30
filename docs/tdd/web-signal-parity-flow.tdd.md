# TDD evidence: Workflow 12L, web signal parity (end-user flow side)

- **Slice owner:** the 12L flow agent. It owns `apps/flow/**` (screens, signals, i18n, security headers), `docs/flow/README.md`'s header lines and this file. The contract (`packages/contracts/src/flow-signals.ts`: `location`, `motion`, `client-epoch-ms`, `signals.location`, `notice.location`) and the API side belong to the server agent, working in parallel.
- **Date:** 2026-11-29. Branch `feat/web-signal-parity`; nothing committed.
- **Input:** the owner's real-device lab test on a Pixel 9 (Chrome on Android). Each bug it found is a test below: the location fix timer running while the permission prompt was open, a high-accuracy watch that found nothing indoors, and `getUserMedia` hanging while another app held the camera.

**Toolchain note.** The checkout's path is long enough (about 170 characters before `node_modules/.pnpm/...`) that Node 22.22 fails to read package scopes past 260 characters on this Windows host: every Vitest start failed with `ERR_PACKAGE_IMPORT_NOT_DEFINED: Package import specifier "#module-evaluator" is not defined` (reproduced with a 40-character `.pnpm` directory name: 244 characters pass, 264 fail). `pnpm --filter` also failed writing its task-run state under the same path. So every command below ran in a copy of the working tree at `C:\ovf` (sources only, `robocopy /XD node_modules`, then `pnpm install --frozen-lockfile --offline --ignore-scripts` from the same store), from `apps/flow` unless stated, with `PATH` holding Node 22.22.0 and pnpm 12.14.0. The changed files were then copied back into the checkout unchanged.

## What the slice adds

| Area | Files | Tests |
|---|---|---|
| Location collector (lazy) | `src/signals/location.ts` | `src/signals/location.test.ts` (15) |
| Motion collector (lazy) and its permission | `src/signals/motion.ts`, `src/signals/motion-permission.ts` | `src/signals/motion.test.ts` (11) |
| `client-epoch-ms`, motion on the next integrity body, the location body, the flow's own numbering | `src/signals/collector.ts` | `src/signals/collection-extras.test.ts` (9) |
| The location screen | `src/steps/location-step.tsx`, `src/i18n/locales/{en,es,fr,de,ar}.ts`, `src/i18n/icon-direction.ts` (`location-pin`) | `src/steps/location-step.test.tsx` (7) |
| Showing it after consent when `signals.location` is true; sending once | `src/flow/flow-renderer.tsx`, `src/flow/use-signal-collection.ts`, `src/flow/flow-environment.tsx` | `src/flow/flow-renderer-location.test.tsx` (3) |
| Headers: `geolocation=(self), accelerometer=(self), gyroscope=(self)` | `src/security/response-headers.ts` | `src/security/response-headers.test.ts`, `src/server/server-headers.test.ts` |
| Camera start timeout | `src/lib/camera-permission.ts` | `src/lib/camera-permission-timeout.test.ts` (4) |
| Locale exports and consent-texts table (generated) | `contracts/fixtures/i18n/*.json`, `src/i18n/catalog-version.ts` | `src/i18n/locale-export.test.ts` |

The session-integrity collector entry (`packages/signals/src/browser/`) is untouched: location and motion live in the flow, loaded with `import()` only when needed, so `bundle.test.ts`'s 4 KB budget and its forbidden-API list (geolocation, permissions, `setTimeout`) still hold.

## RED

All new tests written first, then run against the unchanged sources:

```
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals/location.test.ts src/signals/motion.test.ts \
    src/signals/collection-extras.test.ts src/lib/camera-permission-timeout.test.ts src/security/response-headers.test.ts \
    src/server/server-headers.test.ts src/steps/location-step.test.tsx src/flow/flow-renderer-location.test.tsx
     × answers camera-in-use after 12 s when permission is already granted, and stops a late stream
     × waits up to 90 s while the prompt shows, and restarts the 12 s timer on the grant
     × gives up after the 90 s prompt cap without the Permissions API
     × forbid framing, the camera, location and motion sensors beyond this origin (12L), the microphone, referrers and sniffing
     × lets this origin alone use the camera, location and motion sensors (12L), never the microphone
     × stamps every body with client-epoch-ms
     × samples motion once under session integrity and attaches it to the next screen body only
     × sends motion again with the next body when the send that carried it failed
     × samples nothing without session integrity, and waits for the tap where permission is needed
     × sends the location member once, in its own numbered body, under the location tier
     × holds the member until a screen is known, and sends it without any other tier
     × sends no location body without the location tier, or after stop
     × swallows a failed location send
     × shows after consent and goes on without a location; nothing is sent
     × sends the location once, in its own body, and continues to the inquiry’s step
 FAIL  src/signals/location.test.ts   Error: Failed to resolve import "./location" ... Does the file exist?
 FAIL  src/signals/motion.test.ts     Error: Failed to resolve import "./motion" ... Does the file exist?
 FAIL  src/steps/location-step.test.tsx  Error: Failed to resolve import "./location-step" ... Does the file exist?
 FAIL  src/lib/camera-permission-timeout.test.ts  TypeError: Cannot read properties of undefined (reading 'grantedMs')
 FAIL  src/security/response-headers.test.ts  AssertionError: expected { …(4) } to deeply equal { …(4) }
 FAIL  src/server/server-headers.test.ts  AssertionError: expected 'camera=(self), geolocation=(), microp…' to be 'camera=(self), geolocation=(self), ac…'
 FAIL  src/signals/collection-extras.test.ts  AssertionError: expected undefined to be 1800000000000 / TypeError: collection.location is not a function
 FAIL  src/flow/flow-renderer-location.test.tsx  TestingLibraryElementError: Unable to find role="heading" and name "Share your location"
 Test Files  8 failed (8)
      Tests  15 failed | 25 passed (40)
```

(The three collector modules and the screen did not exist, so their files failed to import; every other failure is the missing behaviour.)

## GREEN

First GREEN run of the targeted suites, after the implementation and the five catalogs:

```
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals src/lib/camera-permission src/security/response-headers.test.ts \
    src/server/server-headers.test.ts src/steps/location-step.test.tsx src/flow/flow-renderer-location.test.tsx \
    src/flow/flow-renderer-signals.test.tsx src/i18n
     × is the one the flow sends with every consent            (locale-export: catalog version)
     × en/es/fr/de/ar is committed as the catalog is            (locale-export)
     × names its kind with data-icon and takes its class from iconDirectionClass   (icon-direction)
     × sends motion again with the next body when the send that carried it failed
     × sends the location once, in its own body, ...  (Unable to find an element with the text: Location shared, accurate to ±9 m.)
```

Fixes, each a real finding:
- `notice.location` is a consent-tier text, so the locale exports, the append-only consent-texts table and `FLOW_CATALOG_VERSION` are regenerated with `node apps/flow/scripts/export-flow-locales.ts` (from the repo root): `Wrote contracts/fixtures/i18n/{en,es,fr,de,ar}.json, contracts/fixtures/i18n/consent-texts.json, apps/flow/src/i18n/catalog-version.ts.`
- The location pin is a new icon kind: `location-pin` in `FLOW_ICONS` (a physical thing, never mirrored), drawn with `data-icon` and `iconDirectionClass`.
- A failed send gives motion back to the collection after the next screen's send has already gone (the collector sends from a microtask), so it rides the body after; the test now says "a later body".
- The accuracy is isolated in `<bdi>` (right to left), so the renderer test matches the whole element's text.

Then:

```
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals src/lib/camera-permission src/security/response-headers.test.ts \
    src/server/server-headers.test.ts src/steps/location-step.test.tsx src/flow/flow-renderer-location.test.tsx \
    src/flow/flow-renderer-signals.test.tsx src/i18n
 FAIL  src/i18n/locale-export.test.ts > ... > has lost no entry of any committed version of itself
Error: Command failed: git log --format=%H -- contracts/fixtures/i18n/consent-texts.json
 Test Files  1 failed | 31 passed (32)
      Tests  1 failed | 369 passed | 1 skipped (371)
```

The last failure is the copy having no `.git`; with the repository's `.git` copied in it passes (full run below).

Refactors with the suite green: the motion window takes an `AbortSignal` and `stop()` ends it early (test "ends the motion window early on stop"); lint findings fixed (no void-returning arrow shorthands, no `any` in matchers, no useless assignment, no non-null assertion); Prettier over every touched file (`--end-of-line auto`, the checkout is CRLF under `core.autocrlf=true`).

Last, `notice.location` took the default English text the server agent wrote into ADR 0006's amendment ("With your permission, this page asks your browser for this device's location once, ..."), translated into the four other catalogs. The consent-texts table was reset to `HEAD` and regenerated, so the draft wording, never shipped, has no entry:

```
$ git checkout -- contracts/fixtures/i18n/consent-texts.json && node apps/flow/scripts/export-flow-locales.ts
Wrote contracts/fixtures/i18n/consent-texts.json.
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/i18n
 Test Files  18 passed (18)
      Tests  249 passed | 1 skipped (250)
```

## Gates

```
$ ./node_modules/.bin/vitest run --coverage --exclude src/server/server-streaming.test.ts --exclude src/vite-plugins/guidance-assets-plugin.test.ts
 Test Files  148 passed (148)
      Tests  1773 passed | 1 skipped (1774)
Statements   : 94.46% ( 5327/5639 )
Branches     : 88.23% ( 3765/4267 )
Functions    : 94.79% ( 1292/1363 )
Lines        : 94.75% ( 5129/5413 )
  collector.ts 98.27 % statements · location.ts 89.76 % · motion.ts 100 % (signals/)
```

The a11y matrix test (`src/a11y-matrix.test.ts`) is in that run and passes. The two files left out fail on this Windows host whatever the change, both outside this slice: `guidance-assets-plugin.test.ts` pins SHA-256 hashes of ONNX Runtime's notice files, which a `core.autocrlf=true` checkout rewrites with CRLF; `server-streaming.test.ts`'s read-failure case. Both failed in the first full run with this slice's files unrelated to them (`Test Files 2 failed | 148 passed (150)`, `Tests 2 failed | 1788 passed`).

```
$ pnpm run typecheck        # tsc --noEmit, -p e2e, -p tsconfig.server.json, -p scripts
EXIT 0
$ pnpm run lint             # eslint .
EXIT 0
```

`packages/signals` (unchanged; its bundle test still holds the 4 KB entry and the forbidden-API list):

```
$ (cd packages/signals && ./node_modules/.bin/vitest run --coverage)
 Test Files  23 passed (23)
      Tests  192 passed (192)
Statements   : 96.37% ( 2018/2094 )
Branches     : 91.1% ( 1341/1472 )
$ pnpm run typecheck && pnpm run lint     # both clean
```

## Not done here

- **An a11y-matrix state for the location screen** (`e2e/support/a11y-matrix.ts`): it needs a mocked e2e session with `signals.location: true`, and the Playwright suite cannot run on this host. The screen uses only `Card`, `Alert` and `Button` from `@openverify/ui`, a single `h1`, a labelled notice region, live-region statuses and 44 px targets.
- The reload guard and the header texts were left for wave 2, which did them (below).

## Wave 2: the `environment` member, the iframe's `allow`, the reload guard, the header texts

Input: the coordinator's wave 2 brief and its contract member `flowEnvironmentSignalsSchema` (`environment`: `software-renderer`, `mobile-without-touch`, `shortcut-count`, `virtual-camera-suspected`, `camera-capture`), synced into the `C:\ovf` copy first. Same toolchain note as above.

| Area | Files | Tests |
|---|---|---|
| Software renderer, mobile without touch, shortcut count (lazy, flow-only) | `apps/flow/src/signals/environment.ts` | `environment.test.ts` (4) |
| Capture camera facts, the extended virtual-camera list | `apps/flow/src/signals/camera-facts.ts`; reported by `components/camera-capture.tsx` (document) and `steps/selfie-capture-step.tsx` (selfie submit) | `camera-facts.test.ts` (4), `components/camera-capture-facts.test.tsx` (2), one assertion in `selfie-capture-step.test.tsx` |
| `environment` on the next session-integrity body after each change, again after a failed send | `apps/flow/src/signals/collector.ts` | `collection-environment.test.ts` (3) |
| No second location screen or body after a reload | `apps/flow/src/flow/location-answered.ts`, `flow-renderer.tsx` | `flow-renderer-location.test.tsx` (+2) |
| The embed iframe's `allow` | `packages/sdk-js/src/embed.ts` | `packages/sdk-js/src/embed.test.ts` |
| The Permissions-Policy text | `infra/tests/flow-headers.test.sh`, `infra/tests/flow-server.test.sh`, `docs/flows/server.md` | `bash -n` on both scripts (they need Docker) |

RED (new tests first, against the wave 1 sources):

```
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals/environment.test.ts src/signals/camera-facts.test.ts \
    src/signals/collection-environment.test.ts src/components/camera-capture-facts.test.tsx src/steps/selfie-capture-step.test.tsx \
    src/flow/flow-renderer-location.test.tsx
 FAIL  src/components/camera-capture-facts.test.tsx  Error: Failed to resolve import "../signals/camera-facts" ... Does the file exist?
 FAIL  src/signals/camera-facts.test.ts             Error: Failed to resolve import "./camera-facts" ...
 FAIL  src/signals/collection-environment.test.ts   Error: Failed to resolve import "./camera-facts" ...
 FAIL  src/signals/environment.test.ts              Error: Failed to resolve import "./environment" ...
 FAIL  src/steps/selfie-capture-step.test.tsx       Error: Failed to resolve import "../signals/camera-facts" ...
 FAIL  src/flow/flow-renderer-location.test.tsx > ... > does not ask again, nor send a second location body, after a reload of the same inquiry
TestingLibraryElementError: Unable to find role="heading" and name "Photograph your ID"
 Test Files  6 failed (6)
      Tests  1 failed | 4 passed (5)
$ (cd packages/sdk-js && ./node_modules/.bin/vitest run --coverage.enabled=false src/embed.test.ts)
     × has the fixed sandbox tokens, the camera, the location and motion sensors (12L), no referrer, a title and the frame URL
AssertionError: expected 'camera' to be 'camera; geolocation; accelerometer; g…' // Object.is equality
 Test Files  1 failed (1)
      Tests  1 failed | 9 passed (10)
```

First GREEN run of `src/signals` showed three earlier tests failing, and each was a real finding:
- `collector.test.ts`'s listener census saw a second `keydown` listener (the shortcut count).
- Its "never reads a recognition API after a declined recognition tick" test saw `document.createElement` and `getContext` called. The WebGL renderer probe makes those calls under session integrity, as the contract places `software-renderer` there. Only a boolean leaves the device: no GPU string, no canvas readback (`toDataURL`), no hardware property.
- `flow-signals.test.tsx` (the whole flow) saw the same extra `keydown` listener.

`collector.test.ts` counts the browser collector's own reads and listeners, so it now mocks the lazily loaded `./environment` with a module that reads and listens to nothing (comment in the file). The environment has its own tests. `flow-signals.test.tsx` now compares the set of listened event types, which an added `keydown` listener leaves unchanged. Then:

```
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals
 Test Files  10 passed (10)
      Tests  62 passed (62)
```

The DAST tooling parses `FLOW_RESPONSE_HEADERS` from the TypeScript source with a regex (`security/zap/dast-zap.py`, `parse_flow_response_headers`). A Python check confirms it still reads the four headers, with the new Permissions-Policy, from the two-line form. The dated DAST reports (`docs/security/dast-2026-11-2*.md`) record what that day's scan saw, so they are left as they were.

Gates (wave 2):

```
$ ./node_modules/.bin/vitest run --coverage --exclude src/server/server-streaming.test.ts --exclude src/vite-plugins/guidance-assets-plugin.test.ts
 Test Files  152 passed (152)
      Tests  1788 passed | 1 skipped (1789)
Statements   : 94.5% ( 5418/5733 )
Branches     : 88.26% ( 3812/4319 )
Functions    : 94.74% ( 1315/1388 )
Lines        : 94.78% ( 5216/5503 )
  signals/collector.ts 96.62 % statements · environment.ts 96.29 %
$ pnpm run typecheck          # EXIT 0
$ pnpm run lint               # first: 2 × no-unnecessary-type-assertion (environment.ts, camera-facts.ts), fixed with --fix; then clean
$ ./node_modules/.bin/vitest run --coverage.enabled=false src/signals src/components/camera-capture-facts.test.tsx
 Test Files  11 passed (11)
      Tests  64 passed (64)
$ (cd packages/sdk-js && ./node_modules/.bin/vitest run --coverage && pnpm run typecheck && pnpm run lint)
 Test Files  4 passed (4)
      Tests  19 passed (19)          # typecheck and lint clean
```

`packages/sdk-react` is untouched: the iframe comes from `@openverify/js`'s `embed`. Its suite has three failures on this host, all in the release-pack tests, which shell out to `pnpm pack` (`Test Files 2 failed | 2 passed`, `Tests 3 failed | 48 passed | 4 skipped`). None of its tests reads `allow`.

## Follow-up: CI findings on PR #1 (2026-11-29)

CI's e2e `signals.spec.ts` ("reads no recognition API after a declined tick") caught the environment
probe reading a WebGL context under session integrity alone. The WebGL renderer is a
device-recognition read (C94.4, P14), so `software-renderer` is now read only under that tier and is
`null` otherwise.

- RED (`apps/flow`, `pnpm exec vitest run src/signals/environment.test.ts src/signals/collection-environment.test.ts`):
  `Tests  2 failed | 7 passed (9)`. The failures were "reads no WebGL context unless the
  device-recognition tier asks" and "asks for the WebGL renderer only under the device-recognition tier".
- GREEN (`pnpm exec vitest run src/signals`): `Tests  64 passed (64)`. `tsc --noEmit` and `eslint src/signals` are clean.

The same CI run also fixed:
- `infra/tests/flow-headers.test.sh`, which now joins an entry Prettier wraps after its `'Name':`.
- The integration count in `signals-races.integration.test.ts` (18 → 31 default signals).
