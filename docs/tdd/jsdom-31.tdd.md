# Dependabot: jsdom 29.1.1 to 31.0.1 (PR #28)

Dependabot's `26f70e4` moves the catalog's `jsdom` from 29.1.1 to 31.0.1 (2026-11-13, so 17 days
old on 2026-11-30; `pnpm install` under `minimumReleaseAge` accepted it and every new transitive
package). Dependabot then rebased the bump onto `main` as `6ff15f6`, whose tree is the one a local
merge of `origin/main` had produced (main's lockfile with the pin applied by `pnpm install`), and
`pnpm install --frozen-lockfile` passes on it. The fixes below sit on `6ff15f6`.

jsdom is a test dependency only: the vitest environment of `apps/dashboard`, `apps/flow`,
`apps/demo-web`, `packages/sdk-js`, `packages/sdk-react` and `packages/ui`, and
`packages/signals`' collector DOM tests.

## What jsdom 30 and 31 changed

Read from the GitHub releases v30.0.0 to v31.0.1:

- **30.0.0** raises the Node.js minimum to `^22.22.2 || ^24.15.0 || >=26.0.0`. CI runs 22.23.4
  (`.github/actions/setup-pnpm`). The root `engines` (`>=22.18.0`) is unchanged: jsdom is not
  shipped, and the suites below ran on Node 22.22.0 here.
- **31.0.0** replaces the CSS parser, selector engine and computed styles with jsdom's own (css-tree,
  mdn-data, bidi-js and the `@asamuzakjp` and `@csstools` packages leave the lockfile), moves the
  optional canvas backend from `canvas` to `@napi-rs/canvas` (neither is installed: the tests that
  need no 2D context are unchanged), and makes HTML parsing pause at blocking scripts (no test
  builds a `JSDOM` itself).
- **31.0.0** also makes focus move asynchronously off elements that stop being focusable. jsdom
  now runs a "focus fixup" after any DOM or style change while an element has focus, from the
  same Node.js `setInterval` that runs animation frames. This is the one change a test met.

## RED

CI run `46513003599`, `unit-dashboard` shard 1 (blob reporter; the names came from
`vitest run --merge-reports` over the `unit-dashboard-blob-1` artifact), reproduced locally:

```text
$ (apps/dashboard) pnpm exec vitest run src/components/toasts.test.tsx --coverage.enabled=false
 FAIL  src/components/toasts.test.tsx > toasts and the focused control (2.4.11) > moves the stack to the top end while the focused control sits under it at the bottom
Error: Test timed out in 60000ms.
      Tests  1 failed | 7 passed (8)
```

The test passes alone (`-t 'moves the stack'`) and fails only after
`goes away on its own after a few seconds, but not while the pointer rests on it`:

```text
$ pnpm exec vitest run src/components/toasts.test.tsx --coverage.enabled=false -t 'goes away on its own|moves the stack' --testTimeout=5000
     × moves the stack to the top end while the focused control sits under it at the bottom 5026ms
      Tests  1 failed | 1 passed | 6 skipped (8)
```

(The pairs with `announces a success`, `keeps an error` and `can be dismissed` pass.)

Cause, from `jsdom/lib/jsdom/browser/Window.js` at 31.0.1: `scheduleRenderingUpdate()` starts the
rendering interval with the host's `setInterval` only when none is recorded, and clears the record
when the interval finds nothing left to do. The earlier test fakes every timer
(`vi.useFakeTimers({ shouldAdvanceTime: true })`) and changes the DOM while the Notify button
has focus (the toast goes away inside its last `advanceTimersByTime`), so jsdom starts the interval
on the fake clock. `vi.useRealTimers()` drops it, jsdom still counts it as running, and the
next test's `requestAnimationFrame(resolve)` is never called back. Before 31.0.0 only
`requestAnimationFrame` started that interval, and under fake timers the component's
`requestAnimationFrame` is the fake one, so jsdom's interval never started on the fake clock. The product (`toasts.tsx`) is not involved: the test's
assumption that faking every timer leaves the DOM's own timers alone no longer holds.

## GREEN

`apps/dashboard/src/components/toasts.test.tsx`: the two timed tests fake only `setTimeout` and
`clearTimeout` (`useFakeToastTimers()`), the one timer the toasts use, so jsdom's rendering interval
always runs on the real clock.

```text
$ pnpm exec vitest run src/components/toasts.test.tsx --coverage.enabled=false
      Tests  8 passed (8)
```

`THIRD_PARTY_LICENSES.md`: the two jsdom rows move to 31.0.1, with its new transitive packages (each
licence read from the installed `package.json`: MIT, and BSD-2-Clause for entities 9.0.0). No pin
test names a jsdom version (the catalog's exact-pin test in `packages/config` covers it generically).

Every package that runs on jsdom, locally on Windows (Node 22.22.0). Each failure left is a
`@vitest-environment node` test that fails on Windows alone (backslash paths, symlink `EPERM`,
spawning `pnpm pack`, a timeout under load); CI's `node` job passed all of them on `26f70e4`:

```text
$ (apps/dashboard) pnpm exec vitest run --coverage.enabled=false --shard=1/2   (then 2/2)
      Tests  1 failed | 3460 passed (3461)    server.test.ts: 'C:\ovjsd\apps\dashboard' vs /apps\/dashboard$/
      Tests  1 failed | 4085 passed (4086)    src/security/origin-checks.test.ts: "GET (auth)\\sso\\..." paths
$ pnpm --filter @openverify/flow test
      Tests  2 failed | 1849 passed | 1 skipped (1852)   server-streaming.test.ts, locale-export.test.ts (node)
$ pnpm --filter @openverify/demo-web test
      Tests  1 failed | 17 passed (18)        src/server/app.test.ts: EPERM: operation not permitted, symlink
$ pnpm --filter @openverify/js test
      Tests  19 passed (19)
$ pnpm --filter @openverify/react test
      Tests  3 failed | 48 passed | 4 skipped (55)   scripts/pack-*.test.ts: pnpm pack did not write ... (exit null)
$ pnpm --filter @openverify/signals test
      Tests  192 passed (192)
$ pnpm --filter @openverify/ui test
      Tests  68 passed (68)
```

`android-instrumented` also failed on `26f70e4` (`MinifiedSmokeTest` read null for the cancel
message). It runs no JavaScript; its rerun on the same commit passed, so it was an emulator flake.
