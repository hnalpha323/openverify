# Dependabot: pypdfium2 5.14.0 to 5.15.2, PDFium build 8149 (PR #24)

Dependabot's `6d0fb83` moves pypdfium2 from 5.14.0 to 5.15.2 in `services/vision`. The same bump was held on 2026-11-30 (`docs/tdd/python-minor-patch-bumps.tdd.md`, PR #19) only because PDFium build 8149's `BUILD_LICENSES` add licences rule 4 does not name. On 2026-12-01 the owner accepted them: HarfBuzz's "Old MIT" (SPDX MIT-Modern-Variant), libtiff's licence and dragonbox's BSL-1.0 (or Apache-2.0 WITH LLVM-exception). The decision is recorded as a dated note on Phase 5 decision 31 (`docs/plans/phase-5.plan.md`), on the same terms: rows in `THIRD_PARTY_LICENSES.md`, notices in `services/vision/NOTICE`. The branch first takes `origin/main` (`444ec27`) in a merge commit, as PR #25 did.

## The facts, read on 2026-12-01

- **Age (rule 4, decision 62).** PyPI lists every 5.15.2 file as uploaded on 2026-11-09 between 15:32:35Z and 15:33:28Z, so it turned 14 days old at 2026-11-23T15:32Z. It was 21 days old on 2026-12-01. `uv.lock`'s `exclude-newer-span = "P14D"` admits it.
- **The wheel.** The manylinux 2.17 x86_64 wheel was downloaded into an empty scratch directory and inspected as data, never imported or run there. Its SHA-256 is `dc31aea5b0fb9fefc9b537a65f4113980b2c40798445736a7e6565bc85161e37`, the hash `uv.lock` pins.
  - `pypdfium2_raw/version.json`: `{"major": 159, "minor": 0, "build": 8149, "patch": 0, "origin": "sourcebuild-toolchained", "flags": []}`. This is pypdfium2's own source build, with no V8 and no XFA; build 8076 came from pdfium-binaries.
  - PyPI `license` is unchanged ("BSD-3-Clause, Apache-2.0, dependency licenses"), and so is `LICENSES/` (Apache-2.0, BSD-3-Clause, CC-BY-4.0).
- **`BUILD_LICENSES/`.** Among the files that apply to a glibc Linux build without V8 or XFA, the new ones are:
  - `harfbuzz.txt`: "Old MIT", with the same text as SPDX MIT-Modern-Variant;
  - `libtiff.txt`: Sam Leffler and Silicon Graphics;
  - `dragonbox-Boost.txt` and `dragonbox-Apache2-LLVM.txt`;
  - `highway.txt` (Apache-2.0);
  - `pbin_and_sbuild/brotli.txt` (MIT) and `pbin_and_sbuild/libyuv.txt` (BSD-3-Clause).

  `pdfium-binaries.txt` (MIT, "Copyright 2014-2026 Benoit Blanchon") is still listed. The `android/`, `cibw_musl/`, `pbin_musl/` and `v8_xfa/` files do not apply to this build. ICU's file now reads "Copyright © 2016-2023 Unicode, Inc.", so the NOTICE line follows it. zlib is still 1.3.2.1.
- **What the binary holds.** A string search of the stripped `libpdfium.so` finds the following:

  | Component | Found |
  |---|---|
  | HarfBuzz | 2,256 `hb_` strings, 141 of them `hb_font` |
  | dragonbox | yes |
  | highway | yes |
  | brotli | yes |
  | libyuv | yes |
  | libtiff | no identifier (`TIFF`, `libtiff`, "Sam Leffler") |

  libtiff may be listed only generically, but its notice is given anyway because `BUILD_LICENSES` lists it.
- **The CVE record.** It uses the same method as on 2026-10-30. Each CVE is matched to the PDFium commit whose `Bug:` or `Fixed:` line names the Chromium issue NVD cites. A fix is in a build when gitiles `+log/refs/heads/chromium/<build>..<fix>?format=JSON` lists no commit.
  - `chromium/8149` (head `6688c576fd`, 2026-11-06) lists none for all three recorded fixes. As a control, `chromium/8076` lists 66 commits for `58e1130571` and 100 (one page) for `0a42f6e64f`.
  - NVD (keyword PDFium, published 2026-10-25 to 2026-12-01) adds four CVEs: CVE-2026-121113, CVE-2026-121166, CVE-2026-121179 and CVE-2026-130976. Their fixes are `4150fb564e`, `cce5c5ed80`, `0a21f66dd0` and `c9a34bc1d8`. All four are in 8149's history; three are not in 8076's.
  - NVD now describes CVE-2026-118345 as a buffer overflow, where the record had said use after free.

## RED

Before any change, on the Dependabot commit, the vision suite reproduces CI run `46536401651` (vision job `142263367350`, `5 failed, 2855 passed`):

```text
$ (services/vision, WSL, uv 0.13.3) uv sync --frozen
$ uv run python -c "import pypdfium2; print(pypdfium2.PDFIUM_INFO, pypdfium2.PYPDFIUM_INFO)"
159.0.8149.0@sourcebuild-toolchained 5.15.2
$ uv run pytest tests/test_dependencies.py tests/test_app_document.py tests/test_document_analysis.py tests/test_pdf_measure.py tests/test_contract_fixtures.py -q --no-cov
FAILED tests/test_dependencies.py::test_the_pdf_libraries_are_pinned_runtime_dependencies
FAILED tests/test_dependencies.py::test_the_installed_pdfium_is_the_build_the_cve_record_names
FAILED tests/test_app_document.py::test_a_pdf_is_analysed - AssertionError: a...
FAILED tests/test_document_analysis.py::test_a_bill_pdf_is_analysed_into_the_contract
FAILED tests/test_pdf_measure.py::test_the_documents_measurements - Assertion...
5 failed, 179 passed in 20.78s
```

The tests then state the adoption:

- the pin is now 5.15.2;
- `PDFIUM_BUILD = 8149`, and `PDFIUM_ORIGIN = "sourcebuild-toolchained"`;
- the installed `version.json` must be `(159, 8149, "sourcebuild-toolchained")` with `flags == []`;
- the renderer string is now `pdfium-159.0.8149.0@sourcebuild-toolchained` (three tests);
- the CVE record needs `PDFium build 8149`, `chromium/8149` and the four new CVEs;
- the NOTICE needs `PDFium build 8149`, the origin, HarfBuzz's "Old MIT" with Google, Inc., Sam Leffler, Silicon Graphics, Inc., dragonbox and the Boost Software License;
- `THIRD_PARTY_LICENSES.md` needs the bolded `**MIT-Modern-Variant**`, `**libtiff**` and `**BSL-1.0**` and "the owner's decision of 2026-12-01".

They fail on the records:

```text
$ uv run pytest (the same five files) -q --no-cov
E           AssertionError: pypdfium2 5.15.2
E           AssertionError: **MIT-Modern-Variant**
FAILED tests/test_dependencies.py::test_the_installed_pdfium_is_the_build_the_cve_record_names
FAILED tests/test_dependencies.py::test_the_notice_carries_the_credits_the_bundled_licences_ask_for
FAILED tests/test_dependencies.py::test_third_party_licenses_lists_the_pdf_libraries_and_their_bundled_licences
3 failed, 181 passed in 20.05s
$ uv run pytest tests/test_dependencies.py -q --no-cov -k cve_record
E       assert 'PDFium build 8149' in "# Third-party licenses\n\n..."
1 failed, 10 deselected in 0.09s
```

## GREEN

The following files change:

- **`services/vision/NOTICE`:** the pypdfium2 5.15.2 and PDFium build 8149 provenance, as a source build. It adds the HarfBuzz, libtiff and dragonbox notices (the copyright lines, with the full texts in the wheel's `BUILD_LICENSES`, as ICU's are), and highway, brotli and libyuv in the list of texts.
- **`THIRD_PARTY_LICENSES.md`:**
  - the pypdfium2, PDFium and `libpdfium.so` rows;
  - the new licences, bolded and adopted under the owner's decision of 2026-12-01;
  - the CVE record, which now names 8149 as adopted and carrying all seven fixes, with the guarded child kept as the mitigation.
- **`services/vision/tools/make_contract_fixtures.py` and `contracts/fixtures/vision/analyze-document-pdf.json`:** the same renderer string. `test_committed_fixture_equals_the_generator_output` holds them together.
- **`docs/checks/document.md`:** the image pin and the operator note.
- **`infra/tests/vision-container.test.sh`:** the live half's pin.
- **`docs/plans/phase-5.plan.md`:** the dated note. It is appended to decision 31's own line, so the plan's line references (`:1264`, `:1265` and others) stay valid.
- **`docs/tdd/c67-dependency-bumps.tdd.md`:** the C67 item is done.

```text
$ uv run pytest (the same five files) -q --no-cov
184 passed in 19.14s
$ uv run ruff check && uv run ruff format --check && uv run mypy src tools
All checks passed!
222 files already formatted
Success: no issues found in 85 source files
$ (packages/docs-tools) pnpm exec vitest run src/integration src/release --coverage.enabled=false
Test Files  7 passed (7)      Tests  104 passed (104)
$ pnpm --filter @openverify/docs-tools docs:records && pnpm --filter @openverify/docs-tools docs:release
(both rewrite their files unchanged)
$ pnpm release:check
release:check (default): 0 errors, 81 owner items
$ (packages/config) pnpm exec vitest run src/supply-chain-pins.test.ts --coverage.enabled=false
Tests  50 passed (50)
$ (apps/api) pnpm exec vitest run src/vision/document-schemas.test.ts src/vision/index.test.ts src/jobs/phase5b-golden-fixtures.test.ts --coverage.enabled=false
Tests  84 passed (84)
$ pnpm exec prettier --check THIRD_PARTY_LICENSES.md docs/checks/document.md docs/plans/phase-5.plan.md docs/tdd/c67-dependency-bumps.tdd.md contracts/fixtures/vision/analyze-document-pdf.json
All matched files use Prettier code style!
```

The whole vision suite with coverage ran on a copy of the tree in WSL. That copy has no `.git` directory and no fetched models. The five failures below are its git-ignore checks and the model or fixture checks; none of them reads a PDF. CI runs them on the checkout.

```text
$ uv run pytest
FAILED tests/test_android_yunet_vectors.py::test_the_committed_vectors_are_what_the_servers_runtime_finds_on_the_frame
FAILED tests/test_document_blur_phase12a.py::test_a_document_without_the_markers_is_refused
FAILED tests/test_fixture_manifest.py::test_no_image_is_tracked_under_fixtures
FAILED tests/test_manifest.py::test_git_ignores_every_file_the_fetch_script_downloads
FAILED tests/test_manifest.py::test_the_canonical_face_mesh_is_never_committed
5 failed, 2728 passed, 127 skipped in 498.71s (0:08:18)
Required test coverage of 80% reached. Total coverage: 96.17%
```

The live half of `infra/tests/vision-container.test.sh` (the built image) was not run: it needs Docker and the model weights. Its static half runs in CI's `infra` job.
