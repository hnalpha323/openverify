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

## 3. `CameraXFramePipelineTest`: "when the camera has it" read from the largest listed size

### RED

CI run 46297619144 (`c3259d0`), job `android-instrumented (emulator)`, its first full run: API 34 `google_apis` x86_64,
`-camera-back emulated`, no hardware profile (a 320 x 640 display). 13 of the SDK's 14 device tests passed; one failed
(`android-instrumented-reports`, `TEST-test(AVD) - 14.xml` and the test's logcat):

```
CameraXFramePipelineTest.theBarcodeSideIsReadAtLeast1280WideAndItsCopyIsMeasuredAgainstAFullResolutionCrop
java.lang.AssertionError: the barcode side is read at 1,280 px when the camera has it: 640x480, largest 1856x1392
	at ...CameraXFramePipelineTest.kt:191
```

The facts the test logs before asserting, and CameraX's own lines from the same logcat:

```
OpenVerifyCameraTest: barcode analysis 640x480 rotation 90: 1.08 ms a copy; guide crop 1670x1053 of 1856x1392: 2.09 ms
OpenVerifyCameraTest: barcode side: offered [160x120, 320x240, 640x480, 1280x720, 1856x1392, 176x144, 1024x768]; display 320x640; the preview class allows 640x480; the SDK knows NONE
SupportedOutputSizesCollector: ... ImageAnalysisConfig ..., candidateSizes = [1856x1392, 1280x720, 1024x768, 640x480, 320x240, 176x144, 160x120]
CXCP: resolveSpecsBySettings: bestSizes=[1856x1392, 320x240, 640x480]   (still, preview, analysis)
ImageCapture: ... StreamSpec{resolution=1856x1392 ...}
ImageAnalysis: ... StreamSpec{resolution=640x480 ...}
```

### Cause: the emulator, not the SDK

- The SDK asks for 1280 x 960 at 4:3, closest above, then closest below (`CameraXCaptureCamera.analysisUseCase`). CameraX
  skipped 1856 x 1392 and 1024 x 768 and gave 640 x 480. It took the still at 1856 x 1392, the camera's largest size.
  CameraX's guaranteed combinations (as `AnalysisSizes` documents) allow a YUV stream beside a preview and a
  maximum-size JPEG only up to the preview class. On a 320 x 640 display that class is 640 x 480 (the VGA floor).
- The checks that test the SDK passed: the frame is no smaller than the preview class allows (640 x 480 ≥ 640 x 480),
  and the SDK knows what it got (`BarcodeRead.NONE` = `AnalysisSizes.barcodeRead(640, 480, 90)`).
- The failing check compared the frame with the largest size the camera lists (1856 x 1392). That is the still's
  size, and the camera cannot run that size as a second stream beside the still. The emulator has no 4:3 size between
  1024 x 768 and 1856 x 1392 either.
- So this is (b): a property of the emulator's display and size list, not a resolution-selection bug. On the Pixel 9
  (10C close, `docs/PROGRESS.md`) the same code got 1280 x 960 beside a 4080 x 3072 still.

### GREEN (the change; to be confirmed by CI)

`android/openverify-sdk/src/androidDeviceTest/kotlin/dev/openverify/sdk/camera/CameraXFramePipelineTest.kt`, test code
only:

- `stillSize(camera)`: one photo through the SDK's own shutter, retried until the still is bound, as the
  two-use-case test does. It reads the size from `deviceFacts()` (upright) and matches it to the camera's JPEG sizes
  (sensor orientation). The test asserts that the still is one of those sizes, so the probe cannot pin a size the
  camera never offers.
- `barcodeWidthRunsBeside(still)`: CameraX's own answer, `CameraInfo.isSessionConfigSupported(SessionConfig(...))`
  (CameraX 1.6.2, public; it simulates `bindToLifecycle` with the device's combinations and binds nothing). It checks
  a preview of any size, an `ImageCapture` filtered to exactly that still, and an RGBA `ImageAnalysis` filtered to
  sizes whose long side is 1,280 px or more.
- The 1,280 px assertion and `BarcodeRead.STREAM` now apply wherever that probe says yes. That covers every real phone
  whose preview class reaches 1,280 px, the Pixel 9 included. Before, they applied wherever the listed sizes had one,
  including the still's own size. Where the probe says no, the existing checks still hold: the preview-class floor and
  `BarcodeRead` matching the frame. Every fact, now including the still and the probe's answer, is logged before any
  assertion (KP10-21).
- The test count is unchanged (14; `check-connected-results.sh openverify-sdk=14`). No SDK source, CI step or emulator
  option changed. A larger AVD display (a hardware profile) was not added. With a 1080p preview class the emulator's
  4:3 sizes stop at 1024 x 768, which the SDK's 4:3-first selector would take, while the probe would find 1280 x 720
  (16:9). That is a separate question about the 4:3 preference on such a camera, left for the owner, not a CI fix.
- Not run locally (no JDK, SDK or emulator here). CI must show the test passing on the emulator, with the log line
  `an analysis of 1280 px or more beside a preview and that still: not supported (CameraX)`. A phone run should log
  `supported` and pass at 1280 x 960.
