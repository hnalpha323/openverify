# Web signal parity: the operator console (TDD evidence)

Slice: web signal parity (12L), console half. Owner of `apps/dashboard/**` only; the server
(contracts, registry, API) and the flow's location screen are other agents' halves of the slice.

## What the console now shows

- **Inquiry Signals section** (`components/signals/inquiry-signals.tsx`, `lib/signal-words.ts`):
  labels, units and a one-line "what it measures" under the label for
  `inquiry/gps_precision_meters` ("GPS precision", `±17 m`), `inquiry/gps_ip_distance_km`
  ("GPS to IP distance", `5.9 km (IP location is approximate)`), `inquiry/gps_mock_suspected`
  ("Mock location suspected", `Yes`; it is never false), `inquiry/device_motion_plausible`
  ("Device motion looks handheld", `Yes: the motion looks like a hand-held device` /
  `Checked: the motion did not look like a hand-held device`), `inquiry/clock_skew_seconds`
  ("Clock skew", `3.8 s`, sign kept) and `inquiry/timezone_ip_mismatch` ("Time zone far from the
  IP country"). A `null` reads "Not evaluated: <reason>" as for every signal, never a verdict; a
  null reason the console has no words for yet (a server ahead of it) reads as its code with
  spaces, never "undefined". The DB-IP attribution line shows beside a GPS to IP distance.
- **Session card** (`components/signals/session-parts.tsx` `SessionLocation`, used by
  `components/lifecycle/inquiry-sessions.tsx`): a "Device location" part with latitude and
  longitude (five decimals), and precision (`±17 m`), only when the session carries a device
  location. The coordinates show "Hidden" without `pii:view`, as the API masks them; the precision
  (not PII) always shows. No map, no external tiles, no new dependency.
- **Template draft editor** (`components/lifecycle/version-editor.tsx`,
  `components/lifecycle/collect-location-switch.tsx`): a "Collect device location" switch under
  the Signal config document, with the help text "Asks the person to share their device location
  after consent. Off by default. Coordinates are stored encrypted." The document stays the single
  source: the switch reads `collect-location` from it and writes it back (keeping every other
  member), posts nothing of its own, and is disabled (saying why) while the document is not a JSON
  object. `JsonEditor` gained an optional controlled `value` for this.
- **Review rules**: the rules stay JSON in the Signal config document; the workflow trigger paths
  and the flow simulator list signals from `SIGNAL_REGISTRY` / `SIGNAL_NAMES`, so the new signals
  appear there as soon as their registry entries land. Nothing to change in the console.

## Coded against names, not yet types (for the lead to reconcile)

When this half started, `packages/core`'s signal registry had none of the six signals, and the
contract typed `gps-latitude`, `gps-longitude` and `gps-precision` as `z.null()`.
`signal-config.collect-location` already existed in `packages/contracts/src/flow-signals.ts`.

- `LOCATION_SIGNAL_NAMES`, `SIGNAL_LABELS` and `SIGNAL_DESCRIPTIONS` name the six signals from the
  slice brief. Units come from the console by name, because the registry's `unit` carries only
  `meters`. The registry entries landed during this half: precision, mock location, motion and clock
  skew group under "Device signals", the GPS to IP distance and the time zone mismatch under
  "Combined signals".
- The session's `gps-*` members are read through `unknown` (`gpsNumber`), so the part works with
  either the current `null` type or a widened `number | null`.
- The tests build the new signal values and sessions outside the contract schemas (a cast), since
  the schemas still refuse them; once the server half lands they can go through the fixtures.
- A new null reason the server adds (for example a location-permission reason) needs words in
  `SIGNAL_NULL_REASON_WORDS`; the vocabulary test fails until it has them, and the UI shows the code
  meanwhile.

## Environment note: running Vitest at this checkout's path

The checkout's virtual store paths pass 260 characters, and Node 22.22.0 fails the package-scope
lookup there (`ERR_PACKAGE_IMPORT_NOT_DEFINED` for vitest's own `#module-evaluator`, reproduced with
a plain `node -e "import('vitest/node')"`). The JS `fs` reads those files fine, so a scratchpad-only
resolve hook (not committed) resolves a failing `#import` from the nearest `package.json`:

```text
export NODE_OPTIONS="--import file:///<scratchpad>/long-path-imports/register.mjs"
```

Every command below ran with it. Nothing in the repository depends on it.

## Baseline

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words.test.ts src/components/signals/inquiry-signals.test.tsx src/components/lifecycle/version-editor-phase7.test.tsx
 Test Files  3 passed (3)
      Tests  151 passed (151)

$ pnpm --filter @openverify/dashboard typecheck
src/app/templates/[id]/versions/[versionId]/signal-config.test.tsx(35,9): error TS2741: Property ''collect-location'' is missing in type ... but required in type ...
src/components/lifecycle/version-editor-phase7.test.tsx(17,7): error TS2741: Property ''collect-location'' is missing in type ... but required in type ...
exit=1
```

The two type errors came from the server half adding `collect-location` to
`resolvedSignalConfigSchema`; both fixtures now carry `'collect-location': false`.

## RED

New tests: `src/lib/signal-words-location.test.ts`,
`src/components/signals/inquiry-signals-location.test.tsx`,
`src/components/signals/session-location.test.tsx`,
`src/components/lifecycle/version-editor-location.test.tsx`, and a controlled case in
`src/components/json-editor.test.tsx`.

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-location.test.ts src/components/signals/inquiry-signals-location.test.tsx src/components/signals/session-location.test.tsx src/components/lifecycle/version-editor-location.test.tsx src/components/json-editor.test.tsx
     × shows the value its owner passes, and reports edits to it
     × is off by default and says what it does
     × is off for a version served without signal-config
     × shows the version as served
     × writes collect-location into the Signal config document, keeping the rest
     × follows the document when it is edited by hand
     × is disabled while the document is not a JSON object, and says why
     × saves the switch with the draft
     × shows the device-reported coordinates and their precision
     × hides the coordinates without pii:view and still shows the precision, which is not PII
     × says the precision is unknown rather than inventing one
     × knows whether a session carries a device location
     × shows the device location block when the session has one
     × shows each with its label, wire name and unit
     × says what each measures, as text the row header describes
     × reads a null as not evaluated with its reason, never as a pass
     × carries the DB-IP line beside a distance from an IP location
 FAIL  src/lib/signal-words-location.test.ts [ src/lib/signal-words-location.test.ts ]
TypeError: Cannot read properties of undefined (reading 'every')      # LOCATION_SIGNAL_NAMES not exported
TestingLibraryElementError: Unable to find an accessible element with the role "switch" and name "Collect device location"
TestingLibraryElementError: Unable to find an accessible element with the role "rowheader" and name `/GPS precision/`
Error: Element type is invalid: ... got: undefined.                    # SessionLocation not exported
TypeError: hasDeviceLocation is not a function
 Test Files  5 failed (5)
      Tests  17 failed | 12 passed (29)
```

Each failed for the missing feature (export, switch, label, part), not for a setup error.

## GREEN

First GREEN run over the touched areas (signals, lifecycle, templates, JsonEditor):

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-location.test.ts src/lib/signal-words.test.ts src/components/signals src/components/lifecycle src/components/json-editor.test.tsx src/app/templates
     × reads a null inquiry/gps_precision_meters as not evaluated with its reason, never a verdict
     ... (the same for the other five)
AssertionError: expected 'Not evaluated: no flow session collec…' not to match /^(No|False|Safe|Human|Pass)/
 Test Files  1 failed | 50 passed (51)
      Tests  6 failed | 525 passed (531)
```

The test's own regex lacked the `\b` the existing vocabulary test uses ("Not" matched `^No`); with
it:

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-location.test.ts
 Test Files  1 passed (1)
      Tests  21 passed (21)
```

## Package gates

Lint, first run: three findings in this slice's files (two needless casts in the new tests, a
needless `String()`), fixed:

```text
$ pnpm --filter @openverify/dashboard lint
  inquiry-signals-location.test.tsx 21:16  error  ... @typescript-eslint/no-unnecessary-type-assertion
  session-location.test.tsx 20:10          error  ... @typescript-eslint/no-unnecessary-type-assertion
  signal-words.ts 195:7                    error  ... @typescript-eslint/no-unnecessary-type-conversion
✖ 3 problems (3 errors, 0 warnings)
$ pnpm --filter @openverify/dashboard lint        # after the fixes
$ eslint .
exit=0
```

Typecheck, second run: the server half had meanwhile added the six registry entries (layers
`device` and `ensemble`, unit `kilometers` for the GPS to IP distance) and new reason codes, so the
console's vocabularies, which must cover every contract code, failed:

```text
$ pnpm --filter @openverify/dashboard typecheck
src/lib/signal-words.ts(89,14): error TS2739: ... missing ...: permission_denied, sensor_unavailable, insufficient_samples, device_resting
src/lib/signal-words.ts(124,14): error TS2740: ... missing ...: gps_identical_readings, gps_accurate_without_altitude, gps_implausible_jump, gps_stale_reading, and 2 more.
exit=1
```

Words added for the four null reasons and the six evidence reasons (`motion_handheld`,
`motion_flat_constant` among them); the existing vocabulary tests iterate the contract lists, so they
cover the new codes. Then:

```text
$ pnpm --filter @openverify/dashboard typecheck
✓ Types generated successfully
exit=0
$ (apps/dashboard) pnpm exec eslint src/lib/signal-words.ts
exit=0
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-location.test.ts src/lib/signal-words.test.ts src/components/signals/inquiry-signals-location.test.tsx src/components/signals/inquiry-signals.test.tsx src/components/signals/session-location.test.tsx src/components/lifecycle/version-editor-location.test.tsx src/components/lifecycle/version-editor-phase7.test.tsx src/components/lifecycle/inquiry-sessions-phase7.test.tsx src/components/json-editor.test.tsx "src/app/templates/[id]/versions/[versionId]/signal-config.test.tsx"
 Test Files  10 passed (10)
      Tests  248 passed (248)
```

Full suite with coverage (`pnpm --filter @openverify/dashboard test`): the first run was cut at
590 s by a `timeout` wrapper before its summary, on a machine shared with the other agents; a second
run without the cap had not finished when this half was handed back. Both runs, so far, failed only
in tests outside this slice that read Markdown pages with `\n`-only patterns, while this Windows
checkout has CRLF line endings (`file docs/checks/database.md`: "with CRLF line terminators"), plus
`server.test.ts`'s production-mode start:

```text
× says what a pass means as `docs/checks/database.md` says it, sentence by sentence   # database.md has no "What a pass means" section
× names the newest audits, and claims nothing beyond their manual results
× says what the watchlist page says, and the business and PEP pages point to it
× says what a pass means, and that chip presence needs Active Authentication, as docs/checks/nfc.md does
× says what a pass means, and what it does not, as docs/checks/document.md does
× reads the source lists before it reads the words
× prepares the Next.js app in production mode on the given address
```

The coverage gate's figure is therefore not recorded here; the lead should run the full suite on an
LF checkout (CI or Linux).

## Wave 2: camera, emulator, WebView, address and behaviour signals

The coordinator's second brief: labels, descriptions and value text for
`inquiry/virtual_camera_suspected`, `inquiry/web_emulator_suspected`, `inquiry/webview_detected`,
`inquiry/ip_velocity_24h`, `inquiry/ip_changed_mid_session`, `inquiry/shortcut_usage`,
`inquiry/off_hours_activity` and `inquiry/language_country_mismatch`; the device location block in
the reviewer case view; and each session's null reason through the fallback. When this wave
started, none of the eight names was in `packages/core`'s registry and no new reason codes were in
the contracts, so they are coded against the brief's names (`INTEGRITY_SIGNAL_NAMES`).

What an operator sees: "Virtual camera suspected", "Emulated browser suspected" (both `Yes` or not
evaluated, never false), "In-app browser (WebView)", "IP addresses in 24 hours" (a count), "IP
address changed mid-session", "Keyboard shortcuts used" (a count), "Activity at unusual local
hours" and "Browser language far from the IP country" (`Yes` / `Checked: not found` / not
evaluated), each with a one-line description under its label. The case view's Location module now
shows a session's Device location block under its network facts (coordinates hidden without
`pii:view`, precision always). A session's own null reason in the Signals table reads through
`nullReasonWords`, so a code the console has no words for shows as its code, never "undefined".

RED (new: `src/lib/signal-words-integrity.test.ts`,
`src/components/cases/reviewer/case-modules-location.test.tsx`; one case added to
`src/components/signals/inquiry-signals-location.test.tsx`):

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-integrity.test.ts src/components/signals/inquiry-signals-location.test.tsx src/components/cases/reviewer/case-modules-location.test.tsx
 FAIL  src/lib/signal-words-integrity.test.ts [ src/lib/signal-words-integrity.test.ts ]
TypeError: Cannot read properties of undefined (reading 'every')           # INTEGRITY_SIGNAL_NAMES not exported
 FAIL  ... > words each session's own null reason, and names one it has no words for by its code
Error: expect(element).toHaveTextContent()                                  # "undefined" for the unknown code
 FAIL  ... > shows a session's device location beside its network facts
TestingLibraryElementError: Unable to find an accessible element with the role "group" and name "Device location"
 FAIL  ... > hides the coordinates without pii:view
TestingLibraryElementError: Unable to find an accessible element with the role "group" and name "Device location"
 Test Files  3 failed (3)
      Tests  3 failed | 5 passed (8)
```

GREEN (the background full-suite run was stopped first, as the coordinator asked):

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/signal-words-integrity.test.ts src/lib/signal-words-location.test.ts src/lib/signal-words.test.ts src/components/signals src/components/cases src/components/lifecycle src/components/json-editor.test.tsx "src/app/templates/[id]/versions/[versionId]" src/app/cases
 Test Files  67 passed (67)
      Tests  673 passed (673)
```

```text
$ pnpm --filter @openverify/dashboard typecheck
exit=0
$ pnpm --filter @openverify/dashboard lint
exit=0
```

Right after these runs, seven of the eight registry entries landed in `packages/core`
(`inquiry/ip_velocity_24h` had not; its words stay ready for it), with layers `device`
(camera, emulator, WebView), `network` (address change), `behaviour` (shortcuts, off hours) and
`ensemble` (language). `inquiry/webview_detected` landed true-or-null (`neverFalse`), not boolean.
New contract codes: the null reason `not_web` and the evidence reasons `virtual_camera_label`,
`software_renderer`, `mobile_without_touch`, `webview_ua_token`, `in_app_browser_marker`,
`x_requested_with`, `address_changed`, `off_hours_local_time` and `language_country_mismatch`.
Words added for all ten; the exhaustive vocabulary test and typecheck re-run against them below.

After the words for the landed codes:

```text
$ pnpm --filter @openverify/dashboard typecheck
exit=0
$ (apps/dashboard) pnpm exec eslint src/lib/signal-words.ts
exit=0
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/lib/email-address-words.test.ts src/lib/signal-words.test.ts src/lib/signal-words-integrity.test.ts
 FAIL  src/lib/email-address-words.test.ts [ src/lib/email-address-words.test.ts ]
Error: contact.md has no "What a pass means" section          # the CRLF checkout, as above
 Test Files  1 failed | 2 passed (3)
      Tests  207 passed (207)
```

A wider run (`src/lib src/components/signals src/components/cases src/components/workflows
src/components/flow-preview`) failed only in the Markdown-reading tests (`aamva`, `business-website`,
`database-business`, `database`, `document`, `government-id-nfc`, `report`, `crypto-wallet`,
`email-address`, `phone-number`, `report-type` words, and `workflow-words`' source-list case), every
one on this checkout's CRLF line endings, none in this slice's files.

## e2e follow-up: the 320 px signals view and the preview's `Language` select (CI run 46289651144)

The e2e job failed 12 specs. Three were real; the other nine were a cascade.

- `ui-a11y-analytics.spec.ts` (1.4.10): `/analytics/signals` at 320 CSS px scrolled sideways by
  18 px. Each signal's section is a `PageSection` whose `<h2>` (18 px, semibold) is the signal code,
  a word with no space in it. `inquiry/language_country_mismatch` measures about 314 px in
  Liberation Sans (Arial metrics), 18 px wider than the 272 px column (320 - 2 x 24). The widest code
  before this PR, `inquiry/automation_artefact_count`, measured about 296 px and just fitted. Fix:
  the section heading may break inside a word (`break-words`, as `PageHeader`'s `<h1>` already
  does).
- `ui-preview.spec.ts` and `ui-a11y-preview.spec.ts`: `getByLabel('Language')` is a substring match,
  so it also found the simulate panel's new `inquiry/language_country_mismatch: Simulated value`
  select (the flow-provisional signals went from 17 to 30). The specs now ask for the exact label.
- The rest (`ui-reviewer`, `ui-settings`, `ui-signals`, `ui-template-forms`) never reached their
  assertions: sign-in answered 429. Each failed test restarts Playwright's worker, and the restarted
  worker loses the kept sessions (`e2e/tests/support/ui.ts`) and signs in again. Three restarts used
  up the per-email limit (C4: 10 in 15 minutes). The PR changes nothing under `e2e/`, so it adds no
  sign-ins of its own.

RED, then GREEN (`src/components/lifecycle/page-section.test.tsx`, new):

```text
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/components/lifecycle/page-section.test.tsx
 ❯ src/components/lifecycle/page-section.test.tsx (2 tests | 1 failed)
     × lets a title with no space in it (a signal code) wrap, so it never scrolls a 320 px page sideways (1.4.10)
Expected the element to have class:
  break-words
Received:
  text-lg font-semibold
 Tests  1 failed | 1 passed (2)

# after adding break-words to PageSection's <h2>
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/components/lifecycle/page-section.test.tsx
 Test Files  1 passed (1)
      Tests  2 passed (2)
$ pnpm --filter @openverify/dashboard exec vitest run --coverage.enabled=false src/components/lifecycle src/components/analytics
 Test Files  32 passed (32)
      Tests  242 passed (242)
$ pnpm --filter @openverify/dashboard typecheck
exit=0
$ (apps/dashboard) pnpm exec eslint src/components/lifecycle/page-section.tsx src/components/lifecycle/page-section.test.tsx
exit=0
$ (e2e) pnpm exec tsc --noEmit -p . && pnpm exec eslint tests/ui-a11y-preview.spec.ts tests/ui-preview.spec.ts
exit=0
$ pnpm exec prettier --check <the four changed files>
All matched files use Prettier code style!
```

The full-stack suite does not run on this machine; the e2e job in CI checks the fix.

Second CI run (46295200399, after 02763f7): `ui-a11y-analytics` and `ui-preview` passed. One real
failure was left, in `ui-a11y-preview.spec.ts`: "Tab never reached getByLabel('Language', { exact:
true })". The preview's Language select comes before its Step select, so Tab goes from the step
round the whole page to reach it. That path passes the simulate panel, which now has 13 more
signal selects (17 to 30 flow-provisional signals). The failure screenshot shows focus on the
template's "Flow" tab, a few stops short of the select, when the spec's budget of 80 presses ran
out. The spec now allows 160 presses for that one wrap-around; every other Tab path in it stays at
80. The three sign-in 429s after it (`ui-settings` :163, `ui-signals`, `ui-template-forms`,
`ui-themes-copy`) were again the restarted worker signing in once more and exceeding the
per-address login limit (50 in 15 minutes from 127.0.0.1); a fresh operator was refused too.

```text
$ (e2e) pnpm exec prettier --check tests/ui-a11y-preview.spec.ts && pnpm exec tsc --noEmit -p . && pnpm exec eslint tests/ui-a11y-preview.spec.ts
All matched files use Prettier code style!
exit=0
```
