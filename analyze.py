"""Statistical analysis of the Olympic host advantage.

Reads olympic_hosts.json, writes stats_summary.json.

Comparisons
  prev        : host Games (t0) vs the previous Games of the same season (t-1)
  surrounding : host Games (t0) vs the average of the previous and next Games of the same season

Absence handling (boycotts / post-war bans), two modes:
  literal : t-1 / t+1 exactly as recorded; a host that did not attend has 0 medals there
  attend  : if the host did not attend t-1 or t+1, use its nearest same-season Games it DID attend
            (e.g. USA 1984 -> compare with 1976; USSR 1980 -> compare with 1988; Canada 1976 -> 1984)

Metrics (for gold, silver, bronze, total)
  count        : raw medal count
  share_pp     : share of all medals of that colour awarded at those Games, in percentage points
  share_rel    : relative lift in share, (t0 - base) / base, in %  (hosts with base share 0 excluded)
"""
import json
import math
import numpy as np
from scipy import stats

D = json.load(open("olympic_hosts.json"))
HOSTS = D["hosts"]
COLORS = ["gold", "silver", "bronze", "total"]

SUBSETS = {
    "all_games": lambda h: True,
    "summer_only": lambda h: h["season"] == "Summer",
    "winter_only": lambda h: h["season"] == "Winter",
    "clean_modern_excl_1904_1980_1984": lambda h: not h["exclude_from_clean_modern"],
    "clean_modern_summer": lambda h: h["season"] == "Summer" and not h["exclude_from_clean_modern"],
    "clean_modern_winter": lambda h: h["season"] == "Winter" and not h["exclude_from_clean_modern"],
    "post_1948": lambda h: h["post_1948"],
    "post_1948_excl_1980_1984": lambda h: h["post_1948"] and not h["exclude_from_clean_modern"],
    "since_1992": lambda h: h["year"] >= 1992,
}

def label(h):
    return f"{h['city']} {h['year']} ({h['country']})"

def pick(h, side, mode):
    snap = h["t_minus_1"] if side == "before" else h["t_plus_1"]
    if snap is None:
        return None
    if mode == "attend" and not snap["competed"]:
        return h["nearest_appearance_before"] if side == "before" else h["nearest_appearance_after"]
    return snap

def value(snap, color, metric):
    if metric == "count":
        return float(snap[color])
    key = "medal_share_pct" if color == "total" else f"{color}_share_pct"
    return float(snap[key])

def pairs(hosts, comparison, mode):
    rows = []
    for h in hosts:
        t0 = h["t_0"]
        b = pick(h, "before", mode)
        if comparison == "prev":
            if b is None:
                continue
            base = {c: None for c in COLORS}
            rows.append((h, t0, [b]))
        else:
            a = pick(h, "after", mode)
            if b is None or a is None:
                continue
            rows.append((h, t0, [b, a]))
    return rows

def describe(diffs):
    d = np.asarray(diffs, dtype=float)
    n = len(d)
    out = {"n": n}
    if n == 0:
        return out
    mean = float(d.mean())
    out["mean_diff"] = round(mean, 3)
    out["median_diff"] = round(float(np.median(d)), 3)
    if n >= 2:
        sd = float(d.std(ddof=1))
        out["sd_diff"] = round(sd, 3)
        if sd > 0:
            t, p = stats.ttest_1samp(d, 0.0)
            se = sd / math.sqrt(n)
            tcrit = stats.t.ppf(0.975, n - 1)
            out["t"] = round(float(t), 3)
            out["t_df"] = n - 1
            out["t_p_two_sided"] = float(f"{p:.3g}")
            out["ci95_mean_diff"] = [round(mean - tcrit * se, 3), round(mean + tcrit * se, 3)]
            out["cohens_dz"] = round(mean / sd, 3)
        nz = d[d != 0]
        if len(nz) >= 1:
            try:
                w = stats.wilcoxon(d, zero_method="wilcox", alternative="two-sided", method="approx" if n > 25 else "auto")
                out["wilcoxon_W"] = round(float(w.statistic), 3)
                out["wilcoxon_p_two_sided"] = float(f"{w.pvalue:.3g}")
            except ValueError as e:
                out["wilcoxon_error"] = str(e)
        try:
            bs = stats.binomtest(int((d > 0).sum()), int((d != 0).sum()), 0.5)
            out["sign_test_p_two_sided"] = float(f"{bs.pvalue:.3g}")
        except Exception:
            pass
    out["hosts_more"] = int((d > 0).sum())
    out["hosts_same"] = int((d == 0).sum())
    out["hosts_fewer"] = int((d < 0).sum())
    return out

def run(hosts, comparison, mode):
    prs = pairs(hosts, comparison, mode)
    res = {"hosts_in_comparison": [label(h) for h, _, _ in prs]}
    for color in COLORS:
        res[color] = {}
        for metric in ("count", "share_pp", "share_rel"):
            diffs, detail = [], []
            base_vals, t0_vals = [], []
            for h, t0, bases in prs:
                v0 = value(t0, color, "share_pp" if metric != "count" else "count")
                vb = float(np.mean([value(b, color, "share_pp" if metric != "count" else "count") for b in bases]))
                if metric == "share_rel":
                    if vb == 0:
                        continue
                    diff = 100 * (v0 - vb) / vb
                else:
                    diff = v0 - vb
                diffs.append(diff)
                base_vals.append(vb); t0_vals.append(v0)
                detail.append({"host": label(h), "baseline": round(vb, 3), "host_games": round(v0, 3), "diff": round(diff, 3),
                               "baseline_years": [b["year"] for b in bases]})
            r = describe(diffs)
            if diffs:
                r["mean_baseline"] = round(float(np.mean(base_vals)), 3)
                r["mean_host_games"] = round(float(np.mean(t0_vals)), 3)
                if metric != "share_rel" and np.mean(base_vals) != 0:
                    r["ratio_of_means_pct_lift"] = round(100 * (np.mean(t0_vals) / np.mean(base_vals) - 1), 1)
                if metric == "share_rel":
                    r["median_relative_lift_pct"] = r.pop("median_diff")
                    r["mean_relative_lift_pct"] = r.pop("mean_diff")
            r["per_host"] = detail
            res[color][metric] = r
    return res

summary = {"metadata": {
    "question": "Is there an advantage to hosting the Olympics? Do hosts win more gold (silver, bronze) medals?",
    "method": "Within-country paired comparisons. Each host country is its own control: its medal haul at the Games it hosted vs its haul at the previous Games of the same season, and vs the average of the previous and next Games of the same season. Medal share controls for the growth in the number of events.",
    "tests": "Paired t-test (t, two-sided p) on the differences, Wilcoxon signed-rank test (normal approximation when n > 25), 95% CI for the mean difference (t-based), Cohen's dz = mean(diff)/sd(diff), sign test, and the kid-friendly count 'X of Y hosts won more'.",
    "absence_modes": {
        "literal": "previous/next Games exactly; a host that did not attend has 0 medals there",
        "attend": "if the host did not attend the neighbouring Games, its nearest same-season Games it did attend is used instead",
    },
    "subsets": {
        "clean_modern_excl_1904_1980_1984": "all hosts except Summer 1904 St. Louis, Summer 1980 Moscow, Summer 1984 Los Angeles",
        "note": "Winter 1980/1984 had no comparable boycott; the exclusion applies to the Summer hosts named.",
    },
}, "results": {}}

for sname, fn in SUBSETS.items():
    hs = [h for h in HOSTS if fn(h)]
    summary["results"][sname] = {}
    for mode in ("literal", "attend"):
        summary["results"][sname][mode] = {}
        for comp in ("prev", "surrounding"):
            summary["results"][sname][mode][comp] = run(hs, comp, mode)

# ---------- biggest winners / flops (attend mode, share and count) ----------
def ranking(comparison):
    out = []
    for h, t0, bases in pairs(HOSTS, comparison, "attend"):
        row = {"host": label(h), "season": h["season"], "year": h["year"], "baseline_years": [b["year"] for b in bases]}
        for c in COLORS:
            v0 = t0[c]; vb = float(np.mean([b[c] for b in bases]))
            row[f"{c}_baseline"] = vb; row[f"{c}_host"] = v0; row[f"{c}_diff"] = round(v0 - vb, 2)
            k = "medal_share_pct" if c == "total" else f"{c}_share_pct"
            s0 = t0[k]; sb = float(np.mean([b[k] for b in bases]))
            row[f"{c}_share_baseline_pct"] = round(sb, 2); row[f"{c}_share_host_pct"] = round(s0, 2)
            row[f"{c}_share_diff_pp"] = round(s0 - sb, 2)
            row[f"{c}_share_ratio"] = round(s0 / sb, 2) if sb > 0 else None
        out.append(row)
    return out

rk_prev = ranking("prev")
rk_surr = ranking("surrounding")
def top(rows, key, n=8, reverse=True):
    return sorted(rows, key=lambda r: (r[key] if r[key] is not None else -1e9), reverse=reverse)[:n]

summary["rankings"] = {
    "prev_all": rk_prev,
    "surrounding_all": rk_surr,
    "biggest_gold_jumps_vs_prev_count": top(rk_prev, "gold_diff"),
    "biggest_gold_jumps_vs_prev_share_pp": top(rk_prev, "gold_share_diff_pp"),
    "biggest_gold_jumps_vs_prev_share_ratio": top([r for r in rk_prev if r["gold_share_ratio"] is not None], "gold_share_ratio"),
    "biggest_gold_drops_or_smallest_gains_vs_prev_count": top(rk_prev, "gold_diff", reverse=False),
    "biggest_gold_drops_or_smallest_gains_vs_prev_share_pp": top(rk_prev, "gold_share_diff_pp", reverse=False),
    "biggest_gold_jumps_vs_surrounding_share_pp": top(rk_surr, "gold_share_diff_pp"),
    "biggest_gold_drops_vs_surrounding_share_pp": top(rk_surr, "gold_share_diff_pp", reverse=False),
    "total_medals_vs_surrounding_share_pp_desc": top(rk_surr, "medal_share_diff_pp" if "medal_share_diff_pp" in rk_surr[0] else "total_share_diff_pp", n=60),
}

# ---------- persistence: is the boost temporary? (t+1 vs t-1, attend mode) ----------
persist = []
for h in HOSTS:
    b = pick(h, "before", "attend"); a = pick(h, "after", "attend")
    if b is None or a is None:
        continue
    persist.append({"host": label(h), "before": b["year"], "after": a["year"],
                    "gold_share_after_minus_before_pp": round(a["gold_share_pct"] - b["gold_share_pct"], 3),
                    "medal_share_after_minus_before_pp": round(a["medal_share_pct"] - b["medal_share_pct"], 3),
                    "gold_after_minus_before": a["gold"] - b["gold"]})
summary["persistence_after_minus_before"] = {
    "note": "If the host boost were permanent, t+1 would stay above t-1. Positive = still above pre-hosting level 4 years after hosting.",
    "gold_share_pp": describe([p["gold_share_after_minus_before_pp"] for p in persist]),
    "medal_share_pp": describe([p["medal_share_after_minus_before_pp"] for p in persist]),
    "gold_count": describe([p["gold_after_minus_before"] for p in persist]),
    "per_host": persist,
}

json.dump(summary, open("stats_summary.json", "w"), indent=2, ensure_ascii=False)

# ---------- console digest ----------
def fmt(r):
    if r.get("n", 0) < 2:
        return f"n={r.get('n')}"
    md = r.get("mean_diff", r.get("mean_relative_lift_pct"))
    return (f"n={r['n']:2d} mean={md:+7.2f} CI[{r['ci95_mean_diff'][0]:+.2f},{r['ci95_mean_diff'][1]:+.2f}] "
            f"t={r['t']:+.2f} p={r['t_p_two_sided']:.3g} W={r.get('wilcoxon_W')} wp={r.get('wilcoxon_p_two_sided')} "
            f"dz={r['cohens_dz']:+.2f} more/same/less={r['hosts_more']}/{r['hosts_same']}/{r['hosts_fewer']}")

for sname in SUBSETS:
    for mode in ("literal", "attend"):
        for comp in ("prev", "surrounding"):
            print(f"\n### {sname} | {mode} | {comp}")
            R = summary["results"][sname][mode][comp]
            for c in COLORS:
                for m in ("count", "share_pp", "share_rel"):
                    print(f"  {c:6s} {m:9s} {fmt(R[c][m])}")
print("\n### persistence", {k: fmt(v) for k, v in summary["persistence_after_minus_before"].items() if isinstance(v, dict)})

# ---------- headline block + kid-friendly statements ----------
def kid(sname, mode, comp, color, metric="count"):
    r = summary["results"][sname][mode][comp][color][metric]
    when = "4 years earlier" if comp == "prev" else "at the Games just before and just after"
    unit = "" if metric == "count" else " (share of all medals)"
    return f"{r['hosts_more']} out of {r['n']} host countries won MORE {color} medals{unit} at home than {when}."

H = {}
for sname in SUBSETS:
    H[sname] = {}
    for comp in ("prev", "surrounding"):
        R = summary["results"][sname]["attend"][comp]
        H[sname][comp] = {c: {
            "count_mean_diff": R[c]["count"].get("mean_diff"), "count_ci95": R[c]["count"].get("ci95_mean_diff"),
            "count_t_p": R[c]["count"].get("t_p_two_sided"), "count_wilcoxon_p": R[c]["count"].get("wilcoxon_p_two_sided"),
            "count_dz": R[c]["count"].get("cohens_dz"),
            "mean_baseline_count": R[c]["count"].get("mean_baseline"), "mean_host_count": R[c]["count"].get("mean_host_games"),
            "count_lift_pct": R[c]["count"].get("ratio_of_means_pct_lift"),
            "share_pp_mean_diff": R[c]["share_pp"].get("mean_diff"), "share_pp_ci95": R[c]["share_pp"].get("ci95_mean_diff"),
            "share_pp_t_p": R[c]["share_pp"].get("t_p_two_sided"), "share_pp_wilcoxon_p": R[c]["share_pp"].get("wilcoxon_p_two_sided"),
            "share_lift_pct": R[c]["share_pp"].get("ratio_of_means_pct_lift"),
            "hosts_more": R[c]["count"]["hosts_more"], "hosts_same": R[c]["count"]["hosts_same"],
            "hosts_fewer": R[c]["count"]["hosts_fewer"], "n": R[c]["count"]["n"],
            "kid_statement": kid(sname, "attend", comp, c),
        } for c in COLORS}
summary["headline"] = {"primary_mode": "attend (boycott/ban absences replaced by nearest attended Games)", "by_subset": H}
json.dump(summary, open("stats_summary.json", "w"), indent=2, ensure_ascii=False)
print("\nHEADLINES")
for sname in SUBSETS:
    for comp in ("prev", "surrounding"):
        g = H[sname][comp]["gold"]
        print(sname, comp, g["kid_statement"])
