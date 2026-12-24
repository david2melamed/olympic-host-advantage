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
