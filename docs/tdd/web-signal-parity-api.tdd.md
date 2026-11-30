# TDD evidence: web signal parity, server side (Workflow 12L)

Slice: device location as a template opt-in, motion, the client clock and the time zone as signals (ADR 0006 amendment 1). Packages: `@openverify/contracts`, `@openverify/core`, `@openverify/checks`, `@openverify/api`, and the docs.

## Environment note

The checkout's path is long enough that Node 22's ESM package-scope lookup fails on vitest's `#module-evaluator` import (`ERR_PACKAGE_IMPORT_NOT_DEFINED` from `node_modules/.pnpm/vitest@5.0.5_.../dist/chunks/index.*.js`, a path over 260 characters; `LongPathsEnabled` is 1, the lookup still fails). Every command below ran in a short-path copy of the same tree (`git archive HEAD` plus the working-tree changes, then `pnpm install --frozen-lockfile --offline --ignore-scripts`), re-synced from the checkout before each run. Node `v22.22.0`, pnpm `12.14.0`.

Two failures are line-ending artefacts of a Windows checkout with `core.autocrlf=true`, present before this slice and unrelated to it: `packages/contracts/src/client-view-members.export.test.ts` and `packages/checks/src/matching/build-nicknames.test.ts` (each compares a committed JSON file, CRLF on disk, with a generated LF string).

## RED

Tests written first:

- `packages/contracts/src/flow-signals-location.test.ts` (the lead's location and motion members, `client-epoch-ms`, the session's `location` tier); `flow-signals.test.ts` and `inquiry-signals.test.ts` updated for `collect-location`.
- `packages/core/src/signal-registry-web-parity.test.ts` (the six entries, their tiers, inputs, constants, bins).
- `packages/checks/src/signals/location.test.ts` (pure readings) and `compute-web-parity.test.ts` (through `computeInquirySignals`).
- `apps/api/src/routes/flow/signals-location.test.ts` (`GET /flow/session` and `POST /flow/signals` on PGlite).

```
$ (cd packages/core && pnpm exec vitest run src/signal-registry-web-parity.test.ts)
     × sit after app_recognized and before the list count, in this order 25ms
     × records tier, stage, collection tier and layer of each 2ms
     × types gps_mock_suspected true-or-null, and only it among them 1ms
     × never lets the heuristics decide alone (C210.5) 3ms
     × are flow-provisional, review-rule capable and in the default set 1ms
     × names the inputs each reads 1ms
     × gives the IP-distance kilometres and marks it approximate 1ms
     × serves the provisional location constants the heuristics apply 1ms
     × keeps the registry at 25 entries 5ms
 FAIL  src/signal-registry-web-parity.test.ts > ... > sit after app_recognized and before the list count, in this order
AssertionError: expected [ 'inquiry/list_match_count' ] to deeply equal [ Array(7) ]
 FAIL  ... > records tier, stage, collection tier and layer of each
Error: no inquiry/gps_precision_meters

$ (cd packages/checks && pnpm exec vitest run src/signals/location.test.ts src/signals/compute-web-parity.test.ts)
 FAIL  src/signals/location.test.ts [ src/signals/location.test.ts ]
Error: Cannot find module './location.js' imported from .../packages/checks/src/signals/location.test.ts
 FAIL  src/signals/compute-web-parity.test.ts > inquiry/gps_precision_meters > reads collection_disabled when the template does not opt in
AssertionError: expected { value: undefined, detail: undefined } to match object { value: null, detail: { …(1) } }
 FAIL  src/signals/compute-web-parity.test.ts > inquiry/gps_ip_distance_km > is the kilometres from the best reading to the session IP point, approximate
AssertionError: expected undefined to be 111 // Object.is equality
 ... (15 failed)

$ (cd apps/api && pnpm exec vitest run src/routes/flow/signals-location.test.ts)
     × reports location: true after consent when the version opts in 2247ms
     × opts in without session integrity, and then accepts a location-only body 655ms
     × keeps location under its tier, motion and the clock under integrity, sealed 567ms
     × drops location silently without the tier, keeping the rest 543ms
     × drops motion and the clock without session integrity 552ms
      Tests  5 failed | 2 passed (7)

$ (cd packages/contracts && pnpm exec vitest run)   # the lead's contract change alone
 FAIL  src/flow-signals.test.ts > signal-config (C90.6) > collects the default set unless named, with on-signal off and no rules
AssertionError: expected { collect: 'default', …(3) } to deeply equal { collect: 'default', …(2) }
 FAIL  src/inquiry-signals.test.ts > the signal-config member (C90.6) > is taken by a new version and served resolved
AssertionError: expected false to be true // Object.is equality
```

The two passing API cases (`leaves location out when the version does not opt in`, `still refuses every body before consent`) state behaviour that already held.

## GREEN

Implementation: the vocabulary codes (contracts `signals.ts`, mirrored in checks `vocabulary.ts`), the registry entries, `LOCATION_SIGNAL_CONSTANTS`, the `device-location` collection tier and the `kilometers` unit (core), the bins (core analytics), `location.ts` and the six computations (checks), `collectsLocation`, the tier in `collectionTiersOf`, `keptSignals` and the job input (API). Then the goldens that enumerate the registry or the vocabulary were updated (registry lists and digests, flow-provisional table, compute goldens, analytics counts 19 to 25, the served `signal-config`).

One test was corrected after its first GREEN run: it compared the stored receive time with the wall clock, but the API's clock is fixed in tests (`expected 1792497600000 to be greater than or equal to 1795967341816`); it now checks that the server stamped its own integer time, not the client's.

```
$ (cd packages/contracts && pnpm exec vitest run src/signals.test.ts src/flow-signals-location.test.ts src/flow-signals.test.ts src/inquiry-signals.test.ts)
 Test Files  4 passed (4)
      Tests  44 passed (44)

$ (cd packages/core && pnpm exec vitest run --coverage)
 Test Files  71 passed (71)
      Tests  2023 passed (2023)
All files          |   99.24 |     94.5 |   99.73 |   99.21 |

$ (cd packages/checks && pnpm exec vitest run)
 FAIL  src/matching/build-nicknames.test.ts > the committed nicknames.json > is exactly what the builder makes of the committed inputs   # CRLF, see above
      Tests  1 failed | 3967 passed (3968)

$ for p in contracts core checks; do (cd packages/$p && pnpm exec tsc --noEmit); done   # no output, exit 0
$ (cd apps/api && pnpm exec tsc --noEmit)   # exit 0
```

The final runs (contracts and checks with coverage, the affected API files, lint and format) are recorded in the next section.

## Final runs

```
$ (cd apps/api && pnpm exec vitest run <the 22 affected files: every unit test naming signal-config, the registry, flow/signals or the analytics signals, plus routes/flow/session, jobs/signals/process, jobs/flow/signal-snapshot, services/analytics>)
 Test Files  22 passed (22)
      Tests  237 passed (237)

$ (cd packages/contracts && pnpm exec vitest run --coverage --exclude src/client-view-members.export.test.ts)   # the CRLF artefact
 Test Files  121 passed (121)
      Tests  4914 passed (4914)
All files          |   98.98 |    92.32 |   98.24 |   98.98 |

$ (cd packages/checks && pnpm exec vitest run --coverage --exclude src/matching/build-nicknames.test.ts)   # the CRLF artefact
 Test Files  190 passed (190)
      Tests  3953 passed (3953)
All files          |   98.76 |    91.49 |   99.37 |   98.75 |
  compute.ts       |   99.07 |    95.35 |     100 |   98.96 |
  location.ts      |   98.07 |    89.74 |     100 |   97.72 |

$ (cd packages/core && pnpm exec vitest run --coverage)
 Test Files  71 passed (71)
      Tests  2023 passed (2023)
All files          |   99.24 |     94.5 |   99.73 |   99.21 |

$ pnpm exec tsc --noEmit   # contracts, core, checks, apps/api: exit 0, no output
$ pnpm exec eslint <the changed files of contracts, core, checks, apps/api>   # no problems
$ prettier --check --end-of-line auto <every changed file>   # clean after --write on 8 files
```

The full API suite (872 unit files) was not run in this slice; the 22 files above are every API unit test that names the signal registry, the signal vocabulary, `signal-config` or `POST /flow/signals`. `docs/checks/catalog.md` was patched with the six rows `render catalog` produced (the route-table collector does not run on Windows, `ERR_UNSUPPORTED_ESM_URL_SCHEME`, and this render also dropped the calibration summaries, so only the signal rows and the count were taken); `docs/migration/from-persona.md` is the render's output.

## Wave 2: environment, WebView, address change, shortcuts, off-hours, language

Tests written first: `packages/core/src/signal-registry-web-parity-2.test.ts`, `packages/checks/src/signals/compute-web-parity-2.test.ts`, an `X-Requested-With` case in `request-headers.test.ts`, and three cases appended to `apps/api/src/routes/flow/signals-location.test.ts` (the wave-1 exact-component assertions there and three in `signals.test.ts` gained `'address-changed': false`). One exception to test-first: the web-only refine of `flowSignalsSchema` (`environment` refused from the Android SDK) was written before its test in `flow-signals-location.test.ts`, which passed on its first run.

### RED

```
$ (cd packages/core && pnpm exec vitest run src/signal-registry-web-parity-2.test.ts)
     × sit after timezone_ip_mismatch and before the list count, in this order 25ms
     × records tier, stage, collection tier, layer, type and version of each 2ms
     × never lets the heuristics decide alone 3ms
     × names the inputs each reads 1ms
     × serves the provisional constants the heuristics apply 1ms
     × bins each value 4ms
      Tests  6 failed (6)

$ (cd packages/checks && pnpm exec vitest run src/signals/compute-web-parity-2.test.ts src/signals/request-headers.test.ts)
 FAIL  src/signals/compute-web-parity-2.test.ts > inquiry/virtual_camera_suspected > is true when any body says so, and never false
 FAIL  src/signals/compute-web-parity-2.test.ts > inquiry/web_emulator_suspected > reads a software renderer or a mobile device without touch
 FAIL  src/signals/compute-web-parity-2.test.ts > inquiry/web_emulator_suspected > is null with not_web for an Android SDK session
 FAIL  src/signals/compute-web-parity-2.test.ts > inquiry/webview_detected > reads the WebView token, in-app browser markers and X-Requested-With
 ... (13 failed)

$ (cd apps/api && pnpm exec vitest run src/routes/flow/signals-location.test.ts)
     × opts in without session integrity, and then accepts a location-only body
     × drops location silently without the tier, keeping the rest
     × drops motion and the clock without session integrity
     × keeps the environment under integrity, with X-Requested-With and an unchanged address
     × records that a body came from another address, never the address itself
     × drops the environment without session integrity
      Tests  6 failed | 4 passed (10)
```

### GREEN

```
$ (cd packages/contracts && pnpm exec vitest run --coverage --exclude src/client-view-members.export.test.ts)
 Test Files  121 passed (121)
      Tests  4916 passed (4916)
All files          |   98.98 |    92.33 |   98.24 |   98.98 |

$ (cd packages/core && pnpm exec vitest run --coverage)
 Test Files  72 passed (72)
      Tests  2029 passed (2029)
All files          |   99.24 |     94.5 |   99.73 |   99.21 |

$ (cd packages/checks && pnpm exec vitest run --coverage --exclude src/matching/build-nicknames.test.ts)
 Test Files  191 passed (191)
      Tests  3966 passed (3966)
All files          |   98.73 |    91.55 |   99.38 |   98.72 |
  compute.ts       |   99.28 |    96.12 |     100 |    99.2 |
  environment.ts   |    86.2 |    86.36 |     100 |    86.2 |

$ (cd apps/api && pnpm exec vitest run <the same 22 affected files>)
 Test Files  22 passed (22)
      Tests  240 passed (240)
$ (cd apps/api && pnpm exec vitest run src/routes/flow/signals-location.test.ts src/routes/flow/signals.test.ts)   # after the lint fix
      Tests  25 passed (25)

$ pnpm exec tsc --noEmit   # contracts, core, checks, apps/api: exit 0
$ pnpm exec eslint <the wave-2 files>   # one prefer-optional-chain error in flow-signals.ts, fixed; then clean
$ prettier --check --end-of-line auto <the wave-2 files>   # All matched files use Prettier code style!
```
