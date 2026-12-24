"""Closed-loop data-integrity harness for data-pipeline/olympics.json.

Run:  /workspace/olympic-host-advantage/.venv/bin/pytest -v test_data_integrity.py
Everything is recomputed independently here (from olympic_hosts.json, the .wiki medal tables,
olympics_tt.csv and stats_summary.json) and compared with the built file.
"""
from __future__ import annotations

import gzip
import json
import math
import os
import re
import subprocess
import sys
from collections import Counter

import numpy as np
import pytest
from scipy import stats

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(HERE, "olympics.json")
BUILD = os.path.join(HERE, "build_production_data.py")
HOSTS = os.path.join(ROOT, "olympic_hosts.json")
STATS = os.path.join(ROOT, "stats_summary.json")
BLUEPRINT = os.path.join(ROOT, "blueprint.md")
WIKI = "/workspace/olympics-host"
TT = os.path.join(WIKI, "olympics_tt.csv")
BT = chr(96)

EPS = 1e-9
TRIALS = 10000
SEED = 20261224
MEDALS = ["gold", "silver", "bronze", "total"]


@pytest.fixture(scope="session")
def raw_bytes():
    return open(DATA, "rb").read()


@pytest.fixture(scope="session")
def data(raw_bytes):
    return json.loads(raw_bytes)


@pytest.fixture(scope="session")
def hosts():
    return json.load(open(HOSTS, encoding="utf-8"))["hosts"]


@pytest.fixture(scope="session")
def games(data):
    return data["games"]


def walk(o, path="$"):
    yield path, o
    if isinstance(o, dict):
        for k, v in o.items():
            yield from walk(v, f"{path}.{k}")
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from walk(v, f"{path}[{i}]")


def wiki_table(season: str, year: int) -> dict:
    path = os.path.join(WIKI, f"{year}_{season}_Olympics_medal_table.wiki")
    t = open(path, encoding="utf-8").read()
    blk = t[t.find("{{Medals table"):]
    blk = blk[: blk.find("\n}}")]
    rows: dict = {}
    for m, c, v in re.findall(r"(gold|silver|bronze)_(\w+)\s*=\s*(\d+)", blk):
        rows.setdefault(c, {"gold": 0, "silver": 0, "bronze": 0})[m] = int(v)
    return rows


def snapshot_paths(g):
    for k in ("before", "home", "after", "baselineBefore", "baselineAfter"):
        if g[k] is not None:
            yield k, g[k]


# ------------------------------------------------------------------ file, finiteness, determinism
def test_build_runs_and_is_deterministic(tmp_path):
    outs = []
    for i in range(2):
        out = tmp_path / f"o{i}.json"
        subprocess.run([sys.executable, BUILD, "--out", str(out)], check=True, capture_output=True)
        outs.append(out.read_bytes())
    assert outs[0] == outs[1], "two builds differ"
    assert outs[0] == open(DATA, "rb").read(), "olympics.json is stale vs builder"


def test_valid_json_and_no_nan_inf(raw_bytes):
    def bad(c):
        raise AssertionError(f"non-finite constant {c}")
    d = json.loads(raw_bytes, parse_constant=bad)
    for p, v in walk(d):
        if isinstance(v, float):
            assert math.isfinite(v), p


def test_minified_sorted_keys(raw_bytes):
    d = json.loads(raw_bytes)
    canon = (json.dumps(d, sort_keys=True, separators=(",", ":"), ensure_ascii=False) + "\n").encode()
    assert raw_bytes == canon


def test_payload_size(raw_bytes):
    assert len(raw_bytes) <= 300 * 1024
    assert len(gzip.compress(raw_bytes, compresslevel=9, mtime=0)) <= 60 * 1024


def test_nulls_only_where_allowed(games):
    allowed = (".before", ".after", ".baselineBefore", ".baselineAfter", ".iso2",
               ".absenceReason", ".nocInTable", ".delegation", ".sportSplit")
    for g in games:
        for p, v in walk(g):
            if v is None:
                assert p.endswith(allowed), f"unexpected null at {g['id']} {p}"
        for k, s in snapshot_paths(g):
            assert s["competed"] == (s["absenceReason"] is None), (g["id"], k)
            if not s["competed"]:
                assert s["medals"]["total"] == 0
                assert s["delegation"] is None and s["sportSplit"] is None


# ------------------------------------------------------------------ schema vs blueprint TS
def blueprint_interfaces() -> dict:
    text = open(BLUEPRINT, encoding="utf-8").read()
    start = text.index("### " + BT + "src/types/olympics.ts" + BT)
    block = text[start:]
    block = block[block.index(BT * 3 + "ts") + 5:]
    block = block[: block.index(BT * 3)]
    block = re.sub(r"/\*.*?\*/", "", block, flags=re.S)
    block = re.sub(r"//.*", "", block)
    out = {}
    for m in re.finditer(r"export interface (\w+) \{", block):
        depth, i = 1, m.end()
        while depth:
            depth += chr(123) == block[i] and 1 or (block[i] == chr(125) and -1 or 0)
            i += 1
        body = block[m.end(): i - 1]
        fields, depth, cur, parts = {}, 0, "", []
        for ch in body + ";":
            if ch in "{<":
                depth += 1
            elif ch in "}>" and depth > 0:
                depth -= 1
            if ch == ";" and depth == 0:
                parts.append(cur)
                cur = ""
            else:
                cur += ch
        for part in parts:
            fm = re.fullmatch(r"\s*(\w+)(\??):\s*(.+?)\s*", part, flags=re.S)
            if fm:
                fields[fm.group(1)] = (" ".join(fm.group(3).split()), fm.group(2) == "?")
        out[m.group(1)] = fields
    aliases = {k: " ".join(v.split()) for k, v in re.findall(r"export type (\w+)\s*=\s*([^;]+);", block, flags=re.S)}
    return {"interfaces": out, "aliases": {k: v.strip() for k, v in aliases.items()}}


def check_type(value, t: str, ifaces: dict, aliases: dict, path: str):
    t = t.strip()
    if t in aliases and t not in ifaces:
        return check_type(value, aliases[t], ifaces, aliases, path)
    if "|" in t and not t.startswith(BT):
        parts = [p.strip() for p in t.split("|")]
        for p in parts:
            try:
                check_type(value, p, ifaces, aliases, path)
                return
            except AssertionError:
                pass
        raise AssertionError(f"{path}: {value!r} matches none of {parts}")
    if t == "null":
        assert value is None, f"{path}: expected null"
    elif t == "string":
        assert isinstance(value, str), f"{path}: expected string"
    elif t == "number":
        assert isinstance(value, (int, float)) and not isinstance(value, bool), f"{path}: expected number"
    elif t == "boolean":
        assert isinstance(value, bool), f"{path}: expected boolean"
    elif re.fullmatch(r"-?\d+", t):
        assert value == int(t) and not isinstance(value, bool), f"{path}: expected literal {t}"
    elif t.startswith('"') and t.endswith('"'):
        assert value == t[1:-1], f"{path}: expected literal {t}, got {value!r}"
    elif t.startswith(BT):
        if t == BT + "$" + "{number}-$" + "{Season}" + BT:
            assert isinstance(value, str) and re.fullmatch(r"\d{4}-(summer|winter)", value), path
        elif t.startswith(BT + "$" + "{SeasonFilter}|"):
            assert isinstance(value, str) and re.fullmatch(
                r"(all|summer|winter)\|(include|exclude)\|(prev|surrounding)\|(gold|silver|bronze|total)\|(count|share)",
                value), path
        else:
            raise AssertionError(f"unhandled template type {t}")
    elif t.endswith("[]"):
        assert isinstance(value, list), f"{path}: expected array"
        for i, v in enumerate(value):
            check_type(v, t[:-2], ifaces, aliases, f"{path}[{i}]")
    elif t.startswith("Record<"):
        inner = t[len("Record<"):-1]
        kt, vt = [x.strip() for x in inner.split(",", 1)]
        assert isinstance(value, dict), f"{path}: expected object"
        for k, v in value.items():
            check_type(k, kt, ifaces, aliases, f"{path}.<key {k}>")
            check_type(v, vt, ifaces, aliases, f"{path}.{k}")
    elif t.startswith("{"):
        assert isinstance(value, dict), f"{path}: expected object"
        fields = {}
        for part in t[1:-1].split(";"):
            if part.strip():
                k, ft = part.split(":", 1)
                fields[k.strip()] = ft.strip()
        assert set(value) == set(fields), f"{path}: keys {set(value)} != {set(fields)}"
        for f, ft in fields.items():
            check_type(value[f], ft, ifaces, aliases, f"{path}.{f}")
    elif t in ifaces:
        assert isinstance(value, dict), f"{path}: expected object {t}"
        fields = ifaces[t]
        extra = set(value) - set(fields)
        assert not extra, f"{path}: extra keys {extra} not in {t}"
        for f, (ft, opt) in fields.items():
            if f not in value:
                assert opt, f"{path}: missing key {f} of {t}"
                continue
            check_type(value[f], ft, ifaces, aliases, f"{path}.{f}")
    else:
        raise AssertionError(f"{path}: unknown type {t}")


def test_blueprint_contract_parsed():
    bp = blueprint_interfaces()
    for name in ("Snapshot", "Game", "LuckSlice", "LuckBlock", "OlympicsData", "Finding", "DelegationSummary",
                 "JudgedTimedSummary", "GroupBoost", "SportSplit", "Delegation", "Anomaly", "TestStat", "Histogram",
                 "Percentiles", "MedalCounts", "GroupMedals"):
        assert name in bp["interfaces"], name
    assert set(bp["interfaces"]["OlympicsData"]) == {
        "schemaVersion", "dataDate", "games", "luck", "judgedVsTimed", "delegation", "findings", "sources"}


def test_schema_compliance_zero_diff(data):
    bp = blueprint_interfaces()
    check_type(data, "OlympicsData", bp["interfaces"], bp["aliases"], "$")


def test_schema_validator_detects_diffs(data):
    import copy
    bp = blueprint_interfaces()
    bad = copy.deepcopy(data)
    bad["games"][0]["fact"] = "x"
    with pytest.raises(AssertionError):
        check_type(bad, "OlympicsData", bp["interfaces"], bp["aliases"], "$")
    bad = copy.deepcopy(data)
    del bad["games"][0]["flagKey"]
    with pytest.raises(AssertionError):
        check_type(bad, "OlympicsData", bp["interfaces"], bp["aliases"], "$")
    bad = copy.deepcopy(data)
    bad["luck"]["trials"] = 999
    with pytest.raises(AssertionError):
        check_type(bad, "OlympicsData", bp["interfaces"], bp["aliases"], "$")
    bad = copy.deepcopy(data)
    bad["games"][0]["season"] = "Summer"
    with pytest.raises(AssertionError):
        check_type(bad, "OlympicsData", bp["interfaces"], bp["aliases"], "$")


def test_zod_style_refinements(games):
    for g in games:
        assert len(g["noc"]) == 3
        assert g["iso2"] is None or len(g["iso2"]) == 2
        for a in g["anomalies"]:
            assert len(a["label"]) <= 40
        for k, s in snapshot_paths(g):
            for c in (s["medals"], s["awarded"]):
                assert all(isinstance(c[x], int) and not isinstance(c[x], bool) and c[x] >= 0 for x in MEDALS)
                assert c["gold"] + c["silver"] + c["bronze"] == c["total"]
            for x in MEDALS:
                assert 0 <= s["sharePct"][x] <= 100
            if s["sportSplit"]:
                for grp in ("judged", "timed", "other"):
                    assert 0 <= s["sportSplit"][grp]["host"] <= s["sportSplit"][grp]["awarded"]
            if s["delegation"]:
                assert 0 < s["delegation"]["athletes"] <= s["delegation"]["allAthletes"]


# ------------------------------------------------------------------ 55 games, exact medal match
def test_55_games_ids_order(games):
    assert len(games) == 55
    assert [g["index"] for g in games] == list(range(55))
    assert len({g["id"] for g in games}) == 55
    assert Counter(g["season"] for g in games) == {"summer": 30, "winter": 25}
    assert all(g["id"] == f"{g['year']}-{g['season']}" for g in games)
    assert [g["season"] for g in games] == ["summer"] * 30 + ["winter"] * 25
    for s in ("summer", "winter"):
        ys = [g["year"] for g in games if g["season"] == s]
        assert ys == sorted(ys)
    assert {"2024-summer", "2026-winter"} <= {g["id"] for g in games}


def test_games_match_olympic_hosts_json(games, hosts):
    assert len(hosts) == 55
    for g, h in zip(games, hosts):
        assert g["year"] == h["year"] and g["season"] == h["season"].lower()
        assert (g["city"], g["country"], g["noc"]) == (h["city"], h["country"], h["noc"])
        for key, src in (("before", "t_minus_1"), ("home", "t_0"), ("after", "t_plus_1")):
            s, r = g[key], h[src]
            if r is None:
                assert s is None, (g["id"], key)
                continue
            assert s["year"] == r["year"]
            assert s["competed"] == r["competed"]
            assert s["nocInTable"] == r["noc_code_in_table"]
            assert s["medals"] == {"gold": r["gold"], "silver": r["silver"], "bronze": r["bronze"], "total": r["total"]}
            assert s["awarded"] == {"gold": r["games_total_gold_awarded"], "silver": r["games_total_silver_awarded"],
                                    "bronze": r["games_total_bronze_awarded"], "total": r["games_total_medals_awarded"]}
            for m, rk in (("gold", "gold_share_pct"), ("silver", "silver_share_pct"),
                          ("bronze", "bronze_share_pct"), ("total", "medal_share_pct")):
                assert abs(s["sharePct"][m] - r[rk]) <= 0.001, (g["id"], key, m)
        assert g["home"]["medals"] == {"gold": h["gold"], "silver": h["silver"], "bronze": h["bronze"], "total": h["total"]}


def test_games_match_wikipedia_tables(games):
    checked = 0
    for g in games:
        season = g["season"].capitalize()
        for key, s in snapshot_paths(g):
            rows = wiki_table(season, s["year"])
            assert rows, (season, s["year"])
            tot = {m: sum(r[m] for r in rows.values()) for m in ("gold", "silver", "bronze")}
            tot["total"] = sum(tot.values())
            assert s["awarded"] == tot, (g["id"], key, "awarded", s["awarded"], tot)
            if s["competed"]:
                code = s["nocInTable"]
                if code is None:
                    assert s["medals"]["total"] == 0
                else:
                    r = rows.get(code, {"gold": 0, "silver": 0, "bronze": 0})
                    assert s["medals"] == {**r, "total": r["gold"] + r["silver"] + r["bronze"]}, (g["id"], key, code)
            checked += 1
    assert checked >= 55 * 3


def test_shares_equal_medals_over_awarded(games):
    for g in games:
        for k, s in snapshot_paths(g):
            for m in MEDALS:
                exp = 100.0 * s["medals"][m] / s["awarded"][m]
                assert abs(s["sharePct"][m] - exp) <= 0.001, (g["id"], k, m)


def test_null_neighbours_and_absences(games):
    assert {g["id"] for g in games if g["before"] is None} == {"1896-summer", "1924-winter"}
    assert {g["id"] for g in games if g["after"] is None} == {"2024-summer", "2026-winter"}
    absent_before = {g["id"] for g in games if g["before"] and not g["before"]["competed"]}
    absent_after = {g["id"] for g in games if g["after"] and not g["after"]["competed"]}
    assert absent_before == {"1984-summer"}
    assert absent_after == {"1900-summer", "1936-summer", "1936-winter", "1976-summer", "1980-summer"}
    assert len(absent_before) + len(absent_after) == 6
    for g in games:
        for k, s in snapshot_paths(g):
            if not s["competed"]:
                assert s["absenceReason"]
    real_zero = [g["id"] for g in games for k, s in snapshot_paths(g) if s["competed"] and s["medals"]["total"] == 0]
    assert real_zero, "expected some genuine zero results"


def test_baselines_follow_absence_rule(games, hosts):
    for g, h in zip(games, hosts):
        for lit, base, near in (("before", "baselineBefore", "nearest_appearance_before"),
                                ("after", "baselineAfter", "nearest_appearance_after")):
            if g[lit] is None:
                assert g[base] is None
            elif g[lit]["competed"]:
                assert g[base] == g[lit], (g["id"], base)
            else:
                assert g[base] is not None and g[base]["competed"]
                assert g[base]["year"] == h[near]["year"]
                assert g[base]["year"] != g[lit]["year"]
    by = {g["id"]: g for g in games}
    assert by["1984-summer"]["baselineBefore"]["year"] == 1976
    assert by["1984-summer"]["baselineBefore"]["medals"]["gold"] == 34


def test_anomaly_exclusions(games):
    assert {g["id"] for g in games if g["excludedWhenClean"]} == {"1904-summer", "1980-summer", "1984-summer"}
    by = {g["id"]: g for g in games}
    assert not by["1980-winter"]["excludedWhenClean"] and not by["1984-winter"]["excludedWhenClean"]
    assert sum(1 for g in games if g["anomalies"]) == 18


def test_landmark_callouts_present(data):
    by = {g["id"]: g for g in data["games"]}
    text = lambda gid: " ".join(a["label"] + " " + a["detail"] for a in by[gid]["anomalies"])
    assert "10 to 16 golds" in text("2024-summer")
    assert "2 to 10 golds" in text("2026-winter")
    assert "without spectators" in text("2020-summer") and "12 to 27" in text("2020-summer")
    assert "0 gold" in text("1976-summer")
    fids = {f["id"]: f["claim"] for f in data["findings"]}
    for gid in ("2008-summer", "2012-summer", "2010-winter", "2004-summer", "1988-winter"):
        assert f"landmark-{gid}" in fids and fids[f"landmark-{gid}"]
    for g in data["games"]:
        for a in g["anomalies"]:
            assert "\n" not in a["detail"]
    for f in data["findings"]:
        assert "\n" not in f["claim"]


# ------------------------------------------------------------------ luck / permutation
def members(games, season, anomaly, baseline):
    out = []
    for g in games:
        if season != "all" and g["season"] != season:
            continue
        if anomaly == "exclude" and g["excludedWhenClean"]:
            continue
        if g["baselineBefore"] is None:
            continue
        if baseline == "surrounding" and g["baselineAfter"] is None:
            continue
        out.append(g)
    return out


def val(s, medal, unit):
    return float(s["medals"][medal] if unit == "count" else s["sharePct"][medal])


ALL_KEYS = [f"{a}|{b}|{c}|{d}|{e}" for a in ("all", "summer", "winter") for b in ("include", "exclude")
            for c in ("prev", "surrounding") for d in MEDALS for e in ("count", "share")]


def test_exactly_96_slices(data):
    assert set(data["luck"]["slices"]) == set(ALL_KEYS)
    assert len(data["luck"]["slices"]) == 96
    assert data["luck"]["trials"] == TRIALS and data["luck"]["seed"] == SEED


@pytest.fixture(scope="session")
def recomputed_luck(games):
    rng = np.random.Generator(np.random.PCG64(SEED))
    flip = rng.integers(0, 2, (TRIALS, 55))
    pick = rng.integers(0, 3, (TRIALS, 55))
    res = {}
    for key in ALL_KEYS:
        season, anomaly, baseline, medal, unit = key.split("|")
        mem = members(games, season, anomaly, baseline)
        cols = [g["index"] for g in mem]
        home = np.array([val(g["home"], medal, unit) for g in mem])
        before = np.array([val(g["baselineBefore"], medal, unit) for g in mem])
        if baseline == "prev":
            diff = home - before
            trial = diff[None, :] * (1 - 2 * flip[:, cols])
            base = before
        else:
            after = np.array([val(g["baselineAfter"], medal, unit) for g in mem])
            x = np.stack([home, before, after], axis=1)
            p = pick[:, cols]
            h = x[np.arange(len(mem))[None, :], p]
            trial = h - (x.sum(axis=1)[None, :] - h) / 2.0
            base = (before + after) / 2.0
            diff = home - base
        res[key] = {
            "n": len(mem),
            "more": int(np.sum(diff > EPS)), "same": int(np.sum(np.abs(diff) <= EPS)),
            "fewer": int(np.sum(diff < -EPS)),
            "baselineMean": float(base.mean()), "homeMean": float(home.mean()),
            "wins": np.sum(trial > EPS, axis=1), "lift": trial.mean(axis=1),
            "obsWins": int(np.sum(diff > EPS)), "obsLift": float(diff.mean()),
        }
    return res, flip, pick


def test_slice_counts_and_means(data, recomputed_luck):
    res, _, _ = recomputed_luck
    for key, r in res.items():
        s = data["luck"]["slices"][key]
        assert s["n"] == r["n"], key
        assert (s["more"], s["same"], s["fewer"]) == (r["more"], r["same"], r["fewer"]), key
        assert s["more"] + s["same"] + s["fewer"] == s["n"], key
        assert abs(s["baselineMean"] - r["baselineMean"]) < 1e-5, key
        assert abs(s["homeMean"] - r["homeMean"]) < 1e-5, key


def test_monte_carlo_reproducible(data, recomputed_luck):
    res, _, _ = recomputed_luck
    for key, r in res.items():
        s = data["luck"]["slices"][key]
        for stat, obs in (("wins", r["obsWins"]), ("lift", r["obsLift"])):
            t = r[stat]
            b = int(np.sum(t >= obs - EPS))
            blk = s[stat]
            assert blk["atLeastAsExtreme"] == b, (key, stat)
            assert abs(blk["p"] - (b + 1) / (TRIALS + 1)) < 1e-6, (key, stat)
            assert blk["p"] > 0
            assert abs(blk["observed"] - obs) < 1e-5, (key, stat)
            assert abs(blk["maxTrial"] - float(t.max())) < 1e-5, (key, stat)
            q = np.percentile(t, [2.5, 50, 97.5, 99.9])
            for name, v in zip(("p2_5", "p50", "p97_5", "p99_9"), q):
                assert abs(blk["percentiles"][name] - v) < 1e-5, (key, stat, name)
            hist = blk["hist"]
            assert sum(hist["counts"]) == TRIALS, (key, stat)
            assert all(isinstance(c, int) and c >= 0 for c in hist["counts"])
            if stat == "wins":
                assert hist["step"] == 1
                assert hist["start"] == int(t.min())
                assert len(hist["counts"]) == int(t.max()) - int(t.min()) + 1
                assert blk["observed"] == s["more"]
            else:
                assert len(hist["counts"]) == 41
                lo = min(t.min(), -abs(obs), obs)
                hi = max(t.max(), abs(obs), -obs)
                assert hist["start"] <= lo + 1e-5
                assert hist["start"] + 41 * hist["step"] >= hi - 1e-4


def test_verdicts(data):
    c = Counter()
    for key, s in data["luck"]["slices"].items():
        p = s["wins"]["p"]
        exp = "not-luck" if p < 0.01 else "probably-not-luck" if p < 0.05 else "could-be-luck"
        assert s["verdict"] == exp, key
        assert abs(s["wins"]["p"] - (s["wins"]["atLeastAsExtreme"] + 1) / 10001) < 1e-6
        c[s["verdict"]] += 1
    assert c == {"not-luck": 74, "probably-not-luck": 16, "could-be-luck": 6}
    cbl = [k for k, s in data["luck"]["slices"].items() if s["verdict"] == "could-be-luck"]
    assert len(cbl) == 6
    assert all(k.startswith("winter|") and k.split("|")[3] == "bronze" for k in cbl), cbl


GOLDEN = {
    "all|include|prev|gold|count": (53, 46, 4, 3, 0, 38),
    "all|exclude|prev|gold|count": (50, 43, 4, 3, 0, 35),
    "all|include|surrounding|gold|count": (51, 45, 2, 4, 0, 36),
    "summer|include|prev|gold|count": (29, 26, 2, 1, 0, 24),
    "winter|include|prev|gold|count": (24, 20, 2, 2, 1, 20),
    "all|include|prev|total|count": (53, 48, 0, 5, 0, 42),
    "winter|include|prev|bronze|count": (24, 12, 8, 4, 394, 15),
    "winter|include|surrounding|bronze|count": (23, 11, 4, 8, 2933, 17),
}


@pytest.mark.parametrize("key", list(GOLDEN))
def test_golden_values(data, key):
    n, more, same, fewer, b, mx = GOLDEN[key]
    s = data["luck"]["slices"][key]
    assert (s["n"], s["more"], s["same"], s["fewer"]) == (n, more, same, fewer)
    assert s["wins"]["atLeastAsExtreme"] == b
    assert s["wins"]["maxTrial"] == mx


def test_golden_headline_46_of_53_and_zero_of_10000(data):
    s = data["luck"]["slices"]["all|include|prev|gold|count"]
    assert (s["more"], s["n"]) == (46, 53)
    assert s["wins"]["atLeastAsExtreme"] == 0
    assert s["wins"]["maxTrial"] == 38
    assert abs(s["wins"]["p"] - 1 / 10001) < 1e-6
    assert round(s["baselineMean"], 2) == 7.30 and round(s["homeMean"], 2) == 16.51


def test_samples(data, recomputed_luck, games):
    _, flip, pick = recomputed_luck
    smp = data["luck"]["samples"]
    assert len(smp["prev"]) == 64 and len(smp["surrounding"]) == 64
    for i, row in enumerate(smp["prev"]):
        assert len(row) == 55 and set(row) <= {"0", "1"}
        assert row == "".join(str(int(v)) for v in flip[i])
    for i, row in enumerate(smp["surrounding"]):
        assert len(row) == 55 and set(row) <= {"0", "1", "2"}
        assert row == "".join(str(int(v)) for v in pick[i])
    mem = members(games, "all", "include", "prev")
    taps = []
    for row in smp["prev"][:8]:
        w = 0
        for g in mem:
            d = g["home"]["medals"]["gold"] - g["baselineBefore"]["medals"]["gold"]
            w += d * (1 - 2 * int(row[g["index"]])) > EPS
        taps.append(w)
    assert taps == [23, 28, 25, 27, 19, 24, 25, 28]


# ------------------------------------------------------------------ classical tests vs stats_summary
SUBSET_MAP = {
    ("all", "include"): "all_games", ("summer", "include"): "summer_only", ("winter", "include"): "winter_only",
    ("all", "exclude"): "clean_modern_excl_1904_1980_1984", ("summer", "exclude"): "clean_modern_summer",
    ("winter", "exclude"): "clean_modern_winter",
}


@pytest.fixture(scope="session")
def stats_summary():
    return json.load(open(STATS, encoding="utf-8"))


@pytest.mark.parametrize("season,anomaly", list(SUBSET_MAP))
@pytest.mark.parametrize("baseline", ["prev", "surrounding"])
@pytest.mark.parametrize("medal", MEDALS)
@pytest.mark.parametrize("unit", ["count", "share"])
def test_classical_stats_match_stats_summary(games, stats_summary, season, anomaly, baseline, medal, unit):
    ref = stats_summary["results"][SUBSET_MAP[(season, anomaly)]]["attend"][baseline][medal][
        "count" if unit == "count" else "share_pp"]
    mem = members(games, season, anomaly, baseline)
    home = np.array([val(g["home"], medal, unit) for g in mem])
    before = np.array([val(g["baselineBefore"], medal, unit) for g in mem])
    if baseline == "prev":
        base = before
    else:
        base = (before + np.array([val(g["baselineAfter"], medal, unit) for g in mem])) / 2
    diff = home - base
    n = len(diff)
    assert n == ref["n"]
    assert (int(np.sum(diff > EPS)), int(np.sum(np.abs(diff) <= EPS)), int(np.sum(diff < -EPS))) == (
        ref["hosts_more"], ref["hosts_same"], ref["hosts_fewer"])
    t = stats.ttest_1samp(diff, 0.0)
    assert abs(t.statistic - ref["t"]) < 2e-3
    assert math.isclose(t.pvalue, ref["t_p_two_sided"], rel_tol=2e-2, abs_tol=1e-12)
    se = diff.std(ddof=1) / math.sqrt(n)
    tc = stats.t.ppf(0.975, n - 1)
    lo, hi = diff.mean() - tc * se, diff.mean() + tc * se
    assert abs(lo - ref["ci95_mean_diff"][0]) < 2e-3 and abs(hi - ref["ci95_mean_diff"][1]) < 2e-3
    w = stats.wilcoxon(diff, zero_method="wilcox", alternative="two-sided", method="approx" if n > 25 else "auto")
    assert math.isclose(w.pvalue, ref["wilcoxon_p_two_sided"], rel_tol=5e-2, abs_tol=1e-12)
    assert abs(diff.mean() - ref["mean_diff"]) < 2e-3


def test_win_counts_in_output_match_stats_summary(data, stats_summary):
    for (season, anomaly), name in SUBSET_MAP.items():
        for baseline in ("prev", "surrounding"):
            for medal in MEDALS:
                for unit in ("count", "share"):
                    ref = stats_summary["results"][name]["attend"][baseline][medal][
                        "count" if unit == "count" else "share_pp"]
                    s = data["luck"]["slices"][f"{season}|{anomaly}|{baseline}|{medal}|{unit}"]
                    assert (s["n"], s["more"], s["same"], s["fewer"]) == (
                        ref["n"], ref["hosts_more"], ref["hosts_same"], ref["hosts_fewer"])


# ------------------------------------------------------------------ sport splits, delegation, findings
@pytest.fixture(scope="session")
def tt():
    import pandas as pd
    df = pd.read_csv(TT)
    return df[(df.year != 1906) & (df.sport != "Art Competitions")]


def group_of(sport, event):
    if sport in ("Freestyle Skiing", "Snowboarding"):
        return "timed" if ("Cross" in event or "Slalom" in event) else "judged"
    if sport in {"Gymnastics", "Rhythmic Gymnastics", "Trampolining", "Diving", "Synchronized Swimming", "Boxing",
                 "Figure Skating", "Ski Jumping"}:
        return "judged"
    if sport in {"Athletics", "Swimming", "Weightlifting", "Rowing", "Canoeing", "Cycling", "Triathlon", "Alpine Skiing",
                 "Cross Country Skiing", "Biathlon", "Bobsleigh", "Luge", "Skeleton", "Speed Skating",
                 "Short Track Speed Skating"}:
        return "timed"
    return "other"


def test_sport_split_integrity(games, tt):
    m = tt[tt.medal.notna()].drop_duplicates(["games", "event", "medal", "noc"])
    home_splits = 0
    for g in games:
        for k, s in snapshot_paths(g):
            sp = s["sportSplit"]
            if s["year"] > 2016 or not s["competed"]:
                assert sp is None, (g["id"], k)
            if sp is None:
                continue
            assert sum(sp[x]["host"] for x in ("judged", "timed", "other")) == s["medals"]["total"], (g["id"], k)
            rows = m[(m.year == s["year"]) & (m.season == g["season"].capitalize())]
            noc = s["nocInTable"] or g["noc"]
            hr = rows[rows.noc == noc]
            exp = Counter(group_of(a, b) for a, b in zip(hr.sport, hr.event))
            exp_aw = Counter(group_of(a, b) for a, b in zip(rows.sport, rows.event))
            for grp in ("judged", "timed", "other"):
                assert sp[grp]["host"] == exp.get(grp, 0), (g["id"], k, grp)
                assert sp[grp]["awarded"] == exp_aw.get(grp, 0), (g["id"], k, grp)
            assert len(hr) == s["medals"]["total"]
        if g["home"]["sportSplit"] is not None:
            home_splits += 1
    # blueprint prototype says 41; strict reconciliation to the medal table yields 38
    assert home_splits == 38
    assert {g["id"] for g in games if g["year"] > 2016} == {
        "2018-winter", "2020-summer", "2022-winter", "2024-summer", "2026-winter"}


def test_delegation_integrity(games, tt):
    n_home = 0
    for g in games:
        for k, s in snapshot_paths(g):
            dl = s["delegation"]
            if s["year"] > 2016 or not s["competed"]:
                assert dl is None
            if dl is None:
                continue
            rows = tt[(tt.year == s["year"]) & (tt.season == g["season"].capitalize())]
            assert dl["athletes"] == rows[rows.noc == g["noc"]].id.nunique(), (g["id"], k)
            assert dl["allAthletes"] == rows.id.nunique(), (g["id"], k)
        if g["home"]["delegation"] is not None:
            n_home += 1
    assert n_home == 50
    by = {g["id"]: g for g in games}
    assert by["2012-summer"]["baselineBefore"]["delegation"]["athletes"] == 304
    assert by["2012-summer"]["home"]["delegation"]["athletes"] == 530


def test_judged_vs_timed_aggregates(data, games):
    for season in ("summer", "winter"):
        agg = data["judgedVsTimed"][season]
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
                acc.append(100 * sh["host"] / sh["awarded"] - 100 * sb["host"] / sb["awarded"])
        assert agg["gameIds"] == ids
        for grp, arr in (("judged", dj), ("timed", dt)):
            assert agg[grp]["hosts"] == len(ids)
            assert agg[grp]["up"] == sum(v > EPS for v in arr)
            assert abs(agg[grp]["medianSharePp"] - float(np.median(arr))) < 1e-5
        assert agg["judged"]["medianSharePp"] > agg["timed"]["medianSharePp"]
    w = data["judgedVsTimed"]["winter"]
    assert (w["judged"]["hosts"], w["judged"]["up"]) == (12, 8)
    assert round(w["judged"]["medianSharePp"], 1) == 7.2 and round(w["timed"]["medianSharePp"], 1) == 0.9


def test_delegation_aggregates(data, games):
    exp = {"summer": (14, 14, 1.79, 14.7, 13.4), "winter": (14, 13, 1.62, 10.1, 11.0)}
    for season, (hosts_, bigger, ratio, mb, mh) in exp.items():
        a = data["delegation"][season]
        ids, ratios = [], []
        Mb = Ab = Mh = Ah = 0
        big = 0
        for g in games:
            if g["season"] != season or not (1964 <= g["year"] <= 2016):
                continue
            bb, hm = g["baselineBefore"], g["home"]
            if bb is None or bb["delegation"] is None or hm["delegation"] is None:
                continue
            ids.append(g["id"])
            nb, nh = bb["delegation"]["athletes"], hm["delegation"]["athletes"]
            ratios.append(nh / nb)
            big += nh > nb
            Mb += bb["medals"]["total"]
            Ab += nb
            Mh += hm["medals"]["total"]
            Ah += nh
        assert a["gameIds"] == ids
        assert (a["hosts"], a["biggerAtHome"]) == (hosts_, bigger) == (len(ids), big)
        assert round(a["medianRatio"], 2) == ratio
        assert abs(a["medianRatio"] - float(np.median(ratios))) < 1e-5
        assert round(a["medalsPer100Before"], 1) == mb and round(a["medalsPer100Home"], 1) == mh
        assert abs(a["medalsPer100Before"] - 100 * Mb / Ab) < 1e-5
        assert abs(a["medalsPer100Home"] - 100 * Mh / Ah) < 1e-5


def findings_by_id(data):
    return {f["id"]: f for f in data["findings"]}


def test_findings_well_formed(data):
    fs = data["findings"]
    assert fs and len({f["id"] for f in fs}) == len(fs)
    for f in fs:
        assert all(isinstance(f[k], str) and f[k] for k in ("id", "claim", "citation", "url"))
    ids = findings_by_id(data)
    for k in ("china-judged-2004-2008-2012", "china-objective-2004-2008-2012", "italy-2026-judged-share",
              "balmer-2003-summer", "balmer-2001-winter", "pettigrew-reiche-2016"):
        assert k in ids


def china_sport_counts(year):
    t = open(os.path.join(WIKI, f"China_at_the_{year}_Summer_Olympics.wiki"), encoding="utf-8").read()
    i = t.find("Medals by sport")
    blk = t[i:]
    blk = blk[: blk.find("\n|}")]
    out = {}
    for row in blk.split("\n|-"):
        m = re.search(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", row)
        tot = re.findall(r"'''(\d+)'''", row)
        if m and tot:
            name = (m.group(2) or m.group(1)).strip()
            out[name] = int(tot[-1])
    return out


def test_china_locked_judged_and_objective_series(data, tt):
    ids = findings_by_id(data)
    judged = ids["china-judged-2004-2008-2012"]["claim"]
    objective = ids["china-objective-2004-2008-2012"]["claim"]
    assert "14 (2004) -> 34 (2008; 20 gold, 4 silver, 10 bronze) -> 27 (2012)" in judged
    assert "12 (2004) -> 16 (2008; 6 gold, 5 silver, 5 bronze) -> 27 (2012)" in objective
    assert 20 + 4 + 10 == 34 and 6 + 5 + 5 == 16

    m = tt[tt.medal.notna()].drop_duplicates(["games", "event", "medal", "noc"])
    judged_sports = ["Gymnastics", "Trampolining", "Rhythmic Gymnastics", "Diving", "Boxing", "Synchronized Swimming"]
    series_j = []
    for y in (2004, 2008, 2012):
        c = m[(m.year == y) & (m.season == "Summer") & (m.noc == "CHN")]
        series_j.append(int(c.sport.isin(judged_sports).sum()))
    assert series_j == [14, 34, 27]
    c2004 = m[(m.year == 2004) & (m.season == "Summer") & (m.noc == "CHN")]
    assert int(c2004.sport.isin(["Weightlifting", "Swimming", "Athletics"]).sum()) == 12
    c2008 = m[(m.year == 2008) & (m.season == "Summer") & (m.noc == "CHN")]
    gym = c2008.sport.value_counts()
    assert (gym["Gymnastics"], gym["Trampolining"], gym["Rhythmic Gymnastics"]) == (14, 3, 1)
    assert (gym["Diving"], gym["Boxing"], gym["Synchronized Swimming"]) == (11, 4, 1)

    by = {g["id"]: g for g in data["games"]}
    assert by["2008-summer"]["baselineBefore"]["sportSplit"]["judged"] == {"host": 14, "awarded": 128}
    assert by["2008-summer"]["home"]["sportSplit"]["judged"] == {"host": 34, "awarded": 128}
    assert by["2008-summer"]["home"]["sportSplit"]["timed"]["host"] == 21  # wider timed group, not the narrow 16
    assert by["2008-summer"]["after"]["sportSplit"] is None  # China 2012 does not reconcile (88 vs 92)


def test_china_wikipedia_sport_tables_consistent_with_locked_numbers():
    c04, c08 = china_sport_counts(2004), china_sport_counts(2008)
    assert c08, "could not parse China 2008 medals-by-sport table"
    assert c08.get("Weightlifting") == 6, c08
    assert c08.get("Diving") == 11 and c08.get("Boxing") == 4, c08
    judged = lambda c: sum(v for k, v in c.items() if k.lower() in (
        "gymnastics", "trampolining", "trampoline", "rhythmic gymnastics", "diving", "boxing"))
    assert judged(c08) + 1 == 34, c08  # +1 synchronised swimming bronze folded into the Swimming row
    assert judged(c04) == 14, c04


def italy_2026_by_sport():
    t = open(os.path.join(WIKI, "Italy_at_the_2026_Winter_Olympics.wiki"), encoding="utf-8").read()
    i = t.find("Medals by sport")
    blk = t[i:]
    blk = blk[: blk.find("\n|}")]
    out = {}
    for row in blk.split("\n|-"):
        m = re.search(r"\[\[[^\]|]+\|([^\]]+)\]\]", row)
        tot = re.findall(r"'''(\d+)'''", row)
        if m and tot:
            out[m.group(1).strip()] = int(tot[-1])
    return out


def test_italy_2026_finding(data):
    sp = italy_2026_by_sport()
    sp.pop("Total", None)
    assert sum(sp.values()) == 30, sp
    assert (sp["Freestyle skiing"], sp["Snowboarding"], sp["Figure skating"]) == (3, 3, 1)
    assert "7 of its 30 medals" in findings_by_id(data)["italy-2026-judged-share"]["claim"]
    by = {g["id"]: g for g in data["games"]}
    assert by["2026-winter"]["home"]["medals"]["total"] == 30
    assert by["2026-winter"]["home"]["sportSplit"] is None


def test_japan_1998_finding(data):
    t = open(os.path.join(WIKI, "Japan_at_the_1998_Winter_Olympics.wiki"), encoding="utf-8").read()
    assert "Ski jumping" in t
    assert "1 (1994) -> 4 (Nagano 1998) -> 0 (2002)" in findings_by_id(data)["japan-1998-ski-jumping"]["claim"]


def test_report_citations_present_in_report():
    report = open(os.path.join(WIKI, "report.md"), encoding="utf-8").read()
    for needle in ("Balmer, Nevill & Williams (2003)", "Pettigrew & Reiche (2016)", "+162 athletes", "7 of the 30",
                   "8 of the 15"):
        assert needle in report, needle
