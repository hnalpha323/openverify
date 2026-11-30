<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
  <img alt="OpenVerify" src="docs/assets/logo-light.svg" width="360">
</picture>

### Open-source, self-hostable identity verification

Government ID checks · selfie liveness and face match · NFC passport chips · watchlist and PEP screening · fraud signals · workflows and case review. A web flow, an Android SDK and an operator console, all on your own servers.

[![CI](https://github.com/hnalpha323/openverify/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hnalpha323/openverify/actions/workflows/ci.yml?query=branch%3Amain)
[![CodeQL](https://github.com/hnalpha323/openverify/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/hnalpha323/openverify/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/hnalpha323/openverify/badge)](https://scorecard.dev/viewer/?uri=github.com/hnalpha323/openverify)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3354cc)](LICENSE)
[![Status: pre-alpha](https://img.shields.io/badge/status-pre--alpha-orange)](#project-status)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776ab?logo=python&logoColor=white)
![Kotlin Multiplatform](https://img.shields.io/badge/Kotlin-Multiplatform-7f52ff?logo=kotlin&logoColor=white)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-2ea44f)](CONTRIBUTING.md)
[![Discussions](https://img.shields.io/github/discussions/hnalpha323/openverify?logo=github&label=discussions)](https://github.com/hnalpha323/openverify/discussions)

[Quick start](#quick-start) · [Documentation](docs/README.md) · [Self-hosting](docs/self-hosting/README.md) · [API](docs/api/README.md) · [Android](docs/android/README.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

</div>

---

OpenVerify lets you verify that a person is who they say they are without sending their documents and face to a third party. Your server creates an **inquiry**, the person completes a guided **flow** in the browser or in your Android app, a worker runs the **checks** your template asks for, and your server receives a signed **webhook** with the result. Anything uncertain lands in a **review queue** in the operator console.

Every component runs on infrastructure you control: the API, the worker, the machine-learning service, the console and the data stores. Models and reference data are downloaded once, from pinned URLs checked by SHA-256.

> [!NOTE]
> OpenVerify's feature set is modelled on commercial identity platforms such as Persona. It is an independent project and is **not affiliated with or endorsed by Persona Identities, Inc.**

## Screenshots

<p align="center"><b>The verification flow</b>: hosted on a phone, embedded in your page or inline</p>

<p align="center">
  <img src="docs/assets/screenshots/flow-consent.png" alt="The flow's consent screen: a specimen identity card above the consent text" width="19%">
  <img src="docs/assets/screenshots/flow-government-id.png" alt="Photographing the front of an ID inside a dark viewfinder with a card frame" width="19%">
  <img src="docs/assets/screenshots/flow-selfie.png" alt="The selfie step with its oval guide" width="19%">
  <img src="docs/assets/screenshots/flow-location.png" alt="The optional location step, after the person shared their location" width="19%">
  <img src="docs/assets/screenshots/flow-complete.png" alt="Verification submitted, with a dated stamp" width="19%">
</p>

<p align="center"><b>The Android SDK</b>, on a Pixel 9</p>

<p align="center">
  <img src="docs/assets/screenshots/android-consent.png" alt="The Android SDK's consent screen with the specimen card" width="19%">
  <img src="docs/assets/screenshots/android-capture-id.png" alt="The Android SDK's guided ID capture" width="19%">
  <img src="docs/assets/screenshots/android-selfie.png" alt="The Android SDK's guided selfie with an oval guide" width="19%">
  <img src="docs/assets/screenshots/android-complete.png" alt="The Android SDK's completion screen with its stamp" width="19%">
  <img src="docs/assets/screenshots/android-capture-id-dark.png" alt="The Android SDK's ID capture in dark mode" width="19%">
</p>

<p align="center"><b>The operator console</b></p>

<table>
<tr>
<td width="50%"><img src="docs/assets/screenshots/dashboard-inquiries.png" alt="The inquiries list across every status"><br><sub>Inquiries in every status</sub></td>
<td width="50%"><img src="docs/assets/screenshots/dashboard-inquiry.png" alt="An inquiry's government ID and selfie verifications, with ID-1 framed document images and their checks"><br><sub>An inquiry's verifications and checks</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/screenshots/dashboard-workflow-editor.png" alt="The workflow editor with its outline and canvas"><br><sub>The workflow editor</sub></td>
<td width="50%"><img src="docs/assets/screenshots/dashboard-graph.png" alt="The graph explorer linking accounts by shared email, phone and address"><br><sub>The graph explorer</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/screenshots/dashboard-inquiry-signals.png" alt="An inquiry's combined signals: GPS to IP distance, time zone and language checks, each with its evidence and thresholds"><br><sub>Fraud signals, each with its evidence and thresholds</sub></td>
<td width="50%"><img src="docs/assets/screenshots/dashboard-signal-settings.png" alt="A template's signal configuration with the Collect device location switch turned on"><br><sub>Location collection, opt-in per template</sub></td>
</tr>
</table>

<details>
<summary>More: cases, the flow builder, dark mode, Arabic and the Android demo app</summary>

<p align="center">
  <img src="docs/assets/screenshots/dashboard-cases.png" alt="The cases list with bulk actions" width="49%">
  <img src="docs/assets/screenshots/dashboard-flow-builder.png" alt="The flow builder with its outline, canvas and diff against the published version" width="49%">
</p>
<p align="center">
  <img src="docs/assets/screenshots/flow-consent-dark.png" alt="The consent screen in dark mode" width="24%">
  <img src="docs/assets/screenshots/flow-consent-ar.png" alt="The consent screen in Arabic, mirrored right to left" width="24%">
  <img src="docs/assets/screenshots/android-demo-app.png" alt="The Android demo app's start screen in dark mode" width="24%">
</p>

</details>

<sub>The web and console screenshots come from the end-to-end stack's synthetic data, with photos of faces blurred; the Android ones from a Pixel 9 against a local sandbox, with no real document or face in frame.</sub>

## Design

OpenVerify's look borrows from security printing, because every screen is a page of an identity document. In daylight it is cool security paper with cobalt ink; in dark mode it is the same page under an inspection lamp. Guilloché line-work, a specimen card, machine-readable microtext and a dated stamp on completion are decoration only: they are hidden from screen readers, never carry meaning, and switch off their one motion when a person asks for reduced motion.

- **Yours to brand.** The twelve colour tokens, the corner radius and the logo come from the operator's theme. With a theme applied, the decorations follow its primary colour, so a branded flow never shows OpenVerify's accents.
- **Built for everyone.** WCAG 2.2 AA contrast is checked by a gate on every token pair. There are visible focus rings and 44 px touch targets, and five languages ship, Arabic right to left.
- **Strict by default.** No web fonts, no inline styles, a strict Content Security Policy, and the same palette on the web and in the Android SDK, held together by a shared contract fixture.

See the [themes guide](docs/themes/README.md) for the tokens and how to brand the flow.

## Features

<table>
<tr>
<td width="50%" valign="top">

**Government ID**
- 35 checks over the front and back of a card or passport: blur, glare, portrait, tamper and fabrication heuristics, expiry, age, repeat and inconsistency detection
- MRZ reading with check digits, PDF417 (AAMVA) barcodes, OCR field extraction with per-field sources
- Calibrated thresholds, each with its calibration report

**Selfie and liveness**
- Active liveness with guided poses, face match against the ID portrait, multiple-face, face-covering and image-quality checks
- On-device capture guidance in the web flow and the Android SDK; the server judges every upload

**NFC chip** (optional module)
- Reads ICAO 9303 passports and ID cards on Android; the server runs Passive and Active Authentication against trust anchors you install

**More verifications**
- Phone and email one-time codes, documents and proof of address, database lookups, AAMVA, crypto wallets, businesses (KYB) and their websites

</td>
<td width="50%" valign="top">

**Screening and reports**
- 11 report types: sanctions watchlists (OFAC, EU, UK, UN), politically exposed persons from Wikidata, adverse media, business, crypto address, email, phone, address, IP address and your own lists
- 32 signals: device, network, location, motion and behaviour, with honest collection tiers and location collected only when a template opts in

**Decisions and operations**
- Templates and a server-driven flow with branching, embedding and preview
- Visual workflows with sandboxed code steps, cases with SLAs and assignment, a relationship graph, transactions, analytics and exports
- Connect: share a completed verification with another organisation, with consent

**Platform**
- Organisations, sandbox and production environments, role-based access, OIDC single sign-on, TOTP multi-factor sign-in
- Scoped API keys, signed and replayable webhooks, an audit trail, retention and data-subject export
- PII encrypted at rest with key rotation; five languages in the flow, right-to-left included
- Docker Compose and a Helm chart; read-only, non-root images

</td>
</tr>
</table>

The full list, with each check's inputs, defaults, maturity and what it does **not** detect, is the [check catalog](docs/checks/catalog.md) (89 checks, 11 report types, 32 signals).

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/verification-journey-dark.svg">
  <img alt="How a verification works: create an inquiry, the user verifies in the web flow or the Android SDK, checks run, a decision is made, and your server is notified by webhook." src="docs/assets/verification-journey-light.svg" width="100%">
</picture>

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg">
  <img alt="OpenVerify architecture: the flow, the Android SDK, your backend and the operator console talk to the API over HTTPS; the API queues jobs for the worker, which calls the vision service and the code runner; both use PostgreSQL, Valkey, an S3 API and SMTP." src="docs/assets/architecture-light.svg" width="100%">
</picture>

| Component | Path | Stack |
|---|---|---|
| API and worker | [`apps/api`](apps/api) | Fastify, TypeScript, BullMQ, Drizzle; OpenAPI generated from zod schemas; RFC 9457 errors |
| Verification flow | [`apps/flow`](apps/flow) | Vite and React; hosted, embedded or inline |
| Operator console | [`apps/dashboard`](apps/dashboard/README.md) | Next.js |
| Vision service | [`services/vision`](services/vision/README.md) | Python 3.12, FastAPI, ONNX Runtime, OpenCV |
| Android SDK | [`android/`](android/openverify-sdk/README.md) | Kotlin Multiplatform, Compose Multiplatform, CameraX; optional [NFC](android/openverify-nfc/README.md) and [face](android/openverify-face/README.md) modules and a [demo app](android/demo-app/README.md) |
| Web SDKs | [`packages/node`](packages/node/README.md), [`packages/sdk-js`](packages/sdk-js/README.md), [`packages/sdk-react`](packages/sdk-react/README.md) | the server client with webhook verification, the embed client, React bindings |
| Domain packages | [`packages/`](packages) | `core` (domain, state machines, check registry), `checks` (pure check logic), `db`, `flow-spec`, `workflow-engine`, `watchlist`, `signals`, `emrtd`, `ui` |
| Deployment | [`infra/`](infra), [`deploy/helm`](deploy/helm/openverify) | Docker Compose, production Dockerfiles, Helm chart |

The data stores are reached only through standard protocols: PostgreSQL 17 with pgvector, the Redis protocol (Valkey), the S3 API (RustFS in development) and SMTP. Design decisions are recorded as [ADRs](docs/adr).

## Quick start

Run the whole stack on one machine with Docker Compose. You need Docker, Node.js 22.18 or later with pnpm 12, Python 3 and [uv](https://docs.astral.sh/uv/).

```bash
git clone https://github.com/hnalpha323/openverify.git && cd openverify
pnpm install --frozen-lockfile
cp .env.example .env                      # then replace every change-me-* value
python3 scripts/fetch_models.py && python3 scripts/fetch_data.py   # pinned, SHA-256-checked downloads
pnpm --filter @openverify/watchlist build:variant-groups
docker compose -f infra/docker-compose.yml --env-file .env --profile app up -d --wait --build

# a development organisation, operators for every role, a default template; prints an API key once
docker compose -f infra/docker-compose.yml --env-file .env --profile app run --rm migrate node dist/commands/seed-dev.js
```

Then open the console at <http://localhost:3001> and the API at <http://localhost:3000> (every port binds to `127.0.0.1` by default). For a real deployment, follow the [self-hosting guide](docs/self-hosting/README.md): [Docker Compose](docs/self-hosting/install-compose.md) or [Kubernetes with Helm](docs/self-hosting/install-kubernetes.md), production mode, secrets and rotation, backups, upgrades and monitoring.

### Create your first inquiry

```ts
import { createClient } from '@openverify/node';

const client = createClient({
  apiKey: process.env.OPENVERIFY_API_KEY!, // ov_sbx_... from seed-dev
  baseUrl: 'http://localhost:3000',
});

const { data: inquiry } = await client.inquiries.create({
  'inquiry-template-id': 'itmpl_...', // the default "Government ID and selfie" template
  'reference-id': 'customer-1234',
});
const { meta } = await client.inquiries.resume(inquiry.id);
console.log(meta['flow-url']); // send the person here, or launch the Android SDK with the session token
```

Then embed the flow with [`@openverify/react`](packages/sdk-react/README.md) or [`@openverify/js`](packages/sdk-js/README.md), launch it on Android with [`OpenVerifyInquiry.Contract()`](docs/android/integration.md), and [verify webhook signatures](packages/node/README.md#webhook-signatures) on your server. The packages are not on a registry yet; each README says how to build them from source.

## Project status

OpenVerify is **pre-alpha**: built and tested end to end, but not yet released and not yet proven in production.

- **No release has been published.** No image, chart or package is on a registry yet, and nothing is signed. Build from source.
- **Honest checks.** Every heuristic or model-based check ships as `beta` with a confidence score, and each check's page says what it does not detect. Checks that need licensed data ship as adapters with a deterministic sandbox provider. No check ever fakes a pass. See [ADR 0002](docs/adr/0002-check-tiers.md) and the [calibration reports](docs/calibration).
- **Self-assessed security.** The [threat model](docs/security/threat-model.md) and the OWASP ASVS and MASVS checklists are the project's own assessment. They are not a certification, and installing OpenVerify does not on its own make a deployment meet any law. The [compliance guide](docs/compliance/README.md) and the built-in consent texts are not reviewed by counsel yet.
- **Device testing.** The Android SDK is tested on the host and on one physical phone; the NFC reader has not read a real document yet.

The release checklist and its open items are in [`docs/release/`](docs/release/checklist.md).

## Documentation

| Topic | Where |
|---|---|
| Self-hosting: install, configuration, sizing, backups, upgrades, SSO, monitoring | [`docs/self-hosting/`](docs/self-hosting/README.md) |
| REST API reference and conventions | [`docs/api/`](docs/api/README.md) |
| Checks: catalog, families, calibration | [`docs/checks/catalog.md`](docs/checks/catalog.md), [`docs/calibration/`](docs/calibration) |
| Flows, templates, themes and languages | [`docs/flows/`](docs/flows/README.md), [`docs/flow/`](docs/flow/README.md), [`docs/themes/`](docs/themes/README.md), [`docs/i18n/`](docs/i18n/README.md) |
| Workflows, cases, lists, graph, transactions, reports | [`docs/workflows/`](docs/workflows/README.md), [`docs/cases/`](docs/cases/README.md), [`docs/lists/`](docs/lists/README.md), [`docs/graph/`](docs/graph/README.md), [`docs/transactions/`](docs/transactions/README.md), [`docs/reports/`](docs/reports/README.md) |
| Android integration guide | [`docs/android/`](docs/android/README.md) |
| Sharing verifications (Connect) | [`docs/connect/`](docs/connect/README.md) |
| Security: threat model, policies, checklists | [`docs/security/`](docs/security/README.md) |
| Compliance guide for operators | [`docs/compliance/`](docs/compliance/README.md) |
| Architecture decision records | [`docs/adr/`](docs/adr) |
| The plan and the build log | [`docs/PLAN.md`](docs/PLAN.md), [`docs/PROGRESS.md`](docs/PROGRESS.md), test-first evidence in [`docs/tdd/`](docs/tdd) |
| The roadmap | [`ROADMAP.md`](ROADMAP.md) |

The [documentation index](docs/README.md) maps every guide.

## Community and contributing

Contributions are welcome: bug reports, documentation, translations, checks and calibration data. Good places to start:

- **[CONTRIBUTING.md](CONTRIBUTING.md)**: the development setup, the test-first rule and the review process.
- **[Good first issues](https://github.com/hnalpha323/openverify/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)** and **[help wanted](https://github.com/hnalpha323/openverify/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22)**.
- **[GitHub Discussions](https://github.com/hnalpha323/openverify/discussions)** for questions and ideas; [SUPPORT.md](SUPPORT.md) says where each kind of question goes.
- **[ROADMAP.md](ROADMAP.md)** for where the project is going, and **[GOVERNANCE.md](GOVERNANCE.md)** for how decisions are made and who the [maintainers](MAINTAINERS.md) are.

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Please report security issues privately, as [SECURITY.md](SECURITY.md) describes, never in a public issue.

If you use OpenVerify in research, please cite it ([CITATION.cff](CITATION.cff); GitHub's "Cite this repository" button gives the formatted reference).

## License

OpenVerify is licensed under the [Apache License 2.0](LICENSE).

The optional Android NFC module (`android/openverify-nfc`) is a separate artifact under LGPL-3.0, because it depends on JMRTD and cert-cvc (`LGPL-2.1-or-later`) and SCUBA (`LGPL-2.1-or-later AND GPL-2.0-only WITH Classpath-exception-2.0`). Third-party components, models and data, with their licences, are listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Acknowledgements

OpenVerify builds on open models and public data: IP geolocation by [DB-IP](https://db-ip.com) (CC BY 4.0); politically exposed persons derived from [Wikidata](https://www.wikidata.org) (CC0); sanctions lists published by the US Treasury (OFAC), the European Commission, the UK government and the UN Security Council; and the open-source projects listed in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
