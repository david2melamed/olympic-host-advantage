# The Host Switch

Does hosting the Olympics win you more medals? One switch, 55 hosts, real medals.
Of the 53 hosts with an earlier Games to compare, 46 won more gold at home.

```bash
npm install
npm run dev          # local development
npm run build        # type-check and build to dist/
npm run verify       # typecheck, build, unit tests, then ../qa/qa-olympics.mjs
npm run qa:smoke     # blueprint end-to-end checks; also writes qa-screenshots/
```

`npm run qa:smoke -- keyboard axe` runs only the named parts (see `PARTS` in `scripts/smoke.mjs`).

## Where things live

| Path | What it does |
|---|---|
| `public/data/olympics.json` | The production dataset, copied from `../data-pipeline`. Every number on screen comes from it. |
| `src/types`, `src/data` | The data contract, the loader with its checks, and the classical tests in "Show the numbers" |
| `src/state` | Reducer, URL parameters, and selectors that turn data plus filters into views |
| `src/copy` | Sentences and stickers |
| `src/stage` | One layout and one picture description, shared by both renderers |
| `src/stage3d` | WebGL renderer, loaded on demand; medals come from one pool of 384 |
| `src/stage2d` | SVG renderer: no WebGL2, a lost context, an error, or `?renderer=2d` |
| `src/ui` | Header, lever, readouts, dock, drawer |
| `src/testing` | Read-only `window.__OLYMPICS_TEST_API__` |

## Links

Everything is a query string on `/`: `mode`, `game` (a Games ID or `usa`; leave it out for all hosts), `season`,
`anomalies`, `metric`, `unit`, `base`, `pos`, `renderer`. Bad values fall back on their own; unknown ones are kept.

## Keys

Left and Right set GUEST or HOST, Space flips, 1 to 4 change view, L opens luck, Escape closes.

## What the numbers mean

- "Before" is the host's previous Games. When it did not compete there, the last Games it did compete in is used and marked.
- "Could it be luck?" flips each host's before and after at random 10,000 times. A result no shuffle reached is
  written as "0 of 10,000", never as p = 0. Six Winter bronze slices could be luck, and the app says so.
- Judged and timed medals are only split where the data has a split; otherwise the season average is shown with the reason.
