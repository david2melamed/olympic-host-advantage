# Olympic Host Advantage — Closed-Loop QA Contract

Owner: Harness Engineer. Harness: `qa/qa-olympics.mjs`. Contract version: Dec 24, 2026.
Exit codes: `0` = full PASS, `1` = any gate failure, `2` = harness/usage error.

## Commands (run in `/workspace/olympic-host-advantage/app/`)

| Command | What it does |
|---|---|
| `npm run qa:olympics` | Full gate: data truth + strict static server + Playwright matrix against `app/dist`. |
| `npm run qa:olympics:data` | Data & math truth only (no browser). |

Extra flags: `--dist <dir>`, `--port <n>`, `--artifacts <dir>`, `--data <json>`, `--stats <json>`, `--headed`.
Reports: `qa-artifacts/report.json` (full), `qa-artifacts/report-data-only.json` (data).

## Strict static `dist/` server

- Serves the production `app/dist` build as plain files. **No SPA fallback.**
- `GET /` → 200 `text/html`; any missing asset or route → **404**; path traversal → 404/400.
- Every asset referenced by `index.html` → 200 with the correct MIME; every `dist/data/*` file → 200.
- `dist/` must contain `index.html` and the bundled data the app loads (e.g. `dist/data/olympics.json`).

## Viewport matrix

| Profile | Size | Notes |
|---|---|---|
| desktop | 1440×900 | screenshot proof |
| laptop | 1280×800 | |
| mobile | 390×844 | touch / mobile layout, screenshot proof |
| reduced motion | 1440×900 | `prefers-reduced-motion: reduce` |

Every profile must show **zero** console errors, uncaught page errors, failed network requests (≥400), and WebGL fatal errors / context loss. Canvas must render (non-blank) and settle.

## Data & math truth gate

Source of truth: `data-pipeline/olympics.json` (primary) cross-checked against `stats_summary.json` and `olympic_hosts.json`. Headline numbers in the UI must equal these values; no hardcoded drift.

| Fact | Expected |
|---|---|
| Hosts | 55 |
| Gold, hosts doing better at home | **46 of 53** |
| Gold since 1992 | **19 of 19** |
| Silver / bronze / bronze since 1992 / total medals | 38 of 53 / 33 of 53 / 9 of 19 / 48 of 53 |
| Summer / Winter gold | 26 of 29 / 20 of 24 |
| Paris 2024 gold before → home | **10 → 16** (medals 33 → 64) |
| Milano Cortina 2026 gold before → home | **2 → 10** (medals 17 → 30) |
| Montreal 1976 home golds | **0** |
| Luck | 10,000 trials; luck slices agree with recomputation |
| Luck verdicts | 74 `not-luck` / 16 `probably-not-luck` / **6 `could-be-luck`, all Winter bronze**: `winter|{include,exclude}|{prev,surrounding}|bronze|share` plus `winter|{include,exclude}|surrounding|bronze|count`. Each verdict matches `wins.p` (<0.01 not-luck, <0.05 probably-not-luck, else could-be-luck). |
| Absence labels | Exactly 6 `"Didn't compete"` anomaly labels, matching `competed: false`: 1900-summer, 1936-summer, 1976-summer, 1980-summer, 1936-winter (`absent-after`) and 1984-summer (`absent-before`). The UI must show the label, not a 0. |
| China judged sports | **14 → 34 → 27** (2004 → 2008 → 2012; `sportSplit.judged` 2004 → 2008 = 14 → 34; finding `china-judged-2004-2008-2012`) |
| China objective sports | **12 → 16 → 27** (finding `china-objective-2004-2008-2012`) |

## Interactive UX gate

Each interaction must change DOM/canvas state cleanly, with no horizontal overflow and no clipped text:

1. Flip `GUEST ↔ HOST` — readouts/canvas update to away vs home values.
2. Open **"Could It Be Luck?"** and press **"Shuffle Luck"** — luck panel/sample updates; verdict text matches the slice verdict.
3. Toggle `Before · Home · After` — podium values equal data; absent snapshots show `"Didn't compete"`.
4. Open the **55-Host Medal Wall** and select a host — 55 tiles, selection loads that host.
5. Switch `Summer / Winter` and `Gold / Silver / Bronze` — counts and headline agree with data.
6. Open **Judge vs. Stopwatch** — judged/timed shares render from data.
7. Example hosts Paris 2024, Milano Cortina 2026, Montreal 1976 show the exact numbers above.

## `data-testid` contract (blueprint.md §5; harness accepts current app ids as fallback)

| Key | Primary `data-testid` | Accepted fallback ids |
|---|---|---|
| app root | `app-root` | — |
| stage / canvas | `stage`, `stage-canvas` / `stage-2d` | `scene`, `scene-canvas` |
| headline | `sentence` | `headline` |
| modes | `mode-switch`, `mode-podium`, `mode-luck`, `mode-wall`, `mode-judge` | `view-*`, `host-switch` |
| season filters | `filter-season-{all,summer,winter}` | `season-*` |
| medal metric | `metric-{gold,silver,bronze,total}` | `medal-{gold,silver,bronze,total}` |
| host picker | `game-picker`, `game-option-{gameId}` | `host-select`, `host-prev`, `host-next` |
| switch | `switch-lever`, `switch-value-{away,home}` | `readout-before`, `readout-home`, `readout` |
| podium | `podium-{before,home,after}` | `plinth-*`, `readout-after` |
| luck | `luck-shuffle`, `luck-panel`, `luck-sample`, `luck-ceiling` | `shuffle`, `luck-count` |
| verdict | `sentence[data-verdict]` | `verdict` |
| wall | `wall-grid`, `wall-tile-{gameId}` | `wall`, `wall-host`, `host-detail` |
| judge | `judge-view`, `judge-{judged,timed}` | `flip-card`, `view-judge-stopwatch` |
| anomalies | `anomaly-sticker` (`data-code`) | — |

Missing hooks are listed in `report.missingTestIds`; role/text fallbacks are listed in `report.fallbackSelectorsUsed` and never silent. Frontend should ship the blueprint ids.

## Visual proof artifacts

Screenshots go to `/workspace/olympic-host-advantage/qa-artifacts/` (desktop 1440×900 and mobile 390×844) for every major view: initial/host switch, luck, before·home·after, medal wall, judge vs stopwatch, example hosts.

## Release rule

Publish only when `npm run qa:olympics` exits 0. On FAIL, the failing gates and `✗` lines in the console summary are the fix list for Frontend Engineer.
