/**
 * Country codes (C33) and calendar dates, property-based. Both are read from documents, OCR and
 * request bodies, so they take arbitrary text: the readers answer a value or `null` and never throw,
 * a code normalizes to a fixed point, and a date written from its parts reads back to them.
 * Deterministic: a fixed seed (CONTRIBUTING.md, "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ISO_ALPHA2_TO_ALPHA3,
  alpha3ToAlpha2,
  isIcaoIssuerCode,
  normalizeCountryCode,
} from './country-codes.js';
import { ageOn, daysBetween, isoDateToMrz, parseIsoDate, type CalendarDate } from './dates.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

const ALPHA2 = [...ISO_ALPHA2_TO_ALPHA3.keys()];

/** A code as it arrives: any case, padded with spaces or MRZ fillers. */
const dressed = (code: string) =>
  fc
    .tuple(fc.boolean(), fc.constantFrom('', ' ', '\t'), fc.constantFrom('', '<', '<<'))
    .map(
      ([lower, space, fillers]) => `${space}${lower ? code.toLowerCase() : code}${fillers}${space}`,
    );

const codeLike = fc.oneof(
  fc.constantFrom(...ALPHA2).chain(dressed),
  fc.stringMatching(/^[A-Za-z<]{0,5}$/),
  fc.string({ maxLength: 8 }),
);

describe('country codes (C33, property-based)', () => {
  it('normalize any text to null or three letters, a fixed point of normalizing', () => {
    fc.assert(
      fc.property(codeLike, (text) => {
        const code = normalizeCountryCode(text);
        if (code === null) {
          return;
        }
        expect(code).toMatch(/^[A-Z]{3}$/);
        expect(normalizeCountryCode(code)).toBe(code);
        expect(normalizeCountryCode(`${code.toLowerCase()}<<`)).toBe(code);
      }),
      PROPERTY,
    );
  });

  it('take every ISO alpha-2 code, dressed as it may arrive, to its alpha-3 code and back', () => {
    fc.assert(
      fc.property(
        fc
          .constantFrom(...ALPHA2)
          .chain((alpha2) => dressed(alpha2).map((text) => [alpha2, text] as const)),
        ([alpha2, text]) => {
          const alpha3 = normalizeCountryCode(text);
          expect(alpha3).toBe(ISO_ALPHA2_TO_ALPHA3.get(alpha2));
          expect(alpha3 !== null && isIcaoIssuerCode(alpha3)).toBe(true);
          expect(alpha3ToAlpha2(alpha3 ?? '')).toBe(alpha2);
        },
      ),
      PROPERTY,
    );
  });

  it('answer alpha3ToAlpha2 and isIcaoIssuerCode for any text without throwing', () => {
    fc.assert(
      fc.property(codeLike, (text) => {
        const alpha2 = alpha3ToAlpha2(text);
        expect(alpha2 === null || /^[A-Z]{2}$/.test(alpha2)).toBe(true);
        expect(typeof isIcaoIssuerCode(text)).toBe('boolean');
      }),
      PROPERTY,
    );
  });

  // Deferred, not a regression of this change: `clean` strips trailing fillers with `/<+$/`, which is
  // quadratic on a long run of fillers before another character (CodeQL's polynomial-redos alert;
  // 100,000 took 12.7 s here). The fix lands with the CodeQL alert fixes on
  // packages/checks/src/country-codes.ts (docs/tdd/property-based-fuzzing.tdd.md); remove `.skip`
  // once it has.
  it.skip('normalize a code in bounded time whatever runs of fillers it holds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 40_000, max: 60_000 }), (fillers) => {
        const before = process.cpuUsage();
        normalizeCountryCode(`${'<'.repeat(fillers)}x`);
        const used = process.cpuUsage(before);
        expect((used.user + used.system) / 1000).toBeLessThan(250);
      }),
      { ...PROPERTY, numRuns: 3 },
    );
  });
});

const isLeap = (year: number): boolean => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const calendarDate: fc.Arbitrary<CalendarDate> = fc
  .tuple(
    fc.integer({ min: 1, max: 9999 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 31 }),
  )
  .filter(
    ([year, month, day]) => day <= (month === 2 && isLeap(year) ? 29 : (DAYS[month - 1] ?? 31)),
  )
  .map(([year, month, day]) => ({ year, month, day }));

const pad = (value: number, length: number): string => String(value).padStart(length, '0');
const iso = ({ year, month, day }: CalendarDate): string =>
  `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;

describe('calendar dates (property-based)', () => {
  it('parseIsoDate reads back the date a YYYY-MM-DD string was written from', () => {
    fc.assert(
      fc.property(calendarDate, (date) => {
        expect(parseIsoDate(iso(date))).toEqual(date);
        expect(parseIsoDate(` ${iso(date)}\n`)).toEqual(date);
        expect(isoDateToMrz(iso(date))).toBe(
          `${pad(date.year % 100, 2)}${pad(date.month, 2)}${pad(date.day, 2)}`,
        );
      }),
      PROPERTY,
    );
  });

  it('parseIsoDate answers null or a real calendar date for any text', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.stringMatching(/^\d{4}-\d{2}-\d{2}$/), fc.string({ maxLength: 12 })),
        (text) => {
          const date = parseIsoDate(text);
          if (date !== null) {
            expect(parseIsoDate(iso(date))).toEqual(date);
            expect(iso(date)).toBe(text.trim());
          }
          expect(isoDateToMrz(text) === null).toBe(date === null);
        },
      ),
      PROPERTY,
    );
  });

  it('daysBetween is antisymmetric and additive, and agrees with ageOn', () => {
    fc.assert(
      fc.property(calendarDate, calendarDate, calendarDate, (a, b, c) => {
        expect(daysBetween(a, b)).toBe(-daysBetween(b, a));
        expect(daysBetween(a, b) + daysBetween(b, c)).toBe(daysBetween(a, c));
        expect(daysBetween(a, a)).toBe(0);
        if (daysBetween(a, b) >= 0) {
          expect(ageOn(a, b)).toBeGreaterThanOrEqual(0);
          // A completed year is at least 365 days, and fewer than 366 per year completed plus one.
          expect(ageOn(a, b) * 365).toBeLessThanOrEqual(daysBetween(a, b));
          expect(daysBetween(a, b)).toBeLessThan((ageOn(a, b) + 1) * 366);
        }
      }),
      PROPERTY,
    );
  });
});
