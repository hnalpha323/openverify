# OpenVerify documentation

Start with the [project README](../README.md) for what OpenVerify is and a quick start. This page is the map of everything else.

## Run it

| Guide | What it covers |
|---|---|
| [Self-hosting](self-hosting/README.md) | Docker Compose and Kubernetes installs, production mode, configuration, sizing, secrets and rotation, backups, upgrades, SSO and monitoring |
| [Settings](settings/README.md) | Roles, API keys, webhooks, MFA, allowed origins, the sender name and the audit log |
| [Security](security/README.md) | The threat model, the vulnerability policy, the ASVS and MASVS self-assessments and the DAST reports |
| [Compliance](compliance/README.md) | Guidance for operators: the record of processing, the DPIA, biometric data, retention, access requests, automated decisions and breach response |
| [Accessibility](accessibility/statement.md) | The accessibility statement and the audits behind it |

## Integrate it

| Guide | What it covers |
|---|---|
| [API reference](api/README.md) | Versions, idempotency, pagination and every operation by tag, with the generated [OpenAPI document](api/openapi.json) |
| [Flows](flows/README.md) and [the hosted flow](flow/README.md) | Templates, steps, branching, embedding, preview and device hand-off |
| [Android](android/README.md) | The Kotlin Multiplatform SDK, capture guidance, device integrity, NFC and the demo app |
| [Themes](themes/README.md) and [languages](i18n/README.md) | Branding the flow and the review status of each language |
| [Connect](connect/README.md) | Sharing a completed verification with another organisation, with consent |
| [Migrating from a hosted provider](migration/from-persona.md) | Mapping concepts and API calls onto OpenVerify |

## Understand the decisions

| Guide | What it covers |
|---|---|
| [Check catalog](checks/catalog.md) | Every check, report type and signal: inputs, defaults, maturity, calibration and what it does **not** detect |
| [Signals](checks/signals.md) and [network data](network/README.md) | Device, network, location and behaviour signals, their collection tiers and review rules |
| [Calibration reports](calibration) | How each threshold was chosen, on synthetic or licensed data |
| [Reports](reports/README.md) | Watchlists, PEPs, adverse media, business, crypto, email, phone, address and IP reports |
| [Lists](lists/README.md) and [graph](graph/README.md) | Your own allow and block lists, and the relationship graph between accounts |
| [Workflows](workflows/README.md) and [cases](cases/README.md) | Automation with sandboxed code steps, and manual review with SLAs and assignment |
| [Transactions](transactions/README.md) and [analytics](analytics/README.md) | Transaction monitoring, dashboards and exports |
| [Architecture decision records](adr) | Why the system is built the way it is |

## Follow the project

| Record | What it holds |
|---|---|
| [Roadmap](../ROADMAP.md) | Where the project is going |
| [Release checklist](release/checklist.md), [notes](release/notes.md) and [deferrals](release/deferrals.md) | What must be true before the first release, and what was deferred |
| [Plan](PLAN.md) and [progress log](PROGRESS.md) | The build plan and what each phase delivered |
| [Test-first evidence](tdd) | The failing test, then the passing one, for each change |
| [Changelog](../CHANGELOG.md) | User-visible changes |

## Contribute to the docs

Documentation changes go in the same pull request as the behaviour they describe. Some pages are generated: after changing a check, a report or a route, run `pnpm --filter @openverify/docs-tools docs:all`. Screenshots under [`assets/screenshots/`](assets/screenshots) are produced by a Playwright spec on synthetic data, never by hand; see [CONTRIBUTING.md](../CONTRIBUTING.md#documentation-assets).
