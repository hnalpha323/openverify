# Open-source readiness (2026-11-29)

The repository was public with its license, Code of Conduct, issue forms and private vulnerability reporting in place, but `main` had no protection, nothing kept dependencies current, line endings depended on each contributor's Git settings (a Windows checkout had committed CRLF files and broken the release-notes check), and the project had no governance, roadmap or documentation index. This change adds what popular open-source repositories carry, without loosening any of the project's rules.

## What changed

- **Line endings**: a root `.gitattributes` stores and checks out every text file with LF (`* text=auto eol=lf`), marks binaries, and marks the generated files (`pnpm-lock.yaml`, the uv and Gradle locks, `docs/api/openapi.json`, `docs/api/route-table.json`, `docs/checks/catalog.md`) as generated so pull request diffs collapse them. `android/.gitattributes` still keeps `gradlew.bat` in CRLF. `git add --renormalize .` changed no tracked file.
- **Dependabot** (`.github/dependabot.yml`): weekly, grouped version updates for GitHub Actions, npm and the four uv projects, each with a 14-day cooldown (CONTRIBUTING.md rule 4's minimum age) and TypeScript held to 6.0.x (CLAUDE.md). Gradle and container images stay with their own refresh tooling (the file says why). Dependabot security updates are switched on in the repository settings.
- **OpenSSF Scorecard** (`.github/workflows/scorecard.yml`): on a push to main, a branch protection change, weekly and by hand; informational, public repository only, `permissions: {}` at the top and only `security-events: write` and `id-token: write` on its job. Pins: `ossf/scorecard-action` v2.5.0 (v2.6.0 was 10 days old), and the checkout, upload-artifact and `github/codeql-action` commits already in use.
- **Dependency review** (`.github/workflows/dependency-review.yml`): on every pull request, fails on a new dependency with a high or critical vulnerability. Licences are left to the existing gates. Pin: `actions/dependency-review-action` v5.0.0 (v5.0.1 was 12 days old).
- **The contract tests**: `infra/tests/ci-workflow.test.sh` allows `github/codeql-action` in `scorecard.yml` as well as `codeql.yml`; `infra/tests/codeql-workflow.test.sh` holds `scorecard.yml` to the `upload-sarif` sub-action alone, at the commit `THIRD_PARTY_LICENSES.md` records. `THIRD_PARTY_LICENSES.md` section 1 records both new actions.
- **Community files**: `GOVERNANCE.md`, `MAINTAINERS.md`, `ROADMAP.md`, `CITATION.cff`, `AGENTS.md` (pointing to `CLAUDE.md`), `docs/README.md` (the documentation index), a documentation issue form, `.github/release.yml` (generated release-note categories by label) and a label set (`area: ...`, `dependencies`, `security`, `breaking-change`, `skip-changelog`, `needs-reproduction`, `i18n`).
- **README**: CI, CodeQL, Scorecard and Discussions badges; the signal count from the generated catalog (32, not 19); a community section; links to the roadmap and the documentation index. CONTRIBUTING.md says what happens to a pull request under the new branch rules and how to make a first contribution. CHANGELOG.md has lines for the location, motion and environment signals, the login limit settings and these files.

## RED

`infra/tests/codeql-workflow.test.sh` as it is on `main`, with `scorecard.yml` added (run on Windows, hence the backslashes):

```
$ bash infra/tests/codeql-workflow.test.sh
FAIL - no other workflow or action uses github/codeql-action (['.github\\workflows\\scorecard.yml'])
# 92 passed, 1 failed, 2 skipped
```

## GREEN

With the amended test:

```
$ bash infra/tests/codeql-workflow.test.sh
ok   - no other workflow or action uses github/codeql-action (scorecard.yml: upload-sarif only)
ok   - scorecard.yml's upload-sarif: the commit and version THIRD_PARTY_LICENSES.md records
# 94 passed, 0 failed, 2 skipped
```

and the new check catches a wrong pin (the commit replaced by forty zeros, then restored):

```
FAIL - scorecard.yml's upload-sarif: the commit and version THIRD_PARTY_LICENSES.md records ([('0000000000000000000000000000000000000000', 'v4.39.3')])
# 93 passed, 1 failed, 2 skipped
```

The two skips are actionlint and zizmor, not installed on this Windows host; CI's `supply-chain` and `infra` jobs run both.

## Other gates run locally

- `pnpm format:check`: all files use Prettier code style.
- `pnpm release:check`: 0 errors, 78 owner items (unchanged).
- `pnpm --filter @openverify/docs-tools exec vitest run`: 447 of 448 pass. The one failure, `route-table.test.ts > reads the collector's table`, is the Windows ESM loader refusing a `c:` path in the route collector, unrelated to this change; CI runs it on Linux.
- `docs:release`, `docs:records`, `docs:security`, `docs:selfhost`, `docs:compliance`: re-rendered with no change to any generated document.

## Repository settings (outside git)

Applied with `gh api` after the pull request merged, recorded here so the state can be checked: a ruleset on `main` (pull request required, the CI jobs required, conversations resolved, no force-push, no deletion; repository admins may bypass through a pull request only), a ruleset protecting `v*` tags, Dependabot security updates on, auto-merge allowed, "update branch" offered, sign-off required on web commits, and head branches deleted after merge. Secret scanning's non-provider patterns and validity checks were requested too but stay off: they need GitHub Secret Protection, which this repository does not have (secret scanning and push protection were already on).
