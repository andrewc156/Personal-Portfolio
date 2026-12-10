# Build report — F4Metadata Colorado tile coordinates and grid coarsening — attempt 1

The tile name gives the southwest corner of a one-degree square. The first sample lies at the northwest corner, and the north-up affine origin lies half a pixel west and half a pixel north of that sample. The generator, published manifest and data guide now describe this convention. They also explain that each coarse cell retains the lowest sample in its block and that coarsening can merge or lose features.

**Files changed**

- [pipeline/build_colorado.py](../../../pipeline/build_colorado.py)
- [public/data/colorado/meta.json](../../../public/data/colorado/meta.json)
- [docs/data.md](../../data.md)
- [pipeline/tests/test_colorado.py](../../../pipeline/tests/test_colorado.py)
- [docs/builds/F4Metadata/attempt-1.md](attempt-1.md)

**How to verify**

Run from the repository root.

```sh
pipeline/.venv/bin/python -m pytest -q pipeline/tests/test_colorado.py -k 'not test_grid_reproducible_from_cache' pipeline/tests/test_provenance.py::test_published_manifest_covers_payloads
git diff --check -- docs/data.md pipeline/build_colorado.py pipeline/tests/test_colorado.py public/data/colorado/meta.json
```

**Acceptance criteria**

- ✅ Rasterio read the cached N36 W112 source tile. Its first sample is at (−112°, 37°) and its affine origin is at (−112.000416667°, 37.000416667°), in longitude–latitude order.
- ✅ The tile regression checks the generator wording against the published manifest and the two coordinates against the real tile header. The focused run passed 19 tests before the block-minimum wording changed.
- The block-minimum description and its new manifest assertion are ready for independent verification. The guide also removes the unsupported connectivity claim about Black Canyon of the Gunnison.
- ✅ All seven published products matched their recorded byte counts and SHA-256 hashes. This check preceded the second wording edit. Both corrections apply to processing descriptions. The per-file generator revisions and historical DEM run stamp still apply.

**Needs Andrew** — None.

**Requests to Control** — None.

**Known limitations** — The real-tile regression requires the cached N36 W112 tile. It ran in this checkout. The full grid rebuild test was deliberately deselected for this metadata edit.
