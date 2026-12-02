# Property-based tests over the parsers of untrusted input (fast-check)

OpenSSF Scorecard's Fuzzing check scored 0 ("no fuzzer integrations found", code-scanning alert #93). Scorecard counts property-based testing with fast-check as fuzzing for TypeScript and JavaScript. This slice adds real property-based tests to the parsers that read attacker-controlled input, so they find bugs and also satisfy the check.

## What Scorecard looks for

The fuzzer table in `checks/raw/fuzzing.go` (github.com/ossf/scorecard, main, read on 2026-12-01) has one entry for TypeScript and one for JavaScript. Each scans files matching `*.ts`/`*.tsx` (TypeScript) or `*.js`/`*.jsx` (JavaScript), case-insensitively. It splits each file into lines and runs this regex on every line:

```text
(from\s+['"](fast-check|@fast-check/(ava|jest|vitest))['"]|require\(\s*['"](fast-check|@fast-check/(ava|jest|vitest))['"]\s*\))
```

So a single `import fc from 'fast-check';` line in any `.ts` file makes Scorecard report `PropertyBasedTypeScript`. The language must also be prominent in the repository, and TypeScript is. Every new `*.property.test.ts` file starts with exactly that line:

```text
$ git grep -n "from 'fast-check'" -- '*.ts'
packages/checks/src/aamva.property.test.ts:8:import fc from 'fast-check';
packages/checks/src/country-codes-dates.property.test.ts:7:import fc from 'fast-check';
packages/checks/src/mrz.property.test.ts:10:import fc from 'fast-check';
packages/contracts/src/flow-url.property.test.ts:7:import fc from 'fast-check';
packages/emrtd/src/parse.property.test.ts:10:import fc from 'fast-check';
packages/emrtd/src/tlv.property.test.ts:8:import fc from 'fast-check';
packages/flow-spec/src/v2/pattern/pattern.property.test.ts:10:import fc from 'fast-check';
packages/workflow-engine/src/expressions/conditions.property.test.ts:9:import fc from 'fast-check';
```

## The dependency

- **Version.** fast-check 4.10.2 (MIT, 2026-09-19) is pinned exactly in the pnpm catalog. 4.10.3 (2026-11-18) and 4.11.0 (2026-11-21) were younger than 14 days, so `minimumReleaseAge` would refuse them. There is no `minimumReleaseAgeExclude`.
- **Transitive dependency.** It brings pure-rand 8.4.2 (MIT, 2026-07-10).
- **Install scripts and licences.** Neither package has an install script. The licences were read from each tarball's `LICENSE` file and recorded in `THIRD_PARTY_LICENSES.md` §2.1.25.
- **Scope.** It is a dev dependency of the five packages that use it. Only test files import it, and `tsconfig.build.json` excludes test files from every build.

```text
$ pnpm install
Done in 34.1s using pnpm v12.14.0
$ git diff --stat pnpm-lock.yaml
 pnpm-lock.yaml | 31 +++++++++++++++++++++++++++++++
```

## Determinism

Every property runs with a fixed seed (`20261201`) and a stated number of runs, so CI replays the same cases on every push. Two environment variables let a contributor explore further:

- `FAST_CHECK_SEED` sets another seed;
- `FAST_CHECK_NUM_RUNS` sets the number of runs.

CONTRIBUTING.md ("Property-based tests") explains how to run them and how to replay a failure. Each file's properties take 1 to 4 seconds of test time.

## The properties

| Package | File | Input it fuzzes | Properties |
|---|---|---|---|
| emrtd | `src/tlv.property.test.ts` | chip bytes read over NFC (attacker-controlled) | `prescanTlv`, `readTlv` and `tlvChildren` answer a reading or `EmrtdError`, and nothing else, for random bytes and for well-formed BER with a few byte edits. A scan stays within the depth and node caps, and only the bytes of the outer TLV matter. A generated tree (definite and indefinite lengths, tags of 1 to 4 bytes) round-trips exactly. Every proper prefix is refused as `chip_data_malformed`. |
| emrtd | `src/parse.property.test.ts` | EF.SOD, DG1, DG2, DG14, DG15, certificates, CRLs, master lists | The synthetic chips (EC and RSA AA keys, ISO 19794-5 and 39794-5 portraits), a DSC, a CSCA, a CRL and a master list are edited by 1 to 3 bytes (set, flip, insert, delete, truncate), or replaced by random bytes. Every parser answers a reading or `EmrtdError`. DG1 yields 2 or 3 MRZ lines, and DG2 yields a JPEG or JPEG 2000 image. `activeAuthenticationHashOf` never throws. |
| checks | `src/mrz.property.test.ts` | OCR text and DG1 MRZs | `parseMrz` answers a reading or `MrzParseError` for any text. The C31.3 correction is idempotent. A TD3 or TD1 written from generated fields (TD1 long document numbers included) reads back exactly and is valid. Changing any one date digit breaks a check digit. One OCR confusion in a date is corrected back. `computeMrzCheckDigit` detects every single-digit substitution. |
| checks | `src/aamva.property.test.ts` | PDF417 payloads on the back of a licence | `parseAamva` answers a reading or `AamvaParseError` for edited and random payloads. Every C31.5 field it reads is a string, whatever an element holds. **This property found a bug (below).** |
| checks | `src/country-codes-dates.property.test.ts` | country codes and ISO dates from documents and requests | `normalizeCountryCode` answers `null` or three letters, and normalizing again changes nothing. Every ISO alpha-2 code, in any case and with fillers, maps to its alpha-3 code and back. Dates round-trip through `parseIsoDate` and `isoDateToMrz`. `daysBetween` is antisymmetric and additive, and agrees with `ageOn`. |
| contracts | `src/flow-url.property.test.ts` | `location.hash` of a hosted-flow link | The fragment parsers answer `null` or well-formed credentials for any string, and never throw. A fragment that carries both kinds of token reads as neither. Links the builders write read back as the same session or one-time link, with nothing in the query. A malformed base URL, ID or token is refused with `TypeError` only. ULIDs round-trip their time and sort by it. `toBase64Url` equals Node's `base64url`. |
| flow-spec | `src/v2/pattern/pattern.property.test.ts` | operator-written field patterns and end-user values | `compilePattern` answers a pattern or a listed refusal for any string, and never throws. Every pattern it compiles is accepted by `RegExp` in `u` mode and agrees with it on generated values. This is a differential oracle over generated grammar patterns and over syntax-heavy random strings. Matching a 10,000-character value stays within the 500 ms CPU budget of `pattern.test.ts`. |
| workflow-engine | `src/expressions/conditions.property.test.ts` | stored conditions and run data | `parseCondition` never throws: on arbitrary JSON, on values JSON cannot hold (bigint, `undefined`, dates, sparse arrays, maps), and on conditions nested up to 50,000 deep. Conditions generated from all 52 of the dialect's operators besides `var`, evaluated over arbitrary run data, answer a value, an unknown or a listed step error, never a host error, and the same answer twice. Paths round-trip and never yield a prototype member. |

### The properties are not vacuous

Each property file was run once against a deliberately broken copy of the code it tests. Each change below was reverted after the run.

| Package | Deliberate fault | Property that failed | Shrunk counterexample |
|---|---|---|---|
| emrtd | `MAX_TAG_BYTES` 4 → 3 | round-trip | a leaf with a 4-byte tag |
| flow-spec | `.` no longer excludes U+2028 and U+2029 | the RegExp differential | `.` |
| workflow-engine | path members no longer refuse `__proto__` | "never yields a prototype member" | `trigger.__proto__` |
| checks | MRZ weights 7-3-1 → 7-5-1 | "changes when any one digit of the field changes" | `"A5"` |
| contracts | `toBase64Url`'s last partial sextet unshifted | the `base64url` oracle | `[1]` |

```text
 packages/emrtd/src/tlv.ts | 2 +-
     × round-trips a tree of definite and indefinite lengths and multi-byte tags 19ms
Counterexample: [{"kind":"leaf","tag":528515072,"value":Uint8Array.from([])}]
 packages/flow-spec/src/v2/pattern/parse.ts | 2 +-
     × agrees with RegExp in u mode on every value (the differential oracle) 143ms
Counterexample: [{"source":".","quantified":false},[" "]]
 packages/workflow-engine/src/expressions/paths.ts | 2 +-
     × never yields a prototype member, whatever the text 770ms
Counterexample: ["trigger.__proto__"]
 packages/checks/src/mrz.ts | 2 +-
     × changes when any one digit of the field changes 19ms
Counterexample: ["A5",402653181,"9"]
 packages/contracts/src/tokens.ts | 2 +-
     × toBase64Url is unpadded RFC 4648 §5 base64url 17ms
Counterexample: [Uint8Array.from([1])]
```

Each file was also run at 3,000 to 5,000 runs per property, under two or three random seeds (`FAST_CHECK_SEED=$RANDOM$RANDOM FAST_CHECK_NUM_RUNS=5000`). Every run passed, apart from the AAMVA bug below. These runs give some confidence in the parsers this slice covers. They do not prove the parsers correct.

## Bug found and fixed: AAMVA `DBC` read through Object's prototype (packages/checks)

`readFields` in `aamva.ts` mapped the sex element with `SEX[value('DBC') ?? '']`, an index into a plain object. The `DBC` element is the cardholder's barcode text. A value of `constructor`, `__proto__`, `toString` or `hasOwnProperty` therefore read a member of `Object.prototype`, and `fields.sex` became a function or an object instead of `'M' | 'F' | 'X' | undefined`. That value then reached the document extraction (`extraction/extract.ts`) as a barcode reading.

### RED (the property)

```text
$ pnpm --filter @openverify/checks exec vitest run src/aamva.property.test.ts --coverage.enabled=false
 FAIL  src/aamva.property.test.ts > parseAamva on any payload (C31.5, property-based) > reads every C31.5 field as a string, whatever the elements hold
Error: Property failed after 47 tests
{ seed: 20261201, path: "46:1:5:5:5", endOnFailure: true }
Counterexample: [[["DCA","C"], ... ,["DBC","constructor"], ... ],"636014"]
Shrunk 4 time(s)
Caused by: AssertionError: expected 'function' to be 'string' // Object.is equality
      Tests  1 failed | 1 passed (2)
```

### RED (the counterexample kept as a unit test in `aamva.test.ts`)

```text
$ pnpm --filter @openverify/checks exec vitest run src/aamva.test.ts --coverage.enabled=false -t "Object.prototype"
     × leaves out a sex code "constructor" that names a member of Object.prototype (found by the property test)
     × leaves out a sex code "__proto__" that names a member of Object.prototype (found by the property test)
     × leaves out a sex code "toString" that names a member of Object.prototype (found by the property test)
     × leaves out a sex code "hasOwnProperty" that names a member of Object.prototype (found by the property test)
AssertionError: expected [Function Object] to be undefined
AssertionError: expected { …(12) } to be undefined
AssertionError: expected [Function toString] to be undefined
AssertionError: expected [Function hasOwnProperty] to be undefined
      Tests  4 failed | 37 skipped (41)
```

### GREEN

`sexOf` reads `SEX` by its own keys only (`Object.hasOwn`), so any other `DBC` leaves `sex` out, as an unknown code such as `3` already did.

```text
$ pnpm --filter @openverify/checks exec vitest run src/aamva.test.ts src/aamva.property.test.ts --coverage.enabled=false
 Test Files  2 passed (2)
      Tests  43 passed (43)
```

## Deferred to the CodeQL alert fixes: two quadratic trailing-character strips

This slice does not edit either file below, because the concurrent CodeQL alert fixes change both. Each property is committed with `it.skip` and a comment. Remove the `.skip` once those fixes are on `main`.

Both fixes replace the regex with a backward loop over the trailing characters, which takes linear time; with them, both properties pass.

| File | Code | CodeQL alert | Property (skipped) | Measured |
|---|---|---|---|---|
| `packages/contracts/src/flow-url.ts` | `buildFlowUrl` and `buildOneTimeLinkUrl` strip slashes with `baseUrl.replace(/\/+$/, '')` | polynomial ReDoS | `flow-url.property.test.ts`: "builds a link in bounded time whatever runs of slashes the base URL holds" | 10,000 slashes before an `x`: 148 ms; 30,000: 1.1 s; 100,000: 14.4 s |
| `packages/checks/src/country-codes.ts` | `clean` strips MRZ fillers with `/<+$/` | polynomial ReDoS | `country-codes-dates.property.test.ts`: "normalize a code in bounded time whatever runs of fillers it holds" | 100,000 `<` before an `x`: 12.7 s |

The RED of both, with the `.skip` removed:

```text
     × builds a link in bounded time whatever runs of slashes the base URL holds 9672ms
{ seed: 20261201, path: "0:0:0:0:0:0:0", endOnFailure: true }
Counterexample: [40000,"inq_00000000000000000000000000","ovs_A…A" (43 × A)]
Caused by: AssertionError: expected 1109 to be less than 250
     × normalize a code in bounded time whatever runs of fillers it holds 3781ms
{ seed: 20261201, path: "0:0", endOnFailure: true }
Counterexample: [40000]
Caused by: AssertionError: expected 1234 to be less than 250
```

**GREEN (2026-12-02).** Both fixes landed in pull request #38 (`docs/tdd/codeql-packages-alerts.tdd.md`), and the `.skip` is removed from both properties:

```text
$ pnpm --filter @openverify/contracts exec vitest run src/flow-url.property.test.ts --coverage.enabled=false
 Test Files  1 passed (1)
      Tests  8 passed (8)
$ pnpm --filter @openverify/checks exec vitest run src/country-codes-dates.property.test.ts --coverage.enabled=false
 Test Files  1 passed (1)
      Tests  7 passed (7)
```

MRZ parsing calls `clean` only on fields of at most 3 characters, and the PDF417 payload is a few kilobytes at most. The cost shows only where a long string reaches `normalizeCountryCode` or the base URL directly.

## Checks run

Run locally on Windows (Node 22.22.0, pnpm 12.14.0). CI runs every package's suite on Linux.

```text
$ pnpm --filter @openverify/emrtd test
 Test Files  22 passed (22)
      Tests  351 passed (351)
All files          |   95.43 |    87.92 |   98.51 |   95.44 |
$ pnpm --filter @openverify/contracts test
 Test Files  123 passed (123)
      Tests  4928 passed | 1 skipped (4929)
All files          |   98.98 |    92.36 |   98.24 |   98.98 |
$ pnpm --filter @openverify/flow-spec exec vitest run src/v2/pattern --coverage.enabled=false
 Test Files  2 passed (2)
      Tests  20 passed (20)
$ pnpm --filter @openverify/workflow-engine exec vitest run src/expressions/conditions.property.test.ts --coverage.enabled=false
      Tests  7 passed (7)
$ pnpm --filter @openverify/checks exec vitest run src/mrz.property.test.ts src/aamva.property.test.ts src/aamva.test.ts src/country-codes-dates.property.test.ts --coverage.enabled=false
 Test Files  4 passed (4)
      Tests  57 passed | 1 skipped (58)
$ pnpm exec tsc --noEmit && pnpm exec eslint <changed files>     # in each of the five packages: clean
$ pnpm exec prettier --check <changed files>
All matched files use Prettier code style!
$ bash infra/scripts/supply-chain.sh osv          # WSL
-- supply-chain: osv: exit 0
$ bash infra/scripts/supply-chain.sh pnpm-audit   # WSL
791 packages have verified registry signatures
-- supply-chain: pnpm-audit: exit 0
```

`flow-spec`'s `src/v2/migrate.test.ts` fails five golden cases on Windows on a clean `main` too. That is a platform difference, not a change here; on Linux CI it passes.
