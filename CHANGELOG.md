# Changelog

All notable changes to OpenVerify are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project will follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html) from its first release.

## [Unreleased]

The first public source release. No version has been tagged and no artifact is published to a registry yet ([`docs/release/`](docs/release/checklist.md) lists what remains before the first release).

### Added

- The API and worker: inquiries, sessions and one-time links, verifications, 89 checks, 11 report types, 32 signals, accounts, cases, lists, the relationship graph, transactions, workflows with sandboxed code steps, webhooks, Connect, analytics and exports.
- The verification flow (hosted, embedded or inline) in five languages, with themes and on-device capture guidance.
- The operator console: review, cases, the template and flow builder, the workflow editor, the graph explorer, analytics and organisation settings with SSO and MFA.
- The vision service: face detection and match, liveness, OCR, MRZ, PDF417 and document forensics.
- The Android SDK (Kotlin Multiplatform) with optional NFC chip and face modules and a demo app.
- The web SDKs `@openverify/node`, `@openverify/js` and `@openverify/react`.
- Production images, a Docker Compose profile and a Helm chart; the self-hosting, security and compliance documentation.
- Reading Quebec driver's licences from phone captures: higher capture resolution, PDF417 recovery on the card's back, the province's printed layout, a document blur threshold calibrated for phone cameras, and manual review instead of failure when a required field cannot be read.
- Location, motion and environment signals in the web flow: an opt-in location step (per template, `signal-config` `collect-location`) with GPS precision, GPS-to-IP distance and mock-location heuristics; device motion plausibility; clock skew, time zone and language mismatches; virtual camera, web emulator and WebView detection; IP changes mid-session, shortcut use and off-hours activity. The console shows them on the inquiry and offers the location switch in the template editor.
- Inquiry sessions serve the device location the flow recorded: `gps-latitude` and `gps-longitude` (hidden without `pii:view`) and `gps-precision` in whole metres, from the session's best GPS reading. The console's Device location block on the session card and in the case view's Location module now shows them. `gps-country-code` stays `null`.
- `OPENVERIFY_LOGIN_RATE_LIMIT_PER_IP` and `OPENVERIFY_LOGIN_RATE_LIMIT_PER_EMAIL`, to tune the console sign-in limits (defaults unchanged: 50 per address and 10 per email every 15 minutes).
- Community and project files: [GOVERNANCE.md](GOVERNANCE.md), [MAINTAINERS.md](MAINTAINERS.md), [ROADMAP.md](ROADMAP.md), [CITATION.cff](CITATION.cff), a documentation index ([docs/README.md](docs/README.md)), a documentation issue form, Dependabot version updates with a 14-day cooldown, OpenSSF Scorecard and dependency review in CI, and a protected `main` branch.

### Changed

- The operator console has a security-printing look: the OpenVerify wordmark and a fine guilloché band in the header, a sandbox banner with hatched tape and a solid production bar, uppercase micro-label navigation and table heads, outlined status chips, the inquiry as a case file under a verdict stamp with its key facts first, document sides framed in ID-1 proportions, a ruled event timeline, and readable branch labels on the flow canvas. Behaviour, routes and wording are unchanged.
- The verification flow and the Android SDK share the same security-printing look and a new built-in palette (cool security paper and cobalt ink in light mode; deep navy under an inspection lamp in dark mode). The new elements are a guilloché header band, tiled step progress with a mono count, a specimen ID card on consent, a dark viewfinder with an ID-1 frame or a selfie oval, and a dated stamp on completion. The decorations are hidden from screen readers, follow an operator's theme colour, and stand still under reduced motion. Wording and behaviour are unchanged.
- The README and its assets: a new logo and social preview, the diagrams in the new palette, fresh web and console screenshots, Android screenshots from a Pixel 9, and a section on the design.

[Unreleased]: https://github.com/hnalpha323/openverify/commits/main
