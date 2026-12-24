# Olympic Host Advantage: 5-Pass UX & Product Ideation Memo

*Prepared Dec 24, 2026 for David's flagship interactive project.*

## 0. The brief, restated as hard constraints

**The one question:** *Is there an advantage to hosting the Olympics? Will you get more gold medals?* (Silver, bronze, and "is it statistically significant" come second.)

**David's constraints**
1. **No storytelling or scroll-essay.** It must not feel like Mapping the Mesorah or the Jewish Intellectual Atlas: no chapters, no "beat 1 of 5", no long-form prose that walks you down the page.
2. **A 10-year-old gets it in 3 seconds.** The answer should be obvious from what you see, not from what you read.
3. **"Cheeseburger style":** tactile, playful, crisp, satisfying. No AI-slop dashboard cards. Real 3D motion, physics, and physical metaphors.
4. **Design before build,** grounded in references David liked:
   - **david-hckh.com:** a soft clay/toy 3D diorama (desk, monitors, plant, corkboard) on warm cream paper. Objects look like they could be picked up. David asked us to "experiment with this one".
   - **Chris Halaska (minimal.gallery):** very plain and to the point. White background, black type, one column, a few big numbers, nothing decorative.
   - **Cedar Creative (minimal.gallery):** a full-bleed cinematic image with tiny UI on top. The whole screen *is* the experience.
   - Earlier feedback: "static mockups strip out the exact thing that makes sites like david-hckh.com and cedar-creative good: live motion, scroll physics, hover transitions, and interactive 3D."

**What the data says (so the design can be built around the truth).** Full numbers are in `stats_summary.json`.
- **Yes, clearly.** 46 of 53 hosts won more golds at home than at the previous Games of the same season. On average that's +9.2 golds (paired t p ≈ 0.00001, Wilcoxon p ≈ 1e-8).
- Against the average of the Games before *and* after hosting: 45 of 51 hosts, +8.5 golds.
- Excluding 1904, 1980 and 1984: 43 of 50 hosts, +7.0 golds (p ≈ 9e-6).
- **Since 1992: 19 of 19 hosts won more golds at home.** That is the cleanest kid-level fact in the dataset.
- The boost is biggest for gold, smaller for silver, and weakest for bronze. Since 1992, bronze is not significant (9 of 19 hosts won more, p ≈ 0.44).
- In share terms, hosts roughly **doubled** their share of golds: post-1948 hosts excluding boycotts went from 4.8% to 8.2% of all golds.
- The boost is **temporary**. Four years after hosting, a country's gold share is back to about its pre-hosting level (after minus before = −0.5 pp, p = 0.46).
- Fun outliers: Paris 2024 went from 10 to 16 golds and from 33 to 64 medals. Italy 2026 went from 2 to 10 golds and from 17 to 30 medals. Montreal 1976 won 0 golds. Calgary 1988 dropped from 2 golds to 0.

**Design implication:** the answer is a lopsided count ("46 of 53", "19 of 19"). The hero visual should *be that count*, shown physically, and every host should be one touch away.

---

## Pass 1: "The Medal Seesaw" (physics balance scale)

**Concept.** A clay-style 3D balance scale sits center screen on warm paper. The left pan holds the host country's gold medals from 4 years before. The right pan holds its golds at home. On load, the pans fill with medals that drop in and clink, and the beam tips toward "home". A chunky lever lets you switch host (Athens 1896 → Milano Cortina 2026). A row of 53 tiny see-saws along the bottom shows all hosts at once, almost all tipped the same way. Gold, silver and bronze are physical tabs.

**Why it could work.** A balance scale is the most universal "which is more?" object a child knows. The tipping *is* the answer, with no reading needed.

**Brutal critique**
- *AI-slop risk: medium.* A 3D scale is a familiar "data viz metaphor". If it's rendered glossy with gradients it turns into a generic Three.js demo. It only works if the clay material, lighting and sound feel handmade, like david-hckh.
- *10-year-old clarity: good for one host, weaker for the overall answer.* One tipping scale answers "did *France* do better?", not "do *hosts in general* do better?". The bottom row of 53 mini-scales carries the real answer, and it's small and easy to miss.
- *Comparison choice is hidden.* "Before" vs "before and after average" changes the picture, and a scale only has two pans.
- *Verdict:* strong interaction, but it answers the small question better than the big one. **Keep the tip-physics and the medal-drop.**

---

## Pass 2: "Medal Mountain / Claw Machine" (arcade toy)

**Concept.** An arcade claw machine full of gold medals. Each host is a capsule. You press a big red button and the claw drops medals into a glass tube for "before" and another for "at home". The home tube fills higher almost every time. A ticket prints out: "46 / 53 HOSTS WON MORE GOLD AT HOME". Sound design: coin insert, motor whir, medals clattering.

**Why it could work.** Pure cheeseburger: an arcade machine is instantly playful and physical, and pressing a button is a satisfying action.

**Brutal critique**
- *AI-slop risk: medium-high.* Arcade and neon aesthetics slide easily into "retro game UI" kitsch, and claw-machine renders are common in AI image sets. It also fights the calm, tasteful references David liked (Halaska's restraint, Heckhoff's soft clay).
- *10-year-old clarity: medium.* The claw animation is fun but slow. If each reveal takes 4 seconds, kids won't sit through 53 hosts. Comparing tube heights is clear, but the machine frame takes up space that the data should own.
- *Mobile:* an arcade cabinet frame wastes most of a phone screen.
- *Verdict:* great *sound and reward* ideas (clatter, ticket printout), wrong container. **Keep the ticket-stub receipt and the medal clatter sound; drop the cabinet.**

---

## Pass 3: "Home Field Stadium" (toy diorama world)

**Concept.** A miniature clay globe or tabletop with tiny stadiums on it, one per host city. Tap a stadium and it pops up. Two podiums rise beside it, "4 years before" and "at home", built from stacked medal discs like poker chips. The home podium is almost always taller. Camera: soft isometric, like Heckhoff's desk. Season toggle: Summer stadiums vs Winter ski jumps.

**Why it could work.** It borrows directly from the 3D toy look David asked to experiment with, and "home field" is a phrase kids understand.

**Brutal critique**
- *AI-slop risk: high if done lazily.* "Low-poly globe with pins" is one of the most common AI-generated hero patterns. It also drifts toward the Atlas's world-map feel, which David said to avoid.
- *10-year-old clarity: medium.* Geography is decoration here. The question isn't *where*; it's *before vs at home*. Finding a tiny stadium on a globe adds friction before the answer.
- *Performance:* a full 3D globe plus 55 dioramas is heavy on phones.
- *Verdict:* the clay look is right, the globe is wrong. **Keep the clay material and stacked medal-chip podiums; drop the globe.**

---

## Pass 3.5 (interim synthesis)
The strongest pieces so far: a physical object that visibly tips or stacks (Pass 1), tactile rewards such as sound and a printed ticket (Pass 2), and the clay toy material (Pass 3). What's missing is a **single picture that answers the big question for all hosts at once**, in 3 seconds.

---

## Pass 4: "The Medal Wall": 55 hosts as physical objects, one glance

**Concept.** No scrolling. The whole screen is a wall of 55 small physical "medal pairs", one per host Games, arranged like pins on Heckhoff's corkboard or laid out like a sticker album. Each pair is two stacks of gold coins side by side: a short stack (before) and a tall stack (at home). Each pair is tinted or tilted by the result: home taller = gold glow, home shorter = grey. At the top, in huge Halaska-plain type: **"YES. 46 of 53 hosts won more gold at home."** Tap any pair and it lifts off the wall, grows into a 3D close-up, and the coins drop and clink into place. Toggle chips: **Gold · Silver · Bronze · Total**, **Summer · Winter · Both**, **Count · Share**, **All hosts · Without boycotts**. Every toggle physically re-stacks the coins with springy motion, and the big count updates ("19 of 19 since 1992").

**Why it could work.**
- The answer is one glance: a wall where almost every pair is taller on the right, plus one giant sentence.
- It's a *collection* you play with, not a story you scroll through. That makes it structurally different from the Atlas.
- It scales: 55 objects is enough to feel like "all of history" but few enough to see at once.

**Brutal critique**
- *AI-slop risk: medium.* A grid of small multiples can look like a dashboard if the pairs are cards with borders and labels. The pairs must be **objects** (coins, stacks, shadows), not cards. Labels should be tiny, like handwriting on a sticker album.
- *10-year-old clarity: high,* as long as "left = before, right = at home" is shown once with two big icons (an airplane for "away", a house for "home") rather than explained in text.
- *Share vs count:* stacks show counts well, but share needs a different encoding (for example, the stack as a fraction of a taller "all golds" tube). Don't overload the default view; make count the default.
- *Verdict:* the best overall structure so far. **This is the backbone.**

---

## Pass 5: "Pick a Country, Host the Games" (you become the host)

**Concept.** You choose any country from a shelf of clay flag tokens and drag it onto a tiny home stadium. The screen becomes that country's own timeline as a physical shelf of medal jars, one jar per Games, with the host year jar in the middle. When you "host", the home jar fills with medals that pour in, and you see it rise above its neighbours. Then a stamp slams down: "MORE GOLD AT HOME ✓" or "NOT THIS TIME ✗". A counter in the corner keeps score across all hosts: "46 ✓ / 53". There's an optional guessing game: "Will Italy win more golds at home in 2026?" You guess, then the jar pours.

**Why it could work.**
- Agency: dragging and pouring is tactile and personal. The guessing game adds a reason to keep tapping.
- The timeline shelf shows the **temporary** nature of the boost: the home jar is tall and the next jar shrinks back. That's a nuance no single before/after comparison shows.
- Paris 2024 and Milano Cortina 2026 become natural "latest" picks.

**Brutal critique**
- *AI-slop risk: low-medium.* A shelf of jars is unusual and ownable, but jars of medals can look like generic "gamified" UI if the materials are flat.
- *10-year-old clarity: medium for the big answer.* It starts from one country, so the overall verdict depends on the corner counter. Guessing adds a step before the answer, which conflicts with "answer in 3 seconds".
- *Edge cases:* hosts whose neighbours didn't attend (USA 1984, USSR 1980) need a visible "didn't compete" marker on the shelf, or the jar looks like a real zero.
- *Verdict:* the best **detail view** and the best way to show the before/home/after shape. Guessing should be optional, never the front door.

---

## Distillation: the sharpest mechanics to build

**Recommended direction: "The Medal Wall" (Pass 4) as the home screen, with "Host Shelf" (Pass 5) as the close-up you get when you tap a host.**

1. **One screen, one answer.** Huge plain type (Halaska): **"Yes. 46 of 53 hosts won more gold at home."** Under it, the wall of 55 physical medal pairs. No intro, no chapters, no scrolling needed.
2. **Physical pairs, not cards.** Each host is two stacks of clay gold coins: *before* on the left, *at home* on the right. Almost every right stack is taller. Nothing bordered, no card shadows, no gradient panels.
3. **Tap to lift.** A tapped pair lifts off the wall into a 3D close-up: the host's jar shelf (before → **home** → after). Medals pour in with clinks, and a stamp lands: MORE ✓ / NOT ✗. This is where Paris 2024 (10 → 16 golds, 33 → 64 medals) and Italy 2026 (2 → 10 golds, 17 → 30 medals) shine, and where you see the boost fade afterwards.
4. **Chunky physical toggles.** Gold / Silver / Bronze / Total as three medal-coloured coins you press. Summer / Winter as a sun and a snowflake. Count / Share as a small switch. All hosts / Without boycotts as a "fair play" toggle. Every change re-stacks the coins with spring physics, and the headline count updates (for example, bronze since 1992: "9 of 19", which shows the boost is mainly about gold).
5. **Rewards, sparingly.** Medal clatter sounds (mutable), a ticket-stub "receipt" with the stats for curious users (p-values, confidence intervals, effect size) hidden behind one small "nerd stats" tab, never on the main view.
6. **Honest anomalies as physical marks.** 1904, Moscow 1980 and LA 1984 get a small "boycott / odd Games" sticker. Hosts that didn't attend a neighbouring Games (USA in 1980, USSR in 1984, Canada in 1980, Germany in 1948, France in 1904) show a "didn't compete" marker instead of a zero stack. Montreal 1976 gets a small "0 golds" tag.

**Visual language**
- Warm cream paper background and soft clay 3D objects (from david-hckh.com), lit gently.
- Strict, plain black typography and lots of whitespace (from Halaska). The headline is the only big text.
- The scene fills the viewport (from Cedar Creative): the wall *is* the page, with tiny controls in the corners.
- Medal colours are the only strong colours: gold, silver, bronze.

**Anti-slop checklist**
- No KPI card grids, no purple/blue gradients, no glassmorphism, no scroll-triggered "story beats".
- No world map as the hero.
- No paragraphs explaining the chart. If a label needs a sentence, redesign the label.
- Motion must be physical (gravity, springs, tipping), never decorative floating.

**Open design questions for David / Designer**
- Default comparison: "vs 4 years before" (53 hosts, includes Paris 2024 and Italy 2026) or "vs the average of before and after" (51 hosts, fairest, but excludes the two latest hosts). *Recommendation:* default to "vs 4 years before" so the newest hosts are included, with a toggle for the other.
- Default subset: all hosts, or without 1904/1980/1984. *Recommendation:* all hosts by default, with the "fair play" toggle visible.
