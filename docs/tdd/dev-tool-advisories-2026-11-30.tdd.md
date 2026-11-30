# Dev-tool security advisories (Dependabot alerts 1, 3 and 4)

Three moderate advisories were open on `main`, all in development tooling that never ships:

| Alert | Advisory | Path | Fix |
|---|---|---|---|
| 4 | GHSA-3g3m-2fjr-6pw4, glob `>=9 <13.0.7` | testcontainers > archiver > archiver-utils > glob 10.5.0 | `archiver-utils>glob: 14.0.6` |
| 3 | GHSA-g3hv-75wg-m249, minimatch `>=7 <11.0.1` | the same glob 10.5.0 > minimatch 9.0.9 | gone with glob 14, which takes minimatch ^11 (11.0.8, already locked through eslint) |
| 1 | GHSA-67mh-4wv8-2f99, esbuild `<=0.24.2` | drizzle-kit > @esbuild-kit/core-utils > esbuild 0.18.20 | `'@esbuild-kit/core-utils>esbuild': 0.25.12`, already locked through Vite |

Both overrides are in `pnpm-workspace.yaml`. glob 14.0.6 was published 2026-11-12 and path-scurry 3.0.0 is older, so both pass `minimumReleaseAge` (14 days). glob is BlueOak-1.0.0, which is on CONTRIBUTING.md rule 4's list. minimatch 5.1.9 (readdir-glob) stays, because it is outside the advisory's range.

## RED

```text
$ gh api repos/hnalpha323/openverify/dependabot/alerts --jq '.[]|select(.state=="open")|...'
4 glob fix:13.0.7
3 minimatch fix:11.0.1
1 esbuild fix:0.25.0
$ grep -nE "^  (glob|minimatch|esbuild)@" pnpm-lock.yaml
  esbuild@0.18.20:   glob@10.5.0:   minimatch@9.0.9:   (among others)
```

## GREEN

```text
$ grep -nE "^  (glob|minimatch|esbuild)@" pnpm-lock.yaml
  esbuild@0.25.12:  esbuild@0.28.2:  glob@14.0.6:  minimatch@11.0.8:  minimatch@5.1.9:
$ node -e "...archiver('tar').glob('*.json', {cwd: 'apps/api'})..."   # testcontainers' own archiver
archiver glob entries 4            # resolves glob 14.0.6
$ pnpm --filter @openverify/db exec drizzle-kit check   # loads drizzle.config.ts through esbuild 0.25.12
Everything's fine
$ pnpm --filter @openverify/config exec vitest run src/supply-chain-pins.test.ts
      Tests  50 passed (50)
```

The integration job (Testcontainers) is the end-to-end check for archiver.
