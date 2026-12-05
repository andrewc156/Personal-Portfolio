# Check report — Issue #39 Colorado dataset publication — attempt 1

**Verdict — PASS**

## Gates

- ✅ `python -m pytest pipeline -q` passed all 609 tests with the complete raw cache.
- ✅ `ruff check pipeline` and `git diff --check` passed.
- ✅ Data verification passed for the failed rebuild and successful retry.
- N/A for this Python publication change — TypeScript checks, site build, browser, Lighthouse, links, content, visual review and TDA algorithm changes.

## Acceptance criteria

- **A late failure preserves the published dataset.** I ran `python -m pipeline.build_colorado --raw-dir "$scratch/raw" --out-dir "$scratch/colorado"` with all 108 DEM tiles and a scratch copy of the eight published files. WBD region 14's archive was 4,096 bytes long and had its genuine checksum sidecar. The driver finished the DEM and barcode stages and exited 1 at the WBD checksum check. `diff -qr public/data/colorado "$scratch/colorado"` exited 0 before and after the failure.
- **Retry publishes a coherent dataset.** I restored the 104,512,674-byte WBD archive and reran the same command. It exited 0. Seven payloads matched the committed files byte-for-byte. Only `gitCommit` and `generatedAt` differed in the manifest. I checked every manifest size and digest against disk and compared the grid digest and dimensions across the barcode, basin mask and labels. The scratch directory contained no staging directories or backups after the retry.
- **Temporary fixtures cover failure after the DEM stage.** The regression cases exercise interrupted mask and label writes on both an initial build and a rebuild, followed by successful retries. A third case injects a manifest installation error after an existing payload was replaced and a new file was installed. It checks the previous directory contents byte-for-byte.

## Scope

I also verified that an existing publication lock prevents a second publisher from changing the destination. Installation into an existing output directory replaces files individually. Snapshot isolation for concurrent readers and recovery after an abrupt process kill fall outside the stage-failure checks.

## Artifacts

The offline regression cases are in `pipeline/tests/test_colorado_publication.py`. The real-cache logs are local scratch files named `checker-failure.log` and `checker-retry.log`.
