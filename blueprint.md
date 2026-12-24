# Olympic Host Advantage: build blueprint

Prepared Dec 24, 2026 by Systems Engineer for Chief Engineer. Nothing is built yet.

**Question on screen:** Is there an advantage to hosting the Olympics? Will you get more gold medals?
**Default answer, computed from our data:** Yes. 46 of 53 hosts won more gold at home.

Inputs: `olympic_hosts.json`, `stats_summary.json`, `ideation_5_passes.md` (this folder), and `report.md`, `olympics_tt.csv` (`/workspace/olympics-host/`).
Numbers marked **[proto]** come from a throwaway prototype run on those files. Backend must reproduce them.

## 0. What the data really contains

| Fact | Consequence |
|---|---|
| 55 Games: 30 Summer (1896–2024), 25 Winter (1924–2026). 25 distinct NOCs. One host country per Games; no co-hosts. | IDs are `{year}-{season}`, all unique. The season is required: 1924, 1980 and 1984 each have two Games. |
| No previous Games: `1896-summer` **and** `1924-winter` | "vs before" has **53** hosts, not 55. |
| No next Games yet: `2024-summer`, `2026-winter` | "vs before and after" has **51** hosts. |
| Host absent at t−1: USA 1984. Absent at t+1: France 1900, Germany 1936 Summer and Winter, Canada 1976, USSR 1980. | Their medals are stored as 0. Draw "Didn't compete", never a zero stack. |
| Real zeros with a null NOC code: Greece 1900, Japan Winter 1968 and 1976, Yugoslavia Winter 1980 | A null code does not mean absent. Test `competed`. |
| 0 golds before and at home: `1976-summer`, `1984-winter` | The zero state must look deliberate. |
| 7 hosts did not gain gold: ties in `1948-summer`, `1976-summer`, `1956-winter`, `1984-winter`; drops in `1952-summer`, `1928-winter`, `1988-winter` | The wall needs three outcomes: more, same, fewer. |
| Clean-mode exclusions are **Summer** 1904, 1980 and 1984 only | `1980-winter` and `1984-winter` stay in. For Winter, include and exclude are identical. |
| Gaps are not always 4 years: 1912→1920, 1936→1948, Winter 1992→1994 | Print the actual year. Do not write "4 years before". |
| `stats_summary.json` has **no permutation trials**. About 2.3 MB of it is `per_host` rows repeated across 9 subsets, 2 absence modes and 2 comparisons. | The app never loads it. Backend generates the 10,000 trials. |
| Neither JSON has delegation or sport-level data. `olympics_tt.csv` (athlete rows, 1896–2016) does. | Both are per-Games where the CSV allows, null otherwise. |

**Choices that prevent contradictions**

1. **One headline.** The memo says 46 of 53 (gold count vs before). The report says 36 of 40 (medal share vs neighbours, a stricter 1924+ sample). Both are valid. The app shows only counts computed from the active slice. "36 of 40" appears only in the details drawer, with its definition.
2. **Absence rule.** Averages and the Switch use the nearest Games attended (USA 1984 compares with 1976: 34 golds). The podium shows the literal neighbour, marked absent.
3. **Do not use "doubled their share"** for the memo's 4.8% → 8.2% figure. That is about 1.7×.
4. **China 2008 judged medals.** The report says 33. The athlete file gives **34** (gymnastics 18, diving 11, boxing 4, synchronised swimming 1), and its China total matches the official 100. Use 34; Chief Researcher should confirm.
5. **Timed-sport grouping.** The report's China series 12 → 17 → 27 covers only weightlifting, swimming and athletics. Our wider group gives 14 → 21. Never mix the two.

## 1. Product architecture and state machine

One viewport, one persistent stage, no page scroll. The modes are camera positions on the same set, not pages. A bottom dock switches modes; one large sentence at the top always gives the answer for the current view.

| Mode | What the user does | What it shows | Sentence pattern |
|---|---|---|---|
| `switch` | Flips a big lever, Away ↔ Home | Medals drop into one tray. Away = `baselineBefore`; Home = `home`. | "France: 10 golds away. 16 at home." |
| `podium` | Looks, or taps a step | Three podiums: literal `before`, `home`, `after` | "Up at home, then back down." (from data; variants for no fall and no after) |
| `luck` | Taps **Shuffle luck**, then **Try 10,000** | Each tap swaps real home/away labels and moves a marker. Then the full pile forms under a glass ceiling placed at the best shuffle, with the real result marked. | "Luck never got to 46." (from data) |
| `wall` | Taps any of 55 pairs | Before and home stacks per host; filters re-stack them | "46 of 53 hosts won more gold at home." |
| `judge` | Flips Away ↔ Home | Judges' arena vs stopwatch arena, plus team size | "The home boost is bigger where judges decide." |

**Rules**
- Tapping a wall tile loads that host into `switch` at Away.
- A filter never changes the selected game. If the game is outside the filter, keep it and show the `not-counted` chip.
- Any filter change resets luck to `idle`.
- Wall tiles outside the filter dim in place. All 55 stay mounted, so the wall never reflows.
- On the wall, each pair is scaled to its own taller stack, because 83 golds beside 2 would make most hosts invisible. The real numbers are printed on both stacks.
- In `share`, the tray becomes a 100-slot tube: filled slots = `Math.round(sharePct)`, label to 1 decimal.

**Luck results are not always "yes".** [proto] Of 96 slices, 74 are `not-luck`, 16 `probably-not-luck` and 6 `could-be-luck`. All six are Winter bronze. The pile must be able to reach or pass the real marker, and the copy comes from `verdict`:

| Verdict | Rule | Copy |
|---|---|---|
| `not-luck` | p < 0.01 | "Almost certainly not luck." |
| `probably-not-luck` | p < 0.05 | "Probably not luck." |
| `could-be-luck` | otherwise | "This one could be luck." |

If `atLeastAsExtreme` is 0, say "0 of 10,000 shuffles did this well". Never show "p = 0" or "impossible".

### `src/state/machine.ts` (compiles under TypeScript 6.0 strict)

```ts
import type { AnomalyMode, Baseline, GameId, Medal, SeasonFilter, Unit } from "../types/olympics";

export type Mode = "switch" | "podium" | "luck" | "wall" | "judge";
export type SwitchPosition = "away" | "home";
export type MetricKind = Medal;
export type SelectedGameId = GameId;
export type CameraRigPreset = "instrument" | "podium" | "ceiling" | "wall" | "arena";
export type RendererPref = "auto" | "webgl" | "2d";
export type LuckState =
  | { phase: "idle" }
  | { phase: "sample"; sampleIndex: number; taps: number } // one real shuffle on show
  | { phase: "revealed"; taps: number };                   // all 10,000 plus the ceiling

export interface AppState {
  mode: Mode;
  gameId: SelectedGameId;
  season: SeasonFilter;
  anomalies: AnomalyMode;
  metric: MetricKind;
  unit: Unit;
  baseline: Baseline;
  switchPos: SwitchPosition;
  luck: LuckState;
  rendererPref: RendererPref;
  detailsOpen: boolean;
  muted: boolean;
}

export type Action =
  | { type: "SET_MODE"; mode: Mode }
  | { type: "SELECT_GAME"; gameId: GameId }
  | { type: "OPEN_FROM_WALL"; gameId: GameId }
  | { type: "SET_SEASON"; season: SeasonFilter }
  | { type: "SET_ANOMALIES"; anomalies: AnomalyMode }
  | { type: "SET_METRIC"; metric: MetricKind }
  | { type: "SET_UNIT"; unit: Unit }
  | { type: "SET_BASELINE"; baseline: Baseline }
  | { type: "FLIP_SWITCH"; to?: SwitchPosition }
  | { type: "SHUFFLE_ONCE" }
  | { type: "REVEAL_ALL" }
  | { type: "RESET_LUCK" }
  | { type: "TOGGLE_DETAILS" }
  | { type: "TOGGLE_MUTED" }
  | { type: "HYDRATE_FROM_URL"; patch: Partial<AppState> };

export const DEFAULT_STATE: AppState = {
  mode: "switch", gameId: "2024-summer", season: "all", anomalies: "include",
  metric: "gold", unit: "count", baseline: "prev", switchPos: "away",
  luck: { phase: "idle" }, rendererPref: "auto", detailsOpen: false, muted: true,
};

export const CAMERA: Record<Mode, CameraRigPreset> = {
  switch: "instrument", podium: "podium", luck: "ceiling", wall: "wall", judge: "arena",
};

export const SAMPLE_COUNT = 64;
const IDLE: LuckState = { phase: "idle" };

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case "SET_MODE": return { ...s, mode: a.mode, detailsOpen: false };
    case "SELECT_GAME": return { ...s, gameId: a.gameId, switchPos: "away" };
    case "OPEN_FROM_WALL": return { ...s, gameId: a.gameId, mode: "switch", switchPos: "away" };
    case "SET_SEASON": return { ...s, season: a.season, luck: IDLE };
    case "SET_ANOMALIES": return { ...s, anomalies: a.anomalies, luck: IDLE };
    case "SET_METRIC": return { ...s, metric: a.metric, luck: IDLE };
    case "SET_UNIT": return { ...s, unit: a.unit, luck: IDLE };
    case "SET_BASELINE": return { ...s, baseline: a.baseline, luck: IDLE };
    case "FLIP_SWITCH": return { ...s, switchPos: a.to ?? (s.switchPos === "away" ? "home" : "away") };
    case "SHUFFLE_ONCE": {
      const taps = s.luck.phase === "idle" ? 0 : s.luck.taps;
      return { ...s, luck: { phase: "sample", sampleIndex: taps % SAMPLE_COUNT, taps: taps + 1 } };
    }
    case "REVEAL_ALL":
      return { ...s, luck: { phase: "revealed", taps: s.luck.phase === "idle" ? 0 : s.luck.taps } };
    case "RESET_LUCK": return { ...s, luck: IDLE };
    case "TOGGLE_DETAILS": return { ...s, detailsOpen: !s.detailsOpen };
    case "TOGGLE_MUTED": return { ...s, muted: !s.muted };
    case "HYDRATE_FROM_URL": return { ...s, ...a.patch, luck: IDLE };
  }
}
```

The reducer is pure. Physics progress, frame timing and the *actual* renderer are runtime facts held in refs and the test API, not in `AppState`.

**Selectors** (`src/state/selectors.ts`, memoized on the fields listed)

| Selector | Depends on | Returns |
|---|---|---|
| `selectGame` | gameId | `Game` |
| `selectSliceKey`, `selectSlice` | season, anomalies, baseline, metric, unit | `SliceKey`, `LuckSlice` |
| `selectSwitchView` | gameId, metric, unit, switchPos | `{ away, home, shown, awayYear, substituted }`; `away` is null for first Games |
| `selectPodiumView` | gameId, metric, unit | 3 steps: `value \| "absent" \| "none-before" \| "not-yet"` |
| `selectWall` | filters, metric, unit, baseline | 55 tiles: `more \| same \| fewer \| no-baseline`, plus `counted` |
| `selectSample` | slice key, sampleIndex | wins recomputed from `luck.samples` |
| `selectJudgeView` | gameId, switchPos | `{ kind: "game" }`, or `{ kind: "average", reason }` when a split is missing |
| `selectSentence` | all of the above | the one headline string |

For `more`, `same` and `fewer`, compare with an epsilon of 1e-9. Shares and neighbour averages are floats.

### URL contract: query string only, always at `/`

Example: `/?mode=podium&game=2008-summer&anomalies=exclude`

| Param | Values (default first) | History |
|---|---|---|
| `mode` | `switch` `podium` `luck` `wall` `judge` | push |
| `game` | `2024-summer`, or any of the 55 IDs | push |
| `season` | `all` `summer` `winter` | replace |
| `anomalies` | `include` `exclude` | replace |
| `metric` | `gold` `silver` `bronze` `total` | replace |
| `unit` | `count` `share` | replace |
| `base` | `prev` `surrounding` | replace |
| `pos` | `away` `home` | replace |
| `renderer` | `auto` `webgl` `2d` | replace |

- Defaults are left out, so the clean URL is `/`. Explicit defaults are accepted on read and removed on the first write.
- Each invalid value falls back on its own; valid neighbours survive. No error screen. The URL is corrected with `replaceState`.
- `popstate` dispatches `HYDRATE_FROM_URL` and writes nothing back. `OPEN_FROM_WALL` makes one history entry, not two.
- Luck progress, drawer and mute are not in the URL.
- No router package, no links to `/anything`. Vite `base: "./"`. Fetch `import.meta.env.BASE_URL + "data/olympics.json"`.

```ts
// src/state/url.ts
import type { GameId } from "../types/olympics";
import { DEFAULT_STATE, type AppState } from "./machine";

const ENUMS = {
  mode: ["switch", "podium", "luck", "wall", "judge"],
  season: ["all", "summer", "winter"],
  anomalies: ["include", "exclude"],
  metric: ["gold", "silver", "bronze", "total"],
  unit: ["count", "share"],
  base: ["prev", "surrounding"],
  pos: ["away", "home"],
  renderer: ["auto", "webgl", "2d"],
} as const;
type Param = keyof typeof ENUMS;
const FIELD = {
  mode: "mode", season: "season", anomalies: "anomalies", metric: "metric",
  unit: "unit", base: "baseline", pos: "switchPos", renderer: "rendererPref",
} as const satisfies Record<Param, keyof AppState>;
const PARAMS = Object.keys(ENUMS) as Param[];

/** Never throws. Each missing or invalid value falls back to its own default. */
export function parseUrl(search: string, ids: ReadonlySet<string>): Partial<AppState> {
  const q = new URLSearchParams(search);
  const out: Record<string, unknown> = {};
  for (const p of PARAMS) {
    const v = q.get(p);
    out[FIELD[p]] = v !== null && (ENUMS[p] as readonly string[]).includes(v) ? v : DEFAULT_STATE[FIELD[p]];
  }
  const g = q.get("game");
  out.gameId = g !== null && ids.has(g) ? (g as GameId) : DEFAULT_STATE.gameId;
  return out as Partial<AppState>;
}

/** Omits defaults and keeps unknown parameters such as utm_*. */
export function toSearch(s: AppState, current: string): string {
  const q = new URLSearchParams(current);
  for (const p of PARAMS) {
    const v = String(s[FIELD[p]]);
    if (v === DEFAULT_STATE[FIELD[p]]) q.delete(p); else q.set(p, v);
  }
  if (s.gameId === DEFAULT_STATE.gameId) q.delete("game"); else q.set("game", s.gameId);
  const str = q.toString();
  return str ? "?" + str : "";
}
```

## 2. Data contract

### `src/types/olympics.ts` (compiles under TypeScript 6.0 strict)

```ts
export type Season = "summer" | "winter";
export type SeasonFilter = "all" | Season;
export type AnomalyMode = "include" | "exclude";
/** prev = home vs last Games attended; surrounding = home vs mean of last and next attended. */
export type Baseline = "prev" | "surrounding";
export type Medal = "gold" | "silver" | "bronze" | "total";
export type Unit = "count" | "share";
export type GameId = `${number}-${Season}`;
export type SliceKey = `${SeasonFilter}|${AnomalyMode}|${Baseline}|${Medal}|${Unit}`;

export interface MedalCounts { gold: number; silver: number; bronze: number; total: number }

/** Host and all-nation medals in one sport group. Share = host / awarded. */
export interface GroupMedals { host: number; awarded: number }
export interface SportSplit { judged: GroupMedals; timed: GroupMedals; other: GroupMedals }

export interface Delegation {
  athletes: number;      // distinct athletes entered by the host country
  allAthletes: number;   // distinct athletes entered by every country
}

/** The host country's result at ONE Games. */
export interface Snapshot {
  year: number;
  competed: boolean;             // false = absent; medals are 0 but MUST NOT be drawn as a zero stack
  absenceReason: string | null;  // non-null iff competed === false
  nocInTable: string | null;     // null = absent, or competed and won nothing; "OAR" for Russia 2018
  medals: MedalCounts;
  awarded: MedalCounts;          // all medals awarded at that Games
  sharePct: MedalCounts;         // 0-100, 3 dp
  delegation: Delegation | null; // null when absent or after 2016
  sportSplit: SportSplit | null; // null when absent, after 2016, or not reconciled to the medal table
}

export type AnomalyCode =
  | "excluded" | "boycott" | "absent-before" | "absent-after" | "first-games" | "latest-games"
  | "long-gap" | "tiny-baseline" | "early-era" | "neutral-team" | "pandemic" | "nazi-era";
export interface Anomaly { code: AnomalyCode; label: string; detail: string }

export interface Game {
  id: GameId;
  index: number;                 // 0-54; the position in LuckBlock.samples strings
  year: number;
  season: Season;
  city: string;
  country: string;
  noc: string;
  iso2: string | null;           // null for URS and YUG; FRG maps to DE
  flagKey: string;               // self-hosted flag asset, keyed by NOC
  before: Snapshot | null;       // literal t-1; null: 1896-summer, 1924-winter
  home: Snapshot;                // t0
  after: Snapshot | null;        // literal t+1; null: 2024-summer, 2026-winter
  baselineBefore: Snapshot | null; // before, or the nearest earlier Games attended
  baselineAfter: Snapshot | null;  // after, or the nearest later Games attended
  excludedWhenClean: boolean;    // true ONLY for 1904-, 1980- and 1984-summer
  anomalies: Anomaly[];
}

export type Verdict = "not-luck" | "probably-not-luck" | "could-be-luck";
export interface Histogram { start: number; step: number; counts: number[] } // counts sum to trials
export interface Percentiles { p2_5: number; p50: number; p97_5: number; p99_9: number }
export interface TestStat {
  observed: number;
  atLeastAsExtreme: number;      // b = trials with stat >= observed
  p: number;                     // one-sided (b + 1) / (trials + 1); never 0
  maxTrial: number;
  hist: Histogram;
  percentiles: Percentiles;
}
export interface LuckSlice {
  n: number; more: number; same: number; fewer: number;
  baselineMean: number; homeMean: number;
  wins: TestStat;                // how many hosts did better "at home": drives the glass ceiling
  lift: TestStat;                // mean home minus baseline: details drawer only
  verdict: Verdict;              // from wins.p: <0.01, <0.05, else
}
export interface LuckBlock {
  trials: 10000;
  seed: 20261224;
  slices: Record<SliceKey, LuckSlice>; // exactly 96
  /** First 64 real trials. prev[i][g] is 0|1 (1 = swapped); surrounding[i][g] is 0|1|2 (home|before|after is labelled "home"). */
  samples: { prev: string[]; surrounding: string[] };
}

export interface GroupBoost {
  hosts: number; up: number;
  medianSharePp: number;         // median change in share of that group's medals, percentage points
}
export interface JudgedTimedSummary { judged: GroupBoost; timed: GroupBoost; gameIds: GameId[] }
export interface DelegationSummary {
  hosts: number; biggerAtHome: number; medianRatio: number;
  medalsPer100Before: number; medalsPer100Home: number; // pooled
  gameIds: GameId[];
}
export interface Finding { id: string; claim: string; citation: string; url: string }

export interface OlympicsData {
  schemaVersion: 1;
  dataDate: string;              // copied from the input metadata, never Date.now()
  games: Game[];                 // exactly 55; summer then winter, each by year
  luck: LuckBlock;
  judgedVsTimed: Record<Season, JudgedTimedSummary>; // computed aggregates, hosts from 1964
  delegation: Record<Season, DelegationSummary>;
  findings: Finding[];           // published studies from report.md; quoted, never charted as our data
  sources: { label: string; url: string }[];
}
```

### Zod schema (`src/data/schema.ts`; build and tests only, never in the client bundle)

```ts
import { z } from "zod";
import type { OlympicsData } from "../types/olympics";

const n0 = z.number().int().nonnegative();
const pct = z.number().min(0).max(100);
const counts = z.object({ gold: n0, silver: n0, bronze: n0, total: n0 })
  .refine((m) => m.gold + m.silver + m.bronze === m.total, "total != g+s+b");
const group = z.object({ host: n0, awarded: n0 }).refine((g) => g.host <= g.awarded);
const snapshot = z.object({
  year: z.number().int(), competed: z.boolean(), absenceReason: z.string().nullable(),
  nocInTable: z.string().nullable(), medals: counts, awarded: counts,
  sharePct: z.object({ gold: pct, silver: pct, bronze: pct, total: pct }),
  delegation: z.object({ athletes: n0, allAthletes: n0 }).nullable(),
  sportSplit: z.object({ judged: group, timed: group, other: group }).nullable(),
}).refine((s) => s.competed === (s.absenceReason === null), "absence needs a reason")
  .refine((s) => s.competed || s.medals.total === 0, "absent hosts have no medals");
const gameId = z.custom<`${number}-${"summer" | "winter"}`>(
  (v) => typeof v === "string" && /^\d{4}-(summer|winter)$/.test(v));
export const gameSchema = z.object({
  id: gameId, index: n0.max(54), year: z.number().int(), season: z.enum(["summer", "winter"]),
  city: z.string(), country: z.string(), noc: z.string().length(3),
  iso2: z.string().length(2).nullable(), flagKey: z.string(),
  before: snapshot.nullable(), home: snapshot, after: snapshot.nullable(),
  baselineBefore: snapshot.nullable(), baselineAfter: snapshot.nullable(),
  excludedWhenClean: z.boolean(),
  anomalies: z.array(z.object({
    code: z.enum(["excluded", "boycott", "absent-before", "absent-after", "first-games", "latest-games",
      "long-gap", "tiny-baseline", "early-era", "neutral-team", "pandemic", "nazi-era"]),
    label: z.string().max(40), detail: z.string(),
  })),
});
// luckSchema, summarySchema and olympicsSchema follow the same field-for-field pattern.
// End the file with this line, so schema and interface cannot drift:
export type GameDriftCheck = z.infer<typeof gameSchema> extends OlympicsData["games"][number] ? true : never;
export const gameDriftCheck: GameDriftCheck = true;
```

### What is per-Games and what is not

| Data | Coverage [proto] | Otherwise |
|---|---|---|
| Medals and shares, t−1 / t0 / t+1 | All 55, from the medal tables | null only at the four ends of the timeline |
| Host delegation at home | 50 of 55, through 2016 | null: `2018-winter`, `2020-summer`, `2022-winter`, `2024-summer`, `2026-winter` |
| Judged / timed / other at home | 41 of 55 | null when after 2016 or when the sum does not equal the medal table |
| Split at both baseline and home, so the Judge view can compare | 38 hosts | show the season average and say why |
| Published studies (Balmer, Pettigrew & Reiche, Singleton) | Aggregate only | `findings[]`, text with citation |

The default game, Paris 2024, has **no** delegation or sport split. In `judge` it shows the Summer average and a "Try Beijing 2008" button. Do not hand-enter Paris or Italy splits from the report's prose; those lists are partial.

**Sport groups, one definition**
- **Judged:** gymnastics (all three), diving, synchronised swimming, boxing, figure skating, ski jumping, freestyle skiing and snowboarding.
- **Timed or measured:** athletics, swimming, weightlifting, rowing, canoeing, cycling, triathlon, alpine, cross-country, biathlon, bobsleigh, luge, skeleton, speed skating, short track. Freestyle or snowboard events whose name contains "Cross" or "Slalom" also go here.
- **Other:** everything else.
- Ski jumping is part distance, part judges. It is "judged" here, following Balmer et al.

**Golden aggregates** [proto], hosts from 1964 with both splits (Moscow 1980 and LA 1984 included):

| | Hosts | Judged: median change in share | Timed: median change in share |
|---|---|---|---|
| Summer | 13 | **+1.7 pp** (up in 12) | +1.1 pp (up in 10) |
| Winter | 12 | **+7.2 pp** (up in 8) | +0.9 pp (up in 7) |

- **Always compare shares here.** By raw count, timed sports gain *more* medals (Summer +8.2 vs +5.2), because far more timed medals exist. A count chart would show the opposite of the finding.
- The report's figures (Summer +0.9 vs +0.3, Winter +6.9 vs +1.4) use a different grouping. Same direction. Show ours; do not mix them.
- The claim is "bigger where judges decide". It is not "only where judges decide" and not proof of biased judging.
- China 2004 → 2008: judged 14 of 128 → 34 of 128; timed 14 of 428 → 21 of 440. China 2012 does not reconcile (88 vs 92), so its After is null.

**Team size** [proto], hosts from 1964 to 2016:

| | Hosts | Bigger team at home | Median size | Medals per 100 athletes, before → home |
|---|---|---|---|---|
| Summer | 14 | 14 | 1.79× | 14.7 → 13.4 |
| Winter | 14 | 13 | 1.62× | 10.1 → 11.0 |

Kid copy: "Hosts bring a much bigger team. Medals per athlete barely change." This agrees with Pettigrew & Reiche. It is an association, not a cause.

### Build pipeline

```
data-src/olympic_hosts.json      copied unchanged
olympics_tt.csv (36 MB, not committed)
  └─ scripts/extract_athletes.py ─> data-src/athlete_aggregates.json (committed, small)
both ─> scripts/build_data.py ─> public/data/olympics.json (committed)
                               └> scripts/check-data.ts (Zod + invariants)
```

- `npm run data` = build then check; needs Python 3 and numpy. `npm run check:data` needs Node only, so CI needs no Python.
- **Extraction:** drop 1906 and Art Competitions. Athletes = distinct IDs per NOC per Games. Count a team medal once per team; count an individual medal once per athlete, so ties and double bronzes survive.
- **Reconciliation gate:** publish a `sportSplit` only if judged + timed + other equals that Games' medal-table total. Never scale or patch to fit.
- **Determinism:** two runs give byte-identical output. Minified JSON, sorted keys, no timestamps.
- **Anomalies:** map the raw flag strings to codes by hand in the script. 18 Games have flags [proto]. Labels are at most 40 characters.

**Permutation test: exact recipe**

```python
rng    = np.random.Generator(np.random.PCG64(20261224))
flip   = rng.integers(0, 2, (10000, 55))   # draw first
pick   = rng.integers(0, 3, (10000, 55))   # draw second
# columns = games[].index; every slice selects columns from these same two matrices
# prev:        d = home - baselineBefore;  trial = d * (1 - 2*flip)
# surrounding: x = [home, before, after];  h = x[pick];  trial = h - (sum(x) - h)/2
# wins = count(trial > 1e-9) per row;      lift = mean(trial) per row
# b = count(stat >= observed - 1e-9);      p = (b + 1) / 10001
```

- Null hypothesis: the "home" label is interchangeable among one country's own Games. Medals never move between countries. One-sided, as in "did luck do at least this well?"
- `wins` histogram: step 1. `lift` histogram: 41 equal bins covering every trial and ±observed.
- `samples` are rows 0–63 of the same matrices, so each tap shows a genuine trial.
- Slices overlap and are not corrected for multiple comparisons. The details drawer says so. The default gold slice is the main test; the rest are exploration.

**Golden values** (count, include) [proto]

| Slice | n | more / same / fewer | mean before → home | shuffles ≥ real | best shuffle |
|---|---|---|---|---|---|
| all, prev, gold | 53 | 46 / 4 / 3 | 7.30 → 16.51 | 0 | 38 |
| all, prev, gold, **exclude** | 50 | 43 / 4 / 3 | 5.68 → 12.64 | 0 | 35 |
| all, surrounding, gold | 51 | 45 / 2 / 4 | 7.35 → 16.65 | 0 | 36 |
| summer, prev, gold | 29 | 26 / 2 / 1 | 11.34 → 26.00 | 0 | 24 |
| winter, prev, gold | 24 | 20 / 2 / 2 | 2.42 → 5.04 | 1 | 20 |
| all, prev, total | 53 | 48 / 0 / 5 | 21.60 → 43.43 | 0 | 42 |
| winter, prev, bronze | 24 | 12 / 8 / 4 | 2.63 → 3.71 | 394 | 15 |
| winter, surrounding, bronze | 23 | 11 / 4 / 8 | 2.39 → 3.26 | 2,933 | 17 |

First 8 sample taps on the default slice give 23, 28, 25, 27, 19, 24, 25, 28 wins.

**Invariants in `check-data.ts`**
1. 55 unique IDs, 30 + 25; `games[i].index === i`.
2. Null `before`, null `after`, absences and exclusions are exactly the sets in section 0.
3. Every share equals medals ÷ awarded within 0.001. Every split sums to its medal total.
4. A baseline differs from the literal neighbour only where that neighbour was absent.
5. Exactly 96 slices. `more + same + fewer === n`. Every histogram sums to 10,000.
6. `b`, `p` and `verdict` agree. Slice counts recomputed in TypeScript from `games` match, and so do `stats_summary.json`'s `attend` counts for the six matching subsets.
7. 64 + 64 sample strings of length 55, alphabets `01` and `012`. The golden values above match.
8. Size: at most **300 KB raw and 60 KB gzipped**. The prototype was 175 KB raw, 27 KB gzipped, against the 150 KB ceiling requested.

## 3. Performance, physics and fallback

### Physics: scripted drops, no physics engine

Each medal already knows its final slot, so the settled scene always equals the data. Medals fall, bounce and stop; they do not collide with each other. This avoids a WASM engine and random pile-ups.

- One `InstancedMesh` for medals, capacity **384**. The worst case is 343 (USA 1904 podium, total medals). Set `count`; never remount.
- State in typed arrays (`y`, `vy`, `spin`, `delay`, `slot`, `asleep`). Matrices are written in one `useFrame`. No React state per frame, no allocation in the loop.
- Fixed step 1/120 s, at most 4 substeps per frame, leftover time dropped. Gravity 18 units/s², restitution 0.28, sleep when |vy| < 0.05 at the slot. Designer may tune these in `tokens.ts`.
- Stagger shrinks with count, so every drop settles within **1.8 s**. Slots are columns of 10, so a child can count them.
- A new flip mid-drop retargets the live medals. No queue.
- `frameloop="demand"`; call `invalidate()` only while something is awake. At rest there are no new frames.
- Wall: one scaled instance per stack (110 total), not one per coin (1,272 golds; 3,497 medals).
- Luck pile: one instance per histogram bar, revealed by scaling. Do not simulate 10,000 bodies.

### Budgets

| Item | Limit |
|---|---|
| DPR | `[1, 2]`; steps down to 1 if the average frame exceeds 20 ms for 1 s |
| Draw calls / triangles | 60 / 120,000 in any mode (medal at most 200 triangles) |
| Shadows | one light, 1024 map; blob shadow at DPR 1 |
| JavaScript, gzipped | shell + 2D at most 130 KB; lazy 3D chunk at most 330 KB |
| Models, textures, audio | 600 KB total, self-hosted; audio loads after the first unmute |
| Frame rate | median 60 fps and p95 at most 20 ms on a real laptop and a real mid-range phone |

CI renders in software, so it checks draw calls, triangles and idle frames but **not** fps. The fps check is a manual release step on real devices.

### Reduced motion (`prefers-reduced-motion: reduce`, observed live)
Medals appear settled on the next frame. The camera cuts. No shake, particles or idle sway. The luck pile appears complete. Every number and control stays.

### 2D fallback
- `Stage` picks the renderer: `?renderer=2d` → 2D; `?renderer=webgl` → try 3D, skipping the slow-device check; `auto` → 3D if a WebGL2 context can be created and is not a major-performance-caveat context, else 2D.
- 3D import or render error → error boundary → 2D.
- `webglcontextlost`: call `preventDefault()` and show the 2D stage at once. If `webglcontextrestored` fires within 2 s, return to 3D once. Otherwise, or on a second loss, stay in 2D for the session.
- The 2D stage is crisp SVG covering all five modes with the same selectors, sentence and test IDs. It never downloads the 3D chunk.
- `AppState` survives every renderer change. A blank canvas is a release blocker.

### Layout and accessibility
- `100dvh`, no page scroll at 1440×900 or 390×844. Phone wall: 5 columns × 11 rows. Touch targets at least 44 px.
- All text and controls are DOM on top of the stage; the canvas is `aria-hidden`. Lever = `role="switch"`; wall tiles = buttons with full labels; the sentence is `aria-live="polite"`.
- Outcome is never shown by colour alone. The details drawer may scroll inside itself.

## 4. Repo, ownership and tickets

**Versions** (npm, checked Dec 24, 2026): react and react-dom `~19.3.1`, three `0.188.0`, @react-three/fiber `9.8.2`, @react-three/drei `10.7.9`, vite `8.4.6`, tailwindcss `4.3.5`, zod `4.6.7`, vitest `5.1.2`, @playwright/test `1.66.1`, eslint `10.17.0`, typescript-eslint `8.77.0`, serve `14.2.8`.

**Pin TypeScript to `6.0.3`.** npm's latest is 7.1.2, but typescript-eslint 8.77.0 requires `<6.1.0`. Keep React below 19.4, because fiber 9.8.2 requires that.

```
public/data/olympics.json   public/flags/   public/audio/
data-src/                   olympic_hosts.json, athlete_aggregates.json
scripts/                    extract_athletes.py, build_data.py, check-data.ts, check-budget.ts
src/
  main.tsx  App.tsx
  types/olympics.ts
  data/       schema.ts  load.ts
  state/      machine.ts  selectors.ts  url.ts  store.tsx
  copy/       sentences.ts            all user-facing strings
  design/     tokens.ts  materials.ts
  stage/      Stage.tsx  capability.ts  slots.ts   (shared by 2D and 3D)
  stage3d/    Canvas3D.tsx  CameraRig.tsx  MedalPool.tsx  physics.ts  modes/*.tsx
  stage2d/    Stage2D.tsx  modes/*.tsx
  ui/         Sentence, ModeDock, Lever, Filters, GamePicker, LuckControls, DetailsDrawer
  testing/    testApi.ts
tests/unit/   tests/e2e/   playwright.config.ts
```

| Owner | Owns |
|---|---|
| Backend Engineer | `data-src/`, `scripts/*.py`, `check-data.ts`, `schema.ts`, `olympics.json` |
| Designer | `design/`, flags, audio, medal look and lighting, type, phone layout |
| Frontend Engineer | `state/`, `stage*/`, `ui/`, `copy/`, `testApi.ts` |
| Harnes Engineer | `tests/e2e/`, Playwright config, `check-budget.ts`, CI, the `verify` script |

`src/types/olympics.ts` is frozen after FE-0. A change needs Backend, Frontend and Harnes to agree, plus a `schemaVersion` bump.

**Paste into every ticket:** "Stay strictly on the task at hand, run your verification loop until green, and stop once checks pass. After 2 failed fixes for the same problem, stop and escalate to Chief Engineer with the failing output."

| Ticket | Needs | Done when | Check |
|---|---|---|---|
| **FE-0** Scaffold, pinned versions, contract types, stub `verify` | – | Empty app builds; types match this file | `npm run typecheck && npm run lint && npm run build` |
| **BE-1** Athlete extraction | FE-0 | GB is 304 athletes in 2008 and 530 in 2012; China 2008 is 34 judged; 41 home splits | `npm run check:data` |
| **BE-2** Build `olympics.json` | BE-1 | All 8 invariants; two builds identical | `npm run data && npm run check:data` |
| **DS-1** Tokens, medal look, five desktop and phone frames | FE-0 | Every mode, plus zero, absent, not-yet and could-be-luck states; David approves | Chief Engineer review |
| **FE-1** State, URL, selectors, copy | FE-0 | Every action and param tested; sentences for all 96 slices | `npm run test` |
| **FE-2** 2D stage and all controls | FE-1, BE-2 | Five modes complete at `?renderer=2d` | `npm run test:e2e -- --project=renderer-2d` |
| **FE-3** 3D stage, medal pool, Switch and Podium | FE-1, BE-2, DS-1 | Settled count equals data for all 55 games; idle at rest | `npm run test:e2e` |
| **FE-4** 3D Luck, Wall and Judge | FE-3 | Matches 2D values in every mode | `npm run test:e2e` |
| **QA-1** Harness, static server, CI | FE-0 | Runs against fixtures; fails on a seeded wrong number | `npm run verify` |
| **QA-2** Full matrix and device pass | FE-2, FE-4 | `verify` green; real-device fps recorded | `npm run verify` |

**Order:** FE-0 → (BE-1 → BE-2), DS-1, FE-1 and QA-1 in parallel → FE-2 and FE-3 in parallel → FE-4 → QA-2. 2D ships first in the harness, so a complete app exists before 3D polish. Give the larger coding tickets (FE-2, FE-3, FE-4) to Claude Code (`/home/box/.local/bin/claude`), one per run.

## 5. Verification contract

### Test IDs

Both renderers expose the same IDs. The 3D view gets them from the DOM layer, not from canvas pixels.

| `data-testid` | Attributes |
|---|---|
| `app-root` | `data-state="loading\|ready\|error"` `data-mode` `data-game` `data-season` `data-anomalies` `data-metric` `data-unit` `data-baseline` |
| `stage` | `data-renderer="webgl\|2d"` `data-state="moving\|settled"` `data-camera` `data-reduced-motion="true\|false"` |
| `stage-canvas` / `stage-2d` | present only for the active renderer |
| `renderer-notice` | `data-reason="unsupported\|context-lost\|error"` |
| `sentence` | `data-verdict` in luck mode |
| `mode-{switch,podium,luck,wall,judge}` | `data-state="active\|inactive"` |
| `filter-season-{all,summer,winter}` | `data-state="on\|off"` |
| `filter-anomalies` | `data-state="include\|exclude"` |
| `metric-{gold,silver,bronze,total}`, `unit-{count,share}`, `baseline-{prev,surrounding}` | `data-state="on\|off"` |
| `game-picker`, `game-option-{gameId}` | `data-state="selected\|idle"` |
| `not-counted` | present when the selected game is outside the active slice |
| `switch-lever` | `data-state="away\|home"` |
| `switch-value-{away,home}` | `data-value` (empty if none) `data-year` `data-substituted="true\|false"` |
| `podium-{before,home,after}` | `data-state="value\|absent\|none-before\|not-yet"` `data-value` `data-year` |
| `luck-shuffle`, `luck-reveal`, `luck-reset` | native `disabled` |
| `luck-panel` | `data-state="idle\|sample\|revealed"` `data-slice` |
| `luck-sample` | `data-index` `data-wins` |
| `luck-ceiling` | `data-max-trial` `data-observed` `data-at-least` `data-verdict` |
| `wall-grid` | `data-counted` `data-more` `data-same` `data-fewer` |
| `wall-tile-{gameId}` | `data-outcome="more\|same\|fewer\|no-baseline"` `data-counted="true\|false"` `data-before` `data-home` |
| `judge-view` | `data-kind="game\|average"` `data-reason` |
| `judge-{judged,timed}` | `data-away-share` `data-home-share` (average view: `data-median-pp`) |
| `judge-try-example` | present in the average view |
| `delegation` | `data-state="value\|missing"` `data-before` `data-home` |
| `anomaly-sticker` | `data-code` |
| `details-toggle`, `details-drawer`, `mute-toggle` | `data-state` |

### Read-only test API

```ts
export interface OlympicsTestApi {
  readonly version: 1;
  getState(): Readonly<AppState>;              // a frozen copy
  getRenderer(): "webgl" | "2d";
  getMedals(): { target: number; settled: number; awake: number };
  isSettled(): boolean;                        // medals asleep, camera still, 2D transitions done
  whenSettled(timeoutMs?: number): Promise<void>; // rejects on timeout; default 5000
  getFrameStats(): { frames: number; meanMs: number; p95Ms: number; drawCalls: number; triangles: number };
}
declare global { interface Window { readonly __OLYMPICS_TEST_API__?: OlympicsTestApi } }
```

There are no setters: tests drive the real controls and URLs. In share mode, `target` counts filled slots. In 2D, `drawCalls` and `triangles` are 0.

### One gate

```json
{
  "typecheck": "tsc -b --noEmit",
  "lint": "eslint . --max-warnings 0",
  "test": "vitest run",
  "check:data": "tsx scripts/check-data.ts",
  "build": "vite build",
  "check:budget": "tsx scripts/check-budget.ts",
  "serve:static": "serve dist -l 4173 --no-clipboard",
  "test:e2e": "playwright test",
  "verify": "npm run typecheck && npm run lint && npm run test && npm run check:data && npm run build && npm run check:budget && npm run test:e2e"
}
```

Playwright's `webServer` runs `serve:static`. **Never add `-s` and never test on `vite preview`**: both can answer unknown paths with `index.html` and hide 404s. A guard test requires `/wall` to return 404.

| Project | Setup |
|---|---|
| `desktop` | 1440×900, `?renderer=webgl` on software GL |
| `phone` | 390×844, touch, `?renderer=webgl` |
| `reduced-motion` | 1440×900, `reducedMotion: "reduce"` |
| `renderer-2d` | both sizes, `?renderer=2d`; asserts the 3D chunk is never requested |

**Required end-to-end cases**
1. `/` loads with no console errors and no page scroll; flipping the lever settles 10 → 16 medals.
2. All 55 games: values in Switch and Podium equal the JSON (loop inside one page).
3. `1984-summer`: Switch shows 34 from 1976, marked substituted; podium before is `absent`.
4. `1896-summer` and `1924-winter` are `none-before`; `2024-summer` and `2026-winter` are `not-yet`; `1976-summer` and `1984-winter` show zero without looking broken.
5. Default wall is 46 / 4 / 3 of 53. Exclude gives 43 / 4 / 3 of 50, and `1984-winter` is still counted.
6. Luck: first tap shows 23 wins; reveal shows best shuffle 38 and real 46. Winter + bronze + surrounding says `could-be-luck`.
7. Judge: Paris 2024 gives the average view with a reason; Beijing 2008 gives 34 of 128 judged at home.
8. Deep link, reload, Back and Forward for every mode; bad params correct themselves; unknown params survive.
9. Forced context loss (`WEBGL_lose_context`) switches to 2D with the same state.
10. At rest, `frames` does not grow over 1 s. Draw calls and triangles stay within budget.
11. axe finds no serious issue in any mode; every control works by keyboard.

**Definition of Done:** `npm run verify` exits 0 on a clean checkout, David approves the DS-1 frames, and the real-device fps numbers are recorded.

## 6. Open decisions

| # | Decision | Recommendation | Owner |
|---|---|---|---|
| 1 | Opening screen: Host Switch or Medal Wall (the memo's pick) | Host Switch, as briefed, with "46 of 53" visible on it | David |
| 2 | Opening game | Paris 2024: newest, clean 10 → 16. The cost is an empty After step and no sport split. Tokyo 2020 (12 → 27 → 20) fills all three steps. | David |
| 3 | Include 1904, 1980 and 1984 by default | Include, with the toggle visible. The answer stays yes either way. | David |
| 4 | China 2008 judged medals: 34 (athlete file) or 33 (report) | 34 | Chief Researcher |
| 5 | Athlete data ends in 2016 | Ship with honest gaps; add 2018–2026 later only from a complete source | Chief Engineer |

This draft has not yet been reviewed by Backend, Frontend, Designer, Harnes or Project Planner. Get their sign-off on sections 2 and 5 before FE-0 freezes the contract.
