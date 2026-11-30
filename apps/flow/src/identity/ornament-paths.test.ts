/**
 * The security-printing identity's line-work (docs/tdd/flow-visual-identity.tdd.md): guilloché
 * bands and rosettes are SVG path data from pure functions, and the MRZ rule is decorative filler
 * that never carries data.
 */
import { describe, expect, it } from 'vitest';
import { MRZ_LINE_LENGTH, guillocheBand, guillocheRosette, mrzRule } from './ornament-paths';

/** The `[x, y]` points of a path made only of `M` and `L` commands. */
function points(path: string): [number, number][] {
  return [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((match) => [
    Number(match[1]),
    Number(match[2]),
  ]);
}

describe('guillocheBand', () => {
  it('draws one interlaced strand per line, each across the whole width', () => {
    const path = guillocheBand({ width: 400, height: 96, strands: 12 });

    expect(path.match(/M/g)).toHaveLength(12);
    const xs = points(path).map(([x]) => x);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(400);
  });

  it('stays inside its box, so the band never bleeds into the content', () => {
    const height = 80;
    const ys = points(guillocheBand({ width: 320, height, strands: 16 })).map(([, y]) => y);

    expect(ys.every((y) => Number.isFinite(y) && y >= 0 && y <= height)).toBe(true);
    // The strands use the box: they are not a flat line.
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(height / 2);
  });

  it('is deterministic and compact (one decimal), so server and client render the same markup', () => {
    const first = guillocheBand({ width: 400, height: 96, strands: 8 });

    expect(guillocheBand({ width: 400, height: 96, strands: 8 })).toBe(first);
    expect(first).not.toMatch(/\.\d{2}/);
  });

  it('draws nothing for a box without area or strands', () => {
    expect(guillocheBand({ width: 0, height: 96, strands: 8 })).toBe('');
    expect(guillocheBand({ width: 400, height: 96, strands: 0 })).toBe('');
  });
});

describe('guillocheRosette', () => {
  it('draws closed rings of phase-shifted copies around the centre', () => {
    const path = guillocheRosette({ radius: 100, rings: [{ copies: 6 }, { copies: 4 }] });

    expect(path.match(/M/g)).toHaveLength(10);
    expect(path.match(/Z/g)).toHaveLength(10);
  });

  it('stays inside its radius', () => {
    const radius = 100;
    const all = points(guillocheRosette({ radius, rings: [{ copies: 8 }, { copies: 5 }] }));

    expect(all.every(([x, y]) => Math.hypot(x, y) <= radius + 0.05)).toBe(true);
    expect(Math.max(...all.map(([x, y]) => Math.hypot(x, y)))).toBeGreaterThan(radius * 0.8);
  });
});

describe('mrzRule', () => {
  it('is two lines of machine-readable-zone filler of one length', () => {
    const lines = mrzRule();

    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toHaveLength(MRZ_LINE_LENGTH);
      expect(line).toMatch(/^[A-Z0-9<]+$/);
    }
    expect(lines[0]).toMatch(/^I<OVF<+/);
  });

  it('carries no data: only the issuer code, check digits of zero and filler', () => {
    const letters = mrzRule()
      .join('')
      .replace(/[<0]/g, '')
      .replace(/^I/, '')
      .replace(/OVF/g, '')
      .replace(/OPENVERIFY/g, '');

    expect(letters).toBe('');
  });
});
