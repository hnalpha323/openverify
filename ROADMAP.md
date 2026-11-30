# Roadmap

Where OpenVerify is going, in broad strokes. The source of truth for the first release is the [release checklist](docs/release/checklist.md), which `pnpm release:check` verifies; the items deferred from the build phases are in [`docs/release/deferrals.md`](docs/release/deferrals.md) and the "Next release" section of [`docs/PLAN.md`](docs/PLAN.md). Dates are not promised.

Want to help with something here? Comment on its issue, or open a [discussion](https://github.com/hnalpha323/openverify/discussions/categories/ideas) if it has none yet.

## Now: the first release (0.1.0)

The code is built and tested end to end; what remains is mostly release engineering and proof on real devices and documents.

- **Published, signed artifacts**: the five production images and the Helm chart on GitHub Container Registry, signed with cosign and carrying SBOM attestations and build provenance; `@openverify/node`, `@openverify/js` and `@openverify/react` on npm with provenance.
- **Versions and changelogs** aligned across the packages, the chart and the Android SDK, with a dated changelog entry.
- **Device proof**: the Android demo app against a running stack, and the NFC module reading a real passport chip.
- **Performance budgets**: the load and watchlist calibration rows that were missed or not measured in the last calibration, measured again or named in the release notes.
- **Licence reviews** that need counsel, stated openly in the release notes until they close.

## Next

- **Signals**: IP velocity over 24 hours, GPS attributes on the session, and the selfie step's camera snapshot folded into the environment signals.
- **NFC**: EF.CardSecurity after PACE, and a host test over the face-frame vectors.
- **Tests**: a full-stack spec for trusted devices, the remainder of the cross-tenant probe, and Connect's cloned-pass end to end.
- **Android on Maven Central**, once the owner decision on publishing is taken.
- **Documents**: multi-page guarded PDF tasks.

## Later, and open to discussion

- More document layouts, calibrated on synthetic or properly licensed data.
- More languages in the flow, and native-speaker review of the existing five.
- An iOS SDK on the shared Kotlin Multiplatform core (the iOS klibs already build; ADR 0004).
- A hosted documentation site.

## Not planned

Some things are left out on purpose, because they conflict with the project's privacy or licensing rules: reverse geocoding through a third-party service, a persistent cross-site device identifier, recording selfie video, and any model or library under a non-commercial or source-available licence. An ADR can revisit any of them.
