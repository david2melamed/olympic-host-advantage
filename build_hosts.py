"""Build olympic_hosts.json from raw Wikipedia medal-table wikitext (raw/*.json)."""
import json
from parse_tables import load, SUMMER, WINTER

HOSTS = {
 "Summer": [
  (1896,"Athens","Greece","GRE"),(1900,"Paris","France","FRA"),(1904,"St. Louis","United States","USA"),
  (1908,"London","Great Britain","GBR"),(1912,"Stockholm","Sweden","SWE"),(1920,"Antwerp","Belgium","BEL"),
  (1924,"Paris","France","FRA"),(1928,"Amsterdam","Netherlands","NED"),(1932,"Los Angeles","United States","USA"),
  (1936,"Berlin","Germany","GER"),(1948,"London","Great Britain","GBR"),(1952,"Helsinki","Finland","FIN"),
  (1956,"Melbourne","Australia","AUS"),(1960,"Rome","Italy","ITA"),(1964,"Tokyo","Japan","JPN"),
  (1968,"Mexico City","Mexico","MEX"),(1972,"Munich","West Germany","FRG"),(1976,"Montreal","Canada","CAN"),
  (1980,"Moscow","Soviet Union","URS"),(1984,"Los Angeles","United States","USA"),(1988,"Seoul","South Korea","KOR"),
  (1992,"Barcelona","Spain","ESP"),(1996,"Atlanta","United States","USA"),(2000,"Sydney","Australia","AUS"),
  (2004,"Athens","Greece","GRE"),(2008,"Beijing","China","CHN"),(2012,"London","Great Britain","GBR"),
  (2016,"Rio de Janeiro","Brazil","BRA"),(2020,"Tokyo","Japan","JPN"),(2024,"Paris","France","FRA")],
 "Winter": [
  (1924,"Chamonix","France","FRA"),(1928,"St. Moritz","Switzerland","SUI"),(1932,"Lake Placid","United States","USA"),
  (1936,"Garmisch-Partenkirchen","Germany","GER"),(1948,"St. Moritz","Switzerland","SUI"),(1952,"Oslo","Norway","NOR"),
  (1956,"Cortina d'Ampezzo","Italy","ITA"),(1960,"Squaw Valley","United States","USA"),(1964,"Innsbruck","Austria","AUT"),
  (1968,"Grenoble","France","FRA"),(1972,"Sapporo","Japan","JPN"),(1976,"Innsbruck","Austria","AUT"),
  (1980,"Lake Placid","United States","USA"),(1984,"Sarajevo","Yugoslavia","YUG"),(1988,"Calgary","Canada","CAN"),
  (1992,"Albertville","France","FRA"),(1994,"Lillehammer","Norway","NOR"),(1998,"Nagano","Japan","JPN"),
  (2002,"Salt Lake City","United States","USA"),(2006,"Turin","Italy","ITA"),(2010,"Vancouver","Canada","CAN"),
  (2014,"Sochi","Russia","RUS"),(2018,"Pyeongchang","South Korea","KOR"),(2022,"Beijing","China","CHN"),
  (2026,"Milano Cortina","Italy","ITA")],
}
YEARS = {"Summer": SUMMER, "Winter": WINTER}

# Successor / neutral-flag codes that represent the same country in neighbouring Games.
ALIASES = {"RUS": ["RUS", "OAR", "ROC"]}

# Games in which a host country did NOT take part (so a 0 there is an absence, not a performance).
ABSENT = {
 ("Summer", 1904, "FRA"): "France boycotted the 1904 St. Louis Games",
 ("Summer", 1948, "GER"): "Germany was not invited to the 1948 Games after WWII",
 ("Winter", 1948, "GER"): "Germany was not invited to the 1948 Games after WWII",
 ("Summer", 1980, "USA"): "United States led the boycott of the 1980 Moscow Games",
 ("Summer", 1980, "CAN"): "Canada joined the boycott of the 1980 Moscow Games",
 ("Summer", 1984, "URS"): "Soviet Union led the boycott of the 1984 Los Angeles Games",
}

ANOMALIES = {
 ("Summer", 1896): ["First modern Games; no previous Games of the same season."],
 ("Summer", 1900): ["Early Games with loosely defined events; France's next appearance (1904) was a boycott."],
 ("Summer", 1904): ["Only ~12 nations took part; ~80%+ of athletes were American; most Europeans did not travel. Extreme host skew."],
 ("Summer", 1908): ["Great Britain sent only 1 athlete to 1904, so its 'before' baseline is near zero."],
 ("Summer", 1920): ["Previous Games were 1912 (1916 cancelled, WWI) - 8-year gap."],
 ("Summer", 1936): ["Nazi Germany as host; Germany was excluded from the next Games (1948)."],
 ("Summer", 1948): ["Previous Games were 1936 (1940/1944 cancelled, WWII) - 12-year gap; Germany and Japan absent."],
 ("Winter", 1924): ["First Winter Games; no previous Games of the same season."],
 ("Winter", 1936): ["Germany excluded from the next Games (1948)."],
 ("Winter", 1948): ["Previous Games were 1936 (1940/1944 cancelled, WWII) - 12-year gap."],
 ("Summer", 1976): ["Canada won 0 gold medals as host; 22 African nations boycotted."],
 ("Summer", 1980): ["US-led boycott (~65 nations absent); Soviet bloc faced weakened opposition."],
 ("Summer", 1984): ["Soviet-led boycott (USSR, GDR etc. absent); USA had boycotted 1980, so its previous appearance was 1976."],
 ("Summer", 2020): ["Held in 2021 (COVID-19), largely without spectators - weakened crowd effect."],
 ("Winter", 2022): ["Held under COVID-19 restrictions, largely without spectators."],
 ("Summer", 2024): ["Most recent Summer Games; no next Games yet (LA 2028)."],
 ("Winter", 2026): ["Most recent Winter Games; no next Games yet (2030)."],
 ("Winter", 2014): ["Russia's next appearance (2018) was as 'Olympic Athletes from Russia' (OAR) after the doping suspension; OAR counted as Russia here."],
}

TABLES = {(s, y): load(s, y) for s in YEARS for y in YEARS[s]}

def totals(season, year):
    rows = TABLES[(season, year)]["rows"]
    g = sum(v["gold"] for v in rows.values()); s = sum(v["silver"] for v in rows.values()); b = sum(v["bronze"] for v in rows.values())
    return g, s, b, g + s + b

def country_medals(season, year, noc):
    rows = TABLES[(season, year)]["rows"]
    code = noc
    for a in ALIASES.get(noc, [noc]):
        if a in rows:
            code = a; break
    m = rows.get(code, {"gold": 0, "silver": 0, "bronze": 0})
    return code, m

def snapshot(season, year, noc):
    if year is None:
        return None
    code, m = country_medals(season, year, noc)
    g, s, b, t = totals(season, year)
    tot = m["gold"] + m["silver"] + m["bronze"]
    absent = ABSENT.get((season, year, noc))
    competed = absent is None
    return {
        "year": year,
        "noc_code_in_table": code if code in TABLES[(season, year)]["rows"] else None,
        "competed": competed,
        "absence_reason": absent,
        "gold": m["gold"], "silver": m["silver"], "bronze": m["bronze"], "total": tot,
        "games_total_gold_awarded": g, "games_total_silver_awarded": s, "games_total_bronze_awarded": b,
        "games_total_medals_awarded": t,
        "gold_share_pct": round(100 * m["gold"] / g, 3),
        "silver_share_pct": round(100 * m["silver"] / s, 3),
        "bronze_share_pct": round(100 * m["bronze"] / b, 3),
        "medal_share_pct": round(100 * tot / t, 3),
    }

out = {"metadata": {
    "generated": "2026-12-24",
    "source": "Wikipedia medal tables for each Games ('YYYY Summer/Winter Olympics medal table'), which state they are based on IOC medal tables and include post-Games doping reallocations as of retrieval date. Retrieved via the Wikipedia API on 2026-12-24.",
    "source_url_pattern": "https://en.wikipedia.org/wiki/{year}_{Season}_Olympics_medal_table",
    "cross_checks": [
        "Milano Cortina 2026: Italy 10-6-14, totals 116/118/115 = 349 - matches NBC Olympics final medal count and CONI.",
        "Paris 2024: France 16-26-22 = 64 - matches El Pais medal tracker.",
        "Tokyo 2020: Japan 27-14-17, France 10-12-11 - matches NBC Olympics.",
        "Beijing 2008 China 48-22-30, GB 19-13-19; London 2012 GB 29-18-18, China 39-31-22; Athens 2004 China 32-17-14; Rio 2016 Japan 12-8-21, Brazil 7-6-6; Vancouver 2010 Canada 14-7-5; Turin 2006 Canada 7-10-7, Italy 5-0-6; Sochi 2014 Canada 10-10-5; Beijing 2022 Italy 2-7-8; Montreal 1976 Canada 0-5-6; Moscow 1980 USSR 80-69-46; LA 1984 USA 83-61-30 - all match the rendered Wikipedia tables / commonly published figures.",
    ],
    "notes": [
        "total_gold_awarded / total_medals_awarded are sums over every row of the medal table, including mixed teams (ZZX, early Games) and Individual Neutral Athletes (AIN, 2024/2026).",
        "Shares are percentages of all medals awarded at those Games.",
        "t_minus_1 / t_plus_1 are the previous / next Games of the SAME season (so 1920's previous is 1912 and 1948's previous is 1936).",
        "If the host country did not compete at a neighbouring Games (boycott or ban), its medals there are 0 and 'competed' is false; 'nearest_appearance_*' gives the closest same-season Games it did attend.",
        "Doping reallocations years later mean some counts differ from the figures published at the time (e.g. London 2012 China 38 -> 39 gold).",
    ],
}, "hosts": []}

for season in ("Summer", "Winter"):
    ys = YEARS[season]
    for (year, city, country, noc) in HOSTS[season]:
        i = ys.index(year)
        assert TABLES[(season, year)]["host"] == [noc], (season, year, TABLES[(season, year)]["host"])
        tm1 = ys[i-1] if i > 0 else None
        tp1 = ys[i+1] if i + 1 < len(ys) else None
        rec = {"year": year, "season": season, "city": city, "country": country, "noc": noc}
        t0 = snapshot(season, year, noc)
        rec.update({"gold": t0["gold"], "silver": t0["silver"], "bronze": t0["bronze"], "total": t0["total"],
                    "total_gold_awarded": t0["games_total_gold_awarded"], "total_medals_awarded": t0["games_total_medals_awarded"]})
        rec["t_minus_1"] = snapshot(season, tm1, noc)
        rec["t_0"] = t0
        rec["t_plus_1"] = snapshot(season, tp1, noc)
        # nearest appearances actually attended
        def nearest(rng):
            for j in rng:
                snap = snapshot(season, ys[j], noc)
                if snap["competed"]:
                    return snap
            return None
        rec["nearest_appearance_before"] = nearest(range(i-1, -1, -1))
        rec["nearest_appearance_after"] = nearest(range(i+1, len(ys)))
        flags = list(ANOMALIES.get((season, year), []))
        for lab, snap in (("previous", rec["t_minus_1"]), ("next", rec["t_plus_1"])):
            if snap and not snap["competed"]:
                flags.append(f"Host country did not compete at the {lab} Games ({snap['year']}): {snap['absence_reason']}.")
        rec["anomaly_flags"] = flags
        rec["exclude_from_clean_modern"] = (season == "Summer" and year in (1904, 1980, 1984))
        rec["post_1948"] = year >= 1948
        out["hosts"].append(rec)

json.dump(out, open("olympic_hosts.json", "w"), indent=2, ensure_ascii=False)
print("hosts:", len(out["hosts"]))
