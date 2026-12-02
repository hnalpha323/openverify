/**
 * C114 (C113.8, C114.3, C114.7), property-based: the conditions dialect over operator-written
 * definitions and run data. `parseCondition` is documented to never throw, whatever it is given, and
 * the evaluator to answer a value, an unknown or a step error, never a host error. The properties
 * hold both over arbitrary values and over conditions generated from the dialect's own operators,
 * evaluated against arbitrary JSON run data. Deterministic: a fixed seed (CONTRIBUTING.md,
 * "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ENGINE_ERROR_TYPES } from '../limits/index.js';
import { evaluateCondition, evaluateExpression, evaluateFlowExpression } from './evaluate.js';
import type { JsonValue } from './json.js';
import { parseCondition } from './parse.js';
import { PATH_ROOTS, parsePath, type PathSegment } from './paths.js';
import { scopeOf } from './testing.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

const OUTCOMES = ['value', 'null', 'error'];

/** A member name of the path grammar, now and then one it refuses. */
const member = fc.oneof(
  { arbitrary: fc.constantFrom('a', 'b', 'status', 'name-1', 'x_y', 'items'), weight: 6 },
  { arbitrary: fc.constantFrom('__proto__', 'constructor', 'prototype', 'a b', ''), weight: 1 },
);

const pathText = fc
  .tuple(
    fc.constantFrom(...PATH_ROOTS),
    fc.array(fc.tuple(member, fc.option(fc.integer({ min: 0, max: 3 }), { nil: undefined })), {
      maxLength: 3,
    }),
  )
  .map(([root, parts]) =>
    [
      root,
      ...parts.map(([name, index]) => (index === undefined ? name : `${name}[${String(index)}]`)),
    ].join('.'),
  );

const scalar = fc.oneof(
  fc.integer({ min: -5, max: 5 }),
  fc.double({ noNaN: true, noDefaultInfinity: true, min: -1e6, max: 1e6 }),
  fc.constantFrom('', 'a', 'abc', ' x ', 'a@b.example', '2026-10-20', '2026-10-20T12:00:00Z'),
  fc.string({ maxLength: 6 }),
  fc.boolean(),
  fc.constant(null),
);

const OPERATORS = [
  'and',
  'or',
  '!',
  '!!',
  'if',
  '===',
  '!==',
  '==',
  '!=',
  '<',
  '<=',
  '>',
  '>=',
  '+',
  '-',
  '*',
  '/',
  '%',
  'min',
  'max',
  'in',
  'cat',
  'substr',
  'merge',
  'count',
  'first',
  'last',
  'includes',
  'length',
  'trim',
  'split',
  'replace_all',
  'replace_chars',
  'email_domain',
  'email_username',
  'before',
  'after',
  'days_between',
  'now',
  'all',
  'some',
  'none',
  'filter',
  'map',
  'reduce',
  'missing',
  'missing_some',
  'convert_to',
  'where',
  'sort_asc',
  'sort_desc',
  'collect',
] as const;

/** Conditions of the dialect's operators: most parse, some are refused (arity, paths, limits). */
const { condition } = fc.letrec<{ condition: unknown; operation: unknown }>((recurse) => ({
  condition: fc.oneof(
    { depthSize: 'small' },
    scalar,
    pathText.map((text) => ({ var: text })),
    fc.constantFrom('', 'a', 'b').map((text) => ({ var: text })),
    fc.array(scalar, { maxLength: 3 }),
    recurse('operation'),
  ),
  operation: fc
    .tuple(fc.constantFrom(...OPERATORS), fc.array(recurse('condition'), { maxLength: 4 }))
    .map(([operator, args]) => ({ [operator]: args })),
}));

/** Run data: the roots of C114.4 holding arbitrary JSON, some of it at the generated paths. */
const roots = fc.record(
  Object.fromEntries(
    PATH_ROOTS.map((root) => [
      root,
      fc.oneof(
        fc.jsonValue({ maxDepth: 3 }),
        fc.dictionary(fc.constantFrom('a', 'b', 'status', 'items'), fc.jsonValue({ maxDepth: 2 }), {
          maxKeys: 4,
        }),
      ),
    ]),
  ),
  { requiredKeys: [] },
) as fc.Arbitrary<Readonly<Record<string, JsonValue | undefined>>>;

const now = fc.option(
  fc
    .date({ min: new Date('1970-01-01'), max: new Date('2100-01-01'), noInvalidDate: true })
    .map((date) => date.toISOString()),
  { nil: null },
);

function expectParsedShape(result: ReturnType<typeof parseCondition>): void {
  if (!result.ok) {
    expect(result.issues.length).toBeGreaterThan(0);
    for (const issue of result.issues) {
      expect(issue.pointer === '' || issue.pointer.startsWith('/')).toBe(true);
      expect(typeof issue.code).toBe('string');
    }
  }
}

describe('parseCondition on any value (C114.2, C114.3, property-based)', () => {
  it('never throws on arbitrary JSON, and names each issue by JSON Pointer', () => {
    fc.assert(
      fc.property(fc.jsonValue({ maxDepth: 6 }), (raw) => {
        expectParsedShape(parseCondition(raw));
      }),
      PROPERTY,
    );
  });

  it('never throws on values JSON cannot hold (bigint, undefined, dates, sparse arrays)', () => {
    fc.assert(
      fc.property(
        fc.anything({
          maxDepth: 4,
          withBigInt: true,
          withDate: true,
          withSparseArray: true,
          withNullPrototype: true,
          withBoxedValues: true,
          withMap: true,
          withSet: true,
          withTypedArray: true,
        }),
        (raw) => {
          expectParsedShape(parseCondition(raw));
        },
      ),
      PROPERTY,
    );
  });

  it('never throws on a dialect condition holding a value JSON cannot hold', () => {
    const odd = fc.oneof(fc.bigInt(), fc.constant(undefined), fc.date(), fc.constant(Number.NaN));
    fc.assert(
      fc.property(fc.constantFrom(...OPERATORS), condition, odd, (operator, other, value) => {
        expectParsedShape(parseCondition({ [operator]: [other, value] }));
        expectParsedShape(parseCondition({ [operator]: [value, other] }));
        expectParsedShape(parseCondition({ convert_to: [other, 'string', value] }));
      }),
      PROPERTY,
    );
  });

  it('refuses a condition nested far past the stack, never overflowing it', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 50_000 }),
        fc.constantFrom('!', 'and', 'var'),
        (depth, operator) => {
          let raw: unknown = true;
          for (let level = 0; level < depth; level += 1) {
            raw = { [operator]: [raw] };
          }
          const result = parseCondition(raw);
          expect(result.ok).toBe(false);
        },
      ),
      { ...PROPERTY, numRuns: 20 },
    );
  });
});

describe('evaluating dialect conditions over arbitrary run data (C114.7, property-based)', () => {
  it('answers a value, an unknown or a known step error, never a host error', () => {
    fc.assert(
      fc.property(condition, roots, now, (raw, data, clock) => {
        const parsed = parseCondition(raw);
        expectParsedShape(parsed);
        if (!parsed.ok) {
          return;
        }
        const scope = scopeOf(data, clock);
        const results = [
          evaluateExpression(parsed.expression, scope),
          evaluateCondition(parsed.expression, scope),
          evaluateFlowExpression(parsed.expression, scope).evaluation,
        ];
        for (const result of results) {
          expect(OUTCOMES).toContain(result.outcome);
          if (result.outcome === 'error') {
            expect(Object.keys(ENGINE_ERROR_TYPES)).toContain(result.code);
          }
        }
        const decided = results[1];
        if (decided?.outcome === 'value') {
          expect(typeof decided.value).toBe('boolean');
        }
        // Pure: the same condition over the same data answers the same.
        expect(evaluateExpression(parsed.expression, scope)).toEqual(results[0]);
      }),
      PROPERTY,
    );
  });
});

describe('the path grammar (C114.4, property-based)', () => {
  const segment = fc.oneof(
    fc
      .stringMatching(/^[\w-]{1,8}$/)
      .filter((name) => !['__proto__', 'constructor', 'prototype'].includes(name)),
    fc.integer({ min: 0, max: 999_999_999 }),
  );

  it('reads back the segments a path was written from', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[\w-]{1,8}$/),
        fc.array(segment, { maxLength: 8 }),
        (head, rest) => {
          fc.pre(!['__proto__', 'constructor', 'prototype'].includes(head));
          const text = rest.reduce<string>(
            (path, next) =>
              typeof next === 'number' ? `${path}[${String(next)}]` : `${path}.${next}`,
            head,
          );
          const expected: PathSegment[] = [head, ...rest];
          expect(parsePath(text)?.segments).toEqual(expected);
        },
      ),
      PROPERTY,
    );
  });

  it('never yields a prototype member, whatever the text', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          pathText,
          fc.string({ maxLength: 40 }),
          fc.string({ unit: 'binary', maxLength: 40 }),
        ),
        (text) => {
          const parsed = parsePath(text);
          if (parsed === null) {
            return;
          }
          expect(parsed.text).toBe(text);
          expect(parsed.segments.length).toBeLessThanOrEqual(32);
          for (const part of parsed.segments) {
            expect(['__proto__', 'constructor', 'prototype']).not.toContain(part);
          }
        },
      ),
      PROPERTY,
    );
  });
});
