# Dependabot: the python-minor-and-patch group (PR #19)

Dependabot's grouped bump `cfffb3c` moves 13 packages across `load/`, `security/python/` and `services/vision/`: mypy 2.4.0 to 2.4.1, pytest 9.1.1 to 9.2.0 and ruff 0.17.1 to 0.17.5 (all three projects), and in `services/vision` fastapi 0.163.1, numpy 2.5.5, onnxruntime 1.32.0, pydantic 2.14.3 (pydantic-core 2.50.4), pydantic-settings 2.16.3, python-multipart 0.0.34, httpx2 2.16.2, imageio 2.38.2, tifffile 2026.11.12 and pypdfium2 5.15.2. Every version is at least 14 days old (`exclude-newer = "14 days"`, read on PyPI on 2026-11-30). All are taken except pypdfium2, which is held at 5.14.0 (below).

## The licence rows and the dev pins

RED, CI run `46471404505` on `cfffb3c`. The `node` job:

```text
FAIL  src/supply-chain-pins.test.ts > the uv tool project security/python (C258.2, C261.2; review F09) > records the licence of every package its lockfile resolves
FAIL  src/supply-chain-pins.test.ts > the uv tool project load (C258.2, C261.2; review F09) > records the licence of every package its lockfile resolves
AssertionError: expected [ [ 'mypy', '2.4.1' ], …(2) ] to deeply equal []
Tests  2 failed | 457 passed (459)
```

The `vision` job, among its six failures:

```text
FAILED tests/test_dependencies.py::test_scikit_image_is_a_pinned_dev_only_test_oracle
E   AssertionError: assert 'imageio==2.38.0' in ['httpx>=0.28.1', 'httpx2>=2.15.1', 'imageio==2.38.2', ...]
```

GREEN: `THIRD_PARTY_LICENSES.md` records mypy 2.4.1 (2026-10-28), pytest 9.2.0 (2026-10-27) and ruff 0.17.5 (2026-11-12), all MIT, in both tool projects' tables, and imageio 2.38.2 (BSD-2-Clause), tifffile 2026.11.12 (BSD-3-Clause) and python-multipart 0.0.34 (Apache-2.0); the licences are unchanged on PyPI. `services/vision/tests/test_dependencies.py` pins imageio and tifffile at the new versions.

```text
$ (packages/config) pnpm exec vitest run src/supply-chain-pins.test.ts --coverage.enabled=false
Tests  50 passed (50)
$ (services/vision) uv run pytest tests/test_dependencies.py -q --no-cov -k scikit_image
1 passed
```

## pypdfium2 held at 5.14.0

RED, the same run: five vision failures come from pypdfium2 5.15.2 (2026-11-09), which bundles PDFium `159.0.8149.0@sourcebuild-toolchained`:

```text
FAILED tests/test_dependencies.py::test_the_pdf_libraries_are_pinned_runtime_dependencies
E   assert 'pypdfium2==5.14.0' in ['fastapi>=0.150.0', ...]
FAILED tests/test_dependencies.py::test_the_installed_pdfium_is_the_build_the_cve_record_names
E   assert (159, 8149) == (156, 8076)
FAILED tests/test_app_document.py::test_a_pdf_is_analysed
FAILED tests/test_document_analysis.py::test_a_bill_pdf_is_analysed_into_the_contract
FAILED tests/test_pdf_measure.py::test_the_documents_measurements
E   'pdfium-159.0.8149.0@sourcebuild-toolchained' != 'pdfium-156.0.8076.0'
```

5.15.2 is a pypdfium2 source build, no longer pdfium-binaries. Its `BUILD_LICENSES` newly include HarfBuzz ("Old MIT"), libtiff, dragonbox (Boost-1.0, or Apache-2.0 with the LLVM exception), highway (Apache-2.0), brotli (MIT) and libyuv (BSD). Adopting it waits for the owner's licence answer on HarfBuzz "Old MIT", libtiff and dragonbox's Boost-1.0 (C67, K8-2). Until then pypdfium2 stays at 5.14.0 and PDFium build 8076, so CVE-2026-110155 (AGG) and CVE-2026-118345 (OpenJPEG) stay open, mitigated as before by the guarded child (C60.2). No Dependabot ignore is added, so the next grouped run proposes 5.15.2 again.

GREEN: `services/vision/pyproject.toml` pins `pypdfium2==5.14.0` again, and `uv lock` (uv 0.13.7, CI's version) restores its lock entry byte for byte (`Updated pypdfium2 v5.15.2 -> v5.14.0`).

```text
$ (services/vision) uv run pytest tests/test_dependencies.py -q --no-cov
11 passed
```
