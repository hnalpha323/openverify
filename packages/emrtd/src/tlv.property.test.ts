/**
 * C62.1 (P19), property-based: the bounded BER-TLV reader over attacker-controlled chip bytes.
 * Whatever the bytes, the pre-scan and the reader answer a TLV or throw `EmrtdError`, never another
 * error; a tree the test encodes itself (definite and indefinite lengths, one- to four-byte tags) is
 * read back exactly. Deterministic: a fixed seed, so CI replays the same cases (CONTRIBUTING.md,
 * "Property-based tests").
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { concatBytes, equalBytes } from './bytes.js';
import { encodeLength, tagBytes } from './der.js';
import { EMRTD_ERROR_CODES, EmrtdError } from './errors.js';
import { EMRTD_LIMITS } from './limits.js';
import { prescanTlv, readTlv, tlvBytes, tlvChildren, tlvValue, type TlvNode } from './tlv.js';

/** A fixed seed, so CI replays the same cases; FAST_CHECK_SEED and FAST_CHECK_NUM_RUNS explore further. */
const PROPERTY = {
  seed: Number(process.env.FAST_CHECK_SEED ?? 20_261_201),
  numRuns: Number(process.env.FAST_CHECK_NUM_RUNS ?? 300),
} as const;

/** Runs `read`; any throw but an `EmrtdError` with a known code fails the property. */
function readOrRefuse<T>(read: () => T): T | EmrtdError {
  try {
    return read();
  } catch (error) {
    if (error instanceof EmrtdError && EMRTD_ERROR_CODES.includes(error.code)) {
      return error;
    }
    throw error;
  }
}

interface Leaf {
  readonly kind: 'leaf';
  readonly tag: number;
  readonly value: Uint8Array;
}

interface Branch {
  readonly kind: 'branch';
  readonly tag: number;
  readonly indefinite: boolean;
  readonly children: readonly Tree[];
}

type Tree = Leaf | Branch;

/**
 * A BER tag of one to four bytes as the reader numbers it, never the end-of-contents tag 0: the
 * class bits, the constructed bit, then a low tag number or `1F` and one to three base-128 bytes.
 */
const tagOf = (constructed: boolean): fc.Arbitrary<number> =>
  fc
    .record({
      tagClass: fc.constantFrom(0x00, 0x40, 0x80, 0xc0),
      low: fc.integer({ min: 0, max: 30 }),
      high: fc.array(fc.integer({ min: 0, max: 0x7f }), { minLength: 0, maxLength: 3 }),
    })
    .map(({ tagClass, low, high }) => {
      const first = tagClass | (constructed ? 0x20 : 0);
      if (high.length === 0) {
        return first | low;
      }
      // Every subsequent byte but the last carries the continuation bit.
      return high.reduce(
        (tag, byte, index) => tag * 256 + (index < high.length - 1 ? byte | 0x80 : byte),
        first | 0x1f,
      );
    })
    .filter((tag) => tag !== 0);

const { tree } = fc.letrec<{ tree: Tree; leaf: Leaf; branch: Branch }>((recurse) => ({
  tree: fc.oneof({ depthSize: 'small', withCrossShrink: true }, recurse('leaf'), recurse('branch')),
  leaf: fc.record({
    kind: fc.constant('leaf' as const),
    tag: tagOf(false),
    value: fc.uint8Array({ maxLength: 300 }),
  }),
  branch: fc.record({
    kind: fc.constant('branch' as const),
    tag: tagOf(true),
    indefinite: fc.boolean(),
    children: fc.array(recurse('tree'), { maxLength: 4 }),
  }),
}));

/** The test's own BER writer (the package's DER writer has no indefinite lengths). */
function encode(node: Tree): Uint8Array {
  if (node.kind === 'leaf') {
    return concatBytes(tagBytes(node.tag), encodeLength(node.value.length), node.value);
  }
  const contents = concatBytes(...node.children.map(encode));
  return node.indefinite
    ? concatBytes(tagBytes(node.tag), new Uint8Array([0x80]), contents, new Uint8Array([0, 0]))
    : concatBytes(tagBytes(node.tag), encodeLength(contents.length), contents);
}

const countOf = (node: Tree): number =>
  node.kind === 'leaf' ? 1 : 1 + node.children.reduce((sum, child) => sum + countOf(child), 0);

const depthOf = (node: Tree): number =>
  node.kind === 'leaf' ? 1 : 1 + Math.max(0, ...node.children.map(depthOf));

/** Asserts that what the reader finds at `node` is `expected`, recursively. */
function expectRead(bytes: Uint8Array, node: TlvNode, expected: Tree): void {
  expect(node.tag).toBe(expected.tag);
  expect(node.constructed).toBe(expected.kind === 'branch');
  if (expected.kind === 'leaf') {
    expect(equalBytes(tlvValue(bytes, node), expected.value)).toBe(true);
    return;
  }
  const children = tlvChildren(bytes, node);
  expect(children).toHaveLength(expected.children.length);
  children.forEach((child, index) => {
    const want = expected.children[index];
    if (want !== undefined) {
      expectRead(bytes, child, want);
    }
  });
}

interface Edit {
  readonly kind: 'set' | 'insert' | 'delete' | 'truncate';
  readonly at: number;
  readonly byte: number;
}

/** Up to four edits of a well-formed encoding: the inputs a fuzzer would make of a chip file. */
const mutation: fc.Arbitrary<Edit[]> = fc.array(
  fc.record({
    kind: fc.constantFrom('set', 'insert', 'delete', 'truncate'),
    at: fc.nat(),
    byte: fc.integer({ min: 0, max: 255 }),
  }),
  { minLength: 1, maxLength: 4 },
);

function mutate(bytes: Uint8Array, edits: readonly Edit[]): Uint8Array {
  let out = Array.from(bytes);
  for (const { kind, at, byte } of edits) {
    const index = out.length === 0 ? 0 : at % (out.length + 1);
    if (kind === 'set' && index < out.length) {
      out[index] = byte;
    } else if (kind === 'insert') {
      out.splice(index, 0, byte);
    } else if (kind === 'delete') {
      out.splice(index, 1);
    } else if (kind === 'truncate') {
      out = out.slice(0, index);
    }
  }
  return new Uint8Array(out);
}

/** Random bytes, and well-formed encodings with a few edits, which reach far deeper. */
const chipLikeBytes = fc.oneof(
  fc.uint8Array({ maxLength: 512 }),
  fc.tuple(tree, mutation).map(([node, edits]) => mutate(encode(node), edits)),
);

describe('the TLV reader on arbitrary bytes (C62.1, property-based)', () => {
  it('answers a scan within the caps or throws EmrtdError, never another error', () => {
    fc.assert(
      fc.property(chipLikeBytes, (bytes) => {
        const scan = readOrRefuse(() => prescanTlv(bytes));
        if (scan instanceof EmrtdError) {
          return;
        }
        expect(scan.end).toBeGreaterThanOrEqual(2);
        expect(scan.end).toBeLessThanOrEqual(bytes.length);
        expect(scan.nodes).toBeGreaterThanOrEqual(1);
        expect(scan.nodes).toBeLessThanOrEqual(EMRTD_LIMITS.tlvMaxNodes);
        expect(scan.depth).toBeGreaterThanOrEqual(1);
        expect(scan.depth).toBeLessThanOrEqual(EMRTD_LIMITS.tlvMaxDepth);
      }),
      PROPERTY,
    );
  });

  it('reads the same TLV the pre-scan accepted, and only its bytes matter', () => {
    fc.assert(
      fc.property(chipLikeBytes, fc.uint8Array({ maxLength: 8 }), (bytes, trailing) => {
        const scan = readOrRefuse(() => prescanTlv(bytes));
        if (scan instanceof EmrtdError) {
          return;
        }
        const node = readTlv(bytes);
        expect(node.end).toBe(scan.end);
        expect(prescanTlv(tlvBytes(bytes, node))).toEqual(scan);
        expect(prescanTlv(concatBytes(tlvBytes(bytes, node), trailing))).toEqual(scan);
      }),
      PROPERTY,
    );
  });

  it('never lets readTlv or tlvChildren throw anything but EmrtdError', () => {
    fc.assert(
      fc.property(chipLikeBytes, fc.nat(), (bytes, offset) => {
        const node = readOrRefuse(() =>
          readTlv(bytes, bytes.length === 0 ? 0 : offset % bytes.length),
        );
        if (node instanceof EmrtdError) {
          return;
        }
        expect(node.start).toBeLessThan(node.valueStart);
        expect(node.valueStart).toBeLessThanOrEqual(node.valueEnd);
        expect(node.end).toBeLessThanOrEqual(bytes.length);
        if (node.constructed) {
          readOrRefuse(() => tlvChildren(bytes, node));
        }
      }),
      PROPERTY,
    );
  });
});

describe('the TLV reader on encodings it should read (C62.1, property-based)', () => {
  it('round-trips a tree of definite and indefinite lengths and multi-byte tags', () => {
    fc.assert(
      fc.property(tree, (node) => {
        const bytes = encode(node);
        expect(prescanTlv(bytes)).toEqual({
          depth: depthOf(node),
          nodes: countOf(node),
          end: bytes.length,
        });
        const read = readTlv(bytes);
        expect(read.end).toBe(bytes.length);
        expectRead(bytes, read, node);
      }),
      PROPERTY,
    );
  });

  it('refuses every proper prefix of an encoding with chip_data_malformed', () => {
    fc.assert(
      fc.property(tree, fc.nat(), (node, cut) => {
        const bytes = encode(node);
        const prefix = bytes.subarray(0, cut % bytes.length);
        const refusal = readOrRefuse(() => prescanTlv(prefix));
        expect(refusal).toBeInstanceOf(EmrtdError);
        expect((refusal as EmrtdError).code).toBe('chip_data_malformed');
      }),
      PROPERTY,
    );
  });
});
