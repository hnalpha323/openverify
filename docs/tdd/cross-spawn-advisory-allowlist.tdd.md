# cross-spawn GHSA-ghv9-86vm-4v8m: allowlisted until its fix is 14 days old

GHSA-ghv9-86vm-4v8m (critical, published 2026-12-01T02:58Z) covers cross-spawn `>=7.0.0 <7.1.0`: on Windows, an argument passed to a batch file that forwards `%*` can break out of its quotes. The fix, 7.1.0, was published 2026-11-28, so rule 4 and pnpm's `minimumReleaseAge` hold it until 2026-12-12.

## RED

The supply-chain job on `main` (2e0355b), with no change to the lockfile:

```text
FAIL GHSA-ghv9-86vm-4v8m cross-spawn@7.0.6 critical in pnpm-lock.yaml
```

## Exposure

`pnpm why -r cross-spawn` shows one path, eslint 10.15.0, a devDependency in no image or published package. eslint calls `cross-spawn` in two places only: `--inspect-config`, which runs `npx @eslint/config-inspector@latest` with flags taken from its own config path, and `--env-info`, which runs version commands with fixed arguments. In both, the developer supplies the arguments themselves.

## GREEN

`security/allowlist.yaml` names the advisory, the package and the reason, and expires 2027-01-15, within the 90-day rule:

```text
$ bash infra/scripts/supply-chain.sh allowlist
Allowlist: 7 entries, each with its reason and an expiry within 90 days.
-- supply-chain: allowlist: exit 0
```

Take cross-spawn 7.1.x (eslint asks for `^7.0.6`) once it is 14 days old, and remove the entry then.
