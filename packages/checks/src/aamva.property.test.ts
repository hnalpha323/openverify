/**
 * AAMVA DL/ID card design standard payloads (C31.5), property-based. The payload is the decoded
 * PDF417 barcode on the back of a licence the end user presents, so every byte of it is theirs: the
 * parser must answer a reading or throw `AamvaParseError`, and every C31.5 field it reads must be a
 * string, whatever an element holds. Synthetic data only. Deterministic: a fixed seed
 * (CONTRIBUTING.md, "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AAMVA_SYNTHETIC_MARKER, AamvaParseError, parseAamva } from './aamva.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

type Elements = readonly (readonly [string, string])[];

/** A payload with correct designators: subfiles of `[type, [[id, value], ...]]` (as aamva.test.ts). */
function payload(
  subfiles: readonly (readonly [string, Elements])[],
  { iin = '636014', version = 10, jurisdiction = 0 } = {},
): string {
  const header = `@\n\x1e\rANSI ${iin}${String(version).padStart(2, '0')}${
    version >= 2 ? String(jurisdiction).padStart(2, '0') : ''
  }${String(subfiles.length).padStart(2, '0')}`;
  const bodies = subfiles.map(
    ([type, elements]) => `${type}${elements.map(([id, value]) => id + value).join('\n')}\r`,
  );
  let offset = header.length + 10 * subfiles.length;
  const designators = subfiles.map(([type], index) => {
    const length = bodies[index]?.length ?? 0;
    const designator = `${type}${String(offset).padStart(4, '0')}${String(length).padStart(4, '0')}`;
    offset += length;
    return designator;
  });
  return header + designators.join('') + bodies.join('');
}

const DL: Elements = [
  ['DCA', 'C'],
  ['DCB', 'NONE'],
  ['DCD', 'NONE'],
  ['DBA', '02142031'],
  ['DCS', 'TESTWORTH'],
  ['DAC', 'JORDAN'],
  ['DAD', 'NONE'],
  ['DBD', '02142023'],
  ['DBB', '02141990'],
  ['DBC', '2'],
  ['DAY', 'BRO'],
  ['DAU', '067 IN'],
  ['DAG', '1200 VERIFICATION AVE'],
  ['DAI', 'SACRAMENTO'],
  ['DAJ', 'CA'],
  ['DAK', '958140000  '],
  ['DAQ', 'Y9876543'],
  ['DCF', '20230214SYNTH0001'],
  ['DCG', 'USA'],
  ['DDE', 'N'],
  ['DDF', 'N'],
  ['DDG', 'N'],
  ['DDA', 'F'],
];
const MARKER = ['ZC', [['ZCA', AAMVA_SYNTHETIC_MARKER]]] as const;
const VALID = payload([['DL', DL], MARKER]);

/** What an element may hold: anything but its separator, and the names of Object's prototype. */
const elementValue = fc.oneof(
  fc.string({ maxLength: 24 }).map((text) => text.replaceAll('\n', ' ')),
  fc.constantFrom(
    'constructor',
    '__proto__',
    'toString',
    'hasOwnProperty',
    'valueOf',
    'NONE',
    '9',
    'M',
    '',
  ),
);

/** The valid payload's elements, some replaced by generated values. */
const elements: fc.Arbitrary<Elements> = fc
  .array(fc.tuple(fc.integer({ min: 0, max: DL.length - 1 }), elementValue), { maxLength: 6 })
  .map((changes) => {
    const out = DL.map(([id, value]) => [id, value] as [string, string]);
    for (const [index, value] of changes) {
      const entry = out[index];
      if (entry !== undefined) {
        entry[1] = value;
      }
    }
    return out;
  });

/** Up to three edits of the valid payload. */
const edited = fc
  .array(
    fc.record({
      kind: fc.constantFrom('set', 'insert', 'delete', 'truncate'),
      at: fc.nat(),
      character: fc.constantFrom('@', '\n', '\r', '\x1e', '0', '9', 'A', 'D', 'Z', ' ', 'é'),
    }),
    { minLength: 1, maxLength: 3 },
  )
  .map((edits) => {
    let out = Array.from(VALID);
    for (const { kind, at, character } of edits) {
      const index = out.length === 0 ? 0 : at % out.length;
      if (kind === 'set') {
        out[index] = character;
      } else if (kind === 'insert') {
        out.splice(index, 0, character);
      } else if (kind === 'delete') {
        out.splice(index, 1);
      } else {
        out = out.slice(0, index);
      }
    }
    return out.join('');
  });

describe('parseAamva on any payload (C31.5, property-based)', () => {
  it('answers a reading or throws AamvaParseError, never another error', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          edited,
          fc.string({ maxLength: 200 }),
          fc.string({ unit: 'binary', maxLength: 200 }),
        ),
        (text) => {
          try {
            const parsed = parseAamva(text);
            expect(parsed.valid).toBe(parsed.issues.length === 0);
            expect(parsed.subfiles.length).toBe(parsed.header.numberOfEntries);
          } catch (error) {
            expect(error).toBeInstanceOf(AamvaParseError);
          }
        },
      ),
      PROPERTY,
    );
  });

  it('reads every C31.5 field as a string, whatever the elements hold', () => {
    fc.assert(
      fc.property(elements, fc.constantFrom('636014', '604428', '636000'), (dl, iin) => {
        const parsed = parseAamva(payload([['DL', dl], MARKER], { iin }));
        expect(parsed.documentType).toBe('DL');
        for (const [id, value] of dl) {
          expect(parsed.elements[id]).toBe(value);
        }
        for (const value of Object.values(parsed.fields)) {
          expect(typeof value).toBe('string');
        }
        expect([undefined, 'M', 'F', 'X']).toContain(parsed.fields.sex);
      }),
      PROPERTY,
    );
  });
});
