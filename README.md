# Andrew Chincea — personal site

Source for [andrewchincea.com](https://andrewchincea.com), the academic site of Andrew Chincea, an undergraduate at Kennesaw State University studying mathematics (statistics concentration) and data science and analytics.

The homepage introduces Andrew’s research on river networks and links to selected projects. The [work archive](https://andrewchincea.com/garden/) collects the full list of papers, posters, talks and projects.

**Rising water** lets you explore what happens when lakes merge. The [Colorado explorer](https://andrewchincea.com/rising-water/) uses Copernicus DEM GLO-90 elevation data for the rectangular RiverNets study area. You can also [generate your own terrain](https://andrewchincea.com/rising-water/terrain/). Both views let you change the water level and inspect a lake barcode or a persistence diagram.

A finite bar runs from a lake’s birth elevation to the elevation where it merges into an older lake. The lowest lake survives every merger. This is zero-dimensional persistent homology (H0). The generated terrain also offers an islands barcode (H1).

## Pages

| Path | What it is |
|---|---|
| `/` | Introduction, contact links, selected work, research and open science |
| `/research/` and `/research/<slug>/` | Research areas |
| `/garden/` | Filterable list of all work (papers, posters, talks, projects) |
| `/rising-water/` | Persistent-homology explorer on the rectangular RiverNets study area |
| `/rising-water/terrain/` | Generated landscapes, lake and island barcodes, and terrain settings |
| `/cv/` | CV (printable) |
| `/about/` | About |

## Choosing projects for the homepage

Add a `featured` section to a published work entry in [src/content/work](src/content/work). Set an integer order and a summary of up to 160 characters. Smaller order numbers appear first. You can also supply a shorter title for the homepage. Each row links to the same destination as its entry in the archive.

```yaml
featured:
  order: 3
  title: NYC subway delays
  summary: How well do weather and ridership explain a decade of subway disruptions?
```

Remove the section to take a project off the homepage while keeping it in the archive.

## Stack

- [Astro](https://astro.build/) + TypeScript (strict), plain CSS with design tokens and locally hosted Source Serif 4, IBM Plex Sans and IBM Plex Mono
- Canvas visualizations in `src/lib/viz/`; persistence engine in `src/lib/tda/`
- Python data pipeline in `pipeline/` that builds `public/data/colorado/`
- Tests: Vitest (unit), Playwright (e2e, accessibility, layout shift), pytest (pipeline), Lighthouse CI
- Hosting: Cloudflare Workers (static assets plus a small Worker in `worker/` for redirects and headers)

No runtime third-party requests apart from Cloudflare Web Analytics.

## Getting started

Use the Node.js version in `.nvmrc`. To start the site locally, run these commands from the repository root.

```sh
npm ci
npm run dev          # http://localhost:4321
```

### Verify a clean checkout

Use Node.js from `.nvmrc` and Python 3.13 with venv support. From the repository root on macOS or Linux, run the following commands with port 4321 free. On Linux, Playwright may request administrator privileges to install system libraries.

```sh
npm ci
npx playwright install --with-deps chromium webkit
python3.13 -m venv pipeline/.venv
pipeline/.venv/bin/python -m pip install --upgrade pip
pipeline/.venv/bin/python -m pip install -r pipeline/requirements.txt
npm run verify
```

The end-to-end tests use Chromium and WebKit, Lighthouse uses Chromium, and the pipeline tests use the interpreter in `pipeline/.venv`. Verification uses the committed Colorado data in `public/data/colorado/`.

### Rebuild the Colorado data (optional)

To regenerate the Colorado data from raw elevation tiles, set up the Python environment above and run `npm run data`. See the [data pipeline guide](docs/data.md) for the inputs and processing steps.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Static build to `dist/`, then generates `dist/_headers` (CSP hashes, cache rules) |
| `npm run preview` | Serve the build |
| `npm run check` | `astro check` (types) |
| `npm run lint` | ESLint + Prettier |
| `npm run test` | Unit tests (Vitest) |
| `npm run pytest` | Pipeline tests |
| `npm run e2e` | Playwright end-to-end tests |
| `npm run links` | Link check on the build |
| `npm run lhci` | Lighthouse budgets on every built page, median of three mobile runs (`LHCI_URLS=/,/cv/` narrows a local run) |
| `npm run verify` | Type checks, lint, unit and pipeline tests, build, end-to-end tests, link check, and Lighthouse |
| `npm run check:prod` | Read-only smoke check of the live site (URLs, redirects, 404, headers) |
| `npm run data` | Rebuild the Colorado data |

## Repository layout

```
src/
  pages/          routes
  assets/         homepage artwork
  components/     site shell, content, generated terrain and Colorado explorer
  content/        research areas and work items (YAML)
  data/           profile, CV, copy, teaching, open science (YAML)
  lib/tda/        persistent homology (H0/H1, flooding)
  lib/viz/        generated terrain and Colorado explorer renderers
pipeline/         Python pipeline for the Colorado elevation data
public/data/      generated data served to the explorer
worker/           Cloudflare Worker: http/www redirects, headers on every response
scripts/          build helpers, link check, production smoke check
tests/ e2e/       unit and end-to-end tests
docs/             decisions, status, data provenance, deploy guide, build and check reports
```

## Deployment

Pushes to `main` deploy through Cloudflare Workers Builds using `wrangler.jsonc`. See [`docs/deploy.md`](docs/deploy.md) for the setup, the headers and CSP, and the post-deploy checks.

## Data and attribution

Elevation data: Copernicus DEM GLO-90. Provenance, processing and verification are in [`docs/data.md`](docs/data.md); the required attribution is in [`public/data/colorado/ATTRIBUTION.md`](public/data/colorado/ATTRIBUTION.md).

## How this repo is worked on

Development follows a builder/checker process: each change is built against [`portfolio-megaprompt.md`](portfolio-megaprompt.md), independently verified, and only committed after a passing check. See [`CLAUDE.md`](CLAUDE.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/STATUS.md`](docs/STATUS.md) and [`docs/HANDOFF.md`](docs/HANDOFF.md).
