/**
 * ICAO Doc 9303 MRZ parsing (C31), property-based. The MRZ comes from OCR of a document the end user
 * holds up, or from the chip's DG1, so the parser sees arbitrary text: it must answer a reading or
 * throw `MrzParseError`, and nothing else. An MRZ the test writes from generated fields with correct
 * check digits (TD3, and TD1 with long document numbers) is read back exactly and valid; one OCR
 * confusion is corrected back (C31.3), and the correction is idempotent. Synthetic data only: the
 * specimen state Utopia and ISO codes. Deterministic: a fixed seed (CONTRIBUTING.md, "Property-based
 * tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MrzParseError, computeMrzCheckDigit, parseMrz } from './mrz.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const MRZ_CHARACTERS = `${LETTERS}${DIGITS}<`;

const fill = (text: string, length: number): string => text.padEnd(length, '<');
const digit = (field: string): string => String(computeMrzCheckDigit(field));

const word = fc.stringMatching(/^[A-Z]{1,10}$/);
const alphanumeric = (min: number, max: number) =>
  fc
    .array(fc.constantFrom(...Array.from(`${LETTERS}${DIGITS}`)), {
      minLength: min,
      maxLength: max,
    })
    .map((chars) => chars.join(''));

/** A YYMMDD date every reader accepts (the 29th to 31st are left to the unit tests). */
const date = fc
  .tuple(
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
  )
  .map((parts) => parts.map((part) => String(part).padStart(2, '0')).join(''));

const state = fc.constantFrom('UTO', 'DEU', 'FRA', 'USA', 'GBR', 'NLD', 'JPN', 'D<<');
const sex = fc.constantFrom('M', 'F', '<');

interface Holder {
  readonly surname: readonly string[];
  readonly given: readonly string[];
}

const holder = fc.record({
  surname: fc.array(word, { minLength: 1, maxLength: 2 }),
  given: fc.array(word, { maxLength: 2 }),
});

const nameField = ({ surname, given }: Holder): string =>
  given.length === 0 ? surname.join('<') : `${surname.join('<')}<<${given.join('<')}`;

interface Td3 {
  readonly holder: Holder;
  readonly issuingState: string;
  readonly nationality: string;
  readonly documentNumber: string;
  readonly birthDate: string;
  readonly sex: string;
  readonly expirationDate: string;
  readonly personalNumber: string;
}

const td3 = fc
  .record({
    holder,
    issuingState: state,
    nationality: state,
    documentNumber: alphanumeric(1, 9),
    birthDate: date,
    sex,
    expirationDate: date,
    personalNumber: alphanumeric(0, 14),
  })
  .filter(({ holder: name }) => nameField(name).length <= 39);

function writeTd3(fields: Td3): [string, string] {
  const line1 = `P<${fields.issuingState}${fill(nameField(fields.holder), 39)}`;
  const number = fill(fields.documentNumber, 9);
  const personal = fill(fields.personalNumber, 14);
  const body =
    `${number}${digit(number)}${fields.nationality}${fields.birthDate}${digit(fields.birthDate)}` +
    `${fields.sex}${fields.expirationDate}${digit(fields.expirationDate)}${personal}${digit(personal)}`;
  const composite = body.slice(0, 10) + body.slice(13, 20) + body.slice(21, 43);
  return [line1, `${body}${digit(composite)}`];
}

interface Td1 {
  readonly holder: Holder;
  readonly documentCode: string;
  readonly issuingState: string;
  readonly nationality: string;
  /** 1 to 9 characters, or 10 to 22 (a long number continued in the optional data). */
  readonly documentNumber: string;
  readonly optional1: string;
  readonly birthDate: string;
  readonly sex: string;
  readonly expirationDate: string;
  readonly optional2: string;
}

const td1 = fc
  .record({
    holder,
    documentCode: fc.constantFrom('I<', 'ID', 'AC', 'C<', 'IP'),
    issuingState: state,
    nationality: state,
    documentNumber: fc.oneof(alphanumeric(1, 9), alphanumeric(10, 22)),
    optional1: alphanumeric(0, 13),
    birthDate: date,
    sex,
    expirationDate: date,
    optional2: alphanumeric(0, 11),
  })
  .filter(({ holder: name, documentNumber, optional1 }) => {
    // A long number fills its 9 places, then its rest, its check digit and a filler open line 1's
    // 15 places of optional data (Doc 9303-5 §4.2.4).
    const optionalLength =
      documentNumber.length > 9
        ? documentNumber.length - 9 + 2 + optional1.length
        : optional1.length;
    return nameField(name).length <= 30 && optionalLength <= 15;
  });

function writeTd1(fields: Td1): [string, string, string] {
  const long = fields.documentNumber.length > 9;
  const principal = long ? fields.documentNumber.slice(0, 9) : fill(fields.documentNumber, 9);
  const numberDigit = digit(long ? fields.documentNumber : principal);
  const head = long ? `<${fields.documentNumber.slice(9)}${numberDigit}<` : numberDigit;
  const line1 = fill(
    `${fields.documentCode}${fields.issuingState}${principal}${head}${fields.optional1}`,
    30,
  );
  const body =
    `${fields.birthDate}${digit(fields.birthDate)}${fields.sex}${fields.expirationDate}` +
    `${digit(fields.expirationDate)}${fields.nationality}${fill(fields.optional2, 11)}`;
  const composite = line1.slice(5, 30) + body.slice(0, 7) + body.slice(8, 15) + body.slice(18, 29);
  return [line1, `${body}${digit(composite)}`, fill(nameField(fields.holder), 30)];
}

const stripped = (text: string): string => text.replace(/<+$/, '');

/** Text shaped like an MRZ (right line lengths, the MRZ alphabet, a stray character now and then). */
const mrzShaped = fc
  .tuple(
    fc.constantFrom([30, 30, 30], [36, 36], [44, 44], [30, 30], [44, 36]),
    fc.constantFrom('\n', '\r\n', '\n\n', ' \n'),
    fc.constantFrom(MRZ_CHARACTERS, `${MRZ_CHARACTERS}a «\t`),
  )
  .chain(([lengths, separator, alphabet]) =>
    fc
      .tuple(
        ...lengths.map((length) =>
          fc.array(fc.constantFrom(...Array.from(alphabet)), {
            minLength: length,
            maxLength: length,
          }),
        ),
      )
      .map((lines) => lines.map((line) => line.join('')).join(separator)),
  );

/** Each MRZ digit and the letter OCR confuses it with (C31.3). */
const CONFUSABLE: Readonly<Record<string, string>> = {
  '0': 'O',
  '1': 'I',
  '5': 'S',
  '8': 'B',
  '2': 'Z',
};

describe('parseMrz on any text (C31, property-based)', () => {
  it('answers a reading or throws MrzParseError, never another error', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          mrzShaped,
          fc.string({ maxLength: 120 }),
          fc.array(fc.string({ maxLength: 50 }), { maxLength: 4 }),
        ),
        fc.boolean(),
        (input, correct) => {
          try {
            const parsed = parseMrz(input, { correct });
            expect(['TD1', 'TD2', 'TD3', 'MRVA', 'MRVB']).toContain(parsed.format);
            expect(parsed.valid).toBe(parsed.checkDigitsValid && parsed.formatIssues.length === 0);
            if (!correct) {
              expect(parsed.corrections).toEqual([]);
            }
          } catch (error) {
            expect(error).toBeInstanceOf(MrzParseError);
          }
        },
      ),
      PROPERTY,
    );
  });

  it('corrects at most once: correcting the corrected lines changes nothing', () => {
    fc.assert(
      fc.property(mrzShaped, (input) => {
        let first;
        try {
          first = parseMrz(input, { correct: true });
        } catch (error) {
          expect(error).toBeInstanceOf(MrzParseError);
          return;
        }
        const second = parseMrz(first.lines, { correct: true });
        expect(second.corrections).toEqual([]);
        expect(second.lines).toEqual(first.lines);
      }),
      PROPERTY,
    );
  });
});

describe('parseMrz on MRZs written from fields (C31, property-based)', () => {
  it('reads back a TD3 exactly, valid, with nothing to correct', () => {
    fc.assert(
      fc.property(td3, fc.constantFrom('\n', '\r\n'), (fields, separator) => {
        const lines = writeTd3(fields);
        const parsed = parseMrz(lines.join(separator), { correct: true });
        expect(parsed).toMatchObject({
          format: 'TD3',
          lines,
          documentCode: 'P',
          issuingState: stripped(fields.issuingState),
          surname: fields.holder.surname.join(' '),
          givenNames: fields.holder.given.join(' '),
          documentNumber: fields.documentNumber,
          documentNumberOverflow: false,
          nationality: stripped(fields.nationality),
          birthDate: fields.birthDate,
          sex: fields.sex === '<' ? 'X' : fields.sex,
          expirationDate: fields.expirationDate,
          optionalData1: fields.personalNumber,
          optionalData2: null,
          checkDigitsValid: true,
          formatIssues: [],
          valid: true,
          corrections: [],
        });
      }),
      PROPERTY,
    );
  });

  it('reads back a TD1 exactly, long document numbers included', () => {
    fc.assert(
      fc.property(td1, (fields) => {
        const lines = writeTd1(fields);
        const parsed = parseMrz(lines);
        expect(parsed).toMatchObject({
          format: 'TD1',
          lines,
          documentCode: stripped(fields.documentCode),
          surname: fields.holder.surname.join(' '),
          givenNames: fields.holder.given.join(' '),
          documentNumber: fields.documentNumber,
          documentNumberOverflow: fields.documentNumber.length > 9,
          optionalData1: fields.optional1,
          optionalData2: fields.optional2,
          birthDate: fields.birthDate,
          expirationDate: fields.expirationDate,
          valid: true,
        });
      }),
      PROPERTY,
    );
  });

  it('detects any one digit changed in a date (the 7-3-1 weights are coprime to 10)', () => {
    fc.assert(
      fc.property(
        td3,
        fc.constantFrom(13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26),
        fc.constantFrom(...Array.from(DIGITS)),
        (fields, at, replacement) => {
          const [line1, line2] = writeTd3(fields);
          fc.pre(line2.charAt(at) !== replacement);
          const changed = `${line2.slice(0, at)}${replacement}${line2.slice(at + 1)}`;
          expect(parseMrz([line1, changed]).checkDigitsValid).toBe(false);
        },
      ),
      PROPERTY,
    );
  });

  it('corrects one OCR confusion in a date back to the MRZ that was printed (C31.3)', () => {
    fc.assert(
      fc.property(
        td3,
        fc.constantFrom(13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26),
        (fields, at) => {
          const [line1, line2] = writeTd3(fields);
          const letter = CONFUSABLE[line2.charAt(at)];
          fc.pre(letter !== undefined);
          const misread = `${line2.slice(0, at)}${letter}${line2.slice(at + 1)}`;
          const parsed = parseMrz([line1, misread], { correct: true });
          expect(parsed.lines).toEqual([line1, line2]);
          expect(parsed.valid).toBe(true);
          expect(parsed.corrections).toEqual([
            expect.objectContaining({ line: 1, position: at, from: letter, to: line2.charAt(at) }),
          ]);
        },
      ),
      PROPERTY,
    );
  });
});

describe('computeMrzCheckDigit (ICAO 9303-3 §4.9, property-based)', () => {
  const field = fc
    .array(fc.constantFrom(...Array.from(MRZ_CHARACTERS)), { minLength: 1, maxLength: 44 })
    .map((chars) => chars.join(''));

  it('is a digit for any MRZ field, and throws MrzParseError for any other character', () => {
    fc.assert(
      fc.property(field, fc.string({ maxLength: 10 }), (mrz, other) => {
        expect(computeMrzCheckDigit(mrz)).toBeGreaterThanOrEqual(0);
        expect(computeMrzCheckDigit(mrz)).toBeLessThanOrEqual(9);
        try {
          computeMrzCheckDigit(other);
          expect(other).toMatch(/^[A-Z0-9<]*$/);
        } catch (error) {
          expect(error).toBeInstanceOf(MrzParseError);
        }
      }),
      PROPERTY,
    );
  });

  it('changes when any one digit of the field changes', () => {
    fc.assert(
      fc.property(
        field,
        fc.nat(),
        fc.constantFrom(...Array.from(DIGITS)),
        (mrz, pick, replacement) => {
          const at = pick % mrz.length;
          fc.pre(DIGITS.includes(mrz.charAt(at)) && mrz.charAt(at) !== replacement);
          const changed = `${mrz.slice(0, at)}${replacement}${mrz.slice(at + 1)}`;
          expect(computeMrzCheckDigit(changed)).not.toBe(computeMrzCheckDigit(mrz));
        },
      ),
      PROPERTY,
    );
  });
});
