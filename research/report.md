# Olympic host-nation medal advantage: research brief for Chief Engineer (CR-6)

Data: I parsed the Wikipedia/IOC medal tables for all 55 Games (30 Summer, 1896–2024, and 25 Winter, 1924–2026), e.g. https://en.wikipedia.org/wiki/2024_Summer_Olympics_medal_table and https://en.wikipedia.org/wiki/2026_Winter_Olympics_medal_table. I cross-checked host counts against https://en.wikipedia.org/wiki/List_of_Olympic_medals_by_host_nation. Only two differ: Greece 1896 is 10/17/19 on the list vs 10/18/19 in the table, and Great Britain 1948 is 3/14/6 vs 4/16/7. I used the per-Games tables. Counts are G/S/B = Total. Working files are in /workspace/olympics-host/.

## 1. The real statistical verdict

**Short answer: YES. Hosts almost always win more medals, especially golds, than at the Games just before and just after. The boost is temporary, and it is biggest for gold.**

**My paired test.** For each host I compared its host Games (t0) with the same country's results 4 years earlier (t−1) and 4 years later (t+1). Main sample: the 40 hosts from 1924 on that have both neighbours, leaving out 6 cases where the host was absent, banned, boycotting or sanctioned at a neighbouring Games (Germany 1936 Summer and Winter, Canada 1976, USSR 1980, USA 1984, Russia 2014, which competed as OAR in 2018).

| Avg per host (n=40 with both neighbours) | t−1 | t0 (host) | t+1 |
|---|---|---|---|
| Gold | 6.2 | 10.8 | 7.3 |
| Silver | 5.9 | 8.5 | 6.6 |
| Bronze | 6.4 | 7.9 | 6.4 |
| Total | 18.5 | 27.1 | 20.3 |
| Share of all medals | 5.6% | 8.3% | 4.9% |
| Share of all golds | 5.9% | 9.7% | 4.8% |

Summer only (n=19): Gold 10.3 → 17.5 → 12.6. Silver 9.5 → 13.5 → 10.6. Bronze 11.0 → 13.1 → 10.6. Total 30.7 → 44.1 → 33.8. Medal share 5.0% → 7.2% → 4.9%. Gold share 5.1% → 8.5% → 5.5%.
Winter only (n=21): Gold 2.6 → 4.7 → 2.5. Silver 2.7 → 4.0 → 2.9. Bronze 2.2 → 3.1 → 2.6. Total 7.5 → 11.8 → 8.1. Medal share 6.1% → 9.2% → 4.9%. Gold share 6.5% → 10.8% → 4.3%.

Key findings:
- **Host vs the Games before:** Gold +4.7 on average (median +3.5; up in 36 of 42 cases). Silver +2.8. Bronze +1.8. Total +9.3 (median +6). Medal share +2.7 percentage points (pp). Gold share +3.9 pp.
- **Ranking of the boost:** Gold > Silver > Bronze, in both counts and shares. This matches Leeds & Leeds (2012), as summarised by Singleton et al.
- **Share boost vs the average of t−1 and t+1:** median +2.1 pp of all medals and +2.9 pp of golds.
- **No lasting legacy on average:** t+1 vs t−1 shows no significant difference (total medals +1.8, p≈0.16; medal share −0.7 pp, not significant).
- **Since 1988 (n=19 with both neighbours):** Gold went up vs the previous Games for 20 of 21 hosts. Only Calgary 1988 went down.

**Is it statistically significant? Yes, on a consistency test.**
- Host medal share beat the average of the neighbouring Games for **36 of 40** clean modern hosts. If hosting made no difference, a split that lopsided would happen about **1 in 10 million** times (exact binomial p ≈ 9×10⁻⁸).
- The same holds for gold count: 35 of 40 (p ≈ 7×10⁻⁷).
- Wilcoxon signed-rank tests give p < 0.001 for gold, total and medal share, both vs t−1 and vs t+1.
- Across all 51 hosts with both neighbours (1896–2026), medal share was above the neighbour average in 47 cases.

**Academic studies (they disagree on size and cause, not on whether hosts win more):**
- **Bernard & Busse (2004), Review of Economics and Statistics 86(1): 413–417**, "Who Wins the Olympic Games: Economic Resources and Medal Totals." I could not open the paywalled paper (the MIT Press page returned 403). Pettigrew & Reiche (2016) quote it as finding that hosts win "an additional 1.8% of medals," which they attribute to lower attendance costs, tailored facilities, crowd effects on judging, and athlete motivation. Treat 1.8 pp as second-hand until someone checks the original. https://www.kellogg.northwestern.edu/academics-research/research/detail/2004/who-wins-the-olympic-games-economic-resources-and-medal/
- **Balmer, Nevill & Williams (2003), Journal of Sports Sciences 21(6), Summer Games 1896–1996:** "Highly significant home advantage" in boxing and gymnastics (mainly judged by officials) and in team games. "Little or no home advantage (and even away advantage)" in athletics and weightlifting (mainly measured objectively). They conclude that crowd noise affects officials' decisions more than athletes' performances. https://pubmed.ncbi.nlm.nih.gov/12846534/
- **Balmer, Nevill & Williams (2001), Journal of Sports Sciences 19(2): 129–139, Winter Games 1908–1998:** overall home advantage was significant (medals P = 0.029, points P = 0.023). It was significantly greater in events judged subjectively (P = 0.037): figure skating, freestyle skiing and ski jumping. Little or none was found in Nordic skiing, biathlon, bobsled, luge, speed skating or ice hockey. Travel across time zones showed no effect. https://doi.org/10.1080/026404101300036334
- **Pettigrew & Reiche (2016), International Journal of the History of Sport, "Hosting the Olympic Games: An Overstated Advantage in Sports History":** the main dissenting study. Comparing each host with itself 4 years earlier (1952–2014, 33 hosts), hosts gained +4.4 golds (p = 0.24) and +7.4 total medals (p = 0.37), neither significant. Host teams were much bigger: +162 athletes in Summer (+241%) and +28 in Winter (+21%). Measured per athlete, the advantage "decays to almost zero." They also found no post-hosting legacy. They note their sample is small and may lack statistical power. https://www.aub.edu.lb/fas/pspa/politics-sports/Documents/Home-Advantage.pdf
  - How to reconcile this with my result: a regression on counts is dominated by a few huge hosts, while a sign/consistency test asks how *often* hosts improve. Hosts improve nearly every time, so the effect is real but modest for a typical host (about +2 pp of medal share).
- **Singleton, Reade, Rewilak & Schreyer (2021), Univ. of Reading discussion paper 2021-13:** Summer hosts from 1988 to 2016 got about a **2 pp** boost in medal and finalist share. The Winter boost over the same period was about 50% larger in men's events and non-existent in women's events. The advantage was up to **10× larger in 1896–1936** than in 1988–2016. They find spillover to the Games before and after for Summer hosts. https://www.reading.ac.uk/web/files/economics/emdp202113.pdf

**Mechanisms:**
- (a) **Automatic host qualification.** Hosts enter far more athletes, and host teams skip qualifying for team sports. Great Britain went from 304 athletes in 2008 to 530 in 2012. GB handball debuted in 2012, and South Korea's ice hockey teams debuted in 2018 (Pettigrew & Reiche).
- (b) **Pre-host funding.** Pettigrew & Reiche cite an extra £200m of public money for UK elite sport before 2012. Canada's Own the Podium was created in 2004 for Vancouver 2010, after Canada won no gold at Montreal 1976 or Calgary 1988 (https://en.wikipedia.org/wiki/Own_the_Podium).
- (c) **Home crowd, travel and familiarity.** Tokyo 2020 was held largely without spectators, yet Japan still went from 12 to 27 golds. So crowds can't be the whole explanation.
- (d) **Judging bias** in subjective sports (Balmer et al.).
- Hosts also help choose new sports. Tokyo added karate, plus baseball/softball (Singleton et al.).

**Confounders the tool should let users toggle:**
- **Boycotts:** the USA boycotted Moscow 1980, and the USSR boycotted Los Angeles 1984. The USSR won 195 medals (30.9% share) in 1980, and the USA won 174 (25.3%) in 1984.
- **Early-era outliers:** the USA won 248 medals in St. Louis 1904 (88.6% share), Great Britain 146 in London 1908 (45.1%), France 112 in Paris 1900 (39.4%), and Greece 47 in Athens 1896 (38.5%).
- **War and bans:** Germany was absent in 1948. Also note that the 2020 Games were held in 2021.

## 2. Sharpest verified examples (G/S/B = Total; share = % of all medals)

**Surges**
- **France, Paris 2024:** Tokyo 2020 10/12/11 = 33 (3.1%) → **16/26/22 = 64 (6.1%)**. Total nearly doubled (+31), and gold went up by 6. By sport: judo 10, cycling 9, swimming 7, fencing 7.
- **Japan, Tokyo 2020:** Rio 2016 12/8/21 = 41 (4.2%) → **27/14/17 = 58 (5.4%)** → Paris 2024 20/12/13 = 45 (4.3%). Gold more than doubled. It happened largely without spectators.
- **China, Beijing 2008:** Athens 2004 32/17/14 = 63 (6.8%) → **48/22/30 = 100 (10.4%)** → London 2012 39/31/22 = 92 (9.6%). China topped the gold table.
- **Italy, Milano Cortina 2026:** Beijing 2022 2/7/8 = 17 (5.2%) → **10/6/14 = 30 (8.6%)**. Gold went from 2 to 10 and the total rose by 76%. By sport: speed skating 5, alpine 5, luge 4, short track 4. Only 7 of the 30 came from judged sports (freestyle 3, snowboarding 3, figure skating 1).
- **South Korea, Seoul 1988:** LA 1984 6/6/7 = 19 (2.8%) → **12/10/11 = 33 (4.5%)** → Barcelona 1992 12/5/12 = 29 (3.6%).
- **Canada, Vancouver 2010:** Turin 2006 7/10/7 = 24 → **14/7/5 = 26** → Sochi 2014 10/10/5 = 25. The total barely moved, but **gold doubled from 7 to 14**, a gold share of 16.3%. Canada finished first in golds.
- **China, Beijing 2022:** PyeongChang 2018 1/6/2 = 9 → **9/4/2 = 15** → 2026 5/4/6 = 15. Gold went from 1 to 9. 8 of the 15 came from judged sports (freestyle 5, snowboarding 2, figure skating 1).
- **Great Britain, the exception:** Beijing 2008 19/13/19 = 51 → London 2012 29/18/18 = 65 → **Rio 2016 27/23/17 = 67**. The total kept rising after hosting, and so did judged-sport medals: gymnastics, diving and boxing went 4 → 10 → 13.

**Flops**
- **Canada, Montreal 1976: 0 golds** (0/5/6 = 11), from 0/2/3 = 5 in 1972. Canada then boycotted 1980.
- **Canada, Calgary 1988: 0 golds** (0/2/3 = 5), from 2/1/1 = 4 in 1984, then 2/3/2 = 7 in 1992.
- **Yugoslavia, Sarajevo 1984:** 1 medal total (0/1/0), and it won more (3) in 1988.
- **Brazil, Rio 2016:** 3/5/9 = 17 → 7/6/6 = 19 → 7/6/8 = 21. Gold rose, but the total barely moved and kept rising afterwards.
- **Greece, Athens 2004:** 4/6/3 = 13 → 6/6/4 = 16 → 0/2/1 = 3.
- Other hosts whose totals fell vs the previous Games: Finland 1952 (24 → 22), USA 1996 (108 → 101, though gold rose 37 → 44), Italy 2006 Winter (13 → 11).

**Judged vs stopwatch**
- **China:** judged sports (gymnastics incl. rhythmic/trampoline, diving, boxing, synchronised swimming) went Athens 2004 **14** → Beijing 2008 **33** → London 2012 **27**. Artistic gymnastics alone went 4 → 18 → 12. Over the same Games, objective sports (weightlifting, swimming, athletics) went 12 → 17 → **27**, peaking *after* hosting.
- **Japan, Nagano 1998:** ski jumping went 1 (1994) → **4** → 0 (2002), and Japan's total went 5 → 10 → 2.
- **My own sport-group check (TidyTuesday athlete data, 1964–2016 hosts):** hosts' share of judged-sport medals rose by a median +0.9 pp in Summer and +6.9 pp in Winter. Their share of objective-sport medals rose by +0.3 pp and +1.4 pp. This points the same way as Balmer et al., but it is a rough grouping.

## 3. Five distinct concept passes

**Pass 1: "Medal Claw Machine"**
- **Pitch:** You drive a claw machine and grab the host country's medals at three stops: Before, HOME, After.
- **Mechanic:** In the first 3 seconds the user swipes a claw left or right across three glass cases and taps to drop it. The HOME case visibly overflows.
- **Proving G/S/B:** Each grab drops gold, silver and bronze medals into three trays with big counters. A toggle switches from counts to "share of all medals."
- **Significance:** A "Luck-O-Meter" replays all 40 hosts as coin flips. "If hosting didn't matter, you'd expect about 20 of 40 to beat their neighbours. Actually 36 did. Getting 36 heads in a row of coin flips is rarer than 1 in a million."
- **Cheeseburger/Designer tie-in:** Arcade cabinet, neon, claw physics, medals clinking into trays, a jackpot burst when HOME wins. Confounder toggles are arcade buttons: "Boycotts ON/OFF" and "Old-timey 1896–1920 ON/OFF."

**Pass 2: "Podium Elevator"**
- **Pitch:** A host country rides an elevator podium that shoots up in its home year and drops back down afterwards.
- **Mechanic:** The user drags a chunky lever marked Before → HOME → After. The podium rises or falls, carrying stacks of medals.
- **Proving G/S/B:** Three medal towers (gold, silver, bronze) grow on the podium, with the numbers printed on each block.
- **Significance:** A ghost outline shows "normal height," the average of before and after. A stamp reads "HIGHER THAN NORMAL: 36 of 40 hosts."
- **Cheeseburger/Designer tie-in:** Springy physics, a ding at the top, confetti. Pick a country by tapping its flag on a 3D globe turntable.

**Pass 3: "Judge vs Stopwatch Arena"**
- **Pitch:** Split the screen into two arenas, one scored by judges and one timed by a stopwatch, and watch the home boost appear mostly on the judges' side.
- **Mechanic:** The user pulls a big divider between the JUDGES arena and the STOPWATCH arena. Medal piles jump up on the judges' side when HOME is selected.
- **Proving G/S/B:** Medal piles are coloured gold, silver and bronze in each arena. The hero example is China: judged 14 → 33 → 27, while objective 12 → 17 → 27.
- **Significance:** A "referee scoreboard" shows the Balmer finding in plain words: "Judged sports: big home boost. Timed sports: little or none."
- **Cheeseburger/Designer tie-in:** Judges holding up score cards, a stopwatch ticking, crowd roar that swells the judges' scores. Very visual cause and effect.

**Pass 4: "Host Spike Detector" (a medal heartbeat monitor)**
- **Pitch:** Every country's medal history is a flat-ish line, and hosting shows up as a spike, like a heartbeat blip.
- **Mechanic:** The user spins a dial through the Games from 1896 to 2026. Each host year lights up as a spike. Tapping a spike shows that country's Before/Home/After.
- **Proving G/S/B:** Three stacked lines or bands for gold, silver and bronze. Gold spikes are tallest.
- **Significance:** A "spike counter" reads "Spikes at home: 36 of 40." A shuffle button randomly relabels which Games were "home," and the spikes scatter. The user sees that real home years line up far more than chance.
- **Cheeseburger/Designer tie-in:** Hospital-monitor beep synced to spikes, a satisfying dial click, and glitch effects on boycott years.

**Pass 5: "Medal Bakery / Build-a-Host"**
- **Pitch:** You bake a host country's medal haul by adding ingredients: extra athletes (automatic qualification), funding, home crowd, friendly judges.
- **Mechanic:** The user drags ingredient jars onto a tray. Medals pop out of the oven as each ingredient is added.
- **Proving G/S/B:** Gold, silver and bronze cookies come out on separate trays. The recipe card shows gold grows most.
- **Significance:** A "taste test" compares the baked result with the country's normal haul. The coin-flip tally (36 of 40) is the verdict stamp: "Not luck."
- **Cheeseburger/Designer tie-in:** The most literally "cheeseburger" option, with squishy dough, oven glow and a ding. The risk is implying exact causal weights, which the research doesn't pin down. Ingredient sizes would have to be labelled as illustrative.

## Recommendation
**Pitch a hybrid of Pass 2 (Podium Elevator) as the core and Pass 3 (Judge vs Stopwatch) as the second screen.**
- The elevator answers "Will you get more gold medals?" in one lever pull, shows G/S/B as growing towers, and carries the 36-of-40 luck test.
- The arena adds the most surprising twist: the boost is bigger where judges decide.
- Both are tactile and have no paragraphs, and neither is scrollytelling.
- Keep Pass 1's claw machine as the playful alternate skin if Designer wants a more arcade feel.
- Use confounder toggles (boycotts, early era) as small physical switches in any version.
