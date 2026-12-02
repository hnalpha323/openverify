# fix/android-tool-vulnerabilities: the medium advisories in the Android build tooling

Branch `fix/android-tool-vulnerabilities`, cut from `main` `9738b63`, 2026-12-01. Paths: `android/build.gradle.kts`,
the main build's eight lockfiles, `android/gradle/verification-metadata.xml`, `THIRD_PARTY_LICENSES.md` (§2.1.23,
three rows), this file. No source, test, published POM or SBOM changed: every moved version is in `androidLintTool`,
`swiftExportClasspathResolvable`, `openverify-face`'s host-test classpath or the build plugins' classpath, never in a
release runtime classpath.

## The report

OpenSSF Scorecard's code-scanning alert 92 ("Vulnerabilities") counted 11 known vulnerabilities from osv-scanner
over the repository. Five of them are in the main Android build's tooling:

| Advisory | Package | Where (main build) | Fixed in |
|---|---|---|---|
| GHSA-7r82-7xv7-xcpj | `org.apache.httpcomponents:httpclient` 4.5.6 | `androidLintTool` | 4.5.13 |
| GHSA-j288-q9x7-2f5v | `org.apache.commons:commons-lang3` 3.16.0 | `androidLintTool` (and `openverify-face`'s `debugUnitTest*`) | 3.18.0 |
| GHSA-wg6q-6289-32hp | `org.bouncycastle:bcpkix-jdk18on` 1.80.2 | `androidLintTool` | 1.84 |
| GHSA-ccrj-gw8r-854m, GHSA-rcgg-9c38-7xpx | `io.opentelemetry:opentelemetry-api` 1.41.0 | `openverify-sdk`'s `swiftExportClasspathResolvable` (the Kotlin plugin's Swift export tooling) | 1.67.0 |

The other six are `android/consumer-check`'s five, already allowlisted, and cross-spawn's, allowlisted until 7.1.x is
14 days old. None of them is touched here.

## The gate already sees them (no script change)

The task assumed `supply-chain.sh osv` scans only the pnpm and uv lockfiles. It does not: since Workflow 11C it
also passes every `android/**/*.lockfile` (the combination and settings lockfiles through the Gradle lockfile
parser) and both `verification-metadata.xml` files, and `infra/tests/supply-chain.test.sh` holds that contract
(the twelve "osv step: reads android/..." assertions). The five were reported, below the gate: all five are
medium, and the gate fails at high (C259.2; the allowlist's header: medium and low findings are reported, never
listed). So nothing in the script or its test changes; raising the gate to medium is a policy change, not this fix.

```
$ bash infra/tests/supply-chain.test.sh | tail -1        (WSL, before any change)
# 141 passed, 0 failed, 0 skipped
```

## RED

`supply-chain.sh osv` on `main` `9738b63` (WSL, osv-scanner 2.7.0, OSV queried live at 2026-12-02T02:52:25Z):

```
Scanned android/demo-app/gradle.lockfile file and found 378 packages
Scanned android/openverify-sdk/gradle.lockfile file and found 563 packages
Scanned android/gradle/verification-metadata.xml file and found 933 packages
...
osv: 11 findings, 0 failing at high or above (or unscored), 6 allowlisted, 5 below the gate

**Reported below the gate** (5)
- GHSA-7r82-7xv7-xcpj org.apache.httpcomponents:httpclient@4.5.6 medium in android/consumer-check/gradle.lockfile, android/consumer-check/gradle/verification-metadata.xml, android/demo-app/gradle-sdk-face.lockfile, android/demo-app/gradle-sdk-nfc-face.lockfile, android/demo-app/gradle-sdk-nfc.lockfile, android/demo-app/gradle.lockfile, android/gradle/verification-metadata.xml, android/openverify-face/gradle.lockfile, android/openverify-nfc/gradle.lockfile, android/openverify-sdk/gradle.lockfile
- GHSA-ccrj-gw8r-854m io.opentelemetry:opentelemetry-api@1.41.0 medium in android/gradle/verification-metadata.xml, android/openverify-sdk/gradle.lockfile
- GHSA-j288-q9x7-2f5v org.apache.commons:commons-lang3@3.16.0 medium in (the same ten files as httpclient)
- GHSA-rcgg-9c38-7xpx io.opentelemetry:opentelemetry-api@1.41.0 medium in android/gradle/verification-metadata.xml, android/openverify-sdk/gradle.lockfile
- GHSA-wg6q-6289-32hp org.bouncycastle:bcpkix-jdk18on@1.80.2 medium in (the same ten files as httpclient)

-- supply-chain: osv: exit 0
```

## GREEN

### The floors

`android/build.gradle.kts`, `toolingFloors` (the C259.2 mechanism that already raised bcprov, guava, FreeMarker,
jsoup and protobuf-javalite: an `eachDependency` floor, so a configuration that resolves a newer version keeps it):

| Floor | Published (Maven Central, `Last-Modified` of the POM) | Licence | Why this version |
|---|---|---|---|
| `bcpkix-jdk18on` 1.85, `bcutil-jdk18on` 1.85 | 2026-07-12 | MIT | bcprov's 1.85 floor; the family moves as one (the root `buildscript` forces the same three, `docs/tdd/ci-pipeline-android.tdd.md`) |
| `httpclient` 4.5.14 | 2022-11-30 | Apache-2.0 | the last 4.5 patch; its jar and POM were already verified |
| `commons-lang3` 3.18.0 | 2025-07-06 | Apache-2.0 (Apache parent POM) | the smallest fixed release |
| `opentelemetry-api` 1.67.0, `opentelemetry-context` 1.67.0 | 2026-10-09 | Apache-2.0 | the smallest fixed release; api and context move together |

The root `buildscript`'s `configurations.classpath` force list also takes `commons-lang3` 3.18.0 (see the proof
below: the build plugins' classpath held 3.16.0 too). Every one is more than 14 days old on 2026-12-01 (CONTRIBUTING rule 4). 1.67.0's API brings
`opentelemetry-common` 1.67.0 (Apache-2.0, same project) to the Swift export classpath.

### Lockfiles and metadata, from an empty Gradle home

The recipe in `android/build.gradle.kts` (C214.5) and `docs/tdd/phase11-integration-11c.tdd.md`: AGP creates
`androidLintTool` lazily, so only a lint run locks it, and each demo combination has its own lockfile. WSL, from an
empty `GRADLE_USER_HOME=/tmp/ovand/gh-cold`, each under `flock -E 75 -w 3600 /tmp/openverify-gradle.lock`, after
`python3 -I scripts/fetch_models.py --only face_detection_yunet && python3 -I scripts/fetch_fixtures.py --only person_a_id`:

```
./gradlew --no-daemon resolveAndLockAll lint --continue --write-locks --write-verification-metadata sha256
  BUILD SUCCESSFUL in 19m 34s   rc=0
./gradlew --no-daemon :demo-app:resolveAndLockAll :demo-app:lint -PopenverifyDemoArtifacts=sdk,nfc --continue --write-locks --write-verification-metadata sha256
  BUILD SUCCESSFUL in 2m 51s    rc=0
... -PopenverifyDemoArtifacts=sdk,face        BUILD SUCCESSFUL in 4m 34s   rc=0
... -PopenverifyDemoArtifacts=sdk,nfc,face    BUILD SUCCESSFUL in 5m 16s   rc=0
```

- **Lockfiles.** Only these lines changed, in all eight of the main build's project lockfiles:
  `httpclient` 4.5.6 to 4.5.14, `commons-lang3` 3.16.0 to 3.18.0, `bcpkix-jdk18on` and `bcutil-jdk18on` 1.80.2 to
  1.85 in `androidLintTool` (in `openverify-face` the 1.85 lines merge with its host-test ones, and its
  `debugUnitTest*` classpaths take the new httpclient and commons-lang3), and in `openverify-sdk` the three
  OpenTelemetry lines in `swiftExportClasspathResolvable`. No release, compile or runtime classpath of a published
  module changed.
- **Metadata.** Gradle added 7 components, every artifact a SHA-256 "Generated by Gradle" from Maven Central:
  `opentelemetry-api`, `-common`, `-context` 1.67.0, `commons-lang3` 3.18.0, and the POMs `commons-parent` 85,
  `org.apache:apache` 35, `junit-bom` 5.13.1. bcpkix, bcutil and httpclient at their new versions were already there.
- Gradle's writer keeps stale entries, which osv-scanner reads, so the six vulnerable components were removed by
  hand (12 artifacts): `httpclient` 4.5.6, `commons-lang3` 3.16.0, `bcpkix-jdk18on` 1.80.2, `bcutil-jdk18on`
  1.80.2, `opentelemetry-api` 1.41.0, `opentelemetry-context` 1.41.0. No lockfile of the main build names them any
  more. Their parent POMs (not vulnerable) stay. Metadata and signature settings are unchanged: metadata
  verification on, signatures off (decision 67).

### The OSV step

```
$ bash infra/scripts/supply-chain.sh osv           (WSL, OSV queried live at 2026-12-02T03:27:38Z)
Scanned android/openverify-sdk/gradle.lockfile file and found 564 packages
Scanned android/gradle/verification-metadata.xml file and found 934 packages
...
osv: 9 findings, 0 failing at high or above (or unscored), 6 allowlisted, 3 below the gate
- GHSA-7r82-7xv7-xcpj org.apache.httpcomponents:httpclient@4.5.6 medium in android/consumer-check/gradle.lockfile, android/consumer-check/gradle/verification-metadata.xml
- GHSA-j288-q9x7-2f5v org.apache.commons:commons-lang3@3.16.0 medium in android/consumer-check/gradle.lockfile, android/consumer-check/gradle/verification-metadata.xml
- GHSA-wg6q-6289-32hp org.bouncycastle:bcpkix-jdk18on@1.80.2 medium in android/consumer-check/gradle.lockfile, android/consumer-check/gradle/verification-metadata.xml
-- supply-chain: osv: exit 0
```

No finding is left in the main build. The six allowlisted are unchanged.

### Proof from a second empty Gradle home, verification on

RED: the first proof failed before configuration ended. The removed `commons-lang3` 3.16.0 was also on the build
plugins' classpath, which no lockfile records (the `buildscript` classpath is not locked), so its metadata entry had
two users:

```
$ GRADLE_USER_HOME=/tmp/ovand/gh-verify ./gradlew --no-daemon testDebugUnitTest testAndroidHostTest koverVerify assembleDebug :openverify-sdk:assemble lint --stacktrace
> Dependency verification failed for configuration 'classpath'
  2 artifacts failed verification:
    - commons-lang3-3.16.0.jar (org.apache.commons:commons-lang3:3.16.0) from repository MavenRepo
    - commons-lang3-3.16.0.pom (org.apache.commons:commons-lang3:3.16.0) from repository MavenRepo
BUILD FAILED in 1m 10s   rc=1
```

GREEN: the root `buildscript` forces `commons-lang3` 3.18.0 beside its other fixed releases (already verified by the
pass above); the metadata stays as written. Then, from a new empty `GRADLE_USER_HOME=/tmp/ovand/gh-verify` with
dependency verification on, CI's android job command and the full demo combination's lint and host tests:

```
./gradlew --no-daemon testDebugUnitTest testAndroidHostTest koverVerify assembleDebug :openverify-sdk:assemble lint --stacktrace
  BUILD SUCCESSFUL in 28m 8s   rc=0
./gradlew --no-daemon -PopenverifyDemoArtifacts=sdk,nfc,face :demo-app:lint :demo-app:testDebugUnitTest --stacktrace
  BUILD SUCCESSFUL in 4m 22s   rc=0
```

Lint ran in every project with the raised lint tool, and `git status` showed no lockfile or metadata change after
either call. The screenshot, ABI, release-bundle and device-test-compile calls were not run locally; CI runs them.

## Left as it is

`android/consumer-check` keeps its own lock and metadata files, as its allowlist entries record: it is the release
checks' stand-in for a stranger's host app, built from the staged repository, and its files change only when a
published module's declared dependencies change (C214.5, 11C rule 3). It has no `toolingFloors` (adding them would
make it less like a stranger's build), so its three medium findings above stay reported below the gate, like its
five allowlisted ones, until its owner refreshes it. cross-spawn's entry is unchanged.
