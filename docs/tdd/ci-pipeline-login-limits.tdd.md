# fix/ci-pipeline: the console login limits as install settings (the e2e job's 429s)

Branch `fix/ci-pipeline` (PR #2), 2026-11-29. Two optional API settings for C4/C246.1's login limiter,
defaulting to today's limits, and the disposable e2e stack raising the per-address one.

## RED: the e2e job

CI run 46301274558, job "e2e (mocked flow suite; full stack in Chromium ...)", step `pnpm e2e`
(`gh run view 46301274558 --log-failed`): 8 failed, every one late in the run (tests 179 to 191 of about 200),
7 of them with the same answer from `POST /api/v1/dashboard/sessions` and the 8th a sign-in page that never left
`/login`:

```
1) [chromium] › tests/ui-workflow-ops.spec.ts:192:1 › a webhook's edit form shows its workflow filter (C143.4)
   Error: Sign-in answered 429: {"type":"about:blank","title":"Too Many Requests","status":429,
   "detail":"Too many sign-in attempts. Try again later.","instance":"/api/v1/dashboard/sessions",...}
2) [chromium] › tests/ui-workflows.spec.ts:34:1 › a developer creates, outlines by keyboard, ...
   Error: expect(page).not.toHaveURL(expected) failed
3) tests/un-opt-in.spec.ts:22:1            Error: Sign-in answered 429: ... Too many sign-in attempts ...
4) tests/webhook-failure-alert.spec.ts:26:1 Error: Sign-in answered 429: ...
5) tests/workflow-code.spec.ts:19:1        Error: Sign-in answered 429: ...
6) tests/workflow-https.spec.ts:32:1       Error: Sign-in answered 429: ...
7) tests/workflow-report-review.spec.ts:23:1 Error: Sign-in answered 429: ...
8) tests/workflow-slack.spec.ts:23:1       Error: Sign-in answered 429: ...
  8 failed
```

No test failed before them; on other runs the same suite passes, so the run sits at the limit.

## Cause

- The API's login limiter is `createSharedLoginRateLimiter` (`apps/api/src/container.ts`, C246.1), the Valkey
  limiter with `LOGIN_LIMITS` (`packages/contracts/src/console-auth.ts`): 50 attempts per client address and 10 per
  normalised email in a fixed 15-minute window. Every attempt counts, successful or not; a session resets only the
  email's key. Neither limit could be set.
- The e2e suite (Playwright, `workers: 1`) signs in from 127.0.0.1 every time: `e2e/tests/support/ui.ts` keeps the
  seeded operators' sessions, but many specs sign in fresh, invited and MFA operators on purpose.
- The failing specs sign in different operators one after another, and a successful sign-in resets the email's key,
  so it is the per-address key that reaches 50: the per-email limit is not involved and keeps its default.

## RED: the tests (written first)

- `apps/api/src/config-login-limits.test.ts`: `config.loginLimits` defaults to `LOGIN_LIMITS` in the API and the
  worker; reads both variables; refuses `0`, `-1`, `100001`, `1.5` and `many` per address and `0`, `1001` and `ten`
  per email; in production the API warns `login_limit_raised` once per raised limit, naming the variable and never its
  value; no warning at or below the defaults, outside production or in the worker; both are registered (C277.2) for
  the API, not secrets, with their defaults, and the description says raising them weakens brute-force protection.
- `apps/api/src/operator-auth/login-rate-limiter-limits.test.ts`: `createSharedLoginRateLimiter({ limits })` hands
  them to `createValkeyLoginRateLimiter` with C246.1's window; without `limits` it passes none.
- `apps/api/src/container-login-limits.test.ts`: the container builds the shared limiter with `config.loginLimits`
  (configured, and the defaults).
- `e2e/src/env.test.ts`: `generateE2eEnv` sets `OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP` to
  `E2E_LOGIN_RATE_LIMIT_PER_IP` (1000) and does not set the per-email variable.

```
$ cd apps/api && npx vitest run src/config-login-limits.test.ts src/operator-auth/login-rate-limiter-limits.test.ts \
    src/container-login-limits.test.ts --reporter=verbose
 × ... passes both limits to the Valkey limiter with C246.1 window
   → expected "vi.fn()" to be called with arguments: [ ObjectContaining{…} ]
 × ... keeps C246.1's limits by default in the api      → expected undefined to deeply equal { perAddress: 50, perEmail: 10 }
 × ... keeps C246.1's limits by default in the worker   → expected undefined to deeply equal { perAddress: 50, perEmail: 10 }
 × ... reads both limits                                → expected undefined to deeply equal { perAddress: 1000, perEmail: 20 }
 × ... refuses 0 as the per-address limit (and -1, 100001, 1.5, many; per email 0, 1001, ten)
   → expected loadConfig to throw a ConfigError
 × ... warns once per raised limit in production, ...   → expected [] to deeply equal [ …(2) ]
 × ... registers OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP for the API, ...    → expected undefined to match object { default: '50', ... }
 × ... registers OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL for the API, ... → expected undefined to match object { default: '10', ... }
 × ... the container's login limiter > uses the configured limits       → expected "vi.fn()" to be called with arguments
 × ... the container's login limiter > uses C246.1's limits by default  → expected "vi.fn()" to be called with arguments
 Test Files  3 failed (3)
      Tests  17 failed | 2 passed (19)

$ cd e2e && npx vitest run src/env.test.ts
 × raises only the per-address login limit, for the suite's sign-ins from one address (C246.1)
   AssertionError: expected undefined to be 'undefined'
```

The two tests that passed in RED are the negative ones (no warning; no `limits` without options), which hold before
and after. `e2e/src/env.test.ts` has two more failures on this Windows machine, before and after the change (checked
with the change stashed): `NODE_EXTRA_CA_CERTS` is a `C:\...` path with backslashes, which the env-file format refuses;
on Linux CI they pass.

## GREEN (the change)

- `apps/api/src/config.ts`: `OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP` (`wholeNumber(1, 100000)`) and
  `OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL` (`wholeNumber(1, 1000)`) in the zod `SCHEMAS`; `config.loginLimits`
  (`perAddress`, `perEmail`) defaulting to `LOGIN_LIMITS`; in production mode the API process adds one start-up
  warning per raised limit (`login_limit_raised`, logged once at `warn` by `logStartupWarnings`). The pattern is
  C249.1's warning, not a refusal: raising the per-address limit is legitimate where many operators share an address.
- `apps/api/src/config-registry.ts`: both entries (api, not secret, defaults `50` and `10`).
- `apps/api/src/operator-auth/login-rate-limiter.ts`: `SharedLoginRateLimiterOptions.limits`, handed to the Valkey
  limiter with `LOGIN_LIMITS.windowSeconds`; `apps/api/src/container.ts` passes `config.loginLimits`. The window, the
  Lua script, the keys and the fail-closed answer are unchanged; the in-process limiter is untouched.
- The e2e stack: `e2e/src/env.ts` writes `OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP=1000` (`E2E_LOGIN_RATE_LIMIT_PER_IP`,
  with a comment citing this run) into `e2e/.env.e2e`, which the host API process reads (the CI job's mode); in
  images mode `infra/docker-compose.yml` hands both variables to the api service from the same env file, at 50 and 10
  when unset. No production default changes.
- `.env.example` declares both at their defaults; `infra/tests/compose.test.sh` checks that, and that compose hands
  them to the API at the defaults.
- Docs: `docs/self-hosting/configuration.md` regenerated (`node ... src/cli.ts render selfhost` in
  `packages/docs-tools`, the `docs:selfhost` script's command; `render security` and `render records` wrote no change);
  `docs/security/threat-model.md` B4-S1 says the limits are defaults an install may change, that raising them weakens
  the control and that production warns; `docs/PROGRESS.md`.

```
$ cd apps/api && npx vitest run src/config-login-limits.test.ts src/operator-auth/login-rate-limiter-limits.test.ts \
    src/container-login-limits.test.ts src/config-registry.test.ts src/config-registry-11c.test.ts src/config.test.ts \
    src/config-phase11b.test.ts src/config-phase11.test.ts src/operator-auth/login-rate-limiter.test.ts \
    src/operator-auth/valkey-login-rate-limiter.test.ts src/container.test.ts
 Test Files  11 passed (11)
      Tests  230 passed (230)

$ cd e2e && npx vitest run src/env.test.ts
      Tests  2 failed | 26 passed (28)     # the two Windows-path failures above, unchanged

$ docker compose -f infra/docker-compose.yml --env-file .env.example --profile app config api | grep LOGIN_RATE
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL: "10"
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP: "50"
$ ... --env-file .env.example --env-file <file with OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP=1000> ... config api | grep LOGIN_RATE
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL: "10"
      OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP: "1000"
```

## Checks run locally (Windows, `C:/ovci`)

- `apps/api`: `npx tsc --noEmit` exit 0; `npx eslint` on the seven changed files exit 0.
- `e2e`: `npx tsc --noEmit` exit 0; `npx eslint src/env.ts src/env.test.ts` exit 0.
- `npx prettier --check` on every changed TypeScript, YAML and Markdown file: clean (two new tests reformatted first).
- `apps/api`, the whole unit suite (`npx vitest run --coverage`): `Tests 19 failed | 11046 passed (11065)`, 11 files.
  None touches the configuration, the login limiter or the container; each depends on this machine: Unix file
  modes under `/tmp` (`seed/load-seed`, `sync/runner`), the clamd Unix socket (`attachment-scanner/scanner`), `\`
  path separators in the source scans (`cross-tenant.source`, `list-writes`, `integration-rustfs`,
  `selfie-contract`), a Windows code page (`importers/read-file`), the C7 fixture path (`seed/dev-seed`) and two
  timing-bound tests (`lists-benchmark`, `transaction-routes`). Linux CI is the judge of the whole suite and of its
  80% coverage gate (a failed run prints no coverage table).
- `e2e`, the whole unit suite: `Tests 6 failed | 156 passed (162)`: the two env-file path tests above and four
  process-group tests in `processes.test.ts` (POSIX signals), all Windows-only and untouched.
- `packages/docs-tools`, the whole suite: `Tests 1 failed | 447 passed (448)`: `catalog/route-table.test.ts`, which
  fails the same way with the change stashed (`ERR_UNSUPPORTED_ESM_URL_SCHEME`: a `c:` path given to the ESM
  loader); the self-hosting reference's fresh-render test passes.
- Not run here: `infra/tests/compose.test.sh --static-only` (no `jq` on this machine; CI runs it), and the e2e
  suite itself (CI's e2e job must show the late specs signing in).
