# Console API: a per-session rate limit

Before this change, the signed-in console API (`/api/v1/dashboard/*` behind `authenticateOperator`) had no general request limit. The rate-limit plugin's `api` policy keyed a request by `request.principal`, and the console scope never sets one. It authenticates its own `ovu_` sessions and marks its routes public to principal auth, so the `onRequest` hook let every console request through. A test asserted that ("limits neither unauthenticated requests nor public and dashboard routes"). CodeQL's `js/missing-rate-limiting` alerts 18 and 19 (`routes/dashboard/admin.ts:110`, `routes/dashboard/index.ts:85`) were dismissed against it in [codeql-api-alerts.tdd.md](codeql-api-alerts.tdd.md).

The owner decided on 2026-12-02 to limit it.

Other parts of the console already had their own limits, which are unchanged:

- password sign-in: the C4 login limiter, per address and per email;
- the MFA steps: the `mfa-token` attempt cap;
- route-owned policies such as `analytics`, `exports` and `invitations-resend`.

## Change

`apps/api/src/plugins/rate-limit.ts`'s `preParsing` hook now counts every request that carries an authenticated operator (`request.operator`, set by the console scope's `onRequest`) under the **`api`** policy, keyed by the operator's **session id**.

- **One bucket per session.** A session's server API requests are already counted under `api` by `userSessionId`. The operator's `sessionId` is the same id, so one session has one allowance across both APIs: 300 a minute by default, set with `OPENVERIFY_RATE_LIMIT_API_PER_MINUTE`. A new policy would have meant a new contract member, served defaults, a console label and an operator setting, all for the same per-session ceiling.
- **Where it runs.** It runs in `preParsing`: after the console scope authenticated the session, and before the body is read. A refused session (401) or an MFA-blocked one is never counted, and an over-limit request is refused before its body is parsed or its handler runs.
- **What is not counted.** The sign-in routes have no operator, so they are not counted here. The login limiter keeps throttling them.
- **Unchanged behaviour.** As C12 says, a limiter outage fails open. Responses carry the same `RateLimit-*` headers and the same 429 `rate-limited` with `Retry-After`.
- **In the console.** A 429 shows its title and detail like any other problem (`classifyApiError` in `apps/dashboard/src/lib/api/errors.ts`).
- **Docs.** `docs/api/README.md` already listed `api` on the signed-in console routes, because `policiesOf` reads the `userSession` security scheme. The page was wrong before this change and is now right. The `OPENVERIFY_RATE_LIMIT_API_PER_MINUTE` description in `config-registry.ts`, the generated `docs/self-hosting/configuration.md` and `.env.example` now say the bucket spans both APIs.

## RED

`apps/api/src/plugins/rate-limit.test.ts` gains a stand-in console scope, shaped as `routes/dashboard/index.ts` is:

- routes public to principal auth, with `auth: 'user-session'`;
- `operator` decorated;
- an open sign-in route;
- an authenticated sub-scope whose `onRequest` sets the operator.

It also gains a `console API rate limiting (C12)` block. The old "limits neither … dashboard routes" test now covers public routes and the console sign-in only.

Against main's plugin:

```text
 × counts a signed-in console request against the api policy of its session
 × shares one bucket between the console and the server API for a session
 × applies the configured api limit to the console
 × answers 429 with Retry-After before the body is read or the handler runs
 × fails open on the console API too
 FAIL  … counts a signed-in console request … AssertionError: expected [] to deeply equal [ { …(2) } ]
 FAIL  … shares one bucket … AssertionError: expected [ 'uss_01M5CJXHG0RVK7X4H9941FSM5K' ] to deeply equal [ …(2) ]
 FAIL  … applies the configured api limit … AssertionError: expected undefined to be '7'
 FAIL  … answers 429 … AssertionError: expected 400 to be 429
 FAIL  … fails open … AssertionError: expected [ { level: 30, …(6) }, …(1) ] to deep equally contain ObjectContaining{…}
      Tests  5 failed | 19 passed (24)
```

Two new tests already passed against main, and still pass:

- "does not count a request whose console session is refused";
- the sign-in half of the public-routes test.

Both pin down what must not change.

## GREEN

```text
      Tests  24 passed (24)
```

## Not verified here

- **The end-to-end suite.** It runs against the real console with `E2E_API_RATE_LIMIT_PER_MINUTE` = 1200 and one stored session per role (`e2e/tests/support/ui-lists.ts`). Whether any spec sends more than 1,200 console requests in a minute on one session shows only in CI's e2e job.
