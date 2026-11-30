# Dependabot's npm minor-and-patch group of 2026-11-30 (TDD evidence)

Pull request #22 (`dependabot/npm_and_yarn/npm-minor-and-patch-3525adae1d`) bumps 41 npm
dependencies on top of `main` with ioredis 6 (pull request #9). It supersedes #20
(`...-af7cde9812`, 40 updates), which Dependabot closed; #22 adds i18next 27.1.3. The fixes were
made on #20's branch and carried to #22 by cherry-pick. #20's CI run (46472136778) failed lint,
format, node, unit-api 1-3, unit-dashboard 1, unit-db, integration and e2e; #22 carries the same
bumps, so the same failures.

## RED: what CI reported, and the cause of each

| Job | CI output | Cause |
|---|---|---|
| format | `[warn] apps/flow/src/i18n/locales/ar.ts`, `[warn] apps/flow/src/steps/crypto-wallet/locales/ar.ts` | Prettier 3.10 measures Arabic strings narrower, so three keys now fit on one line |
| lint (flow) | `` `rollupOptions` is deprecated. Use `rolldownOptions` instead  @typescript-eslint/no-deprecated `` (2) | Vite 8.3.8 deprecates `build.rollupOptions` |
| lint (flow, then api, emrtd, node locally) | `This value is used where an instance of class ... is expected  @typescript-eslint/no-unsafe-class-instance-assignment` | typescript-eslint 8.73 adds this rule to `strictTypeChecked`; all but three hits are in test files |
| node (db typecheck), unit-db, unit-api, integration | `src/testing.ts(25,24): error TS2307: Cannot find module '@electric-sql/pglite/vector'`; `"./vector" is not exported ... from package .../@electric-sql/pglite` | PGlite 0.5 moved pgvector to a separate package, `@electric-sql/pglite-pgvector` |
| e2e | `GuidanceAssetError: The guidance file .../onnxruntime-web@1.31.1/.../ort-wasm-simd-threaded.wasm has SHA-256 4b884c20..., not the pinned 3398c10d...` | onnxruntime-web 1.31.1 ships a new WASM; the flow pins 1.30.0's by SHA-256 |
| unit-api, unit-dashboard 1, node (hidden behind the failures above) | the dependency ledger tests (below) | exact pins and licence rows that the bumped versions no longer match |

The dependency ledger tests, run locally against the bumped lockfile with their old expectations:

```text
$ (apps/api) pnpm exec vitest run src/mail/dependencies.test.ts src/oidc-dependencies.test.ts --coverage.enabled=false
AssertionError: expected '10.6.0' to be '10.1.6' // Object.is equality
AssertionError: expected Set{ '  openid-client@6.9.0' } to deeply equal Set{ '  openid-client@6.8.8' }
AssertionError: expected Set{ '  jose@6.2.17' } to deeply equal Set{ '  jose@6.2.12' }
      Tests  6 failed | 10 passed (16)
$ (apps/dashboard) pnpm exec vitest run src/chart-dependencies.test.ts --coverage.enabled=false
AssertionError: d3-scale: expected '# Third-party licenses ...' to match /\| d3-scale \| 4\.0\.3 \(/
      Tests  3 failed | 4 passed (7)
$ (packages/checks) pnpm exec vitest run src/user-agent-dependencies.test.ts --coverage.enabled=false
AssertionError: expected 'packages:\n  - apps/*\n  - packages/*…' to match /^ {2}bowser: 2\.14\.1$/m
      Tests  1 failed | 1 passed (2)
$ (packages/config) pnpm exec vitest run src/release-11g-pins.test.ts --coverage.enabled=false
AssertionError: expected 'packages:\n  - apps/*\n  - packages/*…' to match /^ {2}next: 16\.4\.5$/m
      Tests  1 failed | 8 passed (9)
$ (packages/workflow-engine) pnpm exec vitest run src/dependencies.test.ts --coverage.enabled=false
AssertionError: expected 'packages:\n  - apps/*\n  - packages/*…' to contain '\n  bullmq: 6.3.14\n'
AssertionError: expected Set{ '  cron-parser@5.10.4' } to deeply equal Set{ '  cron-parser@5.10.2' }
      Tests  4 failed | 8 passed (12)
$ (packages/config) pnpm turbo run test   (src/supply-chain-pins.test.ts)
AssertionError: expected '# Third-party licenses ...' to contain '| eslint-plugin-security | 4.2.0 (202…'
AssertionError: expected '4.2.1' to be '4.2.0' // Object.is equality
AssertionError: expected Set{ '  eslint-plugin-security@4.2.1' } to deeply equal Set{ '  eslint-plugin-security@4.2.0' }
```

The full lint, run locally once the CI-visible failures were fixed, found the api's four:

```text
apps/api/src/jobs/report-types/provider-testing.ts  62:24   This object literal is used where an instance of class `Db` is expected
apps/api/src/services/exports/report-bulk.ts        126:14  This value is used where an instance of class `File` is expected, but was not created by its constructor
apps/api/src/services/importers/upload.ts           59:14   This value is used where an instance of class `File` is expected, but was not created by its constructor
apps/api/src/webhooks/http-sender.ts                53:43   `verbatim` is deprecated. Please use `order` option  @typescript-eslint/no-deprecated
```

## The changes

- **Prettier**: `prettier --write` on the two Arabic catalogs (layout only).
- **Vite**: `rolldownOptions` in `apps/flow/src/client-bundles.test.ts` and
  `apps/flow/src/i18n/pseudo-locale-bundle.test.ts`.
- **typescript-eslint**: `eslint.config.js` keeps `no-unsafe-class-instance-assignment` for the
  sources and turns it off for `**/*.test.{ts,tsx}`, where the hits are deliberate stand-ins
  (`{} as Db` fakes, `{ url, method } as IncomingMessage`, asn1js parse results narrowed to the
  block the fixture built, a `Readable` for a `ReadStream`). In the sources: the two multipart
  readers type their file part as the `FormData` entry it is (undici's `File`, not the global
  one); the report test kit (`provider-testing.ts`) keeps its `{} as Db` stand-in with a reasoned
  disable; the webhook resolver passes `order: 'verbatim'` instead of the deprecated
  `verbatim: true` (the same unsorted order).
- **PGlite, pinned back to 0.4.6** (`packages/db/package.json`): moving to 0.5 needs the new
  dependency `@electric-sql/pglite-pgvector`, which this change does not add. `.github/dependabot.yml`
  ignores `@electric-sql/pglite` `>=0.5.0` until it is adopted on purpose.
- **onnxruntime-web, pinned back to 1.30.0** (`apps/flow/package.json`): whether to move the ONNX
  Runtime pin to 1.31.1 is the owner's open decision KP11-9 (`docs/release/checklist.md`), and the
  move also needs new SHA-256 pins, notices and Eigen's source location from ONNX Runtime's tag.
  `.github/dependabot.yml` ignores `onnxruntime-web` `>=1.31.0` until KP11-9 is decided.
- **cron-parser at 5.10.4** (catalog): bullmq 6.7.6 pins `cron-parser` 5.10.4 exactly, so the
  catalog takes the same version and the lockfile keeps a single cron-parser (the group had
  proposed 5.10.6 beside it).
- **The ledger**: the pin tests above move to the new versions, and `THIRD_PARTY_LICENSES.md`'s
  rows to the versions, release dates and copyright lines of the group (licences unchanged:
  nodemailer is still MIT-0 under Q11, d3 still ISC). The catalog comments that named the old
  versions are updated.

## GREEN

Local (Windows host, Node 22.22.0, pnpm 12.14.0), on the branch with these changes:

```text
$ pnpm install --frozen-lockfile                                    Done
$ pnpm format:check                                                 All matched files use Prettier code style!
$ NODE_OPTIONS=--max-old-space-size=8192 pnpm turbo run lint --continue --concurrency=2
                                                                    19 of 20 green; api's four hits above, then
$ (apps/api) pnpm exec eslint <the four files>                      rc 0
$ (on #22, after the cherry-picks) NODE_OPTIONS=--max-old-space-size=8192 pnpm turbo run lint --force
                                                                    Tasks: 20 successful, 20 total
$ pnpm turbo run typecheck --continue --concurrency=3               Tasks: 20 successful, 20 total
$ (each package) pnpm exec vitest run <the pin test> --coverage.enabled=false
  apps/api src/mail/dependencies.test.ts src/oidc-dependencies.test.ts   Tests  16 passed (16)
  apps/dashboard src/chart-dependencies.test.ts                          Tests  7 passed (7)
  packages/checks src/user-agent-dependencies.test.ts                    Tests  2 passed (2)
  packages/config src/release-11g-pins.test.ts                           Tests  9 passed (9)
  packages/config src/supply-chain-pins.test.ts                          Tests  50 passed (50)
  packages/workflow-engine src/dependencies.test.ts                      Tests  12 passed (12)
$ pnpm turbo run test --continue --filter='!@openverify/api' --filter='!@openverify/dashboard'
  @openverify/db        Tests  1 failed | 2394 passed (2395)   (PGlite 0.4.6 with pgvector: the template builds)
  @openverify/watchlist Tests  840 passed (840)
```

The local failures left are the Windows host's. Each of these fails the same way on a `main`
worktree on the same host: config `eslint-security.test.ts` (back-slashed paths), dashboard
`server.test.ts` and `origin-checks.test.ts`, flow-spec `migrate.test.ts`, flow
`server-streaming.test.ts`, e2e `env` and `processes`, sdk-react `pack-*`, docs-tools
`route-table` and demo-web `app`. Two were not re-run on `main`, their errors being the host's:
db `testing.test.ts` (`ENOENT ... scandir 'C:\C:\ovnpm\apps'`) and workflow-engine
`code-runner/*` (`listen EACCES` on a Unix socket). The api suite, the integration suite
(Testcontainers) and the e2e suites run in CI.

On #22, `THIRD_PARTY_LICENSES.md`'s BullMQ and ioredis row takes both bumps (6.7.6, 6.0.0), the
i18next row reads 27.1.3, and `pnpm install` regenerated the lockfile from #22's with the holds
above (pglite 0.4.6, onnxruntime-web 1.30.0, cron-parser 5.10.4).
