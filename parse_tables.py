import json, re
SUMMER = [1896,1900,1904,1908,1912,1920,1924,1928,1932,1936,1948,1952,1956,1960,1964,1968,1972,1976,1980,1984,1988,1992,1996,2000,2004,2008,2012,2016,2020,2024]
WINTER = [1924,1928,1932,1936,1948,1952,1956,1960,1964,1968,1972,1976,1980,1984,1988,1992,1994,1998,2002,2006,2010,2014,2018,2022,2026]
def load(season, y):
    t = json.load(open(f"raw/{season}_{y}.json"))["parse"]["wikitext"]
    blk = t[t.find("{{Medals table"):]
    blk = blk[:blk.find("\n}}")]
    rows = {}
    for m, c, v in re.findall(r"(gold|silver|bronze)_(\w+)\s*=\s*(\d+)", blk):
        rows.setdefault(c, {"gold":0,"silver":0,"bronze":0})[m] = int(v)
    skip = re.findall(r"skip_(\w+)\s*=\s*yes", blk, re.I)
    host = [h.upper() for h in re.findall(r"host_(\w+)\s*=\s*yes", blk, re.I)]
    return {"rows": rows, "skip": skip, "host": host}
