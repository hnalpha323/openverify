/**
 * C160.4 (reviews F13, H29; `api-themes`, Workflow 9B): the built-in light and dark palettes, the
 * hex tokens of `packages/ui/src/styles.css`, as one typed constant. Phase 10 (C221.8) generates
 * `contracts/fixtures/theme/builtin-palettes.json` from it, and the API resolves an absent cell of a
 * theme set's palette to it (C160.3). Keep the name and its shape stable.
 *
 * Since 2026-11-30 both are the "security printing" identity (`docs/themes/README.md` records the
 * values, why they changed and the ratios each pair reaches):
 *
 * - **light** is security paper in daylight: a cool blue-grey `canvas` and `surface`, cobalt
 *   intaglio `primary`, and `focus` still `#000000`, the only kind of colour with 3:1 on both the
 *   paper and the primary (3.28:1 on `primary`).
 * - **dark** is the same document under a UV inspection lamp: deep navy paper and a light cobalt
 *   `primary` with a dark label on it, checked by the same gate. In the stylesheet it applies only
 *   under `:root[data-openverify-variant='dark']`, which only the flow sets, so the console keeps
 *   its light look.
 */
import type { ContrastPalette } from './index.js';

/** The two built-in variants. */
export const BUILTIN_PALETTE_VARIANTS = Object.freeze(['light', 'dark'] as const);
export type BuiltinPaletteVariant = (typeof BUILTIN_PALETTE_VARIANTS)[number];

const LIGHT: ContrastPalette = Object.freeze({
  primary: '#3354cc',
  'primary-hover': '#24399a',
  'on-primary': '#ffffff',
  danger: '#b0212d',
  'danger-hover': '#8c1a24',
  surface: '#fbfcfe',
  canvas: '#eef1f6',
  ink: '#131a29',
  'ink-muted': '#47526a',
  line: '#d3d9e4',
  control: '#6b768d',
  focus: '#000000',
});

const DARK: ContrastPalette = Object.freeze({
  primary: '#6a83ef',
  'primary-hover': '#93a7f6',
  'on-primary': '#0d121b',
  danger: '#ff8f85',
  'danger-hover': '#ffb4ac',
  surface: '#141b27',
  canvas: '#0d121b',
  ink: '#e4e9f2',
  'ink-muted': '#a6b0c3',
  line: '#253043',
  control: '#7884a0',
  focus: '#ffffff',
});

/** The built-in palettes, each a complete `#rrggbb` palette over the twelve tokens. */
export const BUILTIN_PALETTES: Readonly<Record<BuiltinPaletteVariant, ContrastPalette>> =
  Object.freeze({ light: LIGHT, dark: DARK });
