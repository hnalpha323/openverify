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

## 2. `CertificatePinningRecipeTest`: the pin refusal hidden under a refused `::1` route

### RED

CI run 46294996794 (PR #2, `e3cd47a`) got past `validateSigningDebug`, and `:openverify-sdk:testAndroidHostTest` ran
2747 tests with 1 failure (the `android-reports` artifact,
`openverify-sdk/build/reports/tests/testAndroidHostTest/`):

```
CertificatePinningRecipeTest > the same recipe refuses a certificate outside its pins, before any request is sent() FAILED
org.opentest4j.AssertionFailedError: dev.openverify.sdk.api.FlowApiException$Network: Network error ==> expected: <true> but was: <false>
	at dev.openverify.sdk.CertificatePinningRecipeTest$...invokeSuspend(CertificatePinningRecipeTest.kt:88)
```

Line 88 is the check that the `Network` error's cause chain holds an `SSLPeerUnverifiedException`. The other two
tests of the class passed. This was the test's first CI run on the public repository: on `main` (CI 45758514181)
the job stopped at `validateSigningDebug` before any test task. Section 1's change did not touch the test classpath
(`e3cd47a` changes no lockfile; the force is on the `buildscript` classpath only).

### Cause (read in the OkHttp 5.4.0 and mockwebserver3 5.4.0 sources from Maven Central)

- `MockWebServer.start()` binds `InetAddress.getByName("localhost")`, one address (IPv4 by default), and its URL's
  host is `localhost` (`hostName` is `socketAddress.address.hostName`).
- The client resolves `localhost` with the system DNS, which on the Ubuntu runner returns both `127.0.0.1` and `::1`.
  `fastFallback` is on by default (`OkHttpClient.Builder.fastFallback = true`), and `RouteSelector` then orders the
  addresses with `reorderForHappyEyeballs`, IPv6 first (`InetAddressOrder.kt`).
- `FastFallbackExchangeFinder.find()` tries `::1` first: the connection is refused, and that `ConnectException`
  becomes `firstException`. It then connects to `127.0.0.1`, completes TLS, and `CertificatePinner` refuses the key.
  That `SSLPeerUnverifiedException` is added with `firstException.addSuppressed(...)`, and the `ConnectException` is
  what gets thrown. The SDK keeps it as the `Network` cause, so the cause chain has no pin refusal; it is suppressed.
- A machine whose `localhost` is IPv4 only has a single route, which is why it passed where it was written.
- The SDK behaved as `docs/android/integration.md` says: a network error, and no request sent (the only TLS session
  was refused before any HTTP). The test failed on how OkHttp reports two failed routes, not on the SDK.

### GREEN (the change; to be confirmed by CI)

`android/openverify-sdk/src/androidHostTest/kotlin/dev/openverify/sdk/CertificatePinningRecipeTest.kt`, test code only:

- A `trustingClient()` builder shared by the pinned and unpinned clients: the synthetic root's trust, as before, and
  `.dns { listOf(api.socketAddress.address) }`, so `localhost` resolves to the one address the server listens on and
  the only route is the one that presents the certificate. The recipe's parts the test checks (the trust, the
  `CertificatePinner` for `api.hostName`, the transport) are unchanged, and the assertion stays as strict: the pin
  refusal must be in the cause chain.
- The failure message is now the refused exception's stack trace, so a future failure shows its causes and
  suppressed exceptions.

No SDK source, docs page, fixture or test count changed (still 2747; the floor of 2739 holds). Not run locally: this
machine has no JDK or Android SDK. CI must show `CertificatePinningRecipeTest` passing (3 of 3) and the job going on to
`koverVerify`, `assembleDebug`, `:openverify-sdk:assemble` and `lint`.
