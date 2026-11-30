# cron-parser moves with bullmq (Dependabot #25)

bullmq 6.7.6 depends on cron-parser 5.10.4 exactly, and the catalog takes the same version so the lockfile holds a single cron-parser (`packages/workflow-engine/src/dependencies.test.ts`). Dependabot's minor-and-patch group (#25) raised the catalog to 5.10.6 on its own.

## RED

CI `node` job on #25:

```text
× refuses a schedule that never fires
× pins cron-parser 5.10.4 in the catalog
× holds one cron-parser and one bullmq in the lockfile, the pinned ones
```

## GREEN

The catalog is back on 5.10.4; @aws-sdk/client-s3 3.1170.0 from the same group stays. `.github/dependabot.yml` ignores cron-parser, which moves only when bullmq does.

```text
$ pnpm --filter @openverify/workflow-engine exec vitest run src/dependencies.test.ts
      Tests  12 passed (12)
```
