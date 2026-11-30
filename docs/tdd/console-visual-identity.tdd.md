# The console's security-printing identity (TDD evidence)

Slice: the reviewer console's visual redesign, `apps/dashboard/**` only. The shared tokens and
components (`packages/ui/**`) and the built-in palettes belong to the hosted-flow half of the
redesign; the console codes against the token names (`bg-canvas`, `text-ink`, `border-line`,
`text-primary`, ...) and never redefines one, so it takes the shared palette's new values when that
half lands. Nothing here changes a behaviour, a route, a string, a test id or an accessible name.

## What changed

- **`globals.css`** (the console's layer after the shared import): system font stacks only, a
  squarer radius scale (`--radius-md` 4 px, `-lg` 5 px, `-xl` 6 px) and no soft shadow
  (`--shadow-sm`), three state inks for the outlined chips (`--color-pass` `#1b7448`,
  `--color-warn` `#9a5a00`, `--color-stamp` `#5b3a9e`, each 4.5:1 or more on the shared and the
  brief's surface and canvas), the decorative guilloché ink (`--color-guilloche` `#2b7774`), the
  `micro-label` utility (uppercase, 0.12em; an identifier inside keeps its case), the `ov-facts`
  utility (ruled micro-label and value rows, two then four across), the `ov-hatch` tape, the
  microtext rule drawn from `data-mrz`, the verdict stamp's one landing (only under
  `prefers-reduced-motion: no-preference`), and every decoration left out of a printout. No dark
  scheme: the console stays light.
- **`components/brand/`**: `guilloche.ts` (pure, deterministic path data for an interlaced band,
  even about its middle so it needs no mirroring in Arabic, and for a seven-lobed rosette),
  `guilloche-art.tsx` (`GuillocheBand`, `Rosette`, `BrandMark`, stroked in `currentColor`),
  `microtext.tsx` (two MRZ-like filler lines, drawn by CSS so the page holds no text for them),
  `wordmark.tsx` and `sign-in-frame.tsx`. Every decoration is `aria-hidden`, never focusable,
  never styled inline.
- **Shell**: the header carries the wordmark (its link still named "OpenVerify Dashboard"), a
  guilloché band behind its end and a microtext rule along its foot; the sandbox banner keeps its
  amber and gains hatched tape, production becomes a solid ink bar; the current environment is an
  outlined mono chip after an "Environment:" micro-label; the navigation's group labels are
  micro-labels and the current item has an ink rule at its start; the rail stays in view on wide
  screens.
- **Page parts**: page titles are large, tight and heavy over a hairline rule; `PageSection`
  headings are ruled off like a document's sections; `Detail` terms are micro-labels; every
  `ov-facts` grid (31 detail pages and cards); `DataTable` heads are micro-labels over hairline
  rows; empty states carry a faint rosette; status chips are outlined, squared and uppercase (a
  dashed outline for a state that asks nothing, a solid one for a decision), the words always
  carrying the meaning.
- **The inquiry case file**: `PageHeader kind="case"` (a surface with guilloché and microtext) with
  the status as a rotated, double-ruled verdict stamp; the sections now read top-down: Details
  (the key facts, on a ruled panel), Decision records, Signals, List matches, Sessions,
  Verifications, Selfie captures, then Fields, Tags, Note, One-time link, Connect, Reports, the
  Timeline and the sandbox simulation. Session groups (Device, Network, Device location) are
  micro-label headings. `pii:view` masking is untouched: the same values render "Hidden" or
  "Redacted" in the same places.
- **Evidence**: a side of an identity document (file kinds `front`, `back`, and the ID front a
  selfie was compared with) sits in an ID-1 frame (85.60 × 53.98) with viewfinder corner marks,
  whatever it shows (the image, "Preparing", "Hidden", "Redacted"); a selfie pose and a chip
  portrait sit in a 3:4 portrait frame; each verification card ends on a microtext rule; card
  sub-headings are micro-labels.
- **Timeline**: a ruled ledger on a surface, the event's wire name as a mono chip.
- **Flow builder canvas**: a faint drafting grid, nodes with a cobalt top rule, and branch labels
  drawn on the surface in ink (the library's base stylesheet left them as black boxes).
- **Sign-in, the second factor and invitations** share `SignInFrame` (wordmark, rosette, microtext).
- **Dialogs**: a cobalt top rule and a heavier title. **Other pills** (tier, beta, locale status,
  event names, failed-delivery count) are squared and outlined.

## RED, then GREEN

Commands from `apps/dashboard`, with `C:/Users/Ubisoft/tools/node-v22.22.0-win-x64` on `PATH`.
Each RED was run before its implementation existed.

### Brand primitives

```text
$ pnpm exec vitest run src/components/brand --coverage.enabled=false
 FAIL  src/components/brand/brand.test.tsx
Error: Failed to resolve import "./microtext" from "src/components/brand/brand.test.tsx". Does the file exist?
 FAIL  src/components/brand/guilloche.test.ts
Error: Failed to resolve import "./guilloche" from "src/components/brand/guilloche.test.ts". Does the file exist?
```

GREEN after `guilloche.ts`, `guilloche-art.tsx`, `microtext.tsx`, `wordmark.tsx`:
`Tests  11 passed (11)`.

### The console stylesheet (`src/app/globals.test.ts`)

```text
     × gives the pass state colour text contrast on every console background
     × gives the warn state colour text contrast on every console background
     × gives the stamp state colour text contrast on every console background
     × keeps the guilloché ink as a decorative accent of its own
     × squares the corners (4 to 6 px) and draws hairlines instead of soft shadows
     × uses system font stacks only (no web font ships)
     × draws the microtext from its data attribute
     × lands the verdict stamp only when motion is welcome
     × leaves the decorations out of a printout
      Tests  9 failed | 3 passed (12)
```

(The three that passed already held: the shared import first, no palette token redefined, no dark
scheme.) GREEN: `Tests  12 passed (12)`. The `ov-facts` case was added later: RED
`Tests  1 failed | 12 passed (13)`, GREEN `Tests  13 passed (13)`.

### Shell (header, environment banner, navigation)

```text
$ pnpm exec vitest run src/components/console-header.test.tsx src/components/environment-banner.test.tsx src/components/nav.test.tsx --coverage.enabled=false
     × marks the sandbox with hatched tape that assistive tech skips
     × names production on a solid ink bar, unlike the sandbox
     × heads each group with an uppercase micro-label and rules the current item in ink
     × shows the OpenVerify wordmark as the home link, its mark hidden from assistive tech
     × runs a fine guilloché band and a microtext rule along the header, both decorative
      Tests  5 failed | 4 passed (9)
```

GREEN, with the layout and switcher suites: `Tests  26 passed (26)`.

### Page parts, chips and the section rule

```text
     × names a value with an uppercase micro-label term
     × heads its columns with micro-labels over hairline-ruled rows
     × heads a page with a large, tight, heavy title over a hairline rule
     × heads a case file as a document: guilloché, microtext and a seal beside the title
     × marks an empty state with a faint rosette that assistive tech skips
     × are outlined, squared, uppercase chips whose words carry the meaning
     × draw a state that needs no decision with a dashed outline, a decision with a solid one
     × can be the case file’s verdict stamp: larger, rotated, double-ruled, landing once
      Tests  8 failed | 47 passed (55)

     × rules its heading off with a decorative hairline, like a section of a document
      Tests  1 failed | 2 passed (3)
```

GREEN together: `Tests  58 passed (58)`.

### The inquiry case file (`src/app/inquiries/[id]/case-file.test.tsx`)

```text
     × is headed as a document, with the status as its verdict stamp
     × reads top-down: key facts, then signals, then the evidence, the record and the timeline last
Error: expect(element).toHaveAttribute("data-page-header", "case")
AssertionError: expected 7 to be less than 2
      Tests  2 failed (2)
```

GREEN with every inquiry page suite: `Tests  119 passed (119)`.

### Document frames and the card foot

```text
     × keeps the ID-1 frame when the image is hidden, so the document reads as a document
     × frames each side of an identity document in ID-1 proportions, with decorative corner marks
      Tests  2 failed | 25 passed (27)

     × frames a selfie pose as a 3:4 portrait, with the same corner marks
      Tests  1 failed | 2 passed (3)

     × closes the card with a microtext rule, like the foot of a document
      Tests  1 failed | 25 passed (26)
```

GREEN with the verification, selfie and inquiry suites: `Tests  72 passed (72)` and
`Tests  213 passed (213)`.

### Signed-out pages

```text
 FAIL  src/components/brand/sign-in-frame.test.tsx
Error: Failed to resolve import "./sign-in-frame" from "src/components/brand/sign-in-frame.test.tsx". Does the file exist?
```

GREEN with the login and invitation suites: `Tests  31 passed (31)`.

### Written after the change (no RED)

The timeline's ledger test (`inquiry-timeline.test.tsx`, "is a ruled ledger") was written after
its markup changed, so it was GREEN on its first run; it pins the change rather than drove it.

## Existing tests

No existing assertion needed to change: the environment banner's sandbox still carries `amber`
and production does not, `PageMain` keeps `max-w-6xl`/`max-w-3xl`, every accessible name and text
is the same (uppercase is CSS only), and the badges keep `data-status` and `data-tone`.

## Looking at it

The console was run with `next dev` against a local mock of the API that answers from the
dashboard's own route fixtures (`src/testing/api-routes.ts` with the lifecycle, signals, cases and
flow-builder fixtures; a scratch harness, not committed), and screenshotted at 1440×900 in
Chromium through Playwright with the brief's palette applied to the twelve tokens (as the shared
stylesheet will hold it). The location values of a session (`gps-*`) and the 12L location signals
cannot be shown that way yet: the contract still types the session members `null` and the API
client refuses them, so the case file's location block shows the network location (country,
region, approximate point, the farthest distance between sessions).

## Environment notes

- `server.test.ts` ("prepares the Next.js app in production mode") fails on a Windows checkout:
  it matches the app directory against `/apps\/dashboard$/` and Windows gives `C:\ovdc\apps\dashboard`.
- `src/security/origin-checks.test.ts` fails on a Windows checkout (it compares route paths with
  `/` and the walk yields `\`), listing route handlers this change does not touch; CI runs it on
  Linux.
- `next dev` writes `apps/dashboard/AGENTS.md`; it is not part of this change.
