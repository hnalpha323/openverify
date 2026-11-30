# feat/design-android: the security-printing visual identity on the Android SDK and the demo app

Branch `feat/design-android`, cut from `main` `e8cff3d`, 2026-11-30. The shared brief gives the palette, the
motifs and the constraints; the web flow and the console take the same identity on their own branches.

Paths: `android/openverify-sdk/src/{commonMain,androidMain,iosMain}/kotlin/dev/openverify/sdk/ui/` (`theme/`,
`decor/`, `scaffold/StepScaffold.kt`, the consent, capture and status screens, every button's import),
`android/openverify-sdk/src/{commonTest,androidHostTest}/…/ui/decor/` (new tests), `OpenVerifyThemeTest.kt` (the
built-in colours), the goldens under `src/androidHostTest/screenshots/` (re-recorded), `android/demo-app/src/main/`
(the home screen, its theme, the launcher icon and launch screen), `contracts/fixtures/theme/builtin-palettes.json`
(values only), `docs/android/themes-and-languages.md`, `android/CHANGELOG.md`, this file.

Environment: the Windows host has no JDK or Android SDK, so every Gradle call ran in the same machine's WSL Ubuntu
(Temurin 21, the Android SDK at `~/Android/Sdk`, `source scripts/env.sh`) against the clone at `/mnt/c/ovda/android`,
so the goldens were recorded on Linux as CI compares them.

## What the tests hold

| Test | Holds |
|---|---|
| `IdentityTest` (commonTest) | the type scale (heavy, -0.01 em headlines over a system family; 0.08 to 0.14 em labels; the system monospace); the decorations' accents for the built-in theme in both variants and the operator's primary for a session theme; the guilloché band's geometry (inside the box, deterministic, and the mirror of each strand is a strand, so the band needs no mirroring in Arabic); the rosette (closed curves within the radius); the tile progress (`01/06`, the tiles of part n of m, out-of-range parts refused); the stamp's landing (from large and clear to rest, clamped); the specimen's TD1 lines and wordmark (never OpenVerify's name in an operator's flow) |
| `DecorationsUiTest` (androidHostTest) | the guilloché band on every screen's header, the specimen card on consent, the tiles on a capture and the stamp on completion are each present and each hidden from a screen reader (no text, no description, no children in the tree an accessibility service reads); the "02/02" count is not readable; `reduceMotion()` is true when the animator duration scale is 0 and false otherwise; `OpenVerifyTheme` provides the identity's accents with the built-in theme and the operator's primary with a session theme, and the heavy headline reaches Material |
| `ThemeMappingTest` (existing) | the built-in palettes equal the shared fixture, now the brief's twelve tokens |
| `OpenVerifyThemeTest` (existing, three expectations updated) | the built-in light and dark `primary` drawn without a session theme |

## RED

The tests and the fixture values first, against stubs of the new functions (each returning nothing or a wrong value)
and the old palettes:

```
$ ./gradlew :openverify-sdk:testAndroidHostTest --tests "*IdentityTest" --tests "*DecorationsUiTest" \
    --tests "*OpenVerifyThemeTest" --tests "*ThemeMappingTest" --console=plain --continue
OpenVerifyThemeTest > DARK with no session dark palette draws the built-in dark palette FAILED
OpenVerifyThemeTest > without a session theme the built-in palettes are drawn, following the device FAILED
OpenVerifyThemeTest > without a session theme a dark device draws the built-in dark palette FAILED
DecorationsUiTest > the consent screen shows the specimen card, hidden from screen readers FAILED
DecorationsUiTest > the built-in theme's decorations are the identity's, an operator's follow its primary FAILED
DecorationsUiTest > every screen has the guilloche band in its header, hidden from screen readers FAILED
DecorationsUiTest > a capture shows its tiles and the mono count beside the photo's place in words FAILED
DecorationsUiTest > the stamp is still when the system turns animations off FAILED
DecorationsUiTest > completion lands the stamp, hidden from screen readers FAILED
IdentityTest > aRosetteIsClosedCurvesWithinItsRadius() FAILED
IdentityTest > headlinesAreHeavyAndTightOverTheSystemFont() FAILED
IdentityTest > theBuiltInThemeDrawsTheIdentityAccents() FAILED
IdentityTest > theGuillocheBandIsSymmetricSoItNeedsNoMirroringInRightToLeft() FAILED
IdentityTest > theSpecimenCarriesOnlyDecorativeMachineReadableLines() FAILED
IdentityTest > theTileProgressCountsInTwoDigitMonospacePairs() FAILED
IdentityTest > theSpecimenWordmarkIsTheOrganisationOrTheBuiltInBrandOnly() FAILED
IdentityTest > theStampLandsFromLargeAndClearToItsRestingPose() FAILED
IdentityTest > anOperatorThemeDrawsItsOwnPrimaryNeverTheIdentityAccents() FAILED
ThemeMappingTest > theBuiltInPalettesAreTheWebsFromTheSharedFixture() FAILED
49 tests completed, 19 failed
```

Each for the intended reason, from the JUnit reports:

```
ThemeMappingTest: light ==> expected: <{primary=#3354cc, primary-hover=#24399a, …}> but was: <{primary=#1447e6, primary-hover=#193cb8, …}>
IdentityTest: expected: <Decorations(line=Color(0.16862746, 0.46666667, 0.45490196, …), …, builtIn=true)> but was: <Decorations(line=Color(0.0, 0.0, 0.0, 0.0, None), …)>
IdentityTest: expected: <9> but was: <0>                (the band's strands)
IdentityTest: expected: <01/06> but was: <>
IdentityTest: expected: <SYNTHETIC ORG> but was: <null>
IdentityTest: a system family, never a bundled font     (Material's headline family is FontFamily.SansSerif, a
                                                         SystemFontFamily: the test was too narrow and now accepts
                                                         any system family)
DecorationsUiTest.kt:60: no node with the decoration's tag
```

## GREEN

The implementation: `ui/theme/Typography.kt`, `ui/theme/Decorations.kt`, `ui/theme/Buttons.kt`, `ui/decor/`
(`Guilloche.kt`, `TileProgress.kt`, `Specimen.kt`, `Stamp.kt`, `Motion.kt` with its Android and iOS actuals,
`DecorTags.kt`), the built-in palettes in `ThemeMapping.kt`, `OpenVerifyTheme` providing the type scale and the
decorations, `StepScaffold`'s header, and the consent, capture and status screens.

One test was corrected on the way: `DecorationsUiTest` first asked the *unmerged* tree for a decoration's children,
which lists the tiles' own nodes even under `clearAndSetSemantics`; an accessibility service reads the tree in which
they are replaced, so the test now asks that tree (the "02/02" count was already unreadable there).

```
$ ./gradlew :openverify-sdk:testAndroidHostTest --tests "*IdentityTest" --tests "*DecorationsUiTest" \
    --tests "*OpenVerifyThemeTest" --tests "*ThemeMappingTest" --tests "*StepScaffoldTest" --tests "*ConsentScreenTest" \
    --tests "*CaptureScreenTest" --tests "*StatusScreensTest" --tests "*ThemeContrastTest" --tests "*SdkTextSourceTest" \
    --tests "*A11yRightToLeftTest" --tests "*A11yTimingTest" --console=plain --continue
DecorationsUiTest > a capture shows its tiles and the mono count beside the photo's place in words FAILED
130 tests completed, 1 failed
```

That one failure is the unmerged-tree assertion corrected above; the corrected test passes in the whole gate below.

### The whole Android gate

Then the whole gate, with the goldens re-recorded first (below):

```
$ ./gradlew :openverify-sdk:testAndroidHostTest :openverify-sdk:koverVerify :demo-app:testDebugUnitTest \
    :demo-app:assembleDebug :openverify-sdk:assemble :openverify-sdk:lint :demo-app:lintDebug \
    :openverify-sdk:screenshotTest -Proborazzi.test.verify=true :openverify-sdk:checkKotlinAbi --console=plain --continue
BUILD SUCCESSFUL in 5m 42s
```

From the JUnit reports: `testAndroidHostTest` 2764 tests, 0 failed; `:demo-app:testDebugUnitTest` 97, 0 failed;
`screenshotTest` 97, 0 failed (every golden compared, and the accessibility checks on each); `koverVerify` passed
the 80% line gate; lint reported no new issue (the remaining ones are dependency-version notices and two findings in
files this change does not touch); the ABI dump is unchanged (every new declaration is internal).

Two scans caught real slips on the way, both fixed rather than allow-listed:

- `ExceptionMessageScanTest`: `tilesOf`'s `require` message interpolated the part and the count; it is a constant now.
- `A11yRightToLeftTest` ("nothing directional can be mirrored wrongly"): the specimen's machine-readable lines were
  measured with `LayoutDirection.Ltr`; they now keep their order with `TextDirection.Ltr` alone, so the only forced
  left-to-right layout is still the brand's logo.

`:openverify-face` was not built locally (its `copyYunetModel` needs the weights `scripts/fetch_models.py` downloads);
nothing in it changed, and CI builds it.

### The goldens

Every golden was re-recorded on purpose (`./gradlew :openverify-sdk:screenshotTest -Proborazzi.test.record=true`;
216 of 217 changed: every screen gained the header band, the type scale and the squarer buttons) and every one was
looked at, in contact sheets, before the commit: the consent screens with the specimen card in five languages, light,
dark and an operator's palette (no OpenVerify name on an operator's card, its rosette in the operator's green), the
capture screens with the dark stage, dashed frames, corner marks and tiles, the completion stamp (at the end side in
Arabic), and the unchanged layouts of the forms, the OTP, wallet, document, NFC and share-consent screens.

## On the Pixel 9

The debug demo app against a local mock of the flow API (synthetic sandbox session from
`android/demo-app/src/androidTest/assets/smoke-session.json`, every verification passing; the camera pointed at a
desk, no person and no document), over `adb reverse`. The SDK window sets `FLAG_SECURE`, so the screenshots came from
a build of the same sources with that one line removed in a throw-away build copy; that build was never committed and
the phone was left with the normal debug build. Walked: the demo's home screen, consent (light, dark, Arabic), the
camera rationale, the ID front and back with guidance, the review, the selfie, the error screens and the completion
stamp (light and dark). What the walk changed: a smoother rosette, the machine-readable lines left to right in Arabic,
a taller header band, the agreement in a hairline panel, the guidance hints' corners.
