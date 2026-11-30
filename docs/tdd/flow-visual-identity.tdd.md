# The flow's security-printing visual identity (TDD evidence)

Slice: the hosted flow's redesign and the shared design system (`packages/ui`), from the shared
brief "security printing" (each screen is a page of a travel document). Owner of `packages/ui/**`,
`packages/core/src/contrast/builtin-palettes.ts`, `contracts/fixtures/theme/builtin-palettes.json`,
`docs/themes/README.md` and `apps/flow/**`. The console (`apps/dashboard`) and the Android SDK take
the same palette in their own slices; the hex values are the brief's, so the fixture and the
constants merge identically.

A visual redesign, not a flow change: every behaviour, string, test id and accessible name stays.
No new dependency, no web font (system stacks only), no inline style (the Content-Security-Policy),
no new visible copy (the ornaments carry none, and the stamp repeats the completion's own heading,
hidden from assistive technology).

## What changed

- **Palettes** (`styles.css`, `BUILTIN_PALETTES`, the contract fixture, `docs/themes/README.md`):
  the light palette is security paper in daylight (blue-grey `#eef1f6` canvas, `#fbfcfe` surface,
  cobalt `#3354cc` primary); the dark palette, still only under `data-openverify-variant='dark'`,
  is the same document under a UV lamp (navy `#0d121b`, light cobalt `#6a83ef`). Every pair of the
  contrast gate passes; the README records the values, the ratios and why they changed.
- **Decorative accents** (`--ov-guilloche`, `--ov-stamp`, `--ov-stage`, `--ov-stage-ink`): not
  `--color-*`, never themed by name and never checked by the gate. `apps/flow/src/theme/apply.ts`
  derives them from the operator's `primary` while a theme set is applied, so a branded flow never
  shows OpenVerify's teal or violet.
- **Shared components**: `Card` is a hairline sheet without a shadow (a level-1 title is a heavy,
  tight headline, a lower one an uppercase micro-label); `Button` has squarer corners, a firm
  weight, a one-pixel press (off under reduced motion) and a `control` outline on `secondary`;
  `Alert` draws every tone with the theme tokens (it used Tailwind's fixed blue, green, amber and
  red, which ignored themes and the dark palette) plus a decorative glyph per tone; `Field` and
  `Checkbox` are retyped. The APIs are unchanged.
- **Flow chrome** (`components/flow-layout.tsx`, `src/identity/`): the header sets the wordmark
  (or the operator's logo) over a guilloché band and the tile progress (`01/04` in mono) the
  renderer reports from the session's own step list (`flowProgress`; nothing is shown for a step
  the list does not name); an MRZ rule closes the page.
- **Screens**: the consent opens with an ID-1 specimen card and sets the required consent in a
  ruled box with a full-width Continue; the capture steps show a dark viewfinder stage (dashed ID-1
  frame with corner marks, barcode band on a licence's back, oval for a selfie), idle before the
  camera opens; photo previews sit on the stage; the completion lands a stamp once
  (`motion-safe:` only); the sandbox banner is a specimen strip; attempt and photo counters are mono
  micro-labels; the screens' error summary uses the tokens instead of fixed reds.
- **Right to left**: logical properties throughout; the ornaments are symmetric (a new `ornament`
  kind in `iconDirectionClass`, never mirrored); the MRZ and the count stay left to right; Arabic
  drops the micro-labels' letter-spacing and mono face (they break Arabic joining).

## RED

Tests first, each run before the code it asks for (`--coverage.enabled=false` for speed).

`pnpm --filter @openverify/ui exec vitest run` (after `styles.test.ts`, `export-palettes.test.ts`,
`alert.test.tsx`, `card.test.tsx` and `button.test.tsx` gained their cases):

```text
× defines them for the light paper and for the dark UV-lamp variant of the flow
  AssertionError: expected {} to deeply equal { guilloche: '#2b7774', …(3) }
× draws the info tone with the theme tokens only            (and success, warning, error)
× marks its tone with a decorative glyph, so colour is never the only cue
× is a hairline sheet with square-ish corners and no shadow
× draws a page title as a heavy headline and a section title as a micro-label
× outlines the secondary button with the control token, so its edge reads at 3:1
× holds both palettes over the twelve tokens, as lower-case hex
  AssertionError: expected '#ffffff' to be '#fbfcfe'
Tests  10 failed | 58 passed (68)
```

`pnpm --filter @openverify/core exec vitest run src/contrast`:

```text
× is the security-printing identity: cobalt on blue-grey paper, and the same under a UV lamp
Tests  1 failed | 32 passed (33)
```

`pnpm exec vitest run src/identity src/components/flow-layout-identity.test.tsx
src/components/consent-screen.test.tsx src/components/sandbox-banner.test.tsx
src/steps/outcome-screens.test.tsx src/components/camera-capture.test.tsx
src/components/capture-sequence.test.tsx src/steps/selfie-capture-step.test.tsx
src/theme/apply.test.ts` in `apps/flow`:

```text
× derives the guilloché, the stamp and the stage from the operator’s primary
  AssertionError: expected '' to be 'color-mix(in srgb, var(--color-primar…'
× stamps the completion with its own wording, hidden from assistive technology
× opens with an ID-1 specimen card, which is decoration only
× sets the required consent apart as a ruled box, and the primary action across the thumb zone
× shows the camera on a dark stage with an ID-1 frame and corner marks
× shows where the photo goes on an idle stage before the camera opens
× shows the oval on an idle stage before the camera starts
× is a specimen strip drawn with the theme tokens, with a decorative hatch
  AssertionError: expected 'mb-4 rounded-lg border border-amber-3…' not to match /amber|yellow/
FAIL src/identity/ornament-paths.test.ts   Failed to resolve import "./ornament-paths"
FAIL src/identity/flow-progress.test.ts    Failed to resolve import "./flow-progress"
FAIL src/identity/ornaments.test.tsx       Failed to resolve import "./completion-stamp"
FAIL src/components/flow-layout-identity.test.tsx
                                           Failed to resolve import "../identity/flow-progress-context"
Test Files  11 failed (11)
Tests  8 failed | 133 passed (141)
```

Then `src/i18n/icon-direction.test.tsx`, whose source rule names every SVG the flow draws:

```text
× names its kind with data-icon and takes its class from iconDirectionClass
  + "components/sandbox-banner.tsx", "identity/brand-mark.tsx", "identity/ornaments.tsx",
  + "identity/specimen-card.tsx", "identity/viewfinder.tsx"
```

and the new case "never mirrors the security-printing ornaments" failed `tsc` (`'ornament'` is
not a `FlowIcon`) until the kind was added.

The mocked Playwright suite (`pnpm --filter @openverify/flow e2e`) after the palette change:

```text
✘ theme-csp.spec.ts › shows the built-in dark palette for style-variant=dark with no theme set
  Expected: "rgb(3, 7, 18)"   Received: "rgb(13, 18, 27)"
```

The spec pinned the former dark canvas; it now pins `#0d121b` (`rgb(13, 18, 27)`) and asserts the
constant beside it. Three API unit tests (`theme-sets.test.ts`, `resolve.test.ts`,
`preview.test.ts`) computed a failing pair's ratio against a literal `#ffffff` surface; they now
read `BUILTIN_PALETTES.light.surface`, which is what the API resolves an absent cell to.

## GREEN

- `UPDATE_CONTRACT_FIXTURES=1 pnpm --filter @openverify/ui exec vitest run src/export-palettes.test.ts`
  rewrote `contracts/fixtures/theme/builtin-palettes.json` (21 values, nothing else); the plain
  run then asserts it.
- `pnpm --filter @openverify/ui test`: `Test Files 9 passed (9)`, `Tests 68 passed (68)`, coverage
  100 / 97.82 / 100 / 100.
- `pnpm --filter @openverify/core test`: `Test Files 72 passed (72)`, `Tests 2030 passed (2030)`,
  coverage 99.24 / 94.5 / 99.73 / 99.21.
- `pnpm --filter @openverify/api exec vitest run src/services/themes src/services/templates
  src/routes/server/theme-sets.test.ts`: `Tests 140 passed (140)`.
- `apps/flow`: `pnpm typecheck`, `pnpm lint` clean; `vitest run --coverage`: `Tests 1848 passed |
  1 skipped`, coverage 95.19 / 88.55 / 95.55 / 95.45 (`src/identity` 98.92 / 93.65 / 100 / 98.86).
  One test, `server-streaming.test.ts` "cuts the answer and logs the failure when the read fails",
  fails on this Windows host before and after the change (it passes in CI), so the coverage run
  above excludes it.
- The mocked Playwright suite in Chromium: `340 passed`; the accessibility tree snapshots
  (`wcag-steps.spec.ts`), axe, the pseudo-locale and RTL passes, the 320 px reflow matrix and the
  theme CSP spec all pass unchanged. `crypto-wallet.spec.ts:134` (the clipboard's line endings)
  fails on this Windows host with and without the change.
- `prettier --check` on every changed file: clean.

## Looked at

The flow was driven through the mocked suite at 412 × 915 CSS px (device scale 2), light and dark,
English and Arabic: consent, location, the ID step (idle stage, live camera, preview), the selfie
(idle stage, live camera with guidance), the completion. What the screenshots showed and changed:

- Arabic: the micro-labels' letter-spacing broke Arabic joining and the mono face has no Arabic, so
  both stand down under `:lang(ar)` (the MRZ and the count, explicitly left to right, keep theirs).
- The specimen's rosette and seal crowded the field bars: the rosette went lighter and finer, the
  bars shorter, the seal lower.
- The completion stamp, first hung over the sheet's edge, crossed the card's border: it now lands on
  the sheet above the heading, with a true double rule.
- Corner marks around the selfie oval read as a stray box: they stay on the document frame only.

## CI follow-up: the stamp's landing and axe

The first CI run of the pull request failed the mocked suite's axe checks on the completion screen
(4 failed, 7 flaky, 345 passed), in `screens.spec.ts` and `step-matrix.spec.ts`:

```text
color-contrast (serious) at .text-\[1\.0625rem\]: Elements must meet minimum color contrast ratio thresholds
color-contrast (serious) at .pt-1: Elements must meet minimum color contrast ratio thresholds
```

axe read the stamp mid-landing, while the keyframes faded it in (and it rested at 90% opacity).
RED: `ornaments.test.tsx` now asks for no `opacity-` on the stamp (`× lands with one motion, which a
person who asked for reduced motion never sees`, 1 failed | 13 passed). GREEN: the landing animates
rotation and scale only, from 1.3 rather than 1.8, inside a row that clips horizontally, so the
words keep their full contrast in every frame and the slam never widens a 320 px page.
`playwright test screens.spec.ts step-matrix.spec.ts --repeat-each 2`: 404 passed.

## The console's theme tests under the new surface

The built-in light surface moved from `#ffffff` to `#fbfcfe`, and CI's `unit-dashboard` shard 1 went red in two console
tests that had assumed a white surface (RED):

- `theme-model.test.ts`: `#767676` ink-muted is 4.36:1 on `#fbfcfe`, so the pair now fails where the test expects a
  warning. `#707070` keeps the test's intent: 4.82:1 on the surface (a warning) and 4.37:1 on the canvas `#eef1f6` (a
  failure).
- `theme-editor.test.tsx`: white ink on the surface is no longer exactly `1:1`. The expected text is now computed from
  `BUILTIN_PALETTES.light.surface` (1.0265…:1). Its swatch check found `rect[fill="#ffffff"]` only because the surface
  was white; it now looks for the typed ink itself, `text[fill="#ffffff"]`.

GREEN: `vitest run src/components/themes/`, 5 files and 17 tests passed. The Android SDK's built-in palette constants
and its re-recorded screenshot goldens come from the Android pull request, which merges this branch so the two land
together.
