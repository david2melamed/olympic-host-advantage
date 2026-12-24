# Olympic Host Advantage ("The Host Switch") — v2 Audit: Inspiration + 50 Passes
Prepared Dec 24, 2026 (ET) by Chief Engineer. Audited build: \`app/dist\` (built 2:07 AM ET). Screenshots: \`qa-artifacts/desktop|mobile/\` plus fresh settled-state captures in \`v2-audit-shots/\` (taken 6 s after load, desktop 1440×900 and mobile 390×844).

> Note on the QA screenshots: several QA captures were taken mid-animation (e.g. desktop/01 shows medals tumbling in the air; desktop/03 shows a twisted spiral). The settled state is clean (see \`v2-audit-shots/d-load.png\`, \`d-luck.png\`). Findings below are based on the settled state unless stated otherwise.

---

## Part 1 — Verified design & 3D-movement inspiration (all checked live Dec 24, 2026)

| # | Site | URL | Verified | What to borrow (and why it isn't "too much") |
|---|------|-----|----------|------|
| 1 | Bartosz Ciechanowski — Mechanical Watch | https://ciechanow.ski/mechanical-watch/ | 200 + page read | A 3D object you can drag/rotate, plus sliders that take it apart one piece at a time, embedded in plain prose. Borrow: **direct manipulation of one tactile object**, with the camera only moving when the reader does something. Nothing moves on its own. |
| 2 | Bartosz Ciechanowski — GPS | https://ciechanow.ski/gps/ | 200 + page read | Scroll-linked 3D figures where each scroll step reveals exactly one idea (orbits, signals, clocks). Borrow: **one camera move = one idea**, as the model for a guided tour through our 5 views. |
| 3 | The Pudding — Human Terrain (3D cities) | https://pudding.cool/2018/10/city_3d/ | 200 + page read | Turns population data into a 3D landscape you fly over, narrated step by step. Borrow: **data-as-physical-landscape with a guided fly-through**, which is close to our medal stacks and 55-host wall. |
| 4 | The Pudding (home) | https://pudding.cool/ | 200 + page read | Every essay opens with a plain question headline and a single visual hook. Borrow: **question-first framing and restraint**, one chart idea per screen. |
| 5 | Apple — AirPods Pro | https://www.apple.com/airpods-pro/ | 200 + page read | Product scrolls where the object rotates and separates slowly, lit like a studio photo, with short captions. Borrow: **studio lighting, slow eased camera, lots of negative space**. Premium, never dizzying. |
| 6 | Lusion | https://lusion.co/ | 200 + page read | Award-winning 3D studio site: weighty, physical motion and material realism. Borrow: **material and motion quality** (inertia, soft shadows). Use it as a ceiling on craft, not a model for navigation, because free-roaming 3D would be too much here. |
| 7 | Bruno Simon — portfolio | https://bruno-simon.com/ | page read (curl timed out) | A drivable 3D world. Useful as the **"too much" boundary**: fun, but the user has to learn controls before getting any content. Our site should never need instructions to operate. |
| 8 | Neal.fun | https://neal.fun/ | page read (curl 403) | Single-purpose toys where the interaction is obvious in one second and the payoff is instant. Borrow: **"obvious in one second"** for Shuffle Luck and the lever, and playful-but-clear button labels. |

(Also checked: FlowingData https://flowingdata.com/ 200, a reference for plain chart labelling; Stripe https://stripe.com/ 200. NYT interactives returned 403 to both curl and fetch, so they are not listed as verified.)

---

## Part 2 — The 50-pass audit

### Passes 1–10: First-2-seconds clarity
1. **The title asks the question but nothing says what you're looking at.** Two stone blocks with coin stacks. Add one short line under the headline, e.g. "Each stack = the average medals won by the host country. Left: at their other Games. Right: when they hosted."
2. **"GUEST" is the wrong word.** A stranger reads GUEST as "visiting team", not "the host country competing abroad". Rename to **AWAY** / **AT HOME** (the captions below already say this, so the lever currently contradicts them).
3. **The lever doesn't announce itself as draggable.** Add a one-time subtle hint (a small "drag or tap" label or a 2 px nudge) that disappears after first use.
4. **The right plinth is taller than the left, so the stacks aren't compared from the same floor.** The home gold stack looks taller partly because its base is higher. Either equalize plinth heights or draw a faint "away level" line across the home stacks so the extra height is readable.
5. **"NORMAL GAMES (AWAY)" is jargon.** Say "AT THEIR OTHER GAMES (AWAY)".
6. **"YES · 19 OF 19 SINCE 1992" badge is unexplained.** 19 of 19 what? Change to "19 of 19 hosts since 1992 won more gold at home".
7. **"Show the numbers" opens a drawer full of p-values and t-tests.** Rename it "How sure are we?" and make it open the plain-English proof (see passes 41–50).
8. **Four mode tabs read like internal names** ("Host Switch", "Before · Home · After"). Use question-style labels: "Average host", "One host's story", "All 55 hosts", "Why it happens". Keep the current names as subtitles if wanted.
9. **Mobile clips the 4th tab** ("Judge vs…" runs off the right edge at 390 px), so people won't know it exists. Make tabs fit or show a scroll fade plus partial next tab.
10. **No sense of a beginning or a path.** Add a single "Take the 60-second tour →" entry so first-time visitors get walked through instead of facing a dashboard of filters.

### Passes 11–20: Substance & portfolio weight (no filler)
11. **The biggest missing piece is WHY.** The data already contains it: host teams are bigger (Summer median **1.79×**, 14/14 hosts; Winter median **1.62×**, 13/14), and the boost is larger in judged sports. Make "why" a core chapter, not a side tab.
12. **Answer the obvious skeptic honestly: "isn't it just bigger teams?"** Our delegation data: Summer medals per 100 athletes **14.7 → 13.4** (slightly down), Winter **10.1 → 11.0** (slightly up). Pettigrew & Reiche (2016) in \`findings[]\`: per athlete "the advantage decays to almost zero". A flagship earns trust by showing this counterpoint and explaining what it means, rather than hiding it.
13. **Separate "more medals" from "bigger share".** Hosts also get automatic qualification, so share of all medals awarded is the fairer lens. Offer count/share as a clearly labelled choice with one sentence explaining the difference.
14. **Show the luck test as a distribution, not one shuffle.** The stored 10,000-trial histogram (gold wins: typical shuffle **24**, best shuffle **38**, real **46**) is the most convincing object in the dataset and is currently unused visually. Draw it as a small hill of 10,000 shuffles with the real result marked far to the right.
15. **Use the real landmark stories already in \`findings[]\`** (Tokyo 2020 with no fans 12 → 27 golds; Beijing 2008 32 → 48; Greece 2004 then 0 golds in 2008; Calgary 1988 0 golds at home). These make it a story, not a dashboard. Surface 3–4 as "cases" inside the tour.
16. **The exceptions deserve a place.** 3 of 53 hosts won fewer golds at home and 4 tied. Name them; honesty adds credibility.
17. **No authorship.** There is no "By David Melamed", method note, or link back to his site. For a personal-website flagship, add a quiet byline plus a short "How I built this / method" note (data sources, shuffle method). This is substance, not filler.
18. **Sources are buried in the drawer.** Give a visible, tidy sources line (IOC/Wikipedia medal tables, published studies) so it reads as research.
19. **Judge vs. Stopwatch is visually weak:** stacks of 5 and 4 discs for +1.4 vs +0.9 points, with "1 disc = 0.25 points". Show the share change directly (e.g. "+1.4 percentage points of medals") with Beijing 2008 judged 14 → 34 → 27 vs objective 12 → 16 → 27 as the hero example.
20. **Don't add:** extra modes, sound effects by default, decorative particles, leaderboards, or quizzes. None of them make the thesis stronger.

### Passes 21–30: Guided 3D movement & camera choreography
21. **The camera is essentially fixed.** \`Canvas3D.tsx\` sets one camera position per layout and only adds pointer parallax (yaw 2.5°, pitch 1.5°). There is no guided movement between views.
22. **Build a 5–6 beat guided tour** where the camera moves only between beats, eased over ~900–1200 ms: (1) question + away stacks, (2) lever flips to home and the stacks grow, (3) pull back to the 55-host wall, (4) dive into one host's before/home/after, (5) luck shuffle + distribution, (6) why: team size + judged vs timed.
23. **Keep the user in control:** Next/Back buttons, arrow keys, and swipe. No scroll-jacking on desktop; on mobile, allow swipe between beats.
24. **One move per beat, one axis at a time.** Avoid combined orbit + zoom + pan, which causes motion sickness.
25. **Camera presets per mode** should be chosen so the comparison reads: slightly lower angle for height comparisons, top-down-ish for the wall.
26. **Transitions should carry meaning:** when moving from the average to one host, the average stacks should visibly re-form into that host's stacks rather than cutting.
27. **Luck mode:** animate the 10,000 shuffles as a fast cascade that settles into the histogram hill; the real 46 lands last with a single emphasis.
28. **Reduced motion:** instant cuts between beats, settled stacks, same text. Already partly supported; extend to tour beats.
29. **Parallax is fine but tiny;** keep it, and disable it during tour camera moves so the two don't fight.
30. **Never block interaction during motion:** a click mid-transition should jump to the end state.

### Passes 31–40: Visual craft & anti-AI-slop polish
31. **Medals look like plain coins/poker chips.** The approved mockup shows engraved faces and a warmer, richer gold. Add a subtle relief/engraving and better edge highlights so they read as Olympic medals.
32. **Gold is dull/olive in the settled render** compared with the mockup's polished brass. Tune metalness/roughness and environment reflections.
33. **Large empty area above the stage** on desktop (upper third mostly blank). Either enlarge the stage or use that space for the one-line explanation and tour entry.
34. **Bottom dock is crowded on desktop:** country chips, season, medal type, filters icon, and the "Could It Be Luck?" CTA all compete. Collapse country chips into the dropdown and move the luck CTA into the tour flow.
35. **Mobile lever is oversized** relative to the stacks and dominates the lower half. Scale it down ~20%.
36. **Medal wall labels are tiny** and "EACH PAIR HAS ITS OWN SCALE" undermines comparison. Consider a shared scale toggle, and mark the 3 hosts that did worse.
37. **Luck idle state shows an empty left plinth with "?"**, which looks like missing data. Show a faint ghost outline labelled "press Shuffle Luck".
38. **Typography:** headline is good; the mono micro-labels are often too small and low-contrast (e.g. "1 DISC = 1 HOST"). Raise minimum size to ~11–12 px and contrast.
39. **Zero-medal spots show a small "0" ring** on the plinth (Montreal 1976), which is unclear. Label "0 golds".
40. **Consistent stone material:** plinths are good travertine; keep shadows soft and directional, and avoid any glow.

### Passes 41–50: Plain-English statistical proof
41. Replace "statistically significant" everywhere with **"Too big to be luck"**-style language backed by the shuffle count.
42. Default proof sentence: **"46 of 53 hosts won more gold at home. We then pretended the 'home' label was random and replayed history 10,000 times. The typical replay had 24 hosts doing better at home, the best replay reached 38, and none reached 46."**
43. Magnitude sentence: **"The average host won 7.3 golds at its other Games and 16.5 at home: about 9 extra golds, more than double (+126%)."**
44. Odds phrasing: **"0 of 10,000 random replays matched it, so it's rarer than 1 in 10,000."** Do not claim "1 in 10 million"; that came from an earlier 36-of-40 analysis, not this dataset.
45. Silver/bronze: "38 of 53 won more silver at home"; "33 of 53 won more bronze (3 of 10,000 replays did as well)".
46. The 6 Winter-bronze "could be luck" slices: say plainly **"Here the home boost is small enough that luck could explain it."**
47. Rewrite the drawer: lead with the plain-English proof and the histogram; move t, Wilcoxon, Cohen's dz, p-values into a collapsed "For statisticians" section.
48. Remove jargon strings: "One-sided p, (b + 1) / 10,001", "Paired t, df", "not corrected for multiple comparisons". Keep them only in the statisticians' section.
49. Explain the shuffle in one sentence: **"Each replay keeps every country's medals but randomly picks which of its Games counts as 'home'."**
50. Include the counterpoint in plain English: **"Hosts also send much bigger teams, about 1.8× in the Summer. So part of the extra medals comes from having more athletes, not each athlete doing better."**

---

## Part 3 — Top 12 highest-leverage v2 changes
1. **Guided 60-second 3D tour** (5–6 beats, Next/Back, eased single-axis camera moves) that takes a stranger from the question to the proof to the why. Free exploration stays available.
2. **Plain-English proof panel** replacing "Show the numbers": the sentences in passes 42–44 plus the 10,000-shuffle histogram hill with the real 46 marked.
3. **Add the "why" chapter** using existing data: team size 1.79×/1.62×, judged vs timed, automatic qualification.
4. **Show the honest counterpoint** on medals per athlete (Summer 14.7 → 13.4 per 100; Pettigrew & Reiche) so the piece reads as serious research.
5. **Fix first-glance labels:** GUEST → AWAY, "Normal Games (away)" → "At their other Games", explain the 19/19 badge, question-style mode names.
6. **Add a one-line "what you're seeing" caption** under the headline, and a "Take the tour" entry.
7. **Make stacks comparable:** equal plinth floor or an "away level" guide line across the home stacks.
8. **Upgrade medal rendering** toward the mockup: engraved faces, richer polished gold, crisp edges.
9. **Authorship & method:** "By David Melamed" byline, short method note, visible sources, link to his personal site.
10. **Landmark cases inside the tour:** Tokyo 2020 (no fans) 12 → 27, Beijing 2008, plus the exceptions (3 worse, 4 tied).
11. **Declutter the dock and fix mobile:** collapse country chips, fit all 4 tabs at 390 px, shrink the mobile lever, fix the empty "?" luck plinth.
12. **Judge vs Stopwatch redesign:** readable share-change display with Beijing 2008 judged 14 → 34 → 27 vs objective 12 → 16 → 27 as the hero.

Not recommended: new modes, games/quizzes, default sound, particles, or free-roam camera.
