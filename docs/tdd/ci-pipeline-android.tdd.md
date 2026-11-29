# fix/ci-pipeline: the android job's Bouncy Castle split on the build plugins' classpath

Branch `fix/ci-pipeline`, cut from `main` `cc04a7b`, 2026-11-29. Paths: `android/build.gradle.kts`,
`THIRD_PARTY_LICENSES.md` (§2.1.23, one row), this file. No Android source, test, lockfile, verification
metadata, published POM or SBOM changed.

## RED: the android job on main and on every PR

CI run 45758514181 (`main`, `cc04a7b`), job "android (host tests, Kover, assemble, iOS klibs, lint)", step
`./gradlew testDebugUnitTest testAndroidHostTest koverVerify assembleDebug :openverify-sdk:assemble lint --stacktrace`;
the same failure on `feat/web-signal-parity` (CI 46289651144):

```
> Task :demo-app:validateSigningDebug FAILED
Execution failed for task ':demo-app:validateSigningDebug' (registered by plugin 'com.android.internal.application').
> Class org.bouncycastle.asn1.iana.IANAObjectIdentifiers does not have member field 'org.bouncycastle.asn1.ASN1ObjectIdentifier id_MLDSA44_RSA2048_PSS_SHA256'
Caused by: java.lang.NoSuchFieldError: ... id_MLDSA44_RSA2048_PSS_SHA256
	at org.bouncycastle.jcajce.provider.asymmetric.compositesignatures.KeyFactorySpi.<clinit>
	at org.bouncycastle.jcajce.provider.asymmetric.COMPOSITE$Mappings.configure
	at org.bouncycastle.jce.provider.BouncyCastleProvider.<init>
	at com.android.ide.common.signing.KeystoreHelper.generateKeyAndCertificate(KeystoreHelper.java:303)
	at com.android.ide.common.signing.KeystoreHelper.createDebugStore(KeystoreHelper.java:102)
	at com.android.build.gradle.internal.tasks.ValidateSigningTask.createDefaultDebugKeystoreIfNeeded(ValidateSigningTask.kt:126)
BUILD FAILED in 4m 18s
```

It is the only failed task; no test, Kover or lint task had started. A fresh runner has no
`~/.android/debug.keystore`, so AGP creates one, and that is the first `new BouncyCastleProvider()` of the build.

## Cause

- AGP 9.4.1 brings Bouncy Castle 1.80.2 to the root `buildscript` classpath: `com.android.tools:sdk-common:32.4.1`
  and `com.android.tools.build:builder:9.4.1` name `bcprov-jdk18on` and `bcpkix-jdk18on` 1.80.2, and bcpkix 1.80.2
  names `bcutil-jdk18on` 1.80.2 (POMs on Google Maven and Maven Central, read 2026-11-29).
- C259.2's `resolutionStrategy.force` in `android/build.gradle.kts` raised `bcprov-jdk18on` alone to 1.85.
- Between 1.80.2 and 1.85 Bouncy Castle moved `org.bouncycastle.asn1.iana` from bcutil into bcprov (the jars from
  Maven Central, `unzip -l`):

  | jar | `org/bouncycastle/asn1/iana/IANAObjectIdentifiers.class` | holds `id_MLDSA44_RSA2048_PSS_SHA256` |
  |---|---|---|
  | bcutil-jdk18on-1.80.2 | yes, 1143 bytes | no |
  | bcprov-jdk18on-1.80.2 | no (its copy is `org/bouncycastle/internal/asn1/iana/`) | n/a |
  | bcprov-jdk18on-1.85 | yes, 3705 bytes | yes |
  | bcutil-jdk18on-1.85 | no | n/a |

- With bcprov 1.85 and bcutil 1.80.2 on one classloader the package is split: bcutil 1.80.2's older class is the one
  loaded, and bcprov 1.85's composite-signature `KeyFactorySpi` cannot find its field.

## GREEN (the change; to be confirmed by CI)

`android/build.gradle.kts`, the root `buildscript`'s `configurations.classpath` force list: `bcpkix-jdk18on:1.85` and
`bcutil-jdk18on:1.85` beside `bcprov-jdk18on:1.85`, so the family is on one release (as Jackson moves as one family).

- No new artifact: bcpkix 1.85 and bcutil 1.85 (jar and POM) are already in `android/gradle/verification-metadata.xml`
  (`openverify-face`'s host-test classpath resolves them); the jars from Maven Central match its SHA-256 values.
- No lockfile changes: the `buildscript` classpath is not locked (`dependencyLocking` covers the project
  configurations; there is no `buildscript-gradle.lockfile`).
- Licence: MIT (`META-INF/LICENSE.md` in each jar), build tooling only, 1.85 published 2026-07-12 (more than 14 days).
- Not run locally: this machine has no JDK or Android SDK. CI must show `:demo-app:validateSigningDebug` passing and the
  whole android job green.

## Left as it is

`androidLintTool` in each project lockfile has the same mix (bcprov 1.85 through the C259.2 floor, bcpkix and bcutil
1.80.2). Lint did not start in the failed run, and lint has no signing path that builds a `BouncyCastleProvider`, so it
is not changed on a guess. If lint fails the same way, add `bcpkix-jdk18on` and `bcutil-jdk18on` at 1.85 to
`toolingFloors` and rewrite the lockfiles with `./gradlew --no-daemon resolveAndLockAll --write-locks`.
