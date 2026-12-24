# Olympic Host Advantage v2: product plan

Prepared Dec 24, 2026 by Project Planner for Chief Engineer. This is a plan only. No v1 app or data files were changed.

**The recommendation:** rebuild v1 around one argument in four short views, then let people explore. Do not add more modes.

> **Hosting really does win you gold: usually about 6 more. In Summer, most of that looks like a bigger team. After the Games, about half the Summer boost remains and almost none of the Winter boost.**

**How to read the evidence labels**

- **[in data]** is already in `app/public/data/olympics.json`.
- **[computed]** was calculated for this plan from files already in the repo. Rerun it with `python3 v2-analysis/v2_checks.py` or `python3 v2-analysis/la28_backtest.py`. These are exploratory checks, so they need tests before they appear on screen.
- **[add]** needs a small outside data table.

Unless stated otherwise, "before" is the host's previous Games and "since 1988" means the 21 hosts from Calgary 1988 to Milano Cortina 2026.

---

## 0. Ruthless v1 audit

### What works and should survive

| Keep | Why |
|---|---|
| One disc = one medal | You can count the evidence. It is the best idea in v1. |
| Travertine, limestone and real metal materials | They look distinctive and calm, and nothing like Mapping the Mesorah. |
| The drop when hosting switches on | It shows cause and comparison without a legend. |
| Honest edge cases ("No Games yet", "Didn't compete", visible zeros) | This is rare rigor. Montreal's zero looks deliberate (`11-host-montreal-1976.png`). |
| 2D fallback, reduced motion, keyboard support, data tests | These are flagship-level foundations. |

### What makes it feel like a widget

| Problem | Evidence | Why it matters |
|---|---|---|
| **The biggest number misleads.** | `01-load-host-switch.png` shows 7.3 → 16.5 golds, "+126%, 2.3×". | St. Louis 1904, London 1908, LA 1984 and Berlin 1936 supply **40% of all extra golds** [computed]. The typical host across all years gained 4, not 9. |
| **It answers "whether" and stops.** | The answer on every main view is a version of "46 of 53". | Most people already guess that hosts do better. There is no "why" or "so what". |
| **The strongest explanation is hidden.** | Team size is a small text line in the Judge view (`Corner.tsx`), though the data is already loaded. | v1 buried the most interesting finding. |
| **The "luck" test beats a weak opponent.** | "Could It Be Luck?" gets the loudest button on screen. | A skeptic's real question is whether those countries were improving anyway. Shuffling does not answer that. |
| **Too many choices.** | The first desktop screen has **23 controls**: 4 views, 7 host choices, 4 medal choices, 3 seasons, luck, options, sound, numbers and the lever. | It reads like a dashboard and has no obvious next step. |
| **Two verdicts compete.** | "46 of 53" sits beside "19 of 19 since 1992". | 1992 starts right after Calgary 1988, the one modern host that lost gold. It looks cherry-picked. |
| **The wall distorts size.** | In `06-medal-wall.png` every pair has its own scale. | Atlanta's 44 golds and Albertville's 3 are the same height. The disclaimer cannot fix that. |
| **Percentages exaggerate small numbers.** | Milano Cortina: "+400% gold, 5.0×" (`10-host-milano-cortina-2026.png`). | "2 → 10" is clearer and more honest. |
| **The lever stays where it means nothing.** | In `15-judge-vs-stopwatch.png`, GUEST/HOST sits between JUDGED and TIMED. | The control contradicts the labels around it. |
| **The Judge view undermines itself.** | The same screen says Canada's boost was bigger against the stopwatch, and marks a 0.0 change with a down arrow. | The data is too thin to carry a main view (see 1C). |
| **The numbers panel is written for a statistician.** | `Drawer.tsx` shows paired t, Cohen's dz, Wilcoxon and one-sided p. | It proves that work was done but does not explain it. |
| **The 3D is mostly decoration.** | `Canvas3D.tsx` fixes the camera to the front, with slight pointer tilt. Depth carries no information. | Movement never reveals anything new. |
| **Motion collides with the interface.** | In `03-luck.png` the falling tower runs behind the navigation. | It looks unfinished. |
| **Mobile inherits the desktop clutter.** | In `app/qa-screenshots/mobile.png` the fourth tab is cut off and controls fill the bottom. | A phone visitor from LinkedIn or X sees controls before meaning. |

`16-judge-vs-stopwatch-flipped.png` is a leftover from an earlier build ("Coming soon"). Remove it from the QA set.

### Against the highest bar

These are the standards I would borrow from each publication, not a page-by-page review of specific pieces.

| Standard | v1 | v2 must |
|---|---|---|
| **NYT Upshot:** a sharp question, a direct answer, then the exception | Direct answer, no real explanation | State the finding, then test the obvious objection |
| **The Pudding:** the interaction is the argument | Interactions are filters | Make each action reveal one new fact |
| **Our World in Data:** sources, definitions and downloads are easy to find | Good sources, unreadable panel | Give plain methods, source links, limitations and CSV |

---

## 1. What makes v2 substantive

### 1A. Is the boost real, and how big is it?

**On screen:** "Hosts usually win about 6 more golds. 20 of the last 21 did better at home."

| Evidence, hosts since 1988 | Result | Status |
|---|---|---|
| More / same / fewer golds | 20 / 0 / 1. Calgary 1988 is the exception (2 → 0). | [in data] |
| Average golds | 8.1 → 14.2 | [in data] |
| Typical gain (median) | **+6**; likely range about 4 to 8 | [computed] |
| Summer / Winter typical gain | +7 / +4 | [computed] |
| Similar countries that did not host | Typical change **−0.2 golds**. The host beat its comparison group **19 of 21** times. | [computed] |
| Were hosts already rising? | Only **9 of 21** had increased their share of golds going into the Games before hosting. | [computed] |

**The comparison group is the most valuable new analysis.** For each host, take the five non-host countries closest to it in gold share at the previous Games, then see what happened to them. It answers "maybe they were just getting better" using medal tables already in `raw/`. Using three or eight countries instead of five gives nearly the same answer.

**Plain-English translations**

| Instead of | Say |
|---|---|
| "The effect is statistically significant" | "If hosting made no difference and each result were a coin flip, 20 or more out of 21 would happen about once in 95,000 tries." |
| "Median effect +6, 95% interval 4–8" | "Six is typical. The evidence fits a typical boost of roughly 4 to 8." |
| "Mean lift 126%" | "About 8 golds before, 14 at home." |
| "Robust to a matched control" | "Similar countries that didn't host barely changed." |
| "Not causal" | "Hosting comes with money, bigger teams and home crowds. We can't separate all of them." |

The coin flip is an analogy. Hosts are not perfectly independent, and some countries appear more than once.

**Why start in 1988?** Moscow 1980 and LA 1984 were heavily boycotted, and very early Games had lopsided entry. Starting in 1988 also keeps Calgary, the awkward exception. Show the choice openly, because it matters:

| Start year | Hosts that gained | Typical gain |
|---|---|---|
| All comparable hosts | 46 of 53 | +4 |
| 1948 | 35 of 41 | +4 |
| 1964 | 30 of 33 | +4 |
| **1988** | **20 of 21** | **+6** |

The direction never changes, but the size does. Put this table in Methodology.

### 1B. Why does it happen?

**On screen:** "The biggest visible change is the team."

Host countries get some guaranteed places. For LA 2028 table tennis, for example, the [qualification rules](https://stillmed.olympics.com/media/Documents/Olympic-Games/LA28/TTE-LA28-Qualification-System.pdf) guarantee the host two men's singles, two women's singles and one mixed-team place.

| Hosts since 1988 with team data [in data] | Summer (8 hosts) | Winter (8 hosts) |
|---|---|---|
| Total athletes | 2,441 → 4,105 (**1.7×**) | 934 → 1,259 (**1.3×**) |
| Total golds | 111 → 175 (**1.6×**) | 32 → 57 (**1.8×**) |
| Golds per 100 athletes | **4.5 → 4.3** | **3.4 → 4.5** |

- **Summer:** gold grew about as fast as the team. The average athlete was no more likely to bring home gold.
- **Winter:** gold grew faster than the team. Team size cannot be the whole story.
- **Do not say** team size *caused* a precise share of the boost. Extra athletes are not interchangeable, and better countries may also expand more.

Beijing 2008 and London 2012 make good examples. Do not use Vancouver 2010 here: its golds doubled while its team only went from 191 to 201.

### 1C. Does it last?

**On screen:** "The Winter boost melts. About half the Summer boost stays."

| Average golds, hosts since 1988 with a next Games | Before | Home | Next Games | Boost left |
|---|---|---|---|---|
| Summer (9 hosts) | 13.7 | 22.4 | 18.2 | **52%** |
| Winter (10 hosts) | 3.6 | 7.1 | 4.1 | **14%** |

[computed] These are small groups. The likely range for Summer is about 26% to 76%. The Winter estimate is even less certain and includes zero. Say "about half" and "almost none", and never show the decimals on screen.

Adjusting for the number of golds available gives the same story: about 41% of the Summer boost remains and none of the Winter boost.

### Corrections to the draft thesis

| Draft claim | Verdict |
|---|---|
| "+7 golds" | Use **about 6** for all hosts since 1988. Seven is the typical *Summer* gain. |
| "Mostly bigger teams" | Fair for **Summer only**, worded as "keeps pace with", not "caused by". |
| "Plus judges" | **Cut from the headline.** Without Beijing 2008, judged sports supplied only 15% of extra Summer medals since 1988, matching their 14% share of all medals. The Winter split covers six hosts, and those Games had only 21 to 45 judged medals each. |
| "Rather than cheering fans" | **Cut.** Nothing in the data measures crowds. |
| "Vanishes four years later" | True enough for Winter, **wrong for Summer**. |

### The two data additions worth making

**1. Cost, as one closing fact [add]**

Source: [Oxford Olympics Study 2024](https://arxiv.org/abs/2406.01714), Table 1. I checked the table in the paper. Values are in 2022 US dollars.

| Summer host | Cost | Extra golds | Cost ÷ extra golds |
|---|---|---|---|
| Barcelona 1992 | $11.6B | 12 | $1.0B |
| Atlanta 1996 | $4.7B | 7 | $0.7B |
| Sydney 2000 | $5.2B | 7 | $0.7B |
| Athens 2004 | $3.1B | 2 | $1.6B |
| Beijing 2008 | $8.3B | 16 | $0.5B |
| London 2012 | $16.8B | 10 | $1.7B |
| Rio 2016 | $23.6B | 4 | $5.9B |
| Tokyo 2020 | $13.7B | 15 | $0.9B |
| Paris 2024 | $8.7B | 6 | $1.5B |
| **Total** | **$95.7B** | **79** | **$1.2B** |

**On screen:** "These nine Summer Games cost about $1.2 billion for every extra gold."

**Required note:** "Countries don't host only to win medals. This is a comparison, not a price tag. It leaves out roads, rail, airports and hotels, and the Paris cost is partly an estimate."

Use Summer only. Sochi's $28.9B dominates Winter, and the table has no Milano Cortina figure.

**2. LA 2028, as a prediction that can be proved wrong**

The US won 40 of 329 golds in Paris. [LA 2028 has 351 events](https://www.geosuper.tv/latest/43061-la28-to-feature-351-medal-events-across-36-sports-ioc-confirms); confirm the final count with the IOC before launch. Applying past Summer host gains gives **about 50 US golds, with past hosts implying 45 to 61** [computed].

I tested the method by leaving out each past host in turn. It missed by 3.9 golds on average, versus 8.1 when assuming no home boost, and the actual result fell inside the range for 8 of 10 hosts. This check uses later hosts to predict earlier ones, so call it a rough test.

This gives the project a reason to exist after launch. Date the prediction, freeze it, and score it after the Games close on July 30, 2028.

**Small gap to fill if easy:** team sizes for Tokyo 2020 (home), Paris 2024, PyeongChang 2018 (home), Beijing 2022 and Milano Cortina 2026. If one consistent source is not available, show "Not available" rather than mixing definitions.

### Publish the disagreement

A flagship should show the best case against itself:

- [Csurilla and Fertő (2023)](https://pubmed.ncbi.nlm.nih.gov/36732572/) studied Summer Games from 1996 to 2021. They conclude that the host effect fades after accounting for social and economic factors. In their [combined model](https://www.nature.com/articles/s41598-022-27259-8/tables/1) it shrinks but does not disappear.
- Pettigrew and Reiche (2016), already cited in v1, studied 1952–2014. They found about 4.4 extra golds on average, too uncertain to rule out no effect. They found almost no gain per athlete.

**On screen, in Methodology:** "Researchers disagree about how much of this is hosting itself. Rich, large and improving countries are also more likely to host."

### Tempting additions to reject

| Reject | Why |
|---|---|
| A globe or host-city map | Geography does not explain the result, and it would echo Mapping the Mesorah. |
| Crowd noise, stadiums, flags, confetti | Spectacle without evidence. |
| Judge vs. stopwatch as a main view | Too few medals and too dependent on Beijing. |
| Medals per capita or GDP rankings | A different project. |
| Predictions for every future host | One testable prediction is stronger. |
| Athlete biographies | They interrupt the argument. |
| Paralympics | A worthwhile separate analysis, not a bonus tab. |
| AI chat or generated summaries | The page should already be clear. |
| Economic return, tourism, legacy | Disputed and much larger than this question. |
| More medal filters | Silver and bronze do not change the main point. Put them in the download. |
| Accounts, comments, quizzes, badges | Widget behavior. |

---

## 2. What to cut or simplify

### The first screen

> # Host the Olympics, win more gold.
> **Since 1988, 20 of 21 host countries won more gold at home than at the Games before. The typical gain: 6.**

**Scene:** Paris 2024 only. Tokyo's 10 French golds are on the left and Paris's 16 are on the right, with the **six extra discs** clearly brighter. Paris is ideal because it is recent, familiar and exactly typical.

**Order of attention**

1. Headline
2. Six bright discs, labeled "+6"
3. One-sentence proof
4. One primary button: **See all 21 hosts**
5. Quiet links: Explore, Methodology

The headline and final stacks must be visible immediately. The disc drop can play once, but nobody should have to wait or click to learn the answer.

**Two-second test:** show the screen to five people for two seconds, then hide it. At least four should say something like "countries win more gold when they host."

### Cut, move or keep

| v1 element | Decision |
|---|---|
| Four mode tabs | **Replace** with four numbered steps |
| "19 of 19 since 1992" badge | **Cut** |
| "+126%", "2.3×", "+400%" labels | **Cut**; show counts |
| GUEST / HOST | **Rename** to Away / At home; show only in view 1 |
| Seven quick-host buttons | **Cut**; use Explore |
| Gold / Silver / Bronze / All | **Cut**; gold only |
| Summer / Winter filter | **Move** to Explore; the story already separates them |
| Count / Share, baseline and Odd Games options | **Cut**; explain the choices in Methodology |
| "Could It Be Luck?" | **Demote** to one sentence and a small Methodology figure |
| 55-Host Wall | **Replace** with one shared-scale 3D field; older hosts go in a table |
| Before / Home / After view | **Merge** into view 4 |
| Judge vs. Stopwatch | **Cut** from the story; keep a short uncertainty note |
| Show the numbers | **Replace** with Methodology |
| p-values, t-test, dz, Wilcoxon | **Move** to the downloadable technical notes |
| Sound | **Cut**; it adds a control but no meaning |

**Target:** no more than five visible controls on the first screen, down from 23.

### Methodology drawer, in this order

1. What we compared
2. Why the main story starts in 1988, with the start-year table
3. Could it be luck?
4. Were hosts improving anyway?
5. What we can't tell
6. Where researchers disagree
7. Sources, definitions and download

---

## 3. The guided 3D flow

### The idea: one table, four camera positions

Build one long travertine table with 21 modern hosts. Every dimension has a meaning:

- **Left to right:** time, 1988 to 2026
- **Front to back:** Winter in front, Summer behind, so taller Summer stacks do not hide Winter
- **Height:** golds, on **one shared scale**
- **Base area:** team size, introduced only in view 3

This earns the 3D. The camera first shows one host, then reveals that it belongs to a pattern.

**Format:** a full-screen stepper with Back, Next and four labeled dots. There is no page scroll, scroll-triggered animation or long essay. Mapping the Mesorah is a journey you scroll through; this is a physical exhibit you step around.

### The four views

| View | Sentence | Camera | What changes in 3D | What stays in crisp 2D |
|---|---|---|---|---|
| **1. The boost** | "Host the Olympics, win more gold." | Close, nearly front-on, Paris 2024 | Six extra discs land once. Away / At home lets people replay it. | Headline, 10 → 16, +6 |
| **2. The pattern** | "It isn't just France. 20 of 21 hosts gained." | Pull back and rise until all 21 are visible | Other hosts appear in time order. Calgary is the one muted exception. | "Similar countries that didn't host barely changed." |
| **3. The reason** | "In Summer, gold grew about as fast as the team." | Glide to London 2012, slightly higher so the base is visible | The base grows from 304 to 530 athletes, then the gold stack goes from 19 to 29. | Golds per 100 athletes: Summer 4.5 → 4.3, Winter 3.4 → 4.5 |
| **4. What's left** | "The Winter boost melts. About half the Summer boost stays." | Wide side angle with Summer and Winter as two clear rows | A third "next Games" stack appears for each host that has one. | A two-line before / home / next chart, the $1.2B fact and the LA 2028 prediction |

View 4 finishes with one button: **Explore the 21 hosts**. If view 4 feels crowded in testing, move cost to the host cards. Do not add a fifth view.

London is an example of team growth, not proof of the average pattern. The 2D line must carry the group result. Note that London itself kept most of its boost (27 golds in 2016).

### Camera rules

Starting values to tune on real devices:

| Setting | Guided | Explore |
|---|---|---|
| Movement | Saved camera positions; 0.9–1.2 seconds; no overshoot | Drag to orbit |
| Left / right | Up to 6° of drag, then eases back | 40° either side |
| Vertical angle from overhead | Fixed per view | 50° to 80°; never below the table |
| Zoom | Off | 0.7× to 1.6× of the fitted distance |
| Pan | Off | Off; selecting a host moves the focus |
| Damping | About 0.25 seconds | About 0.15 seconds |
| Auto-rotate | Never | Never |

- Only one thing moves at a time: **camera, then discs, then numbers**.
- A new click interrupts the current move immediately. Never lock input.
- Going back returns to the exact earlier view.
- **Reset view** appears only after someone moves the camera.
- Reduced motion replaces travel with a short fade.

### Follow the story or explore freely

- **Explore** is always available as a quiet button. It unlocks orbit and keeps the current camera position.
- Hovering highlights a host. Clicking moves smoothly to it and opens **one** card: before, home, next Games, team size and Summer cost where available.
- The host list and arrow keys do everything clicking does. Nobody has to hit a small 3D object.
- Escape closes the card. **Back to the story** returns to the last view.
- Every view and host has its own link, such as `?view=team` or `?host=london-2012`.
- On phones, guided mode uses large Next and Back buttons. Orbit works only in Explore.

### What must stay 2D

All sentences, numbers, sources, group comparisons, uncertainty and host cards. Never make someone read text or judge a small difference in perspective.

### Engineering warnings

1. **The v1 camera cannot simply be unlocked.** `stage/layout.ts` assumes a front-facing camera, and `Canvas3D.tsx` uses a shifted lens to match. Orbiting would detach the labels. Build live 3D-to-screen label positioning first.
2. **The 384-medal pool is too small.** The 21 hosts need about 470 discs for before and home, and more for the next Games. Use instanced discs with a higher limit.
3. **Test the crowded view first.** Prototype view 2 in plain gray before polishing materials. If the 21 hosts overlap or cannot be read, fix the layout before anything else.
4. **Keep the 2D version equal.** It needs the same four sentences and evidence, not an error-state substitute.
5. **Watch loading.** The current 3D bundle is about 1 MB uncompressed. Show the headline and a still image first, then load 3D.

---

## 4. The 50-pass optimization checklist

Each item is one full pass through the site. **P0** blocks launch, **P1** is expected for a flagship, and **P2** is polish.

### Clarity

1. **P0** Pass the two-second test with five new people.
2. **P0** Use the same definition of "before" everywhere.
3. **P0** Give each view one sentence and one new fact.
4. **P0** Replace every bare percentage with before → after counts.
5. **P0** Remove "lift", "baseline", "anomaly", "slice" and "pp" from the interface.
6. **P0** Say "typical" for medians and explain it once in Methodology.
7. **P1** Read every sentence aloud; rewrite anything David would not say.
8. **P1** Make the four view sentences work as a complete summary by themselves.
9. **P1** Name Calgary openly instead of hiding the exception.
10. **P1** Label units beside numbers, not in a distant legend.

### Evidence

11. **P0** Move the comparison-country calculation into the tested data pipeline.
12. **P0** Publish the comparison countries and matching rule for every host.
13. **P0** Test three, five and eight comparison countries on every data update.
14. **P0** Show how the result changes with the start year.
15. **P0** Keep Summer and Winter separate for team size and lasting effect.
16. **P0** Never say or imply that hosting alone caused every extra gold.
17. **P0** Record the source, page and price year for each cost.
18. **P1** Note that medal totals can change after doping cases; date the data snapshot.
19. **P1** Add missing team sizes only if one consistent source covers them.
20. **P1** Have one skeptical reader try to break the main claim.
21. **P1** Freeze and date the LA 2028 prediction, including the code version.
22. **P1** Offer one clean CSV and a short data dictionary.

### 3D and motion

23. **P0** Use one disc = one gold and one height scale throughout.
24. **P0** Prove that all 21 hosts are readable at 1280 × 720.
25. **P0** Keep falling discs away from text and navigation.
26. **P0** Give every camera move a reason: closer, wider or a new comparison.
27. **P0** Make every transition interruptible.
28. **P1** Limit the disc drop to 1.2 seconds, and play it once.
29. **P1** Make extra discs distinguishable by brightness and edge, not color alone.
30. **P1** Fade unrelated hosts rather than removing them, so people keep their bearings.
31. **P1** Keep the light fixed; camera movement should not change data colors.
32. **P2** Add subtle contact shadows and small variations in disc rotation.
33. **P2** Tune easing by hand on a trackpad, mouse and phone.

### Interaction and access

34. **P0** Keep the first screen to five controls or fewer.
35. **P0** Make every action work by keyboard, with visible focus.
36. **P0** Give screen readers the same finding and host data.
37. **P0** Respect reduced motion without losing any information.
38. **P0** Use touch targets of at least 44 pixels.
39. **P1** Make browser Back move through views naturally.
40. **P1** Keep the host card from covering the selected host.
41. **P1** Test at 200% text size and in bright sunlight.
42. **P1** Test the no-WebGL version as a real product.

### Speed and reliability

43. **P0** Show the headline and still scene before 3D finishes loading.
44. **P1** Aim for smooth motion on a mid-range phone; lower shadows and resolution before dropping frames.
45. **P1** Stop rendering when nothing is moving, as v1 already does.
46. **P1** Automatically compare every on-screen number with the data file.

### Portfolio framing

47. **P0** Lock type, color, spacing, controls, the four desktop views and the four phone views in **Paper MCP before coding**. David approves those frames first.
48. **P1** Use this card: **"Olympic Host Advantage. Hosting usually wins a country about 6 more golds. I tested why, and what happens next."**
49. **P1** Give the shared link an image of Paris's 10 and 16 golds with the headline, readable at thumbnail size.
50. **P1** End with a short "How I built this" note: the question, David's decisions, sources, limitations and code. Describe the AJSR paper as peer-reviewed and this project as an independent analysis, so the two are never confused.

---

## Build order and stop points

1. **Lock the evidence.** Productionize the comparison countries, 1988+ summary, team-size summary and next-Games result. *Stop if any headline changes.*
2. **Lock the design in Paper.** Four desktop views, four phone views, Explore and Methodology. *Stop for David's approval.*
3. **Gray-box the 3D.** Test all camera positions, labels and the 21-host layout without materials. *Stop if view 2 is unclear.*
4. **Build the story,** then Explore, then the 2D version.
5. **Run the 50 passes,** fix every P0 and repeat the two-second test.
6. **Publish only after David approves the finished version.**

## Ready for David's website when

- A new visitor can state the finding after two seconds.
- Someone who finishes can explain the size, the likely reason and what lasts.
- A skeptic can find the strongest objection without asking for it.
- Turning off 3D removes delight, but none of the argument.
- Every number can be traced to a source or script.
