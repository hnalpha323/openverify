# Dependabot: pypdf 6.21.4 to 7.1.0 (PR #7)

Dependabot's `af707b0` moves `services/vision` from pypdf 6.21.4 to 7.1.0 (2026-11-13, so more than 14 days old on 2026-11-30). `origin/main` (with PR #19) was merged in first (`ac0ace4`). The merge was clean, and `uv lock --check` (uv 0.13.7) passed.

## What pypdf 7 changed, against what vision uses

Read from pypdf's `CHANGELOG.md` at tag 7.1.0 and the pull requests behind it:

- **7.0.0 removed deprecated APIs** (#4306): `PdfWriter.add_js`, `with_as_usage`, `decode_permissions`, `PageObject.inline_images`, `CatalogDictionary`, `CCITParameters`, the `encryption_key` argument of `write_to_stream`, and cryptography < 43 and Python 3.9. A grep of `services/vision/src` and `tools` finds none of them. Vision's reader (`guarded/pdf_measure.py`) uses `PdfReader(strict=False)`, `pypdf.apply_configuration` with ten limits (each still accepted by 7.1.0, run with `-W error`), `LimitReachedError` and the generic objects. The generator (`tools/synthetic_poa.py`) uses `PdfWriter` (incremental, `clone_from`, `encrypt`), `PageObject` and `pypdf._codecs.core_font_metrics`. CI's ruff and mypy steps passed on `af707b0`, and so did 2,855 of its 2,859 tests.
- **7.0.0 makes file identifiers non-deterministic** (#4366). The second half of the trailer `/ID` (the only half when a document has none) is now 16 random bytes, where it used to be an MD5 of the document.
- 7.1.0 deprecates a boolean `remove_images` argument and makes `add_outline_item` keyword-only, and vision uses neither. 7.0.0 and 7.0.1 add security fixes: stricter image-size and object-stream checks, and a limit on XFA decoding work.
- The licence is unchanged: `LICENSE` at tag 7.1.0 (tag object `42d8622`) is blob `ab327d0`, as at 6.21.4. The newly generated `_codecs/symbol.py` and `zapfding.py` carry the Adobe Glyph List (BSD-3-Clause) and Core-14 AFM notices that `services/vision/NOTICE` already credits.

## RED

CI run `46347853938` on `af707b0`, vision job, `4 failed, 2855 passed`:

```text
tests/test_dependencies.py:113       assert 'pypdf==6.21.4' in [...]
tests/test_document_analysis.py:162  {'pdf_parser': 'pypdf-7.1.0'} != {'pdf_parser': 'pypdf-6.21.4'}
tests/test_pdf_measure.py:116        {'pdf_parser': 'pypdf-7.1.0'} != {'pdf_parser': 'pypdf-6.21.4'}
tests/test_synthetic_poa.py:174      test_the_set_is_deterministic: item 26 differs,
                                     ('en/utility-bill/password-protected.pdf', ...)
```

The main set is not committed: it is generated into the gitignored `fixtures/generated/poa/`, and the test builds it twice in one process. Only the password-protected bill differed. `tools/synthetic_poa.encrypt` clones a bill and encrypts it with RC4-128. The first `/ID` half, which keys the encryption, is cloned from the bill, but pypdf 7 now draws the second half at random. Regenerating cannot fix this; the generator has to set that half itself.

A new test pins that down, `test_an_encrypted_copy_is_byte_reproducible` in `tests/test_synthetic_poa_pdf.py`. It encrypts the same bill twice and expects equal bytes, the bill's own first half, and a second half derived from the bill. Run without the generator fix:

```text
$ uv run pytest tests/test_synthetic_poa_pdf.py -q --no-cov -k reproducible
E       AssertionError: assert b'%PDF-1.3\n%...2957\n%%EOF\n' == b'%PDF-1.3\n%...2957\n%%EOF\n'
E         At index 3253 diff: b'8' != b'f'
1 failed, 61 deselected
```

## GREEN

- `tools/synthetic_poa.py`: `encrypt` keeps the cloned first half and sets the second half to the first 16 bytes of the SHA-256 of the original bill. The protected bill is again a pure function of its inputs. Its bytes, and so its sidecar's `sha256`, differ from the 6.21.4 build, which used an MD5 of the document. Nothing commits them.
- The version strings `pypdf==7.1.0` and `pypdf-7.1.0`: `tests/test_dependencies.py`, `tests/test_document_analysis.py`, `tests/test_pdf_measure.py`, `tools/make_contract_fixtures.py` and the fixture it writes, `contracts/fixtures/vision/analyze-document-pdf.json`.
- The records: `services/vision/NOTICE`, the pypdf row in `THIRD_PARTY_LICENSES.md`, `infra/tests/vision-container.test.sh` (the live image check), and `docs/checks/document.md`, which still named 6.21.2.

```text
$ uv run pytest tests/test_synthetic_poa_pdf.py -q --no-cov
62 passed
$ uv run ruff check && uv run ruff format --check
All checks passed!
222 files already formatted
```
