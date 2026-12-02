# CodeQL code-scanning alerts under `packages/`

Twenty-six CodeQL alerts were open on `packages/` at `origin/main` `9738b63`. Each one was read
against the code and its data flow (`gh api repos/hnalpha323/openverify/code-scanning/alerts/<n>`)
and ends either fixed on this branch or dismissed on GitHub with a specific reason.

## Outcome of every alert

| # | Rule | Location | Outcome |
|---|---|---|---|
| 5 | js/polynomial-redos | `packages/checks/src/country-codes.ts:30` | **Fixed**: `/<+$/` replaced by a linear loop (`clean`). Quadratic on caller input: 50,000 `<` then a letter took 4.2 s. |
| 7, 8 | js/polynomial-redos | `packages/contracts/src/flow-url.ts:69, 89` | **Fixed**: `/\/+$/` replaced by `withoutTrailingSlashes`. A valid base URL with 50,000 slashes in its path took 3.8 s. |
| 64 | js/remote-property-injection | `packages/flow-spec/src/v2/step-members.ts:28` | **Fixed**: `withoutMembers` builds its copy with `Object.fromEntries`, so an own `__proto__` member stays a member instead of becoming the copy's prototype. |
| 65 | js/remote-property-injection | `packages/workflow-engine/src/variables/scope.ts:136` | **Fixed**: `declaredObject` builds its members with `Object.fromEntries`. The definition schema already refuses such names (`workflowDeclaredNameSchema`); this makes the scope safe without relying on that. |
| 11 | js/polynomial-redos | `packages/docs-tools/src/records/vulnerability-policy.ts:44` | **Fixed**: the time-frame cell is read whole (`([^|]*)`) and trimmed in code. The old pattern was cubic: 3,000 spaces took 8.3 s. Trusted input, but the fix was trivial. |
| 12 | js/polynomial-redos | `packages/docs-tools/src/security/threat-model.ts:194` | **Fixed**: `PATH_LIKE` reads up to the first `/` with `[^\s:/]*`, the same language in linear time. Trusted input, trivial fix. |
| 86 | js/regex/missing-regexp-anchor | `packages/docs-tools/src/release/notes.ts:352` | **Fixed (refactor)**: `/^C272\|owner decision/` written as `startsWith('C272') \|\| includes('owner decision')`, the meaning it had, now explicit. Pinned by a new test first. |
| 47 | js/identity-replacement | `packages/db/src/constraints.test.ts:115` | **Fixed**: the no-op `.replace(/^org/, 'org')` removed (the lowercased id already starts with `org`). |
| 6 | js/polynomial-redos | `packages/checks/src/viz.ts:562` | Dismissed, false positive: `collapse()` turns every whitespace run into one space before `/\s*-\s*/` runs (measured 0 ms on 50,000 spaces). |
| 46 | js/unvalidated-dynamic-method-call | `packages/core/src/cases/search.ts:292` | Dismissed, false positive: the attribute is checked against the closed `CASE_SEARCH_ATTRIBUTES` set first; the `EQUALITY` record is exhaustive over what reaches it. |
| 31, 32 | js/insufficient-password-hash | `packages/db/src/api-keys.ts:50, 82` | Dismissed, false positive: an API key is 32 random bytes (256 bits), HMAC-SHA-256 under a ≥32-byte pepper; #32 hashes a constant public label to name the pepper. |
| 33 | js/insufficient-password-hash | `packages/db/src/tokens.ts:8` | Dismissed, false positive: session, MFA and invitation tokens are 32 random bytes (256 bits); SHA-256 is the right lookup hash. |
| 34 | js/insufficient-password-hash | `packages/emrtd/src/testing/keys.ts:132` | Dismissed, false positive: a SHA-256 counter stream that derives synthetic, public test keys from a seed; no password. |
| 66 | js/remote-property-injection | `packages/workflow-engine/src/variables/types.ts:197` | Dismissed, false positive: member names match `/^[a-z][a-z0-9_-]*/` (never `__proto__`) and `REFUSED_MEMBERS` refuses `constructor` and `prototype` before the write. |
| 10 | js/polynomial-redos | `packages/docs-tools/src/compliance/references.ts:32` | Dismissed, false positive: the target holds no newline, so `/#.*$/` matches from the first `#`; repository docs only. |
| 9 | js/polynomial-redos | `packages/docs-tools/src/compliance/references.ts:27` | Dismissed, won't fix: quadratic only on the repository's own Markdown (dev and CI). |
| 53 | js/file-system-race | `packages/checks/src/calibration/cli.ts:128` | Dismissed, won't fix: a dev-only CLI rewriting a report the maintainer names. |
| 54 | js/file-system-race | `packages/docs-tools/src/repository.ts:64` | Dismissed, won't fix: docs-tools reading its own checkout. |
| 42 | js/incomplete-sanitization | `packages/checks/src/mrz.test.ts:471` | Dismissed, used in tests: replacing only the first `<` is the point of the fixture. |
| 84, 85 | js/regex/missing-regexp-anchor | `packages/checks/src/reports/build-data.test.ts:59, 64` | Dismissed, used in tests: `toThrow` message matchers, not URL checks. |
| 13, 14 | js/bad-code-sanitization | `packages/workflow-engine/src/code-runner/{child,pool}.test.ts` | Dismissed, used in tests: literal test bodies wrapped for the code-runner sandbox under test. |
| 70 | js/insecure-temporary-file | `packages/db/src/testing.ts:176` | Dismissed, used in tests: the unit-test PGlite template cache (pid and random name, atomic rename). |

## RED

Each new test was run before its fix, alone, with
`pnpm --filter <pkg> exec vitest run <file> --coverage.enabled=false`. The time-bounded tests use
a 250 ms bound; the old patterns took seconds.

`@openverify/checks src/country-codes.test.ts` (#5):

```text
     × strips them in linear time, even from a long run of fillers that does not end the code 4193ms
AssertionError: expected 4187.7289 to be less than 250
      Tests  1 failed | 51 passed (52)
```

`@openverify/contracts src/flow-url.test.ts` (#7, #8):

```text
     × are removed in linear time, even from a long run of slashes inside the path 3796ms
AssertionError: expected 3782.5193999999997 to be less than 250
      Tests  1 failed | 29 passed (30)
```

`@openverify/flow-spec src/v2/step-members.test.ts` (#64, a new file). The prototype of the copy
was the attacker's object:

```text
     × copies a member named __proto__ as a plain member, never as the prototype (CodeQL js/remote-property-injection #64) 14ms
AssertionError: expected { type: 'completion' } to be { …(12) } // Object.is equality
      Tests  1 failed | 1 passed (2)
```

`@openverify/workflow-engine src/variables/scope.test.ts` (#65). The members object's prototype
was the declared input's type:

```text
     × keeps a declared name that names the prototype as a plain member (CodeQL js/remote-property-injection #65) 16ms
AssertionError: expected { kind: 'string', …(2) } to be { …(12) } // Object.is equality
      Tests  1 failed | 37 passed (38)
```

`@openverify/docs-tools src/records/vulnerability-policy.test.ts` (#11). The second test also pins
the one behaviour change: an all-space cell is not a time frame (it was read as `' '`):

```text
     × reads a row in linear time, even a long unterminated cell (CodeQL js/polynomial-redos #11) 8294ms
     × trims a time frame and skips an empty one 6ms
AssertionError: expected 8287.279700000001 to be less than 250
AssertionError: expected { high: '30 days', low: ' ' } to deeply equal { high: '30 days' }
      Tests  2 failed | 15 passed (17)
```

`@openverify/docs-tools src/security/threat-model.test.ts` (#12):

```text
     × reads a long run of slashes in linear time (CodeQL js/polynomial-redos #12) 3456ms
AssertionError: expected 3447.6046 to be less than 250
      Tests  1 failed | 19 passed (20)
```

At 100,000 characters (the size of the bounded-time properties in PR #39, which measured 12.7 s
for `clean()` and 14 s for the base URL there), a one-off script on this workstation
(`node --experimental-transform-types --conditions=@openverify/source --import ./scripts/register-ts.mjs bench.mts`
from `packages/docs-tools`) gave:

```text
new clean() 100k <: 0 ms
new buildFlowUrl 100k /: 1 ms
old /<+$/ 100k: 8821 ms
old //+$/ 100k: 8801 ms
```

#86 is a refactor, so its test pins the current behaviour first and passed before the change
(`vitest run src/release/notes.test.ts -t operator`: `Tests  1 passed | 15 skipped (16)`): a
reported row whose contract starts with `C272` or names an owner decision is listed for the
operator, and one that names C272 later is not.

## GREEN

The same commands after the fixes:

```text
@openverify/checks        src/country-codes.test.ts            Tests  52 passed (52)
@openverify/contracts     src/flow-url.test.ts                 Tests  30 passed (30)
@openverify/flow-spec     src/v2/step-members.test.ts          Tests  2 passed (2)
@openverify/workflow-engine src/variables/scope.test.ts        Tests  38 passed (38)
@openverify/docs-tools    src/records/vulnerability-policy.test.ts  Tests  17 passed (17)
@openverify/docs-tools    src/security/threat-model.test.ts    Tests  20 passed (20)
```

## Whole packages

`pnpm --filter @openverify/<pkg> test` (with the 80% coverage gate) on the Windows workstation:

```text
checks           Tests  3983 passed (3983)
contracts        Tests  4923 passed (4923)
flow-spec        Tests  5 failed | 524 passed (529)
workflow-engine  Tests  38 failed | 2005 passed (2043)
docs-tools       Tests  1 failed | 451 passed (452)
db               Tests  1 failed | 2394 passed (2395)
```

Every local failure is Windows-only and in a file this change does not touch: the flow-spec
migration goldens record `path.relative` with a backslash (`contracts/fixtures/api\\flow-session-declined.json`),
the workflow-engine failures are `src/code-runner/{socket,paths,pool}.test.ts` (Unix sockets and
the sandbox's POSIX paths), and docs-tools' `catalog/route-table.test.ts` hits
`ERR_UNSUPPORTED_ESM_URL_SCHEME` for a `c:` path, and db's `src/testing.test.ts` scans
`C:\C:\ovcq-pkg\apps` (a URL path joined as a Windows path); `constraints.test.ts` passes. CI (Linux) runs the full suites and the coverage
gate.

`pnpm --filter <each touched package> lint` and `typecheck`: clean (the one lint finding,
`kept['type']` in the new step-members test, was fixed to `kept.type`). `prettier --check` on every
changed file: clean. `docs:security`, `docs:records` and `docs:release` re-rendered with no change
to the committed documents.
