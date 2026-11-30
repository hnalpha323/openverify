// @vitest-environment node
/// <reference types="node" />
/**
 * The console's own layer over the shared stylesheet (security-printing identity): it adds the
 * console's decorative and state tokens and squarer corners, never redefines the twelve palette
 * tokens (the shared palette stays the single source), stays light-only, and turns its one
 * motion off for reduced motion.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTRAST_PALETTE_TOKENS, CONTRAST_TEXT_MINIMUM, contrastRatio } from '@openverify/core';
import { describe, expect, it } from 'vitest';

const read = (url: URL) => readFileSync(fileURLToPath(url), 'utf8');
const css = read(new URL('./globals.css', import.meta.url));
const shared = read(new URL('../../../../packages/ui/src/styles.css', import.meta.url));

/** A token's value as `globals.css` (or `source`) declares it. */
const token = (name: string, source: string = css) =>
  new RegExp(`--${name}:\\s*([^;]+);`).exec(source)?.[1]?.trim();

/** The shared light palette today, and the security-printing palette the shared tokens move to. */
const BACKGROUNDS = {
  'shared surface': token('color-surface', shared) ?? '',
  'shared canvas': token('color-canvas', shared) ?? '',
  'brief surface': '#fbfcfe',
  'brief canvas': '#eef1f6',
} as const;

describe("the console's stylesheet", () => {
  it('imports the shared stylesheet first, once', () => {
    expect(css.trimStart().startsWith("@import '@openverify/ui/styles.css';")).toBe(true);
    expect(css.match(/@import/g)).toHaveLength(1);
  });

  it('never redefines a palette token, so the shared palette decides every themed colour', () => {
    for (const name of CONTRAST_PALETTE_TOKENS) {
      expect(token(`color-${name}`), name).toBeUndefined();
    }
  });

  it.each(['pass', 'warn', 'stamp'])(
    'gives the %s state colour text contrast on every console background',
    (name) => {
      const colour = token(`color-${name}`);
      expect(colour).toMatch(/^#[0-9a-f]{6}$/);
      for (const [background, value] of Object.entries(BACKGROUNDS)) {
        expect(contrastRatio(colour ?? '', value), background).toBeGreaterThanOrEqual(
          CONTRAST_TEXT_MINIMUM,
        );
      }
    },
  );

  it('keeps the guilloché ink as a decorative accent of its own', () => {
    expect(token('color-guilloche')).toBe('#2b7774');
  });

  it('squares the corners (4 to 6 px) and draws hairlines instead of soft shadows', () => {
    expect(token('radius-md')).toBe('4px');
    expect(token('radius-lg')).toBe('5px');
    expect(token('radius-xl')).toBe('6px');
    expect(token('shadow-sm')).toBe('0 0 #0000');
  });

  it('uses system font stacks only (no web font ships)', () => {
    expect(css).not.toMatch(/@font-face|fonts\.googleapis|url\(/);
    expect(token('font-sans')).toMatch(/^system-ui/);
    expect(token('font-mono')).toMatch(/^ui-monospace/);
  });

  it('stays light-only: no dark scheme of its own', () => {
    expect(css).not.toMatch(/prefers-color-scheme|data-openverify-variant/);
  });

  it('draws the microtext from its data attribute', () => {
    expect(css).toMatch(/\.ov-microtext::before\s*{[^}]*content:\s*attr\(data-mrz\)/);
  });

  it('lands the verdict stamp only when motion is welcome', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: no-preference\)\s*{[^}]*\.ov-stamp-land\s*{[^}]*animation:/,
    );
  });

  it('lays key facts out as ruled micro-label and value rows, two then four across', () => {
    expect(css).toMatch(/@utility ov-facts\s*{[^@]*grid-template-columns: repeat\(2,/);
    expect(css).toMatch(/@utility ov-facts[\s\S]*border-top: 1px solid var\(--color-line\)/);
    expect(css).toMatch(/@utility ov-facts[\s\S]*repeat\(4, minmax\(0, 1fr\)\)/);
  });

  it('leaves the decorations out of a printout', () => {
    expect(css).toMatch(/@media print\s*{\s*\[data-decoration\]\s*{\s*display:\s*none/);
  });
});
