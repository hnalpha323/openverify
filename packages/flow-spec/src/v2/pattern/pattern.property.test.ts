/**
 * C148.3 (P03, V10), property-based: the restricted pattern grammar and its linear-time matcher.
 * Field patterns are written by operators and field values by end users, so both are untrusted.
 * The properties: `compilePattern` answers a pattern or a refusal reason for any string and never
 * throws; a pattern it compiles is one ECMAScript's `RegExp` accepts in `u` mode, and the two agree
 * on every value (the differential oracle the golden vectors use, now over generated patterns and
 * values); a match of the longest value stays within a CPU budget. Deterministic: a fixed seed
 * (CONTRIBUTING.md, "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { regExpAnswer } from '../../../scripts/pattern-vector-sources.js';
import {
  PATTERN_INPUT_LIMIT,
  PATTERN_REFUSAL_REASONS,
  PATTERN_SOURCE_LIMIT,
  compilePattern,
  matchPattern,
  type CompiledPattern,
} from './index.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

/** Values over a few letters, the classes' edges, line terminators and an astral code point. */
const VALUE_CHARACTERS = [
  'a',
  'b',
  'c',
  'A',
  '0',
  '9',
  '_',
  '-',
  '.',
  ' ',
  '\n',
  '\r',
  ' ',
  'é',
  '\u{1f600}',
];
const value = fc
  .array(fc.constantFrom(...VALUE_CHARACTERS), { maxLength: 12 })
  .map((parts) => parts.join(''));

interface Piece {
  readonly source: string;
  /** Whether a quantifier is anywhere inside (a group holding one may not be quantified). */
  readonly quantified: boolean;
}

const plain = (source: string): Piece => ({ source, quantified: false });

const quantifier = fc.oneof(
  fc.constantFrom('*', '+', '?'),
  fc.integer({ min: 0, max: 4 }).map((n) => `{${String(n)}}`),
  fc.integer({ min: 0, max: 3 }).map((n) => `{${String(n)},}`),
  fc
    .tuple(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }))
    .map(([low, extra]) => `{${String(low)},${String(low + extra)}}`),
);

const literal = fc.constantFrom(
  'a',
  'b',
  'c',
  'A',
  '0',
  '-',
  '_',
  ' ',
  'é',
  '\u{1f600}',
  '\\.',
  '\\*',
  '\\/',
  '\\(',
  '\\$',
);
const classMember = fc.constantFrom(
  'a',
  'b',
  'c',
  'a-c',
  'A-Z',
  '0-9',
  '\\d',
  '\\w',
  '\\s',
  '\\-',
  '\\]',
  '.',
  '_',
  'é',
);
const bracket = fc
  .tuple(fc.boolean(), fc.array(classMember, { maxLength: 3 }))
  .map(([negate, members]) => `[${negate ? '^' : ''}${members.join('')}]`);
const shorthand = fc.constantFrom('.', '\\d', '\\w', '\\s');

/** Patterns of the C148.3 grammar, built so that every one compiles. */
const { pattern } = fc.letrec<{ pattern: Piece; alternative: Piece; term: Piece; atom: Piece }>(
  (recurse) => ({
    pattern: fc.array(recurse('alternative'), { minLength: 1, maxLength: 3 }).map((options) => ({
      source: options.map((option) => option.source).join('|'),
      quantified: options.some((option) => option.quantified),
    })),
    alternative: fc
      .tuple(fc.boolean(), fc.array(recurse('term'), { minLength: 1, maxLength: 4 }), fc.boolean())
      .map(([start, terms, end]) => ({
        source: `${start ? '^' : ''}${terms.map((term) => term.source).join('')}${end ? '$' : ''}`,
        quantified: terms.some((term) => term.quantified),
      })),
    term: fc.oneof(
      { arbitrary: recurse('atom'), weight: 3 },
      {
        arbitrary: fc
          .tuple(recurse('atom'), quantifier)
          .filter(([atom]) => !atom.quantified)
          .map(([atom, suffix]) => ({ source: atom.source + suffix, quantified: true })),
        weight: 2,
      },
    ),
    atom: fc.oneof(
      { depthSize: 'small' },
      literal.map(plain),
      bracket.map(plain),
      shorthand.map(plain),
      fc
        .tuple(fc.constantFrom('(', '(?:'), recurse('pattern'))
        .map(([open, body]) => ({ source: `${open}${body.source})`, quantified: body.quantified })),
    ),
  }),
);

/** Strings heavy in the grammar's syntax: the inputs a fuzzer would write as a pattern. */
const SYNTAX = [
  'a',
  'b',
  '0',
  '-',
  '^',
  '$',
  '\\',
  '.',
  '*',
  '+',
  '?',
  '(',
  ')',
  '[',
  ']',
  '{',
  '}',
  '|',
  '/',
  ',',
  '1',
  ':',
  '=',
  '!',
  '<',
  'd',
  'w',
  's',
  'p',
  'k',
  '\u{1f600}',
  '\ud800',
];
const patternLike = fc
  .array(fc.constantFrom(...SYNTAX), { maxLength: 20 })
  .map((parts) => parts.join(''));

function compiled(source: string): CompiledPattern {
  const result = compilePattern(source);
  if (!result.ok) {
    throw new Error(
      `refused ${JSON.stringify(source)}: ${result.reason} at ${String(result.index)}`,
    );
  }
  return result.pattern;
}

/** CPU time, not wall time (rule 6), as the linear-time tests of pattern.test.ts measure it. */
function cpuMilliseconds(run: () => void): number {
  const before = process.cpuUsage();
  run();
  const used = process.cpuUsage(before);
  return (used.user + used.system) / 1000;
}

describe('compilePattern on any string (C148.3, property-based)', () => {
  it('answers a pattern or a listed refusal reason, and never throws', () => {
    fc.assert(
      fc.property(fc.oneof(patternLike, fc.string({ unit: 'binary', maxLength: 40 })), (source) => {
        const result = compilePattern(source);
        if (result.ok) {
          expect(result.pattern.source).toBe(source);
          return;
        }
        expect(PATTERN_REFUSAL_REASONS).toContain(result.reason);
        if (result.index !== null) {
          expect(result.index).toBeGreaterThanOrEqual(0);
          expect(result.index).toBeLessThanOrEqual(source.length);
        }
      }),
      PROPERTY,
    );
  });

  it('compiles only what RegExp accepts in u mode, and agrees with it on every value', () => {
    fc.assert(
      fc.property(
        patternLike,
        fc.array(value, { minLength: 1, maxLength: 4 }),
        (source, values) => {
          const result = compilePattern(source);
          fc.pre(result.ok);
          for (const input of values) {
            expect(matchPattern(result.pattern, input)).toBe(regExpAnswer(source, input));
          }
        },
      ),
      { ...PROPERTY, numRuns: PROPERTY.numRuns * 2 },
    );
  });
});

describe('matchPattern over generated patterns (C148.3, property-based)', () => {
  it('compiles every pattern of the grammar', () => {
    fc.assert(
      fc.property(pattern, ({ source }) => {
        fc.pre(source.length <= PATTERN_SOURCE_LIMIT);
        compiled(source);
      }),
      PROPERTY,
    );
  });

  it('agrees with RegExp in u mode on every value (the differential oracle)', () => {
    fc.assert(
      fc.property(
        pattern,
        fc.array(value, { minLength: 1, maxLength: 6 }),
        ({ source }, values) => {
          fc.pre(source.length <= PATTERN_SOURCE_LIMIT);
          const compiledPattern = compiled(source);
          for (const input of values) {
            expect(matchPattern(compiledPattern, input)).toBe(regExpAnswer(source, input));
          }
        },
      ),
      PROPERTY,
    );
  });

  it('agrees with RegExp on values the pattern itself spells out', () => {
    // A value made of the pattern's own literal characters matches far more often than a random one.
    fc.assert(
      fc.property(pattern, fc.array(fc.nat(), { maxLength: 10 }), ({ source }, picks) => {
        fc.pre(source.length <= PATTERN_SOURCE_LIMIT);
        const letters = Array.from(source.replaceAll(/[\\^$.*+?()[\]{}|]/g, ''));
        fc.pre(letters.length > 0);
        const input = picks.map((pick) => letters[pick % letters.length] ?? '').join('');
        expect(matchPattern(compiled(source), input)).toBe(regExpAnswer(source, input));
      }),
      PROPERTY,
    );
  });

  it('matches a 10,000-character value of any compiled pattern within the CPU budget', () => {
    // The budget of pattern.test.ts's pathological cases (500 ms of CPU, about seven times what the
    // slowest took with coverage on); a backtracking engine would pass it only by luck.
    const BUDGET_MS = 500;
    fc.assert(
      fc.property(pattern, fc.constantFrom(...VALUE_CHARACTERS), ({ source }, character) => {
        fc.pre(source.length <= PATTERN_SOURCE_LIMIT);
        const compiledPattern = compiled(source);
        const input = character.repeat(PATTERN_INPUT_LIMIT / character.length);
        const spent = cpuMilliseconds(() => {
          matchPattern(compiledPattern, input);
        });
        expect(spent).toBeLessThan(BUDGET_MS);
      }),
      { ...PROPERTY, numRuns: Math.max(10, Math.floor(PROPERTY.numRuns / 15)) },
    );
  });
});
