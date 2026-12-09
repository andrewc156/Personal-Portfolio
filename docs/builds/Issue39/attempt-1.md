# Build report — Issue #39 Colorado dataset publication — attempt 1

The DEM, barcode, basin mask and labels stages write to the same temporary directory. The driver publishes their outputs after the labels stage succeeds. On a rebuild it installs the manifest last and keeps backups until every generated file has been replaced.

## Files changed

- `pipeline/build_colorado.py`
- `pipeline/tests/test_colorado_publication.py`

## How to verify

From the repository root with the pipeline environment installed, run

```sh
pipeline/.venv/bin/python -m pytest pipeline/tests/test_colorado_publication.py -q
pipeline/.venv/bin/python -m pytest pipeline -q
pipeline/.venv/bin/ruff check pipeline
```

## Acceptance self-check

- ✅ Temporary fixtures interrupt each auxiliary stage after a write. A first build leaves the destination absent. A rebuild preserves every published filename and byte, including the basin references and an unrelated file.
- ✅ Retrying each interrupted build publishes the second generation of all eight artifacts and removes the temporary workspace.
- ✅ A manifest installation error after replacing the grid and adding a labels file restores the previous file set and bytes.
- ✅ All three focused cases passed. The full suite passed all 609 tests with the raw cache present. Ruff passed.

## Known limitations

Publication into an existing directory uses individual file replacements. A concurrent reader can observe replacements while the manifest is being installed. An abrupt process kill during installation can leave a sibling `.publishing` directory with backups for manual recovery. An ordinary stage or installation exception runs cleanup and permits a retry.

## Needs Andrew and requests to Control

None.
