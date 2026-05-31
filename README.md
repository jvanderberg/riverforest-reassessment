# River Forest 2026 Reassessment Explorer

**▶ Live site: https://jvanderberg.github.io/riverforest-reassessment/**

A single-page, **fully static** civic data explorer for the 2026 triennial
reassessment of every property in **River Forest, Illinois**. It overlays the
Cook County Assessor's values onto the village's parcel map, lets visitors
filter / search / summarize, and produces shareable URLs that capture the
current view. Built to the pattern in [`RECIPE.md`](./RECIPE.md).

River Forest sits in Cook County and was reassessed in the 2026 west-suburbs
triennial, so the recipe's Cook County worked example applies directly.

## What it shows

- **Estimated market value** per parcel and its year-over-year change (2025 →
  2026). Values are recovered from the Assessor's published *assessed* values
  via each class's level of assessment (10% residential, 25% commercial), and
  the underlying assessed figures are disclosed in every popup.
- Median **and** average KPIs, a breakdown table by neighborhood or class, a
  colorblind-safe change legend whose swatches filter the map, condo clustering
  with golden-angle sunflower expansion, and per-record `?pin=` permalinks.

## Architecture

```
upstream public APIs  →  Node extract  →  static JSON + GeoJSON  →  Vite build  →  CDN
```

No runtime backend or database — the extract step is the backend. The deployed
app only fetches the files in `public/data/`.

- **Frontend**: Vite + React 19 + TypeScript, Tailwind v4, shadcn/ui (vendored
  in `src/components/ui/`), Zustand, Leaflet + react-leaflet (canvas renderer).
- **Extract** (`extract/extract.mjs`): fetches the Cook County sources, joins
  them by PIN through a deterministic fallback chain, and writes
  `records.json`, `geometry.geojson`, `boundary.geojson`, and `manifest.json`.

## Data sources

| Role | Source | Dataset |
| --- | --- | --- |
| Assessed values | Cook County Assessor (Socrata) | `uzyt-m557` |
| Parcel addresses | Cook County Assessor (Socrata) | `3723-97qp` |
| Address points | Cook County (Socrata) | `78yw-iddh` |
| Parcel polygons | Cook County GIS (ArcGIS) | `Parcel_2022/0` |
| Municipal boundary | Cook County GIS (ArcGIS) | `cookviewer_political_boundaries/64` |

Cook County open data — public domain / attribution required. See the in-app
"?" popover for the live "Data as of" stamp and per-source licensing.

## Commands

```bash
npm install
npm run extract      # rebuild public/data from upstream (needs network)
npm run dev          # local dev server
npm run build        # production build → dist/
npm run check        # biome lint/format + tsc
npm test             # vitest unit + output tripwire tests
npm run test:smoke   # Playwright boot smoke (run a preview server first)
```

## Tests

Tripwires, not coverage:

- **Pure-function units** — median, base-weighted aggregate, legend-bin
  classifier, coordinate-resolver fallback chain, assessed→market conversion.
- **Output tripwires** — assert the committed extract output still has the full
  parcel population, ≥95% map coverage, in-bounds coordinates, and a sane
  positive-reassessment headline.
- **Boot smoke** (Playwright) — loads the built app, waits for real KPI values,
  opens the data-source popover, toggles a legend bin, and screenshots
  light / dark / mobile.
