# Check report — Issue #47 Colorado product provenance — attempt 1

**Verdict** PASS

| Gate | Independent result |
|---|---|
| Python lint and tests | Ruff passed. All 616 pytest cases passed in 62.06 s with the real DEM, WBD and GNIS cache. |
| Consumer tests | All 28 Vitest cases for explorer data, labels and basin masks passed. |
| Production build | Astro generated 10 pages. The published manifest copied byte for byte into `dist/data/colorado/`. |
| Data and documentation | Historical replay, current generation, standalone updates and dirty-tree probes passed. |
| Browser, accessibility, Lighthouse, links and visual review | N/A for the generator and manifest change. |

## Acceptance evidence

- **Retrievable generator.** All seven file records point to `4484d1849a41a36f6e7648a0fed82cd185e692c1`. `git merge-base --is-ancestor 4484d18 origin/main` succeeded. In a clean detached clone at that commit, `python -m pipeline.build_colorado --raw-dir "$cache" --out-dir "$out"` completed in 36.8 s. The grid, hillshade, attribution, barcode, both mask files and labels matched the published bytes and each manifest size and SHA-256. Only the run timestamp and Git revision differed when comparing the rebuilt historical manifest to the pre-fix manifest.
- **Documented inputs.** Replayed the two WBD and five GNIS archives in scratch. For each archive, verified its size and SHA-256 against the relevant published source record, then used that JSON record as its cache sidecar. The standalone historical generators reproduced both mask files and the labels exactly. The verified environment was Python 3.13.9, NumPy 2.5.5, Rasterio 1.5.2 with GDAL 3.12.2 and Pillow 13.0.0 with libwebp 1.6.0.
- **Legacy stamp.** `git ls-tree -r --name-only 53e54dc -- pipeline` confirmed the absence of the barcode, mask and label generators. Git history confirmed the first published files came from F4b, F12a and F13a respectively. The manifest retains the original DEM stamp while individual files identify the verified rebuild commit.
- **New builds.** Ran the full candidate pipeline in a clean scratch Git fixture with the real input cache. All seven products matched the published bytes, and each record identified that fixture's full HEAD. On a separate copy of the published dataset, ran the standalone barcode, label and mask commands. Each updated its own file records to the new revision and preserved the DEM stamp and other file records.
- **Dirty checkouts.** Introduced an unstaged edit, a staged addition and an untracked generator file in the scratch clone. Each of the four publishing commands refused each state. The regression suite also verified that publishing aborts before creating output and rejects a missing Git checkout.

Reproduction commands for the published dataset and checksum comparison are in [the data guide](../../data.md#reproduce-a-published-product).
