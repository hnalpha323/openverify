# Governance

OpenVerify is a young project with a single maintainer. This page says who decides what, how a decision is made and recorded, and how that will change as the project grows. It is short on purpose; when it and [CONTRIBUTING.md](CONTRIBUTING.md) disagree, CONTRIBUTING.md wins for day-to-day work and this page wins for decisions.

## Roles

| Role | Who | What they can do |
|---|---|---|
| **Users** | anyone who runs OpenVerify | ask questions, report bugs, request features, vote with 👍 on issues and discussions |
| **Contributors** | anyone who opens an issue, a discussion or a pull request | everything users can, plus propose changes; every merged contributor is credited in the release notes |
| **Triagers** | contributors invited by a maintainer | label, close duplicates and reproduce issues; they cannot merge |
| **Maintainers** | listed in [MAINTAINERS.md](MAINTAINERS.md) | review and merge pull requests, cut releases, manage the repository settings, enforce the [Code of Conduct](CODE_OF_CONDUCT.md) and handle security reports |

The project currently has one maintainer, who acts as lead maintainer and breaks ties.

## How decisions are made

- **Everyday changes** (bug fixes, documentation, a new check that follows an existing pattern) are decided in the pull request: a maintainer reviews it against the rules in CONTRIBUTING.md, and CI must be green.
- **Larger changes** (a new verification type, a new external dependency or data source, a change to an API contract, the flow's privacy surface or the deployment model) start as an issue or a discussion, so the design can be agreed before code is written. The decision is recorded as an [architecture decision record](docs/adr) in the pull request that implements it.
- **Lazy consensus**: a proposal with no objection after seven days may go ahead. An objection must give a reason and, where it can, an alternative.
- **Ties and vetoes**: when consensus is not reached, the lead maintainer decides and writes down why, in the issue or the ADR.

Some rules are not up for a vote in a single pull request, because the project's purpose depends on them: no real personal data in the repository, permissive licences only, honest checks that never fake a pass, and no secrets in git (CONTRIBUTING.md, "The rules"). Changing one of them needs an ADR and a public discussion first.

## Becoming a maintainer

A contributor with a record of good reviews and merged pull requests over several months may be invited by the existing maintainers, or may ask. Maintainers who are inactive for six months are moved to an emeritus list in MAINTAINERS.md and keep their credit. A new maintainer is added by a pull request to MAINTAINERS.md that the existing maintainers approve.

## Releases

Maintainers cut releases from `main` with the owner-gated release workflow (`.github/workflows/release.yml`), after `pnpm release:check --tag` passes on the tagged commit. The [release checklist](docs/release/checklist.md) says what must be true first. Versions follow [Semantic Versioning](https://semver.org) from the first release, and every release has a dated entry in [CHANGELOG.md](CHANGELOG.md).

## Repository rules

`main` is protected: every change lands through a pull request whose required checks pass, history is never rewritten, and the branch cannot be deleted. Release tags are protected the same way. Maintainers may bypass a rule only through a pull request, and only to unblock the project (a broken required check, for example), saying why in the pull request.

## Code of Conduct and security

The maintainers enforce the [Code of Conduct](CODE_OF_CONDUCT.md) and handle security reports as [SECURITY.md](SECURITY.md) describes. Both channels are private.

## Changes to this document

Changes to this page follow the "larger changes" process above.
