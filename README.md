<div align="center">

<a href="https://andrewchincea.com/">
  <img src="public/og/social-card.png" width="640" alt="Andrew Chincea · Mathematics × Data Science. A sunset over a winding river.">
</a>

# [andrewchincea.com](https://andrewchincea.com/)

[Research](https://andrewchincea.com/research/) · [Work archive](https://andrewchincea.com/garden/) · [CV](https://andrewchincea.com/cv/) · [About](https://andrewchincea.com/about/)

<p align="center">
  <a href="https://github.com/andrewc156/Personal-Portfolio/actions/workflows/ci.yml"><img src="https://github.com/andrewc156/Personal-Portfolio/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI on main"></a>
  <img src="https://img.shields.io/badge/Astro-BC52EE.svg?style=flat-square&amp;logo=Astro&amp;logoColor=white" alt="Astro">
  <img src="https://img.shields.io/badge/TypeScript-3178C6.svg?style=flat-square&amp;logo=TypeScript&amp;logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Python-3776AB.svg?style=flat-square&amp;logo=Python&amp;logoColor=white" alt="Python">
</p>

</div>

## Overview

I'm Andrew Chincea, a mathematics and data science student at Kennesaw State University. This repository contains the source for my academic site.

In **[RiverNets](https://andrewchincea.com/research/water-quality/)**, we use monitoring station readings to predict water quality at river sites without sensors. Our model accounts for how the river network connects those sites. [Read the accessible poster](https://andrewchincea.com/research/water-quality/poster/) or [download the PDF](https://andrewchincea.com/posters/rivernets-analytics-day-2026.pdf).

**[Rising water](https://andrewchincea.com/rising-water/)** lets you raise the water level over Colorado River Basin terrain. Watch the barcode as two lakes merge. The younger lake's bar ends at the elevation where the lakes meet. You can also [generate your own terrain](https://andrewchincea.com/rising-water/terrain/) and track islands.

[Getting started](#getting-started) · [Testing](#testing) · [Project structure](#project-structure) · [Updating the homepage](#updating-the-homepage) · [Data and deployment](#data-and-deployment)

## Getting started

Use the Node.js version in [`.nvmrc`](.nvmrc). The repository includes the Colorado data, so you can run the site without Python or raw elevation tiles.

```sh
git clone https://github.com/andrewc156/Personal-Portfolio.git
cd Personal-Portfolio
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321/). Stop the development server before running the test suite.

## Testing

`npm run verify` checks types, runs ESLint and Prettier, tests the code and data pipeline, and builds the site. It then runs Playwright, checks links, and measures performance with Lighthouse.

The [CI workflow](.github/workflows/ci.yml) also tests the Cloudflare Worker with and without the `dist/_headers` file.

<details>
<summary>View individual commands</summary>

| Command | What it does |
| --- | --- |
| `npm run check` | Check Astro and TypeScript types |
| `npm run lint` | Run ESLint and Prettier |
| `npm test` | Run unit tests with Vitest |
| `npm run pytest` | Test the Python pipeline |
| `npm run build` | Build the site in `dist/` and generate `dist/_headers` |
| `npm run preview` | Serve the built site |
| `npm run e2e` | Run Playwright against the build |
| `npm run links` | Check links in the build |
| `npm run lhci` | Check Lighthouse budgets using the median of three mobile runs per page |
| `npm run check:prod` | Check live URLs, redirects, error pages, and response headers |

To check a subset of pages locally, run `LHCI_URLS=/,/cv/ npm run lhci` after building the site.

</details>

### Verify a clean checkout

Use Node.js from `.nvmrc` and Python 3.13 with venv support. Run these commands from the repository root on macOS or Linux with port 4321 free. On Linux, Playwright may request administrator privileges to install system libraries.

```sh
npm ci
npx playwright install --with-deps chromium webkit firefox
python3.13 -m venv pipeline/.venv
pipeline/.venv/bin/python -m pip install --upgrade pip
pipeline/.venv/bin/python -m pip install -r pipeline/requirements.txt
npm run verify
```

The end-to-end tests use Chromium and WebKit. The section navigation tests also run in Firefox. Lighthouse uses Chromium, and the pipeline tests use the interpreter in `pipeline/.venv`. Verification uses the committed Colorado data in `public/data/colorado/`.

### Rebuild the Colorado data (optional)

With an empty cache, the pipeline downloads about 0.8 GB of elevation, watershed, and place name data. After setting up Python, run `npm run data` to regenerate [the Colorado files](public/data/colorado/). See the [pipeline guide](docs/data.md) for the inputs and verification steps.

## Project structure

```text
Personal-Portfolio/
├── src/
│   ├── pages/          Astro routes
│   ├── components/     Site layout, research, projects, and interactive views
│   ├── content/        Research areas and work entries in YAML
│   ├── data/           Profile, CV, and site copy
│   └── lib/
│       ├── tda/        Persistent homology for lakes and islands
│       └── viz/        Canvas rendering and interaction
├── pipeline/           Python scripts for Colorado elevation data
├── public/             Data files, posters, and the social preview image
├── worker/             Redirects, response headers, and 404 handling
├── scripts/            Build and verification tools
├── tests/              Unit tests and fixtures
├── e2e/                Browser and Worker tests
└── docs/               Methods, setup guides, and verification reports
```

The [persistence engine](docs/tda.md) computes lake lifetimes in both views using zero-dimensional persistent homology (H₀). The generated terrain also has an islands barcode (H₁).

## Updating the homepage

Add a `featured` block to a published entry in [`src/content/work/`](src/content/work/). Lower numbers appear first. The shorter title is optional. Keep the summary to 160 characters or fewer.

```yaml
featured:
  order: 3
  title: NYC subway delays
  summary: How do snowfall and ridership relate to subway disruptions?
```

Remove the block to take a project off the homepage and keep it in the archive.

## Data and deployment

Rising water uses Copernicus DEM GLO-90 elevation data for the rectangular RiverNets study area. See the [data sources and processing steps](docs/data.md) and [required attribution](public/data/colorado/ATTRIBUTION.md).

Cloudflare Workers Builds deploys the site on pushes to `main`. The [deployment guide](docs/deploy.md) covers the domain, caching, security headers, and production checks. The site hosts its own fonts and uses Cloudflare Web Analytics.

<details>
<summary>Development workflow</summary>

A builder implements each change against the [project specification](portfolio-megaprompt.md). A checker verifies it independently before commit. See the [project rules](CLAUDE.md), [decisions](docs/DECISIONS.md), [status](docs/STATUS.md), and [handoff](docs/HANDOFF.md).

</details>
