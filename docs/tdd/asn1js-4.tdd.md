# Dependabot: asn1js 3.1.0 to 4.0.0, with pkijs 4.0.1 (PR #26)

Dependabot's `5aed170` moves `packages/emrtd` from asn1js 3.1.0 to 4.0.0 (2026-10-19, so more
than 14 days old on 2026-11-30) and leaves pkijs at 3.4.1. `origin/main` (with PRs #23, #27, #29
and #7) was merged in first (`6055d25`); the merge was clean and `pnpm install --frozen-lockfile`
passed on it.

## RED: what CI reported, and the cause

CI run `46512898288` on `5aed170` failed lint, node (typecheck) and e2e (its build runs `tsc`):

```text
src/names.ts(30,19): error TS2352: Conversion of type 'AttributeValueType' to type 'AsnType' may be a mistake ...
  Type 'CharacterString' is not comparable to type 'AsnType'.
src/pki.ts(228,29): error TS2379: Argument of type 'import(".../asn1js@3.1.0/...").Integer' is not assignable to
  parameter of type 'import(".../asn1js@4.0.0/...").Integer' with 'exactOptionalPropertyTypes: true'.
src/pki.ts(308,17): error TS2379: (the same)
packages/emrtd/src/pki.ts
  228:29  error  This value is used where an instance of class `Integer` is expected, but was not created by its constructor  @typescript-eslint/no-unsafe-class-instance-assignment
  308:17  error  (the same)
```

pkijs 3.4.1 depends on asn1js ^3.0.6, so the lockfile resolved it to 3.1.0 beside emrtd's 4.0.0.
emrtd decoded blocks with one asn1js copy and handed them to pkijs, built on the other; the types
of the two copies do not match (`serialHex(certificate.serialNumber)`, `attribute.value as Asn1`).
It is not only a typing problem: pkijs checks `instanceof` against its own asn1js classes, and
emrtd's readers (`asn1.ts`, `pki.ts`) check `instanceof` against theirs, so across two copies
every certificate, CRL and SOD would be refused at run time. No cast can fix that.

pkijs 4 is the fix. Its 4.0.0 (2026-10-22) makes asn1js a peer dependency (^4.0.0) and requires
the application and pkijs to share one asn1js copy; 4.0.1 (2026-10-27) encodes signed attributes
in DER order. Both are ESM-only, need Node.js ^20.19.0 or >=22.12.0 (CI runs 22, the host
22.22.0), and keep the exported API. pkijs 4 replaces pvutils and pvtsutils with @peculiar/utils
^4.1 (4.1.1, already locked through asn1js 4), takes bytestreamjs ^3 (3.0.0, 2026-10-16) and
@noble/hashes ^2.4.0 (the workspace's 2.4.0). Licences: BSD-3-Clause (pkijs, asn1js,
bytestreamjs) and MIT (@peculiar/utils), read from each installed tarball; no install script.

asn1js 4's behaviour changes that reach emrtd ("Breaking Changes In v4"): an odd-length BMPString
or a UniversalString whose length is no multiple of 4 is now a decode error (`offset` -1) instead
of a thrown RangeError, while a GeneralizedTime that is no time still throws. `decodeAsn1` refuses
both (`offset !== bytes.length`, and its `catch`) as `chip_data_malformed`, so the P002 tests pass
unchanged. Probed on the host:

```text
bmpOdd     offset -1 BMPString value length must be a multiple of 2
univ5      offset -1 UniversalString value length must be a multiple of 4
genTimeBad THROWS Error Wrong input string for conversion
```

The rest (`new Integer({ value })` refusing non-integers, UTCTime encoding outside 1950-2049,
negative `Integer.fromBigInt`, UCS-4 UniversalString encoding, larger OID arcs) does not touch the
parsers, and the test-chip builders write DER with emrtd's own `der.ts`.

The dependency ledger test (`packages/emrtd/src/dependencies.test.ts`) was rewritten first for
the new invariant: asn1js 4.0.0 and pkijs 4.0.1 pinned, pkijs resolving its asn1js peer to the
copy emrtd parses with, asn1js 3.1.0 left only under `@simplewebauthn/server`'s
`@peculiar/asn1-*` 2.11.0 schemas, bytestreamjs 3.0.0 and no nested @noble/hashes. Decision 37's
"one asn1js version in the lockfile" cannot hold any longer: the `@peculiar/asn1-*` 2.x schemas
ask for asn1js ^3, and their 3.x line (on asn1js 4) would need a new `@simplewebauthn/server`.
What the rule protected, that emrtd and pkijs read chip data with one parser and its limits, is
what the test now pins. On the Dependabot lockfile:

```text
$ (packages/emrtd) pnpm exec vitest run src/dependencies.test.ts --coverage.enabled=false
     × pins asn1js and pkijs exactly, takes @noble/curves from the catalog and core from the workspace
     × gives pkijs the asn1js copy emrtd parses with
     × keeps asn1js 3.1.0 only under the @peculiar/asn1-* 2.x schemas of @simplewebauthn/server
     × locks the helpers pkijs 4 brings, with no nested @noble/hashes
AssertionError: expected [ '3.4.1' ] to deeply equal [ '4.0.1' ]
AssertionError: expected 'pkijs@3.4.1' to match /^@peculiar\/asn1-[a-z0-9-]+@2\.11\.0$/
AssertionError: expected [ '2.0.1' ] to deeply equal [ '3.0.0' ]
      Tests  4 failed | 3 passed (7)
```

## GREEN

- `packages/emrtd/package.json`: pkijs 4.0.1; `pnpm install` regenerated the lockfile
  (`pkijs@4.0.1(asn1js@4.0.0)`, bytestreamjs 3.0.0; @noble/hashes 1.8.0 and bytestreamjs 2.0.1
  gone). `pki.ts` and `names.ts` are unchanged: with one asn1js copy both typecheck as they are.
- Comments that described asn1js 3's throwing (`asn1.ts`, its tests, `pki.test.ts`,
  `passive-authentication.test.ts`, and two in `apps/api`) say what asn1js 4 does. No assertion
  changed apart from the ledger test above, and no fixture changed.
- `THIRD_PARTY_LICENSES.md` §2.1.9: the pkijs, asn1js and bytestreamjs rows, @peculiar/utils
  4.1.1 in place of the nested @noble/hashes row, and the pvutils/pvtsutils/tslib row's usage.

Local (Windows host, Node 22.22.0, pnpm 12.14.0), on the branch with these changes:

```text
$ pnpm install                                                     Packages: +2 -3, Done
$ (packages/emrtd) pnpm exec tsc --noEmit                          (no output)
$ pnpm turbo run typecheck --continue --concurrency=3              Tasks: 20 successful, 20 total
$ NODE_OPTIONS=--max-old-space-size=8192 pnpm turbo run lint --filter=@openverify/emrtd     --filter=@openverify/checks --filter=@openverify/api --filter=@openverify/e2e --concurrency=2
                                                                   Tasks: 4 successful, 4 total
$ (packages/emrtd) pnpm test                                       Test Files 20 passed (20)
                                                                   Tests 339 passed (339)
                                                                   All files | 95 | 87.37 | 98.51 | 94.99
$ (packages/checks) pnpm exec vitest run src/nfc --coverage.enabled=false
                                                                   Test Files 8 passed (8), Tests 82 passed (82)
$ (apps/api) pnpm exec vitest run src/trust-anchors src/routes/flow/government-id-nfc-submit.test.ts     --coverage.enabled=false                                       Test Files 7 passed (7), Tests 69 passed (69)
$ (packages/checks) pnpm test                                      Test Files 192 passed (192)
                                                                   Tests 3981 passed (3981)
                                                                   All files | 98.73 | 91.55 | 99.38 | 98.72
```

emrtd's suite held 338 tests before (the ledger test's six cases are seven now); none of the 332
behavioural tests changed. The api suite, the integration suite and the e2e suites run in CI.
