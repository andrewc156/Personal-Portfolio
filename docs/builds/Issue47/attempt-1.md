# Build report — Issue #47 Colorado generator provenance — attempt 1

Each Colorado payload now has a byte count, SHA-256 digest and full generator commit in the manifest. The full build checks its generator checkout before fetching data. Standalone barcode, mask and label builds refresh the records for their own products.

## Files changed

- `pipeline/provenance.py` checks the Git checkout and formats manifest records.
- `pipeline/build_colorado.py`, `pipeline/barcode.py`, `pipeline/basin_mask.py` and `pipeline/labels.py` record the revision at their publication entry points.
- `pipeline/tests/test_provenance.py`, `pipeline/tests/test_basin_mask.py` and `pipeline/tests/test_labels.py` verify coverage, hash and revision metadata, dirty-tree behavior and standalone updates.

## Verification

From the repository root with the documented dependencies and source cache installed, run:

```sh
pipeline/.venv/bin/ruff check pipeline
pipeline/.venv/bin/python -m pytest pipeline -q
```

- ✅ Ruff passed. All 616 Python tests passed with the full Copernicus, WBD and GNIS cache.
- ✅ The regression tests verify all seven file records against the payload bytes, reject staged, unstaged and untracked generator changes, and exercise refusal before writes in all four commands.
- ✅ Standalone barcode and cached label rebuilds preserve other products' records and the original DEM stamp.
- ✅ Tests run offline and permit shallow Git checkouts. Control and the checker independently verify reachability and replay of the published reference commit.

**Needs Andrew** — None.

**Requests to Control** — Include the populated public manifest and reproduction instructions in the issue branch.

**Known limitations** — Rebuilding the published archive-derived JSON byte for byte depends on the WBD and GNIS inputs and their original download metadata. The manifest excludes its own run-dependent bytes.
