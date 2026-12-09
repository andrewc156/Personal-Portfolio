# Check report — Issue #49 Garden filter history — attempt 1

**Verdict** PASS

**Gates** check ✅ (178 files, zero diagnostics) · lint ✅ · unit ✅ (927 across 38 files) · pytest n/a · build ✅ (10 static pages) · e2e ✅ (18 scoped Chromium tests and an independent Chromium/WebKit probe) · axe ✅ (light and dark) · Lighthouse n/a · links n/a · visual n/a · content n/a · TDA n/a · data n/a

## Acceptance criteria

- Activating the selected facet adds zero entries. After the research link opened the filtered Garden, Enter and a click kept history length at 3 in Chromium and WebKit. The selected chip kept focus and the item count stayed the same.
- Adding a type to the active area added one entry (3 → 4). Back restored the area-only view. Activating the area chip again kept the combined view available through Forward.
- After reactivating the existing filter, one Back returned directly to the Water quality research detail. Forward restored the Garden URL and selected research area in both engines.
- On initial load, an unknown type was removed while an unrelated query parameter and hash were preserved. Activating the selected area again preserved the normalized URL and history length.
- The baseline client from `587ac68` reproduced the issue in both engines. Two consecutive activations grew history from 3 to 5 and one Back remained on the filtered Garden. The probe swapped only the inline Garden script in the test browser's response using Playwright routing.

## Verification scope

Ran `npm run check`, `npm run lint`, `npm test`, `npm run build`, and `PW_BASE_URL='http://[::1]:4321' npm run e2e -- e2e/site.spec.ts --project=chromium --grep 'garden|axe:'`. The independent Chromium/WebKit probe used the same production preview. The local browser run covered Garden and related tests, including no-JavaScript and keyboard operation.

## Artifacts

The regression is in `e2e/site.spec.ts`. No screenshots were needed for the history behavior.
