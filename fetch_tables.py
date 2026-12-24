import json, re, os, time, urllib.request, urllib.parse
UA = "olympic-host-research/1.0 (personal research)"
SUMMER = [1896,1900,1904,1908,1912,1920,1924,1928,1932,1936,1948,1952,1956,1960,1964,1968,1972,1976,1980,1984,1988,1992,1996,2000,2004,2008,2012,2016,2020,2024]
WINTER = [1924,1928,1932,1936,1948,1952,1956,1960,1964,1968,1972,1976,1980,1984,1988,1992,1994,1998,2002,2006,2010,2014,2018,2022,2026]
os.makedirs("raw", exist_ok=True)
def get(page):
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action":"parse","page":page,"prop":"wikitext","format":"json","formatversion":"2","redirects":"1"})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    return json.load(urllib.request.urlopen(req, timeout=60))
for season, years in (("Summer", SUMMER), ("Winter", WINTER)):
    for y in years:
        page = f"{y} {season} Olympics medal table"
        fn = f"raw/{season}_{y}.json"
        if os.path.exists(fn): continue
        d = get(page)
        json.dump(d, open(fn, "w"))
        time.sleep(0.3)
print("done")
