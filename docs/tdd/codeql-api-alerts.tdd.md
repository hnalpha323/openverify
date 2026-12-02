# CodeQL code-scanning alerts in `apps/api`

Triage of the 34 open CodeQL alerts in `apps/api` (numbers from the repository's code-scanning tab). Each alert was read against the code and its data flow. A real or cheaply removable weakness is fixed here, test first. The others are dismissed on GitHub with the reason given in the table.

## Fixes

| Alert | Rule | Where | Fix |
|---|---|---|---|
| 2 | `js/polynomial-redos` | `operator-auth/oidc/issuer.ts` | `/\/+$/` (quadratic on a long run of `/` that does not end the string) replaced by a linear trailing-slash trim. The issuer is schema-bounded at 2,048 characters, but the function is exported and the fix is free. |
| 3 | `js/polynomial-redos` | `services/api-keys.ts` | `/(\d+\.\d+\.\d+\.\d+)$/` (quadratic on a long run of digits) replaced by reading the text after the last `:`. The CIDR is validated by `z.cidrv6` first, so this is defence in depth. |
| 43, 44 | `js/incomplete-multi-character-sanitization` | `services/templates/fields.ts` | `strip-html` removed `<…>` pairs once, so an unclosed tag (`maps <script src=x`) or a nested one (`<scr<script>ipt>`) left a `<` that could open an element. It now removes tags with `/<[^<>]*>/gu`, then every remaining `<`. The old `/<[^>]*>/gu` was also quadratic on a run of `<`; the new pair is linear. |
| 45 | `js/unvalidated-dynamic-method-call` | `services/list-filters/inquiries.ts` | `filter[list-match]` picked its condition from a plain object, so `constructor` dispatched to `Object` (a bogus `{}` condition) and `hasOwnProperty` threw. The query schemas allow only the enum today; the table is now a `Map`, so an inherited name finds nothing. |
| 48 | `js/file-system-race` | `network/sync.ts` | `readImport` used `stat(path)`, then `open(path)`, then read `size` bytes into `Buffer.allocUnsafe(size)`. A file that shrank between the two calls left uninitialised memory in the buffer, and the cap was checked against whatever file was at the path first. It now opens once, sizes the open handle (`handle.stat()`), reads in a loop, and answers only the bytes read. |
| 83 | `js/regex/missing-regexp-anchor` | `routes/server/reports.test.ts` | The assertion `/^\/api\/v1\/reports\?filter%5Bstatus%5D\|filter\[status\]=pending/` passed if either alternative matched anywhere. It now checks the path prefix, then reads `filter[status]` from the next link's query with `URL.searchParams` (a regex form tripped `security/detect-unsafe-regex`). Test only; still 14/14. |

## RED

The new and extended tests, before the fixes (`--coverage.enabled=false`, because the package's coverage gate fails on any partial run):

```text
$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false \
    src/services/list-filters/inquiries.test.ts src/operator-auth/oidc/issuer.test.ts \
    src/services/api-keys-host-bits.test.ts src/services/templates/fields.test.ts \
    src/network/sync-read-import.test.ts
 ❯ src/operator-auth/oidc/issuer.test.ts (7 tests | 1 failed) 2335ms
     × trims trailing slashes in linear time 2322ms
 ❯ src/services/list-filters/inquiries.test.ts (2 tests | 1 failed) 23ms
     × dispatches only to its own conditions, never to an inherited member 14ms
 ❯ src/network/sync-read-import.test.ts (2 tests | 1 failed) 48ms
     × answers the bytes of the file it opened, whatever size a path stat answered 23ms
 ❯ src/services/api-keys-host-bits.test.ts (2 tests | 1 failed) 1339ms
     × reads an address of many digits in linear time 1329ms
 ❯ src/services/templates/fields.test.ts (9 tests | 1 failed) 3681ms
     × leaves no `<` to open a tag, even from an unclosed or nested one (CodeQL alerts 43, 44) 21ms
 FAIL  src/network/sync-read-import.test.ts > readImport (C92.2 imports) > answers the bytes of the file it opened, whatever size a path stat answered
AssertionError: expected 64 to be 6 // Object.is equality
 FAIL  src/services/api-keys-host-bits.test.ts > hasHostBits > reads an address of many digits in linear time
AssertionError: expected 1321.8243999999995 to be less than 250
 FAIL  src/operator-auth/oidc/issuer.test.ts > isMultiTenantIssuer on long input (CodeQL js/polynomial-redos, alert 2) > trims trailing slashes in linear time
AssertionError: expected 2315.8909000000003 to be less than 250
 FAIL  src/services/list-filters/inquiries.test.ts > filter[list-match] (C165.3) > dispatches only to its own conditions, never to an inherited member
AssertionError: constructor: expected [ {} ] to have a length of +0 but got 1
 FAIL  src/services/templates/fields.test.ts > the other write paths (C149.3, C149.5) > leaves no `<` to open a tag, even from an unclosed or nested one (CodeQL alerts 43, 44)
AssertionError: expected { bio: 'maps <script src=x' } to deeply equal { bio: 'maps script src=x' }
 Test Files  5 failed (5)
      Tests  5 failed | 17 passed (22)
```

Each failure is the intended one:
- the two regular expressions take over a second on 40,000 to 50,000 characters;
- `constructor` adds a condition;
- a stale path size (simulated by mocking `stat` from `node:fs/promises`) gives a 64-byte buffer for a 6-byte file;
- an unclosed `<script` survives `strip-html`.

To make `readImport` testable, the only change made before RED was adding `export` to it. That change has no effect on behaviour.

## GREEN

```text
$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false --reporter=verbose <the same five files>
 ✓ ... isMultiTenantIssuer on long input (CodeQL js/polynomial-redos, alert 2) > trims trailing slashes in linear time 4ms
 ✓ ... isMultiTenantIssuer on long input (CodeQL js/polynomial-redos, alert 2) > still treats a shared issuer with trailing slashes as shared 1ms
 ✓ ... filter[list-match] (C165.3) > adds one condition for each known value 8ms
 ✓ ... filter[list-match] (C165.3) > dispatches only to its own conditions, never to an inherited member 2ms
 ✓ ... hasHostBits > tells a network address from one with host bits set 7ms
 ✓ ... hasHostBits > reads an address of many digits in linear time 1ms
 ✓ ... readImport (C92.2 imports) > reads the whole file under the cap, and refuses one over it 25ms
 ✓ ... readImport (C92.2 imports) > answers the bytes of the file it opened, whatever size a path stat answered 17ms
 ✓ ... the other write paths (C149.3, C149.5) > answers the values to write with strip-html applied, and points into a screen submission 15ms
 ✓ ... the other write paths (C149.3, C149.5) > leaves no `<` to open a tag, even from an unclosed or nested one (CodeQL alerts 43, 44) 39ms
 Test Files  5 passed (5)
      Tests  22 passed (22)

$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false <the five files> \
    src/network/sync.test.ts src/services/list-filters/list-filters.test.ts \
    src/services/inquiry-fields-strip-html.test.ts src/routes/server/api-keys.test.ts
 Test Files  9 passed (9)
      Tests  105 passed (105)

$ pnpm --filter @openverify/api exec vitest run --coverage.enabled=false src/routes/server/reports.test.ts
 Test Files  1 passed (1)
      Tests  14 passed (14)

$ pnpm --filter @openverify/api typecheck     # clean
$ pnpm --filter @openverify/api lint          # clean
```

The first lint run flagged two test-only lines (`no-misused-spread` on the mocked `Stats`, `detect-unsafe-regex` on the regrouped report assertion); both were rewritten, and the `readImport` test was re-run against the old `stat`-then-`open` code to confirm it still fails for the same reason (`expected 64 to be 6`).

## Every alert

| # | Rule | Location (`apps/api/src/`) | Outcome |
|---|---|---|---|
| 2 | polynomial-redos | `operator-auth/oidc/issuer.ts:34` | **Fixed** (linear trim) |
| 3 | polynomial-redos | `services/api-keys.ts:143` | **Fixed** (no regex; input was already `z.cidrv6`-bounded) |
| 15 | missing-rate-limiting | `container.ts:593` | Dismissed, false positive: an `onReady` startup hook, not a request handler |
| 16 | missing-rate-limiting | `plugins/principal-auth.ts:264` | Dismissed, won't fix: authenticated requests are counted by the C12 `api` policy in the next `onRequest` hook (`plugins/rate-limit.ts`, registered after `principalAuth` in `app.ts`); a bad token fails after one hash lookup, and keys and sessions carry 256 random bits |
| 17 | missing-rate-limiting | `plugins/rate-limit.test.ts:100` | Dismissed, used in tests |
| 18 | missing-rate-limiting | `routes/dashboard/admin.ts:110` | Dismissed, won't fix: the `authenticateOperator` hook; dashboard routes need a 256-bit session token, and since 2026-12-02 each signed-in console request is counted under the `api` policy per session ([console-session-rate-limit.tdd.md](console-session-rate-limit.tdd.md)), in a plugin hook CodeQL does not model |
| 19 | missing-rate-limiting | `routes/dashboard/index.ts:85` | Dismissed, won't fix: same as 18 |
| 20 | missing-rate-limiting | `routes/dashboard/mfa-factors.ts:236` | Dismissed, won't fix: WebAuthn registration options for the signed-in operator's own account, behind a session |
| 21 | missing-rate-limiting | `routes/dashboard/mfa-factors.ts:262` | Dismissed, won't fix: WebAuthn registration verify, behind a session, bound to a single-use challenge |
| 22 | missing-rate-limiting | `routes/dashboard/sessions.ts:99` | Dismissed, false positive: password login is throttled per address and per email by the C4 login limiter (`operator-auth/login-rate-limiter.ts`) |
| 23 | missing-rate-limiting | `routes/dashboard/sessions.ts:162` | Dismissed, false positive: needs a 256-bit `mfa-token` (5 minutes) whose failures are capped at 5 (C15, C25.1) |
| 24 | missing-rate-limiting | `routes/dashboard/sessions.ts:187` | Dismissed, false positive: same `mfa-token` attempt cap; a failed assertion counts toward revoking the token |
| 25 | missing-rate-limiting | `routes/dashboard/sessions.ts:383` | Dismissed, won't fix: step-up options for the signed-in operator, behind a session |
| 26 | missing-rate-limiting | `routes/server/accounts.ts:142` | Dismissed, false positive: server API, counted by the `api` policy |
| 27 | missing-rate-limiting | `routes/server/exports.ts:64` | Dismissed, false positive: `api` policy, plus the route's `exports` policy |
| 28 | missing-rate-limiting | `routes/server/inquiries.ts:223` | Dismissed, false positive: `api` policy |
| 29 | missing-rate-limiting | `routes/server/reports.ts:166` | Dismissed, false positive: `api` policy, plus the per-environment report creation rate |
| 30 | insufficient-password-hash | `workflows/triggers/start.ts:66` | Dismissed, false positive: SHA-256 of a principal id and an `Idempotency-Key` for a lookup digest, not a password |
| 35 | reflected-xss | `problem-details.test.ts:65` | Dismissed, used in tests: a test-only `/echo` JSON route |
| 40 | incomplete-sanitization | `case-plumbing.test.ts:94` | Dismissed, used in tests: builds a pointer from a member pattern with one `*` |
| 43 | incomplete-multi-character-sanitization | `services/templates/fields.ts:117` | **Fixed** |
| 44 | incomplete-multi-character-sanitization | `services/templates/fields.ts:120` | **Fixed** |
| 45 | unvalidated-dynamic-method-call | `services/list-filters/inquiries.ts:106` | **Fixed** (`Map`) |
| 48 | file-system-race | `network/sync.ts:186` | **Fixed** (open, then `fstat`) |
| 55 | remote-property-injection | `flow-engine/screen-submission.ts:292` | Dismissed, false positive: keys validated by `/^[a-z][a-z0-9_]{0,63}$/`; a local object read through `Object.hasOwn` |
| 56 | remote-property-injection | `services/graph/bind.ts:190` | Dismissed, false positive: the key must match `idSchema('acc')` just above |
| 57 | remote-property-injection | `services/graph/expand.ts:143` | Dismissed, false positive: a computed key in an object literal (an own property, never the `__proto__` setter), and the key is already an own key of the stored map |
| 58 | remote-property-injection | `services/templates/fields.ts:210` | Dismissed, false positive: only declared field keys (`FIELD_KEY_PATTERN`) |
| 59–61 | remote-property-injection | `services/templates/preview.ts:152,154,156` | Dismissed, false positive: step ids match `STEP_ID_PATTERN` |
| 62 | remote-property-injection | `services/themes/styles.ts:33` | Dismissed, false positive: the keys of a `z.strictObject` of the 12 palette tokens |
| 63 | remote-property-injection | `services/transactions/files.ts:247` | Dismissed, false positive: a computed key in an object literal; the key names a declared file field |
| 83 | regex/missing-regexp-anchor | `routes/server/reports.test.ts:317` | **Fixed** (test assertion made exact) |

## Follow-up (not in this change)

Operator console routes (`/api/v1/dashboard/*`) are counted by no general request-volume policy. This is deliberate and tested. Brute force is covered: login has the C4 limiter, MFA has the per-token attempt cap, and every other route needs a 256-bit session. A per-session volume limit for the console would be a product decision, because policies live in `@openverify/contracts`. It is not a CodeQL fix.
