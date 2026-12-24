#!/usr/bin/env python3
"""Build the production olympics.json for Olympic Host Advantage.

Contract: /workspace/olympic-host-advantage/blueprint.md section 2 (src/types/olympics.ts).

Inputs (read-only):
  ../olympic_hosts.json                  55 host records from Wikipedia/IOC medal tables
  /workspace/olympics-host/olympics_tt.csv   athlete-level rows 1896-2016 (TidyTuesday)
  /workspace/olympics-host/*.wiki        Wikipedia pages used only for cited findings

Outputs:
  olympics.json                 minified, sorted keys, deterministic
  athlete_aggregates.json       small committed-style intermediate of the athlete extraction

Usage:  python build_production_data.py [--out PATH]
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
from collections import defaultdict

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
HOSTS_PATH = os.path.join(HERE, "..", "olympic_hosts.json")
TT_PATH = "/workspace/olympics-host/olympics_tt.csv"
WIKI_DIR = "/workspace/olympics-host"

SEED = 20261224
TRIALS = 10000
EPS = 1e-9
MEDALS = ["gold", "silver", "bronze", "total"]
LAST_ATHLETE_YEAR = 2016

ISO2 = {
    "GRE": "GR", "FRA": "FR", "USA": "US", "GBR": "GB", "SWE": "SE", "BEL": "BE",
    "NED": "NL", "GER": "DE", "FIN": "FI", "AUS": "AU", "ITA": "IT", "JPN": "JP",
    "MEX": "MX", "FRG": "DE", "CAN": "CA", "URS": None, "KOR": "KR", "ESP": "ES",
    "BRA": "BR", "CHN": "CN", "SUI": "CH", "NOR": "NO", "AUT": "AT", "YUG": None,
    "RUS": "RU",
}

# ---------------------------------------------------------------- sport groups
JUDGED_SPORTS = {"Gymnastics", "Rhythmic Gymnastics", "Trampolining", "Diving",
                 "Synchronized Swimming", "Boxing", "Figure Skating", "Ski Jumping"}
TIMED_SPORTS = {"Athletics", "Swimming", "Weightlifting", "Rowing", "Canoeing", "Cycling",
                "Triathlon", "Alpine Skiing", "Cross Country Skiing", "Biathlon", "Bobsleigh",
                "Luge", "Skeleton", "Speed Skating", "Short Track Speed Skating"}


def sport_group(sport: str, event: str) -> str:
    if sport in ("Freestyle Skiing", "Snowboarding"):
        return "timed" if ("Cross" in event or "Slalom" in event) else "judged"
    if sport in JUDGED_SPORTS:
        return "judged"
    if sport in TIMED_SPORTS:
        return "timed"
    return "other"


# ---------------------------------------------------------------- athlete extraction
def extract_athletes() -> dict:
    """Per (season, year): delegation sizes, and medal counts by NOC and sport group.

    Rules (blueprint section 2): drop 1906 and Art Competitions; athletes = distinct IDs per
    NOC per Games; a team medal counts once per team, an individual medal once per athlete, so
    ties and double bronzes survive.  Implemented as unique (event, medal, NOC) which matches
    'once per team' and keeps double bronzes only when listed under different NOCs; the
    reconciliation gate below decides what is published.
    """
    rows_by_games: dict = defaultdict(list)
    athletes: dict = defaultdict(lambda: defaultdict(set))
    with open(TT_PATH, newline="", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            year = int(r["year"])
            if year == 1906 or r["sport"] == "Art Competitions":
                continue
            key = (r["season"], year)
            athletes[key][r["noc"]].add(r["id"])
            if r["medal"] in ("Gold", "Silver", "Bronze"):
                rows_by_games[key].append((r["event"], r["medal"], r["noc"], r["sport"]))
    out = {}
    for key, by_noc in athletes.items():
        seen = set()
        noc_groups: dict = defaultdict(lambda: {"judged": 0, "timed": 0, "other": 0})
        awarded = {"judged": 0, "timed": 0, "other": 0}
        noc_medals: dict = defaultdict(int)
        for event, medal, noc, sport in rows_by_games[key]:
            k = (event, medal, noc)
            if k in seen:
                continue
            seen.add(k)
            g = sport_group(sport, event)
            noc_groups[noc][g] += 1
            noc_medals[noc] += 1
            awarded[g] += 1
        all_ids = set().union(*by_noc.values())
        out[f"{key[1]}-{key[0].lower()}"] = {
            "athletes": {n: len(s) for n, s in sorted(by_noc.items())},
            "allAthletes": len(all_ids),
            "nocGroups": {n: dict(v) for n, v in sorted(noc_groups.items())},
            "nocMedals": dict(sorted(noc_medals.items())),
            "awardedGroups": awarded,
        }
    return out


# ---------------------------------------------------------------- snapshots
def medal_counts(g: int, s: int, b: int) -> dict:
    return {"gold": g, "silver": s, "bronze": b, "total": g + s + b}


def build_snapshot(season: str, noc: str, snap: dict | None, athletes: dict) -> dict | None:
    if snap is None:
        return None
    year = snap["year"]
    competed = bool(snap["competed"])
    medals = medal_counts(snap["gold"], snap["silver"], snap["bronze"])
    awarded = medal_counts(snap["games_total_gold_awarded"], snap["games_total_silver_awarded"],
                           snap["games_total_bronze_awarded"])
    share = {m: (round(100.0 * medals[m] / awarded[m], 3) if awarded[m] else 0.0) for m in MEDALS}
    delegation = None
    split = None
    if competed and year <= LAST_ATHLETE_YEAR:
        agg = athletes.get(f"{year}-{season}")
        if agg is not None:
            codes = [noc] + (["OAR", "ROC"] if noc == "RUS" else [])
            code = next((c for c in codes if c in agg["athletes"]), None)
            if code is not None:
                delegation = {"athletes": agg["athletes"][code], "allAthletes": agg["allAthletes"]}
                groups = agg["nocGroups"].get(code, {"judged": 0, "timed": 0, "other": 0})
                # reconciliation gate: publish only if the split sums to the medal-table total
                if sum(groups.values()) == medals["total"] and agg["nocMedals"].get(code, 0) == medals["total"]:
                    aw = agg["awardedGroups"]
                    split = {g: {"host": int(groups[g]), "awarded": int(aw[g])} for g in ("judged", "timed", "other")}
    return {
        "year": year,
        "competed": competed,
        "absenceReason": snap["absence_reason"] if not competed else None,
        "nocInTable": snap["noc_code_in_table"],
        "medals": medals,
        "awarded": awarded,
        "sharePct": share,
        "delegation": delegation,
        "sportSplit": split,
    }


# ---------------------------------------------------------------- anomalies
def A(code: str, label: str, detail: str) -> dict:
    assert len(label) <= 40, label
    return {"code": code, "label": label, "detail": detail}


def anomalies_for(h: dict, gid: str) -> list[dict]:
    s, y = h["season"].lower(), h["year"]
    out: list[dict] = []
    if gid == "1896-summer":
        out.append(A("first-games", "First modern Games", "The first modern Olympics. There were no earlier Summer Games to compare."))
    if gid == "1924-winter":
        out.append(A("first-games", "First Winter Games", "The first Winter Olympics. There were no earlier Winter Games to compare."))
    if gid == "1900-summer":
        out.append(A("early-era", "Early Games, loose rules", "Early Games with loosely defined events."))
    if gid == "1904-summer":
        out.append(A("excluded", "Odd Games: left out in clean mode", "Only about 12 nations took part and most athletes were American; most Europeans did not travel."))
        out.append(A("early-era", "Early-era outlier", "The USA won 248 medals, about 89% of all medals awarded."))
    if gid == "1908-summer":
        out.append(A("tiny-baseline", "Tiny 'before' result", "Great Britain sent only 1 athlete to 1904, so its before result is near zero."))
    if gid in ("1920-summer",):
        out.append(A("long-gap", "8-year gap", "The previous Games were in 1912 because 1916 was cancelled (World War I)."))
    if gid in ("1948-summer", "1948-winter"):
        out.append(A("long-gap", "12-year gap", "The previous Games were in 1936 because 1940 and 1944 were cancelled (World War II)."))
    if gid in ("1936-summer", "1936-winter"):
        out.append(A("nazi-era", "Nazi Germany hosted", "Nazi Germany was the host; Germany was excluded from the next Games in 1948."))
    if gid == "1976-summer":
        out.append(A("boycott", "0 golds at home", "Canada won 0 gold medals as host (0 gold, 5 silver, 6 bronze). 22 African nations boycotted."))
    if gid == "1980-summer":
        out.append(A("excluded", "Boycott Games: left out in clean mode", "A US-led boycott kept about 65 nations away, so the Soviet host faced weakened opposition."))
        out.append(A("boycott", "US-led boycott", "The USA led a boycott of the Moscow 1980 Games."))
    if gid == "1984-summer":
        out.append(A("excluded", "Boycott Games: left out in clean mode", "A Soviet-led boycott kept the USSR, East Germany and others away."))
        out.append(A("boycott", "Soviet-led boycott", "The USSR led a boycott of the Los Angeles 1984 Games."))
    if gid == "2014-winter":
        out.append(A("neutral-team", "Competed as OAR in 2018", "Russia's next appearance (2018) was as Olympic Athletes from Russia (OAR); OAR is counted as Russia."))
    if gid == "2020-summer":
        out.append(A("pandemic", "No crowds (COVID-19)", "Held in 2021, largely without spectators. Japan still went from 12 to 27 golds, so crowds are not the whole story."))
    if gid == "2022-winter":
        out.append(A("pandemic", "COVID-19 restrictions", "Held under COVID-19 restrictions, largely without spectators."))
    if gid == "2024-summer":
        out.append(A("latest-games", "Latest Summer Games", "France jumped from 10 to 16 golds and from 33 to 64 medals at home. No next Games yet (Los Angeles 2028)."))
    if gid == "2026-winter":
        out.append(A("latest-games", "Latest Winter Games", "Italy jumped from 2 to 10 golds and from 17 to 30 medals at home. No next Games yet (2030)."))
    for lab, snap, code in (("previous", h["t_minus_1"], "absent-before"), ("next", h["t_plus_1"], "absent-after")):
        if snap is not None and not snap["competed"]:
            out.append(A(code, "Didn't compete " + ("before" if code == "absent-before" else "after"),
                         f"The host did not compete at the {lab} Games ({snap['year']}): {snap['absence_reason']}. "
                         f"Comparisons use the nearest Games it did attend."))
    return out


# Landmark callouts that have no dedicated anomaly code in the contract are attached to the
# most relevant existing code only where honest; otherwise they are carried in findings[].
LANDMARK_NOTES = {
    "2008-summer": "China jumped from 32 to 48 golds and from 63 to 100 medals, and topped the gold table.",
    "2012-summer": "Great Britain went from 19 to 29 golds at home, and its total kept rising afterwards (67 in 2016).",
    "2010-winter": "Canada doubled its golds from 7 to 14 and finished first in golds, while its total barely moved (24 to 26).",
    "2004-summer": "Greece went from 4 to 6 golds at home, then fell to 0 golds and 3 medals in 2008.",
    "1988-winter": "Canada won 0 golds at home, down from 2 in 1984.",
}


# ---------------------------------------------------------------- luck
def slice_members(games: list[dict], season: str, anomaly: str, baseline: str) -> list[int]:
    idx = []
    for g in games:
        if season != "all" and g["season"] != season:
            continue
        if anomaly == "exclude" and g["excludedWhenClean"]:
            continue
        if g["baselineBefore"] is None:
            continue
        if baseline == "surrounding" and g["baselineAfter"] is None:
            continue
        idx.append(g["index"])
    return idx


def value(snap: dict, medal: str, unit: str) -> float:
    return float(snap["medals"][medal]) if unit == "count" else float(snap["sharePct"][medal])


def r6(x: float) -> float:
    return round(float(x), 6)


def make_hist_wins(trials: np.ndarray) -> dict:
    start = int(trials.min())
    top = int(trials.max())
    counts = np.bincount(trials - start, minlength=top - start + 1)
    return {"start": start, "step": 1, "counts": [int(c) for c in counts]}


def make_hist_lift(trials: np.ndarray, observed: float) -> dict:
    lo = float(min(trials.min(), -abs(observed), observed))
    hi = float(max(trials.max(), abs(observed), -observed))
    if hi <= lo:
        hi = lo + 1.0
    counts, edges = np.histogram(trials, bins=41, range=(lo, hi))
    return {"start": r6(edges[0]), "step": r6((hi - lo) / 41), "counts": [int(c) for c in counts]}


def pct(trials: np.ndarray) -> dict:
    q = np.percentile(trials, [2.5, 50, 97.5, 99.9])
    return {"p2_5": r6(q[0]), "p50": r6(q[1]), "p97_5": r6(q[2]), "p99_9": r6(q[3])}


def verdict(p: float) -> str:
    if p < 0.01:
        return "not-luck"
    if p < 0.05:
        return "probably-not-luck"
    return "could-be-luck"


def stat_block(trials: np.ndarray, observed: float, wins: bool) -> dict:
    b = int(np.count_nonzero(trials >= observed - EPS))
    return {
        "observed": int(observed) if wins else r6(observed),
        "atLeastAsExtreme": b,
        "p": r6((b + 1) / (TRIALS + 1)),
        "maxTrial": int(trials.max()) if wins else r6(trials.max()),
        "hist": make_hist_wins(trials.astype(int)) if wins else make_hist_lift(trials, observed),
        "percentiles": pct(trials),
    }


def build_luck(games: list[dict]) -> dict:
    rng = np.random.Generator(np.random.PCG64(SEED))
    flip = rng.integers(0, 2, (TRIALS, 55))
    pick = rng.integers(0, 3, (TRIALS, 55))
    slices = {}
    for season in ("all", "summer", "winter"):
        for anomaly in ("include", "exclude"):
            for baseline in ("prev", "surrounding"):
                members = slice_members(games, season, anomaly, baseline)
                for medal in MEDALS:
                    for unit in ("count", "share"):
                        cols = np.array(members, dtype=int)
                        home = np.array([value(games[i]["home"], medal, unit) for i in members])
                        before = np.array([value(games[i]["baselineBefore"], medal, unit) for i in members])
                        if baseline == "prev":
                            d = home - before
                            trial = d[None, :] * (1 - 2 * flip[:, cols])
                            diff = d
                            base = before
                        else:
                            after = np.array([value(games[i]["baselineAfter"], medal, unit) for i in members])
                            x = np.stack([home, before, after], axis=1)  # (n, 3)
                            p = pick[:, cols]  # (T, n)
                            h = np.take_along_axis(np.broadcast_to(x.T, (TRIALS,) + x.T.shape), p[:, None, :], axis=1)[:, 0, :]
                            trial = h - (x.sum(axis=1)[None, :] - h) / 2
                            base = (before + after) / 2
                            diff = home - base
                        wins_trials = np.count_nonzero(trial > EPS, axis=1)
                        lift_trials = trial.mean(axis=1)
                        obs_wins = int(np.count_nonzero(diff > EPS))
                        obs_lift = float(diff.mean())
                        wb = stat_block(wins_trials, obs_wins, True)
                        key = f"{season}|{anomaly}|{baseline}|{medal}|{unit}"
                        slices[key] = {
                            "n": len(members),
                            "more": int(np.count_nonzero(diff > EPS)),
                            "same": int(np.count_nonzero(np.abs(diff) <= EPS)),
                            "fewer": int(np.count_nonzero(diff < -EPS)),
                            "baselineMean": r6(base.mean()),
                            "homeMean": r6(home.mean()),
                            "wins": wb,
                            "lift": stat_block(lift_trials, obs_lift, False),
                            "verdict": verdict(wb["p"]),
                        }
    samples = {
        "prev": ["".join(str(int(v)) for v in row) for row in flip[:64]],
        "surrounding": ["".join(str(int(v)) for v in row) for row in pick[:64]],
    }
    return {"trials": TRIALS, "seed": SEED, "slices": slices, "samples": samples}


# ---------------------------------------------------------------- aggregates
def build_judged_vs_timed(games: list[dict]) -> dict:
    out = {}
    for season in ("summer", "winter"):
        ids, dj, dt = [], [], []
        for g in games:
            if g["season"] != season or g["year"] < 1964:
                continue
            bb, hm = g["baselineBefore"], g["home"]
            if bb is None or bb["sportSplit"] is None or hm["sportSplit"] is None:
                continue
            ids.append(g["id"])
            for grp, acc in (("judged", dj), ("timed", dt)):
                sb, sh = bb["sportSplit"][grp], hm["sportSplit"][grp]
                share_b = 100.0 * sb["host"] / sb["awarded"] if sb["awarded"] else 0.0
                share_h = 100.0 * sh["host"] / sh["awarded"] if sh["awarded"] else 0.0
                acc.append(share_h - share_b)
        out[season] = {
            "judged": {"hosts": len(ids), "up": int(sum(1 for v in dj if v > EPS)), "medianSharePp": r6(np.median(dj))},
            "timed": {"hosts": len(ids), "up": int(sum(1 for v in dt if v > EPS)), "medianSharePp": r6(np.median(dt))},
            "gameIds": ids,
        }
    return out


def build_delegation(games: list[dict]) -> dict:
    out = {}
    for season in ("summer", "winter"):
        ids, ratios = [], []
        mb = ab = mh = ah = 0
        bigger = 0
        for g in games:
            if g["season"] != season or not (1964 <= g["year"] <= LAST_ATHLETE_YEAR):
                continue
            bb, hm = g["baselineBefore"], g["home"]
            if bb is None or bb["delegation"] is None or hm["delegation"] is None:
                continue
            ids.append(g["id"])
            nb, nh = bb["delegation"]["athletes"], hm["delegation"]["athletes"]
            ratios.append(nh / nb)
            bigger += nh > nb
            mb += bb["medals"]["total"]; ab += nb
            mh += hm["medals"]["total"]; ah += nh
        out[season] = {
            "hosts": len(ids), "biggerAtHome": int(bigger), "medianRatio": r6(np.median(ratios)),
            "medalsPer100Before": r6(100.0 * mb / ab), "medalsPer100Home": r6(100.0 * mh / ah),
            "gameIds": ids,
        }
    return out


# ---------------------------------------------------------------- findings
def findings() -> list[dict]:
    W = "https://en.wikipedia.org/wiki/"
    return [
        {"id": "china-judged-2004-2008-2012",
         "claim": "China's medals in judged sports (gymnastics incl. trampoline and rhythmic, diving, boxing, synchronised swimming): 14 (2004) -> 34 (2008; 20 gold, 4 silver, 10 bronze) -> 27 (2012). The athlete file gives 34 for 2008, matching the official post-reallocation count; the report's 33 came from synchronised swimming's bronze being folded into swimming on a summary row.",
         "citation": "Chief Researcher / Chief Engineer verified official post-reallocation IOC figures; report.md section 2 (33 variant)",
         "url": W + "China_at_the_2008_Summer_Olympics"},
        {"id": "china-objective-2004-2008-2012",
         "claim": "China's medals in objective sports (weightlifting, swimming racing, athletics): 12 (2004) -> 16 (2008; 6 gold, 5 silver, 5 bronze) -> 27 (2012), peaking after hosting. Official post-reallocation figures; the athlete file shows weightlifting 9 in 2008 before 3 doping disqualifications. This narrow group differs from the wider 'timed' group in sportSplit (China 2008: 21).",
         "citation": "Chief Researcher / Chief Engineer verified official post-reallocation IOC figures; report.md section 2 (12 -> 17 -> 27, pre-reallocation)",
         "url": W + "China_at_the_2008_Summer_Olympics"},
        {"id": "italy-2026-judged-share",
         "claim": "Italy at Milano Cortina 2026: only 7 of its 30 medals came from judged sports (freestyle skiing 3, snowboarding 3, figure skating 1), by sport as listed on Wikipedia.",
         "citation": "report.md section 2; Wikipedia, Italy at the 2026 Winter Olympics, medals by sport",
         "url": W + "Italy_at_the_2026_Winter_Olympics"},
        {"id": "china-2022-judged-share",
         "claim": "China at Beijing 2022: 8 of its 15 medals came from judged sports (freestyle 5, snowboarding 2, figure skating 1).",
         "citation": "report.md section 2",
         "url": W + "China_at_the_2022_Winter_Olympics"},
        {"id": "japan-1998-ski-jumping",
         "claim": "Japan ski jumping medals: 1 (1994) -> 4 (Nagano 1998) -> 0 (2002); Japan's total went 5 -> 10 -> 2.",
         "citation": "report.md section 2; Wikipedia, Japan at the 1998 Winter Olympics",
         "url": W + "Japan_at_the_1998_Winter_Olympics"},
        {"id": "balmer-2003-summer",
         "claim": "Summer Games 1896-1996: highly significant home advantage in boxing and gymnastics (mainly judged by officials) and in team games; little or no home advantage (and even away advantage) in athletics and weightlifting (mainly measured objectively).",
         "citation": "Balmer, Nevill & Williams (2003), Journal of Sports Sciences 21(6)",
         "url": "https://pubmed.ncbi.nlm.nih.gov/12846534/"},
        {"id": "balmer-2001-winter",
         "claim": "Winter Games 1908-1998: overall home advantage significant (medals P = 0.029, points P = 0.023) and significantly greater in subjectively judged events (P = 0.037): figure skating, freestyle skiing and ski jumping.",
         "citation": "Balmer, Nevill & Williams (2001), Journal of Sports Sciences 19(2): 129-139",
         "url": "https://doi.org/10.1080/026404101300036334"},
        {"id": "pettigrew-reiche-2016",
         "claim": "Comparing each host with itself 4 years earlier (1952-2014, 33 hosts): +4.4 golds (p = 0.24) and +7.4 total medals (p = 0.37), neither significant. Host teams were much bigger: +162 athletes in Summer (+241%) and +28 in Winter (+21%). Per athlete, the advantage decays to almost zero.",
         "citation": "Pettigrew & Reiche (2016), International Journal of the History of Sport",
         "url": "https://www.aub.edu.lb/fas/pspa/politics-sports/Documents/Home-Advantage.pdf"},
        {"id": "bernard-busse-2004",
         "claim": "Hosts win an additional 1.8% of medals (second-hand figure quoted by Pettigrew & Reiche; original paywalled).",
         "citation": "Bernard & Busse (2004), Review of Economics and Statistics 86(1): 413-417, as quoted by Pettigrew & Reiche (2016)",
         "url": "https://www.kellogg.northwestern.edu/academics-research/research/detail/2004/who-wins-the-olympic-games-economic-resources-and-medal/"},
        {"id": "singleton-2021",
         "claim": "Summer hosts 1988-2016 got about a 2 pp boost in medal and finalist share; the advantage was up to 10x larger in 1896-1936 than in 1988-2016.",
         "citation": "Singleton, Reade, Rewilak & Schreyer (2021), Univ. of Reading discussion paper 2021-13",
         "url": "https://www.reading.ac.uk/web/files/economics/emdp202113.pdf"},
    ] + [
        {"id": f"landmark-{gid}", "claim": note, "citation": "Computed from the Wikipedia/IOC medal tables in olympic_hosts.json; report.md section 2",
         "url": W + gid.split("-")[0] + "_" + gid.split("-")[1].capitalize() + "_Olympics_medal_table"}
        for gid, note in LANDMARK_NOTES.items()
    ]


def sources() -> list[dict]:
    return [
        {"label": "Wikipedia medal tables for each Games (based on IOC medal tables, incl. later doping reallocations)",
         "url": "https://en.wikipedia.org/wiki/2024_Summer_Olympics_medal_table"},
        {"label": "Wikipedia: List of Olympic medals by host nation (cross-check)",
         "url": "https://en.wikipedia.org/wiki/List_of_Olympic_medals_by_host_nation"},
        {"label": "TidyTuesday athlete-level Olympic data, 1896-2016 (delegations and sport splits)",
         "url": "https://github.com/rfordatascience/tidytuesday"},
        {"label": "Chief Researcher brief report.md", "url": "file:///workspace/olympics-host/report.md"},
    ]


# ---------------------------------------------------------------- main
def build() -> tuple[dict, dict]:
    raw = json.load(open(HOSTS_PATH, encoding="utf-8"))
    athletes = extract_athletes()
    games = []
    for i, h in enumerate(raw["hosts"]):
        season = h["season"].lower()
        gid = f"{h['year']}-{season}"
        before = build_snapshot(season, h["noc"], h["t_minus_1"], athletes)
        home = build_snapshot(season, h["noc"], h["t_0"], athletes)
        after = build_snapshot(season, h["noc"], h["t_plus_1"], athletes)
        bb = build_snapshot(season, h["noc"], h["nearest_appearance_before"], athletes)
        ba = build_snapshot(season, h["noc"], h["nearest_appearance_after"], athletes)
        # baseline = literal neighbour unless that neighbour was absent
        if before is not None and before["competed"]:
            bb = before
        if before is None:
            bb = None
        if after is not None and after["competed"]:
            ba = after
        if after is None:
            ba = None
        games.append({
            "id": gid, "index": i, "year": h["year"], "season": season, "city": h["city"],
            "country": h["country"], "noc": h["noc"], "iso2": ISO2[h["noc"]],
            "flagKey": h["noc"].lower(),
            "before": before, "home": home, "after": after,
            "baselineBefore": bb, "baselineAfter": ba,
            "excludedWhenClean": season == "summer" and h["year"] in (1904, 1980, 1984),
            "anomalies": anomalies_for(h, gid),
        })
    data = {
        "schemaVersion": 1,
        "dataDate": raw["metadata"]["generated"],
        "games": games,
        "luck": build_luck(games),
        "judgedVsTimed": build_judged_vs_timed(games),
        "delegation": build_delegation(games),
        "findings": findings(),
        "sources": sources(),
    }
    return data, athletes


def dumps(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "olympics.json"))
    args = ap.parse_args()
    data, athletes = build()
    with open(args.out, "w", encoding="utf-8") as fh:
        fh.write(dumps(data) + "\n")
    with open(os.path.join(os.path.dirname(os.path.abspath(args.out)), "athlete_aggregates.json"), "w", encoding="utf-8") as fh:
        fh.write(dumps(athletes) + "\n")
    print(f"wrote {args.out}: {os.path.getsize(args.out)} bytes, {len(data['games'])} games, {len(data['luck']['slices'])} slices")


if __name__ == "__main__":
    main()
