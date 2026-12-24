# Olympic Host Advantage

Does hosting the Olympics help a country win more medals? This repository holds the dataset, statistical analysis, the v1 interactive 3D app, the QA harness, and the v2 research notes for that question, covering all 55 Olympic Games from 1896 to 2026 (30 Summer, 25 Winter).

The v1 app is a local project only. It is not deployed, and it is not part of any personal website. A planned v2 rebuild was scrapped; the v2 research and planning documents are kept here for reference.

## What's in here

| Path | Contents |
|---|---|
| `app/` | v1 interactive app, "The Host Switch": React + TypeScript + Vite, with a Three.js / React Three Fiber 3D stage and an SVG 2D fallback. Views: Host Switch, Could It Be Luck?, Before · Home · After, 55-Host Medal Wall, Judge vs. Stopwatch. |
| `data-pipeline/` | Python pipeline that builds the production dataset (`build_production_data.py`), the dataset itself (`olympics.json`), athlete aggregates, and the data-integrity tests (`test_data_integrity.py`). |
| `raw/` | Parsed medal tables for the 55 Games. |
| `olympic_hosts.json`, `stats_summary.json` | Host records built from the Wikipedia/IOC medal tables, and the full statistical summary (paired comparisons, permutation tests, subsets). |
| `analyze.py`, `build_hosts.py`, `fetch_tables.py`, `parse_tables.py` | Scripts that fetched, parsed and analyzed the medal tables. |
| `research/report.md` | Chief Researcher's research brief: paired tests, significance, and a survey of the academic literature (Bernard & Busse 2004, Balmer et al. 2001/2003, Pettigrew & Reiche 2016). |
| `blueprint.md`, `ideation_5_passes.md` | Build blueprint and early ideation passes for v1. |
| `design/` | Hero mockup, design spec, v2 design system, and mockup working files. |
| `qa/` | Playwright QA harness (`qa-olympics.mjs`) and its QA contract (`qa-plan.md`). |
| `qa-artifacts/`, `app/qa-screenshots/`, `fe5-frame1/`, `v2-audit-shots/` | QA screenshots and reports from the v1 build and audit. |
| `v2-product-plan.md`, `v2-substance-research.md`, `v2-copy-deck.md`, `v2-50-pass-audit.md` | v2 planning, sourced research memo, copy deck, and audit (v2 was not built). |
| `v2-analysis/`, `v2-research-sources/` | v2 exploratory checks (peer comparison, next-Games persistence, LA 2028 backtest) and research sources and scripts. |

## Headline findings (v1 data)

- Of the 53 hosts with an earlier Games to compare, 46 won more gold at home than at their previous Games.
- The v2 research reframed this: since 1988, 20 of 21 hosts won more gold at home than at the Games before, with a typical gain of about 6 golds. It also flagged that v1's "7.3 → 16.5" headline is inflated by four early or boycotted Games (1904, 1908, 1936, 1984). See `v2-product-plan.md` and `v2-substance-research.md`.

Known data notes from the v2 review, not yet fixed in `olympics.json`: Italy 2026 judged medals should be 2 of 30 (not 7), and China 2022 judged medals should be 9 of 15 (not 8).

## Quick start

App:

```bash
cd app
npm install
npm run dev        # local dev server
npm run build      # type-check and build to app/dist
npm test           # unit tests
```

Data-integrity tests:

```bash
pip install pytest numpy scipy
pytest data-pipeline/test_data_integrity.py
```

Note: the integrity tests and `build_production_data.py` re-derive results from source files that live outside this repository (the Wikipedia `.wiki` medal tables and the TidyTuesday `olympics_tt.csv` athlete file, originally in `/workspace/olympics-host/`). Without them, those checks cannot fully re-run. The built dataset `data-pipeline/olympics.json` is included.

QA harness (needs a production build first):

```bash
cd app
npm run build
npx playwright install chromium
npm run qa:olympics
```
