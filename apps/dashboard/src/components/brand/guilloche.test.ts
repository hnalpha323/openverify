import { describe, expect, it } from 'vitest';
import { guillocheBand, rosette } from './guilloche';

/** Every number in an SVG path's data. */
const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);

describe('guillocheBand', () => {
  it('draws one interlaced curve per line, each a single open path across the band', () => {
    const paths = guillocheBand({ width: 600, height: 48, lines: 12 });

    expect(paths).toHaveLength(12);
    for (const path of paths) {
      expect(path).toMatch(/^M-?\d/);
      expect(path).not.toMatch(/[Zz]/);
      expect(path.split('L').length).toBeGreaterThan(20);
    }
  });

  it('stays inside the band, so the SVG never draws outside its box', () => {
    const paths = guillocheBand({ width: 600, height: 48, lines: 12 });

    for (const path of paths) {
      const values = numbers(path);
      const xs = values.filter((_, index) => index % 2 === 0);
      const ys = values.filter((_, index) => index % 2 === 1);
      expect(Math.min(...xs)).toBe(0);
      expect(Math.max(...xs)).toBe(600);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...ys)).toBeLessThanOrEqual(48);
    }
  });

  it('is deterministic (server and client render the same markup) and rounds its numbers', () => {
    const first = guillocheBand({ width: 320, height: 40, lines: 6 });

    expect(guillocheBand({ width: 320, height: 40, lines: 6 })).toEqual(first);
    for (const value of numbers(first.join(' '))) {
      expect(Number.isFinite(value)).toBe(true);
      expect(Math.round(value * 100) / 100).toBe(value);
    }
  });

  it('is symmetric about the middle, so it needs no mirroring in a right-to-left page', () => {
    const [path = ''] = guillocheBand({ width: 400, height: 40, lines: 1 });
    const values = numbers(path);
    const points = values.flatMap((value, index) =>
      index % 2 === 0 ? [[value, values[index + 1] ?? 0] as const] : [],
    );

    for (const [x, y] of points) {
      const mirrored = points.find(([other]) => Math.abs(other - (400 - x)) < 0.01);
      expect(mirrored?.[1]).toBeCloseTo(y, 1);
    }
  });

  it('refuses a band it cannot draw', () => {
    expect(() => guillocheBand({ width: 0, height: 40, lines: 4 })).toThrow(RangeError);
    expect(() => guillocheBand({ width: 100, height: 40, lines: 0 })).toThrow(RangeError);
  });
});

describe('rosette', () => {
  it('draws closed loops centred in the box', () => {
    const paths = rosette({ size: 32, loops: 5 });

    expect(paths).toHaveLength(5);
    for (const path of paths) {
      expect(path).toMatch(/Z$/);
      const values = numbers(path);
      for (const value of values) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(32);
      }
    }
  });

  it('refuses a rosette it cannot draw', () => {
    expect(() => rosette({ size: 0, loops: 3 })).toThrow(RangeError);
    expect(() => rosette({ size: 32, loops: 0 })).toThrow(RangeError);
  });
});
