# CodeQL alerts in apps/, e2e/, security/zap, android and vision (TDD evidence)

Branch `fix/codeql-apps-e2e-alerts`, base `origin/main` at `9738b63`. Host: Windows 10 with Git Bash, Node 22.22.0, pnpm from the workspace. Each alert was read with `gh api repos/hnalpha323/openverify/code-scanning/alerts/<N>` and judged against the code it names. Product code (the sample customer site `apps/demo-web`, which ships as an example) was fixed test-first. Test files, e2e helpers, the DAST tooling and dev scripts got the trivial safe fix where one exists, and were otherwise dismissed with a specific reason.

## 1. `apps/demo-web/src/server/config.ts`: polynomial ReDoS (alert 4)

`readDemoConfig` trimmed the URLs' trailing slashes with `value.replace(/\/+$/, '')`. The regex retries from every `/`, so a URL with many slashes not at the end takes quadratic time (10,000 slashes: 70 ms; 20,000: 310 ms; 40,000: 1,160 ms, measured with `node -e` on this host).

**RED.** New test `trims every trailing slash in linear time, however many slashes a URL holds` in `config.test.ts` (100,000 slashes inside the API URL and at the end of the flow URL; budget 500 ms).

```text
$ pnpm --filter @openverify/demo-web exec vitest run src/server/config.test.ts --coverage.enabled=false
 FAIL  src/server/config.test.ts > readDemoConfig > trims every trailing slash in linear time, however many slashes a URL holds
AssertionError: expected 6679.7689 to be less than 500
 ❯ src/server/config.test.ts:71:41
 Test Files  1 failed (1)
      Tests  1 failed | 3 passed (4)
   Duration  7.06s (tests 98%, transform 1%, import 1%)
```

**GREEN.** `withoutTrailingSlashes()` walks back from the end once (linear), and keeps the behaviour: `https://flow.example.com///…` becomes `https://flow.example.com`, inner slashes stay.

```text
$ pnpm --filter @openverify/demo-web exec vitest run src/server/config.test.ts --coverage.enabled=false
 Test Files  1 passed (1)
      Tests  4 passed (4)
   Duration  390ms
```

## 2. `apps/demo-web/src/server/app.ts`: file-system race (alert 49)

The page handler checked the static file by name (`existsSync`, `realpathSync`, `statSync(real).isFile()`) and then read it again by name (`readFileSync(real)`). A file removed or replaced between the check and the read was either read unchecked or made `statSync` throw synchronously inside the HTTP request listener: an uncaught exception that ends the demo server's process.

**RED.** New test `answers 404, and keeps serving, when a file goes away between its check and its read` in `app.test.ts`. `node:fs` is mocked with a pass-through `realpathSync`; for this test it removes `assets/vanishing.js` just after resolving it, which reproduces the race deterministically.

```text
$ pnpm --filter @openverify/demo-web exec vitest run src/server/app.test.ts --coverage.enabled=false -t "goes away" --testTimeout=10000
⎯⎯⎯⎯⎯ Uncaught Exception ⎯⎯⎯⎯⎯
Error: ENOENT: no such file or directory, stat 'C:\Users\…\Temp\openverify-demo-static-WubS08\assets\vanishing.js'
 ❯ statSync node:fs:1753:25
 ❯ page src/server/app.ts:239:40
    239|     if (relative === '' || !inside || !statSync(real).isFile()) {
 ❯ Server.<anonymous> src/server/app.ts:269:7
 Test Files  1 failed (1)
      Tests  1 failed | 11 skipped (12)
     Errors  1 error
```

**GREEN.** `staticFile()` resolves the real path, keeps the containment check (the real path must be inside the build's real path, links followed), then opens the file once and checks (`fstatSync(fd).isFile()`) and reads (`readFileSync(fd)`) through that one descriptor. Any failure (missing, a directory, removed mid-way) answers 404.

```text
$ pnpm --filter @openverify/demo-web exec vitest run src/server/app.test.ts --coverage.enabled=false --testTimeout=10000
 Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
```

The one failure is the existing `serves assets with their types and nothing outside the build`, at its `symlinkSync` call: `EPERM: operation not permitted, symlink …`. Windows refuses symlinks to a non-elevated user, so that test cannot run on this host before or after the change; it runs on Linux in CI (the `test` job), where it covers the link-outside-the-build case of `staticFile()`.

```text
$ pnpm --filter @openverify/demo-web exec vitest run --coverage
 Test Files  1 failed | 2 passed (3)
      Tests  1 failed | 19 passed (20)     # the same Windows-only EPERM
$ pnpm --filter @openverify/demo-web typecheck   # tsc --noEmit && tsc --noEmit -p e2e: clean
$ (cd apps/demo-web && npx eslint src e2e)       # clean
```

## 3. Test code, e2e helpers and dev scripts (no product behaviour)

These are not shipped, so no RED test was written; each change keeps the code's purpose and is checked by its package's lint and typecheck.

- `apps/dashboard/src/components/lists/add-item-form.test.tsx` (41): the label-to-regex escape now escapes every regex metacharacter, backslash included, not only parentheses.
- `apps/dashboard/src/app/login/page.test.tsx` (38): the "unknown reason is not shown" assertion matches `<script>` case-insensitively, so it is stricter.
- `e2e/tests/support/ui-settings.ts` (39): `expectScriptsCarryNonce` finds `<script>` tags case-insensitively, so an upper-case tag without the nonce can no longer slip past the check.
- `e2e/tests/support/cases.ts` (37): `caseTemplateKey()` draws each character with `crypto.randomInt(36)` instead of `byte % 36`, which favoured the first four letters.
- `e2e/tests/ui-themes-copy.spec.ts` (67, 68, 69): the uploaded logo and CSV files go into a directory made by `mkdtempSync` in `beforeAll` and removed in `afterAll`, instead of predictable names directly in the OS temp directory (which were never removed).
- `e2e/setup/reusable-stack-cli.ts` (52): `removeOrphanedProject()` reads the env file and treats `ENOENT` as "no project", instead of `access()` then `readFile()`.
- `apps/flow/scripts/export-flow-locales.ts` (50): `readIfPresent()` reads a file and treats `ENOENT` as absent, instead of `existsSync()` then `readFileSync()`/`writeFileSync()`.

```text
$ pnpm --filter @openverify/dashboard exec vitest run src/app/login/page.test.tsx src/components/lists/add-item-form.test.tsx --coverage.enabled=false
 Test Files  2 passed (2)
      Tests  27 passed (27)
$ node apps/flow/scripts/export-flow-locales.ts --check
The locale exports are up to date.
$ node --input-type=module -e "import { caseTemplateKey } from './tests/support/cases.ts'; …"   # in e2e/
EO367T4RFU true                                  # matches /^E[A-Z0-9]{9}$/
$ pnpm --filter @openverify/{demo-web,e2e,flow,dashboard} typecheck   # all clean
$ npx eslint (apps/flow: src scripts e2e; e2e and apps/dashboard: the changed files)   # all clean
```

## 4. Every alert and its outcome

| Alert | Rule | Location | Outcome |
|---|---|---|---|
| 1 | py/clear-text-logging-sensitive-data | services/vision/src/openverify_vision/startup.py:75 | Dismissed, false positive: the log line names the `<NAME>_FILE` variable, never the secret it holds |
| 4 | js/polynomial-redos | apps/demo-web/src/server/config.ts:65 | Fixed (section 1) |
| 36 | js/incomplete-url-scheme-check | apps/dashboard/src/testing/server-render.ts:31 | Dismissed, used in tests: a test helper that recognises React's `javascript:` guard action, not a URL filter |
| 37 | js/biased-cryptographic-random | e2e/tests/support/cases.ts:11 | Fixed (`crypto.randomInt`) |
| 38 | js/bad-tag-filter | apps/dashboard/src/app/login/page.test.tsx:76 | Fixed (case-insensitive) |
| 39 | js/bad-tag-filter | e2e/tests/support/ui-settings.ts:93 | Fixed (case-insensitive) |
| 41 | js/incomplete-sanitization | apps/dashboard/src/components/lists/add-item-form.test.tsx:35 | Fixed (full metacharacter escape) |
| 49 | js/file-system-race | apps/demo-web/src/server/app.ts:248 | Fixed (section 2) |
| 50 | js/file-system-race | apps/flow/scripts/export-flow-locales.ts:78 | Fixed (`readIfPresent`) |
| 51 | js/file-system-race | e2e/setup/reusable-stack-cli.ts:89 | Dismissed, false positive: reads back the holder log the script itself created, only to quote it in an error |
| 52 | js/file-system-race | e2e/setup/reusable-stack-cli.ts:135 | Fixed (read and treat `ENOENT` as absent) |
| 67, 68, 69 | js/insecure-temporary-file | e2e/tests/ui-themes-copy.spec.ts:121, 161, 177 | Fixed (`mkdtempSync` directory, removed after) |
| 71 | js/file-access-to-http | apps/demo-web/e2e/demo.spec.ts:131 | Dismissed, used in tests |
| 72 to 77 | js/file-access-to-http | apps/demo-web/src/server/app.test.ts | Dismissed, used in tests: synthetic contract fixtures sent to the server under test on loopback |
| 78 | js/file-access-to-http | e2e/src/webhook-receiver.test.ts:165 | Dismissed, used in tests: a throwaway self-signed certificate used as the CA for a localhost request |
| 79 | js/file-access-to-http | e2e/tests/un-opt-in.spec.ts:30 | Dismissed, used in tests: the committed watchlist manifest's terms URL, sent to the local e2e stack |
| 80 | js/file-access-to-http | security/zap/credentials.ts:89 | Dismissed, used in tests: DAST tooling; every URL is forced to loopback |
| 81, 82 | js/http-to-file-access | security/zap/credentials.ts:77, 195 | Dismissed, used in tests: DAST tooling writes the run's credentials and the local stack's OpenAPI document, mode 0600 |
| 87 | js/missing-origin-check | e2e/tests/flow-embed.spec.ts:45 | Dismissed, used in tests: the listener records each message with its origin so the test can assert on the origin |
| 88 | java/android/backup-enabled | android/demo-app/src/readerCheck/AndroidManifest.xml:8 | Dismissed, false positive: a debug-only overlay; `src/main`'s manifest sets `allowBackup="false"`, `dataExtractionRules` and `fullBackupContent`, and the merged manifest keeps them |
