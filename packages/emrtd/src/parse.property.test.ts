/**
 * C62.1, property-based: the chip file, certificate, CRL and master list parsers over
 * attacker-controlled bytes. A chip answers whatever bytes it likes over NFC, and a master list
 * comes from a download, so each parser must answer a reading or throw `EmrtdError` (the NFC job
 * maps its code to a reason) and nothing else: a `TypeError` or `RangeError` from asn1js, pkijs or
 * `node:crypto` would escape the evaluators' handling. The inputs are well-formed synthetic files
 * with a few byte edits, and plain random bytes. Deterministic: a fixed seed (CONTRIBUTING.md,
 * "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { concatBytes, fromHex } from './bytes.js';
import { EMRTD_ERROR_CODES, EmrtdError } from './errors.js';
import { activeAuthenticationHashOf, parseDg1, parseDg15, parseDg2, parseSod } from './parse.js';
import { parseCertificate, parseCrl, parseMasterList } from './pki.js';
import { buildChip } from './testing/chip.js';
import { seededBytes } from './testing/keys.js';
import { buildMasterList } from './testing/master-list.js';
import { buildCrl, buildCsca, buildDsc } from './testing/x509.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 150),
} as const;

const now = new Date('2026-07-01T12:00:00Z');
const TD3 = [
  'P<UTOQUILL<<ROWAN<ASH'.padEnd(44, '<'),
  'X12345678<UTO9001014M3101016'.padEnd(42, '<') + '00',
];
const JPEG = concatBytes(fromHex('ffd8ffe0'), seededBytes('jpeg', 60));
const J2K = concatBytes(fromHex('ff4fff51'), seededBytes('j2k', 40));

const csca = buildCsca({ seed: 'property-csca', now });
const dsc = buildDsc({ seed: 'property-dsc', issuer: csca, now });
const ecChip = buildChip({
  dsc,
  mrzLines: TD3,
  portrait: { bytes: JPEG, mimeType: 'image/jpeg', width: 240, height: 320 },
  activeAuthentication: { kind: 'ec', curve: 'P-256' },
  seed: 'property-chip-ec',
});
const rsaChip = buildChip({
  dsc,
  mrzLines: TD3,
  portrait: { bytes: J2K, mimeType: 'image/jp2' },
  portraitFormat: 'iso39794-5',
  activeAuthentication: { kind: 'rsa', bits: 2048 },
  seed: 'property-chip-rsa',
});
const crl = buildCrl({ issuer: csca, now, revokedSerials: [dsc.serialNumber] });
const masterList = buildMasterList({
  signerSeed: 'property-master-list',
  root: csca,
  certificates: [csca],
  signingTime: now,
});

/** Runs `parse`; any throw but an `EmrtdError` with a known code fails the property. */
function parsedOrRefused(parse: () => unknown): void {
  try {
    parse();
  } catch (error) {
    if (error instanceof EmrtdError && EMRTD_ERROR_CODES.includes(error.code)) {
      return;
    }
    throw error;
  }
}

interface Edit {
  readonly kind: 'set' | 'xor' | 'insert' | 'delete' | 'truncate';
  readonly at: number;
  readonly byte: number;
}

const edits: fc.Arbitrary<Edit[]> = fc.array(
  fc.record({
    kind: fc.constantFrom('set', 'xor', 'insert', 'delete', 'truncate'),
    at: fc.nat(),
    byte: fc.integer({ min: 0, max: 255 }),
  }),
  { minLength: 1, maxLength: 3 },
);

function mutate(bytes: Uint8Array, changes: readonly Edit[]): Uint8Array {
  let out = Array.from(bytes);
  for (const { kind, at, byte } of changes) {
    const index = out.length === 0 ? 0 : at % out.length;
    if (kind === 'set' && index < out.length) {
      out[index] = byte;
    } else if (kind === 'xor' && index < out.length) {
      out[index] = (out[index] ?? 0) ^ (1 << (byte % 8));
    } else if (kind === 'insert') {
      out.splice(index, 0, byte);
    } else if (kind === 'delete') {
      out.splice(index, 1);
    } else {
      out = out.slice(0, index);
    }
  }
  return new Uint8Array(out);
}

/** A file built well-formed, edited a little, or random bytes of about its size. */
const around = (files: readonly Uint8Array[]): fc.Arbitrary<Uint8Array> =>
  fc.oneof(
    {
      arbitrary: fc
        .tuple(fc.constantFrom(...files), edits)
        .map(([file, changes]) => mutate(file, changes)),
      weight: 4,
    },
    { arbitrary: fc.uint8Array({ maxLength: 256 }), weight: 1 },
  );

const files = (group: 1 | 2 | 14 | 15): Uint8Array[] =>
  [ecChip, rsaChip].flatMap(({ files: chip }) => {
    const file = chip.dataGroups[group];
    return file === undefined ? [] : [file];
  });

describe('the chip file parsers on edited and random bytes (C62.1, property-based)', () => {
  it('parse the well-formed files the edits start from', () => {
    for (const { files: chip } of [ecChip, rsaChip]) {
      expect(parseSod(chip.sod).listedDataGroups).toContain(1);
      expect(parseDg1(chip.dataGroups[1] ?? new Uint8Array()).mrzLines).toEqual(TD3);
      expect(parseDg2(chip.dataGroups[2] ?? new Uint8Array()).image.length).toBeGreaterThan(0);
      expect(parseDg15(chip.dataGroups[15] ?? new Uint8Array()).spki.length).toBeGreaterThan(0);
    }
    expect(parseCertificate(dsc.der).serialNumber).toBe(dsc.serialNumber);
    expect(parseCrl(crl)).toBeDefined();
    expect(parseMasterList(masterList).certificates.length).toBe(1);
  });

  it('EF.SOD: a reading or EmrtdError', () => {
    fc.assert(
      fc.property(around([ecChip.files.sod, rsaChip.files.sod]), (bytes) => {
        parsedOrRefused(() => parseSod(bytes));
      }),
      PROPERTY,
    );
  });

  it('DG1: a reading of exactly two or three MRZ lines, or EmrtdError', () => {
    fc.assert(
      fc.property(around(files(1)), (bytes) => {
        try {
          const { mrzLines } = parseDg1(bytes);
          expect([2, 3]).toContain(mrzLines.length);
          for (const line of mrzLines) {
            expect(line).toMatch(/^[A-Z0-9<]{30,44}$/);
          }
        } catch (error) {
          if (!(error instanceof EmrtdError)) {
            throw error;
          }
        }
      }),
      PROPERTY,
    );
  });

  it('DG2: a JPEG or JPEG 2000 image, or EmrtdError', () => {
    fc.assert(
      fc.property(around(files(2)), (bytes) => {
        try {
          const { mimeType, image } = parseDg2(bytes);
          expect(['image/jpeg', 'image/jp2']).toContain(mimeType);
          expect(image.length).toBeGreaterThan(0);
        } catch (error) {
          if (!(error instanceof EmrtdError)) {
            throw error;
          }
        }
      }),
      PROPERTY,
    );
  });

  it('DG15: a key within the bounds, or EmrtdError', () => {
    fc.assert(
      fc.property(around(files(15)), (bytes) => {
        parsedOrRefused(() => parseDg15(bytes));
      }),
      PROPERTY,
    );
  });

  it('DG14: a digest name or null, never a throw', () => {
    fc.assert(
      fc.property(around(files(14)), (bytes) => {
        expect([null, 'sha1', 'sha224', 'sha256', 'sha384', 'sha512']).toContain(
          activeAuthenticationHashOf(bytes),
        );
      }),
      PROPERTY,
    );
  });

  it('certificates, CRLs and master lists: a reading or EmrtdError', () => {
    fc.assert(
      fc.property(
        around([dsc.der, csca.der]),
        around([crl]),
        around([masterList]),
        (cert, list, master) => {
          parsedOrRefused(() => parseCertificate(cert));
          parsedOrRefused(() => parseCrl(list));
          parsedOrRefused(() => parseMasterList(master));
        },
      ),
      PROPERTY,
    );
  });
});
