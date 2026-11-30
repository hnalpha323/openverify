# ioredis 5.11.1 to 6.0.0 (Dependabot #9)

ioredis 6.0.0 was published 2026-07-31, so it is past the 14-day rule (CONTRIBUTING.md rule 4). MIT, unchanged.

## RED

ioredis 6 types `ZRANGE`'s `start` and `stop` as `string | Buffer`. The Valkey scan in the messaging canary passed numbers, so the `node` job's typecheck failed (run on 9678d95):

```text
src/workflows/actions/messaging/canary.integration.test.ts(324,46): error TS2345: Argument of type 'number' is not assignable to parameter of type 'string | Buffer<ArrayBufferLike>'.
Failed:    @openverify/api#typecheck
```

The integration job (Testcontainers, real Valkey) already passed on the bump, so runtime behaviour was unchanged.

## GREEN

`redis.zrange(key, '0', '-1')`: Redis takes the indexes as strings on the wire either way. `THIRD_PARTY_LICENSES.md` records 6.0.0.

```text
$ pnpm turbo run typecheck --output-logs=errors-only
 Tasks:    20 successful, 20 total
```
