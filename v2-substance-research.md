# Olympic Host Advantage v2: what a home gold costs, what buys it, what comes next

Compiled Dec 24, 2026. Medal counts come from our parsed tables (`/workspace/olympics-host/rows.json`, `games.json`), which reflect later doping reallocations. Every derived number is recomputed by `v2-research-sources/compute_v2.py` or shown inline. G = gold, T = total. t-1 / t0 / t+1 = Games before, at home, after.

## The four findings worth building on

1. **Britain gained +10 golds twice, at very different prices.** Before Beijing 2008, UK Sport's sport-level funding rose by £155M and Britain went from 9 to 19 golds, away from home. Hosting London 2012 cost $16.8B (2022 USD) and Britain went from 19 to 29.
2. **An extra home gold has cost about $1.5B in Games spending, ranging from $0.46B (Vancouver) to $5.9B (Rio).** Montreal 1976 spent $7.1B and won zero golds.
3. **The surge survived near-empty stands twice.** Japan went 12 to 27 golds at Tokyo 2020. China went 1 to 9 at Beijing 2022.
4. **For LA 2028, history points to about 47-50 US golds, with a plausible range of 46-57.** The last US home Summer Games, Atlanta 1996, added 7 golds but lost 7 total medals.

"Cost per extra gold" is a ratio, not a causal price. Cities do not host only to win medals.

---

## 1. The price of a home gold

**Cost definition.** Budzier & Flyvbjerg, *The Oxford Olympics Study 2024: Are Cost and Cost Overrun at the Games Coming Down?*, Table 1, **constant 2022 USD**. It covers operating costs plus direct capital costs (venues, villages, media centre). It **excludes** roads, rail, airports and hotels. https://arxiv.org/abs/2406.01714 (This is the current edition. *Regression to the Tail* is the earlier 2020 paper; do not mix their figures.)

**Formulas.** A = cost / (t0 - t-1). B = cost / (t0 - average of t-1 and t+1).

| Games | Cost, $B 2022 | Gold t-1 / t0 / t+1 | Total t-1 / t0 / t+1 | Extra G / T | A: $B per extra gold | A: $B per extra medal | B: $B per extra gold |
|---|---|---|---|---|---|---|---|
| Vancouver 2010 | 3.2 | 7 / 14 / 10 | 24 / 26 / 25 | 7 / 2 | **0.46** | 1.60 | 0.58 |
| Beijing 2008 | 8.3 | 32 / 48 / 39 | 63 / 100 / 92 | 16 / 37 | **0.52** | 0.22 | 0.66 |
| Tokyo 2020 | 13.7 | 12 / 27 / 20 | 41 / 58 / 45 | 15 / 17 | **0.91** | 0.81 | 1.25 |
| Beijing 2022 | 8.7 | 1 / 9 / 5 | 9 / 15 / 15 | 8 / 6 | **1.09** | 1.45 | 1.45 |
| Paris 2024* | 8.7 | 10 / 16 / n/a | 33 / 64 / n/a | 6 / 31 | **1.45** | 0.28 | n/a |
| Athens 2004 | 3.1 | 4 / 6 / 0 | 13 / 16 / 3 | 2 / 3 | **1.55** | 1.03 | 0.78 |
| London 2012 | 16.8 | 19 / 29 / 27 | 51 / 65 / 67 | 10 / 14 | **1.68** | 1.20 | 2.80 |
| PyeongChang 2018 | 3.4 | 3 / 5 / 2 | 8 / 17 / 9 | 2 / 9 | **1.70** | 0.38 | 1.36 |
| Sochi 2014** | 28.9 | 2 / 10 / n/a | 13 / 29 / n/a | 8 / 16 | **3.61** | 1.81 | n/a |
| Rio 2016 | 23.6 | 3 / 7 / 7 | 17 / 19 / 21 | 4 / 2 | **5.90** | 11.80 | 11.80 |
| *Montreal 1976* | 7.1 | 0 / 0 / boycott | 5 / 11 / boycott | 0 / 6 | **undefined (∞)** | 1.18 | n/a |

\* The study says Paris costs are still partly estimates.
\** Russia's 2018 team competed as OAR under sanctions, so B is not a fair comparison. Doping cases have moved Sochi-era counts.

- **Pooled, ten modern hosts:** $118.4B / 78 extra golds = **$1.52B per extra gold**. The median host is $1.50B.
- **Sharpest contrast:** Rio's ratio is **12.9 times** Vancouver's ($5.90B vs $0.457B). Rio's baseline B is $11.8B because Brazil won 7 golds again in Tokyo.
- **Athens warning:** measure B makes Athens look cheap only because Greece collapsed to 0 golds afterwards. Lead with A.

**Wider or audited bills (different definitions; never put these in the table above)**

| Games | Figure | What it covers | Per extra gold |
|---|---|---|---|
| Tokyo 2020 | ¥1.6989T | Direct costs per Japan's Board of Audit, vs ¥1.4238T reported by organisers | ¥113B |
| Tokyo 2020 | ¥3.68T | Direct plus associated projects such as roads and quake-proofing | ¥245B |
| Paris 2024 | €6.65B | **Public** spending only: €3.02B organisation + €3.63B infrastructure, Olympics and Paralympics | €1.11B |
| Paris 2024 | €2.8B | "Net cost" from the Haut-commissariat au Plan, Dec 2025; a rival method | €0.47B |
| Sochi 2014 | $55B | Total including infrastructure (Müller 2014); he puts sports-related cost at about $16B | $6.9B |

Sources: [Asahi on the Board of Audit](https://www.asahi.com/ajw/articles/14799299); [Cour des comptes, Sept 29, 2025](https://www.ccomptes.fr/sites/default/files/2025-10/20250922-press-release-The-Paris-2024-Olympic-and-Paralympic-Games.pdf); [Le Figaro on the net-cost estimate](https://www.lefigaro.fr/flash-eco/le-haut-commissariat-au-plan-evalue-le-cout-net-des-jo-2024-a-2-8-milliards-20251215); [Müller 2014](https://www.zora.uzh.ch/entities/publication/5993ade9-f572-4198-aaae-cdc69a9cb6ae). The Figaro and Müller figures were read from search excerpts, not the full documents. The Oxford study notes that adding excluded items puts Tokyo at $19.2B-$33.4B; the top figure includes transport.

---

## 2. What buys the golds?

No source cleanly splits the boost into percentages by cause. Do not publish a pie chart. What the evidence supports is below.

### (a) Bigger teams: more bodies, but not more medals per body

Athletes are competitors who took part, per [Olympedia country pages](https://www.olympedia.org/countries/JPN). Used for all Games because our CSV stops at 2016.

| Host | Athletes t-1 / t0 / t+1 | Medals per 100 athletes | Golds per 100 athletes |
|---|---|---|---|
| Greece 2004 | 140 / 426 / 152 | 9.3 / 3.8 / 2.0 | 2.9 / 1.4 / 0.0 |
| China 2008 | 383 / 599 / 376 | 16.4 / 16.7 / 24.5 | 8.4 / 8.0 / 10.4 |
| Canada 2010 | 191 / 201 / 217 | 12.6 / 12.9 / 11.5 | 3.7 / 7.0 / 4.6 |
| Britain 2012 | 304 / 530 / 360 | 16.8 / **12.3** / 18.6 | 6.3 / 5.5 / 7.5 |
| Russia 2014 | 175 / 214 / n/a | 7.4 / 13.6 / n/a | 1.1 / 4.7 / n/a |
| Brazil 2016 | 248 / 462 / 310 | 6.9 / **4.1** / 6.8 | 1.2 / 1.5 / 2.3 |
| S. Korea 2018 | 71 / 120 / 64 | 11.3 / 14.2 / 14.1 | 4.2 / 4.2 / 3.1 |
| Japan 2020 | 335 / 600 / 418 | 12.2 / **9.7** / 10.8 | 3.6 / 4.5 / 4.8 |
| China 2022 | 79 / 173 / 121 | 11.4 / 8.7 / 12.4 | 1.3 / 5.2 / 4.1 |
| France 2024 | 380 / 577 / n/a | 8.7 / 11.1 / n/a | 2.6 / 2.8 / n/a |

- **Pooled:** athletes rose 69% (2,306 to 3,902), medals 50% (272 to 409), golds 84% (93 to 171). Medals per 100 fell from 11.8 to 10.5. Golds per 100 edged up from 4.0 to 4.4.
- **It is not a universal drop.** Medals per athlete fell for 5 of 10 hosts and rose for 5. Do not claim "efficiency always falls."
- **Roster size alone buys little.** Greece added 286 athletes and gained 3 medals. Brazil added 214 and gained 2. Britain added 226 and gained 14.
- **Peer-reviewed match:** Pettigrew & Reiche (2016), 33 hosts, 1952-2014, found hosts won only 0.003 more golds per athlete (p = 0.75). [Paper](https://www.aub.edu.lb/fas/pspa/politics-sports/Documents/Home-Advantage.pdf)
- **Caveat:** team sports put many athletes behind one medal, so rosters with more team sports look less efficient.

### (b) Judges: a real pattern in the literature, a mixed one in recent hosts

[Balmer et al. 2003](https://pubmed.ncbi.nlm.nih.gov/12846534/) (Summer 1896-1996) found a highly significant home advantage in boxing and gymnastics, and little or none in athletics and weightlifting. [Balmer et al. 2001](https://doi.org/10.1080/026404101300036334) (Winter 1908-1998) found it significantly larger in judged events (P = 0.037).

**Summer.** Judged = gymnastics, diving, boxing, artistic swimming. Measured = swimming, athletics, weightlifting. Other sports are left out.

| Host | Judged medals | Measured medals | Reading |
|---|---|---|---|
| China 2008 | 14 / **34** / 27 | 12 / 16 / 27 | Judges spike at home; measured keeps climbing |
| Japan 2020 | 5 / **8** / 5 | 10 / **6** / 2 | Crisp match: judged up then back, measured down |
| France 2024 | 0 / 3 / n/a | 2 / **8** / n/a | **Opposite**: measured golds went 0 to 4, all Léon Marchand |

**Winter, classified event by event.** Judged = figure skating, aerials, halfpipe, slopestyle, big air. Everything else, including ski cross, snowboard cross and parallel slalom, is not judged.

| Host | Judged G (T) | Not judged G (T) | Reading |
|---|---|---|---|
| China 2022 | 0 (5) / **6 (9)** / 4 (11) | 1 (4) / 3 (6) / 1 (4) | Six of the eight extra golds came from judged events |
| Italy 2026 | 0 (0) / **0 (2)** | 2 (17) / **10 (28)** | **All ten home golds came without a judging panel** |

China 2022 vs Italy 2026 is the best pair for the Judge vs Stopwatch view: same size of gold jump (+8 each), opposite route.

**Inference limit:** a judged-sport spike is consistent with bias, but also with a host investing in those sports. These splits do not prove biased judging.

Medal lists: Wikipedia, China at the [2018](https://en.wikipedia.org/wiki/China_at_the_2018_Winter_Olympics), [2022](https://en.wikipedia.org/wiki/China_at_the_2022_Winter_Olympics), [2026](https://en.wikipedia.org/wiki/China_at_the_2026_Winter_Olympics) Winter Olympics; Italy at [2022](https://en.wikipedia.org/wiki/Italy_at_the_2022_Winter_Olympics), [2026](https://en.wikipedia.org/wiki/Italy_at_the_2026_Winter_Olympics); Japan at [2016](https://en.wikipedia.org/wiki/Japan_at_the_2016_Summer_Olympics), [2020](https://en.wikipedia.org/wiki/Japan_at_the_2020_Summer_Olympics), [2024](https://en.wikipedia.org/wiki/Japan_at_the_2024_Summer_Olympics); France at [2020](https://en.wikipedia.org/wiki/France_at_the_2020_Summer_Olympics), [2024](https://en.wikipedia.org/wiki/France_at_the_2024_Summer_Olympics).

### (c) Funding: Britain's money surge came before London

UK Sport, summer Olympic sports, nominal pounds, excluding direct athlete awards ([official table](https://www.uksport.gov.uk/-/media/files/investment/uk-sport---historical-funding-figures-by-sport-since-1997.pdf)):

| Cycle | Funding | Change | GB golds | GB total |
|---|---|---|---|---|
| Sydney 2000 | £37.2M | | 11 | 28 |
| Athens 2004 | £53.9M | +45% | 9 | 30 |
| **Beijing 2008** | **£209.3M** | **+288%** | **19** | **51** |
| London 2012 (home) | £214.6M | +2.5% | 29 | 65 |
| Rio 2016 | £227.2M | +5.9% | 27 | 67 |
| Tokyo 2020 | £220.9M | -2.8% | 22 | 64 |
| Paris 2024 | £239.3M (as of Apr 2021) | +8.3% | 14 | 65 |

- **Calculation:** (£209.3M - £53.9M) / 10 extra golds = **£15.5M per extra gold**, before hosting. London 2012: $16.8B / 10 = $1.68B.
- **Fair framing:** Britain had already won the right to host London, and the 2006 public funding package was aimed at 2012. So Beijing's rise is partly a pre-hosting effect. It still happened without a home Games.
- **Direct athlete awards tell a second story.** They are listed separately and include Paralympians: £22.2M (Athens), £33.3M (Beijing), £67.4M (London), £57.5M (Rio). They doubled for London. Adding them, funding rose £76.1M to £242.7M for Beijing (+219%, or £16.7M per extra gold), then to £282.0M for London (+16%). The big jump still came before Beijing, but do not call London's funding flat.
- **Money is not a guarantee:** Paris had the largest budget in the table and 14 golds, although total medals held at 65.
- The published Athens and Beijing totals differ slightly from the sum of their listed sports (£55.4M and £209.1M). The increase is about £154-155M either way.

**Canada.** Own the Podium spent almost C$117M over five years, including Paralympics and operations. About **C$69.67M** went to Vancouver-bound Olympic athletes over four years ([CBC](https://www.cbc.ca/news/canada/was-it-money-well-spent-1.915868)). Golds went 7 to 14; total only 24 to 26. That is C$69.67M / 7 = **C$10.0M per extra gold**, on top of normal funding. Golds afterwards: 10, 11, 4, 5.

**Greece.** 6 golds and 16 medals at home, then 0 and 3. **"Funding dried up" does not explain Beijing 2008.** The Guardian reports about €30M of government investment before Beijing; the national committee received nothing in 2010 or 2011 ([Guardian](https://www.theguardian.com/sport/2012/apr/04/greek-olympic-cuts-london-games)). What did change by 2008: the team shrank from 426 to 152, and eleven national-team weightlifters tested positive ([Reuters](https://www.reuters.com/article/sports/olympics/greek-lifters-banned-for-two-years-for-doping-idUSL17349644/)). Austerity fits the 2012 result (0 golds, 2 medals).

### (d) Crowds: two near-empty Games, two huge surges

| Games | Crowd | Golds | Total |
|---|---|---|---|
| Tokyo 2020 | None at Tokyo venues; a few outside venues were allowed up to 50% | 12 / **27** / 20 | 41 / 58 / 45 |
| Beijing 2022 | No public ticket sales; 97,000 invited spectators reported near the end | 1 / **9** / 5 | 9 / 15 / 15 |

Crowd sources: [CNN](https://www.cnn.com/2021/07/08/asia/japan-state-of-emergency-olympics-intl-hnk), [BBC](https://www.bbc.com/sport/winter-olympics/60024367), [Reuters](https://www.reuters.com/world/china/under-100000-spectators-have-attended-beijing-games-organiser-says-2022-02-19/). Say "almost no fans," not "zero."

- **Published test:** [Ramchandani et al. (2022)](https://www.tandfonline.com/doi/full/10.1080/23750472.2022.2119158) treat Tokyo as a natural experiment and conclude it "somewhat challenge[s] conventional wisdom" about crowds. In sports held at both Games, Japan's golds per event still rose from 0.04 to 0.07.
- **Where Japan's +15 came from:** judo +6 (3 to 9), and sports added for Tokyo +6 (skateboarding 3, karate 1, baseball 1, softball 1). Those two account for **12 of 15**. The rest nets to +3.
- **Limit:** this shows crowds are not *necessary* for a surge. It does not show crowds have no effect.

### Dissenting evidence that belongs on the page

[Csurilla & Fertő (2023), Scientific Reports](https://pmc.ncbi.nlm.nih.gov/articles/PMC9895060/) studied Summer hosts from 1996 to Tokyo. Five of seven had a significant total-medal boost in the basic model. After controlling for wealth and population, only **Australia 2000 and Britain 2012** did. Hosts win more, but part of that is who gets to host.

---

## 3. Forecast: LA 2028 and Brisbane 2032

**Method.** Ten Summer hosts, 1988-2024. Seoul is dropped from the main estimate because its "before" Games (LA 1984) was boycotted, leaving nine. Two methods: add the raw medal gain, or add the gain in medal share and multiply by the number of events. "Typical" is the middle half of hosts (25th-75th percentile).

| Host | Extra golds | Gold-share gain, pp | Extra total | Total-share gain, pp |
|---|---|---|---|---|
| *Seoul 1988 (dropped)* | +6 | +2.32 | +14 | +1.70 |
| Barcelona 1992 | +12 | +4.59 | +18 | +2.16 |
| **Atlanta 1996** | **+7** | **+2.01** | **-7** | **-1.26** |
| Sydney 2000 | +7 | +2.01 | +17 | +1.39 |
| Athens 2004 | +2 | +0.66 | +3 | +0.33 |
| Beijing 2008 | +16 | +5.26 | +37 | +3.63 |
| London 2012 | +10 | +3.28 | +14 | +1.44 |
| Rio 2016 | +4 | +1.30 | +2 | +0.19 |
| Tokyo 2020 | +15 | +4.02 | +17 | +1.15 |
| Paris 2024 | +6 | +1.92 | +31 | +3.07 |
| **Median (n = 9)** | **+7** | **+2.01** | **+17** | **+1.39** |
| **Mean (n = 9)** | **+8.8** | **+2.78** | **+14.7** | **+1.34** |

With Seoul included (n = 10), the medians are +7 golds, +2.17 pp, +15.5 total and +1.41 pp.

### USA, Los Angeles 2028
Baseline Paris 2024: 40 G / 126 T, or 12.16% of golds and 12.07% of medals. LA has [351 events](https://www.thesportsexaminer.com/los-angeles-2028-ioc-approves-record-36-sport-351-event-program-with-quota-of-11198-athletes-for-la28/), up from 329. The share method assumes total medals grow in proportion.

| | No host boost, 351 events | Median, raw / share | Typical range, raw / share | Atlanta repeat, raw / share |
|---|---|---|---|---|
| Gold | 42.7 | **47 / 50** | 46-52 / 49-57 | 47 / 50 |
| Total | 134 | 143 / 150 | 129-144 / 138-158 | 119 / 120 |

**Publishable line:** "About 47-50 golds, plausibly 46-57. Total medals could go either way: 119 if Atlanta repeats, up to about 158 at the top of the typical range."

**Is the US more constrained?** In relative terms, yes. In absolute golds, not clearly.
- Atlanta's gold count grew 19%, the **smallest percentage gain** of the ten hosts. In medals added, +7 was exactly the median.
- The US already sends a near-full team. Its Atlanta roster grew only 19% (545 to 648), also the smallest rise of the ten. It sent 597 to Paris.
- China disproves a hard ceiling: it already held 10.6% of golds in 2004 and still added 16.
- LA's added sports (baseball/softball, cricket, flag football, lacrosse, squash) could help the US. This is not modelled.

### Australia, Brisbane 2032
Baseline Paris 2024: 18 G / 53 T, or 5.47% and 5.08%. Brisbane's event count is not set in this model, so 329 is assumed.

| | Median, raw / share | Typical range, raw / share | Sydney repeat, raw / share |
|---|---|---|---|
| Gold | **25 / 25** | 24-30 / 24-31 | 25 / 25 |
| Total | 70 / 68 | 56-71 / 56-76 | 70 / 68 |

**Publishable line:** "About 25 golds, plausibly 24-31." Sydney's own path was 9 / 16 / 17 golds, so Australia kept its gains. Redo this after LA 2028, which is the proper "before" Games.

**How good is this model?** Leaving out each host in turn and predicting it from the others, the share method's median miss is **4.1 golds** and **10.1 total medals**. The worst misses are 9.8 golds and 22.7 medals (both Beijing 2008). These are historical ranges, not confidence intervals.

---

## Corrections needed in the current build

1. **Italy 2026:** `olympics.json` says 7 of 30 medals came from judged sports. By event it is **2 of 30** (figure skating team bronze; Flora Tabanelli's big air bronze). Ski cross, snowboard cross and parallel giant slalom are races.
2. **China 2022:** the file says 8 of 15 judged (freestyle 5). It is **9 of 15**: freestyle has 6, including the mixed team aerials silver.
3. **"Four years later, the surge disappears"** (copy deck) is true on average for medal share, not for every host. Brazil stayed at 7 golds, Britain went 29 to 27, Australia rose from 16 to 17. Use "usually fades."
4. **"No crowds"** should be "almost no crowds."

## What to build, and what to leave out

- **Build:** the price tag per extra gold (with Montreal's ∞); Britain's two +10s; China 2022 vs Italy 2026 in Judge vs Stopwatch; the LA 2028 range.
- **Leave out:** a causal pie chart, medals-per-athlete as a headline, and the audited or total bills beyond a footnote. The first is unsupported, the second is mixed, and the third invites mixing definitions.

## Source limits

- These were read from search excerpts, not full pages: Reuters on the Greek weightlifters, and the CNN, BBC and Reuters crowd reports.
- The 1896-2016 athlete CSV was not used for 2020 onward because it ends at 2016.
- Wikipedia is the source for medals by sport and event; no official IOC file was checked for those splits.
