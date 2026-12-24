# Olympic Host Advantage: v2 Design System & Flagship Upgrade Plan

Status: Paper-ready. Prepared by Designer, Dec 24, 2026.
Inputs: v1 `design/design-spec.md`, QA renders `qa-artifacts/desktop/01, 03, 06, 15`, plus `02`, `04`, `05` and `fe5-frame1/desktop-frame1.png` for context.
Hard rules carried over: zero orange, zero neon, no pure-black large surfaces, no scroll-story / essay format (must not resemble Mapping the Mesorah), plain words a 10-year-old gets, every number bound to `olympic_hosts.json` / `stats_summary.json`.

---

## Part 1. Ruthless critique of v1

### 1.1 `01-load-host-switch.png` (Hero, Host Switch)

**Flat / low-craft / generic**
- **The drop is frozen mid-chaos.** About 14 medals hang in the air in three different tumbling motions: gold coins are tilted and fanned, the silver medals spiral like a corkscrew, and the bronze ones are edge-on discs spread over ~250px of height. It reads as a physics glitch or a dropped frame, not a satisfying drop. The approved mockup (`hero-mockup.png`) had only **two** gold coins falling neatly above the gold stack. The build turned one elegant beat into confetti.
- **Medal faces are blank.** No relief, no ribbon slot, no stamped rim. Settled stacks (see `02`) look like poker chips or coins from a board game, not Olympic medals.
- **Metals are washed out.** Gold is pale lemon with plastic-looking specular bands. Silver is chalky white. Bronze is grey-taupe. There's no warm studio reflection gradient across the faces and no dark edge band to separate one disc from the next.
- **Shadows are weak and muddy-free but generic.** The contact shadow under the plinths is faint. The cast shadow to the right is a flat grey blob with no penumbra gradient, so the plinths float slightly.
- **The plinths are plain boxes.** Sharp 90° corners, no bevel or chamfer, uniform pore noise. They read as cardboard, not honed travertine.
- **The plinths are small in the frame.** The centerpiece spans roughly x 380–1050 (≈47% of width) and sits in the lower-middle, leaving a large dead band of limestone from y≈250 to y≈440 across the right two-thirds.
- **The switch is tiny** (≈130px wide) and sits half on each plinth face, so it reads as a UI pill pasted on, not a chunky brass-and-ceramic physical control.

**First-2-seconds clarity**
- **Three competing headlines.** The header asks "Does hosting the Olympics win you more medals?" (~24px). Top-left answers "Yes. 46 of 53 hosts won more gold at home." (~20px, two lines). Top-right says "YES · 19 OF 19 SINCE 1992". A visitor sees two different fractions (46/53 and 19/19) before understanding either. That looks like a contradiction, not a proof.
- **The multiplier is the smallest thing on screen.** "+126% GOLD · 2.3×" is a ~12px pill under the readouts. "How massive is the boost" is exactly what must be unmissable, and it's currently the tiniest label.
- **"How impossible by chance" is hidden** behind a navy dock button, "Could It Be Luck?". Nothing on the hero says the result can't be luck.
- **The verdict is in the corner, not the centre of gravity.** The eye lands on the tumbling medals, then has to hunt for the answer.
- **Loading state is empty** (`fe5-frame1/desktop-frame1.png`): plinths and stacks are missing and the switch floats alone over bare limestone, while the verdict pill is faded. The first paint shows furniture with no objects.

**Typography / chrome**
- The dock carries 14 controls: All 55 Hosts, USA, France '24, Japan '20, UK '12, China '08, All Countries ▾, All, Summer, Winter, All, Gold, Silver, Bronze, a sliders icon, and Could It Be Luck?. Two separate "All" pills mean different things (season vs metal). That's dashboard chrome, the opposite of a toy.
- "Show the numbers" is an underlined text link hanging under the answer. It's fine, but it adds a fourth text element to the top-left cluster.
- Labels under the stacks are 10–11px mono with wide tracking. Legible, but low in the hierarchy.

### 1.2 `03-luck.png` (Could It Be Luck?)

**Broken render**
- **The luck stack is a transparent glass helix.** The right column is ~46 discs drawn as see-through, edge-lit rings twisting like a spring, and you can see the background through them. It looks like a glass sculpture or a rendering bug, not medals. The shuffled frame (`04`) shows the intended look: solid, opaque stacks. So either transparency/depth-write is wrong in this state or the discs are rotated into a spiral. Either way it's a blocker.
- **The top of the tower is clipped by the header verdict pill.** The stack runs into the top chrome at y≈55–90.

**Clarity**
- **The left side shows "?" and "? of 53 hosts".** A big question mark where a number belongs reads as "data missing / error", not "press shuffle to find out". It's the worst possible glyph for a proof of certainty.
- **The left plinth is empty.** With no object there, the comparison has nothing to compare until the user acts.
- **No luck ceiling and no "NOT LUCK" stamp are visible** in the idle state, even though both were specified in v1 §7.4. The visual argument ("real beats what luck can reach") isn't on screen.
- The headline "46 of 53 hosts did better at home. Could luck do that?" is good plain language. It's the best copy in the set.

**Layout**
- Two plinths float in a sea of empty limestone. The scale is small, and the numbers "?" vs "46" sit far below.
- The dock adds "Shuffle Luck", "Try 10,000" and a spinner alongside the season/metal filters, which is more chrome.

### 1.3 `06-medal-wall.png` (55-Host Wall)

**Flat / cramped**
- **It's a bar chart wearing medal textures.** 55 tiny pairs of striped columns on thin grey shelf lines. At this size the "medals" are 2–3px stripes, so the physical-object idea is lost. It looks like a generic small-multiples dashboard.
- **"EACH PAIR HAS ITS OWN SCALE"** (mono, top-left). If every pair is scaled differently, the wall can't be compared across hosts, and a careful viewer will distrust it. Pick one shared scale, or make per-pair scaling invisible and honest by showing the counts (already shown).
- **Labels collide.** City and year wrap onto two lines inconsistently ("ATHENS / '96" vs "PARIS '00"), and numbers sit on top of the shelf line (e.g. "10", "31" overlap the shelf). Row spacing is tight, about 120px per row for ~90px of content.
- **Faded and grey stacks are unexplained.** Pale "ghost" stacks (Paris '00, St. Louis '04), silver-grey right stacks (London '48, Helsinki '52, Cortina '56) and missing stacks (Montreal '76) use at least three visual codes with no legend.
- **The headline is good:** "Yes. 46 of 53 hosts won more gold at home." in ~34px bold. It's the clearest sentence in v1. But the legend line under it is 9px mono.

**3D / camera**
- There's no depth: no perspective on shelves, no shadow under the stacks, no museum lighting. It's a flat 2D grid. The "panoramic museum wall" idea from the spec isn't there.

### 1.4 `15-judge-vs-stopwatch.png` (Judge vs. Stopwatch)

**Clarity: broken**
- **The default host is Montreal 1976, which won 0 golds.** Judged reads "0.0% → 0.0%" and timed "1.3% → 3.2%". The first thing this view shows is a host that *didn't* benefit in gold, which undercuts the whole site. Default to an aggregate across all hosts, or to a recent host with a clear lift.
- **The headline is small and wraps badly:** "Canada 1976: the home boost / is bigger against the / stopwatch." Three short lines in ~20px.
- **"TEAM SIZE 208 → 385 athletes"** appears with no explanation of why team size matters here.
- **Left plinth has two engraved "0" circles and no medals.** Empty plinth tops with zeros look like missing content.
- **The GUEST ↔ HOST switch is still mounted** on this view, where guest/host has no meaning. It's a leftover control that invites a wrong interaction.
- **Engraved years on the plinth tops** ("1972", "1976") are small, low-contrast type on travertine and easy to miss.

**Flat / sparse**
- The plinths are small and low in the frame (y≈520–620), with ~300px of empty limestone above. The view feels unfinished.
- The balance-scale instrument from the spec (§10) wasn't built. It's the same two-plinth layout as the hero, so the view has no identity.

### 1.5 Cross-cutting: what's holding v1 back from SOTD
1. **No camera life.** Every view is the same static, near-orthographic frontal shot. Switching views swaps content in place. There's no guided move, so it feels like 4 tabs, not one room.
2. **No opening choreography that lands.** The load frame catches medals mid-tumble, and the first paint is empty.
3. **Materials are mid-tier.** Blank faces, plastic highlights, no anisotropy streaks, no bevels, weak contact shadows.
4. **Hierarchy is inverted.** The question is big, the answer is small, the multiplier is tiny, and luck is hidden.
5. **Chrome overload.** 12–16 dock controls per view.
6. **Data-state bugs that look like design bugs.** The "?" placeholders, the glass helix, the clipped tower, and an empty first frame.

---

## Part 2. Inspiration references (all URLs checked with `curl -sIL` on Dec 24, 2026, all HTTP 200)

| # | Site | Verified URL | Technique it nails | How to adapt it for v2 |
|---|---|---|---|---|
| 1 | **Igloo Inc** (abeto + Bureaux; Awwwards SOTD, then Site of the Year 2024) | https://www.igloo.inc/ (Awwwards page: https://www.awwwards.com/sites/igloo-inc) | One continuous camera route through 3 sections with no menu. abeto mapped the route and key interactions in grey sketches *before* final visuals. There's always one object to play with at each stop. | Build v2 as **one camera rail through one museum room**, with the 4 views as stops on the rail. Block out the camera path with grey boxes first. Keep one tactile object per stop (switch, scrubber, wall pair, balance beam). We drive the rail by taps/keys, not scroll, because David ruled out scroll-story. |
| 2 | **Cartier Watches & Wonders** (Immersive Garden; Awwwards + FWA + CSSDA SOTD) | https://immersive-g.com/projects/cartier-watches-and-wonders-24/ (Awwwards: https://www.awwwards.com/watches-wonders-immersive-experience-for-cartier.html) | Luxury metal objects lit in "alcoves", intimate protective spaces. Architecture, light and materiality do the storytelling. Small hidden gestures reward curiosity. | Give the plinths an **alcove light**: a soft pool of light on the limestone behind them, and a gentle falloff to the edges. Treat gold/silver/bronze like jewellery: HDRI softbox streaks, macro bevels. Add one quiet reward gesture, e.g. dragging a medal makes it ring and tilt to show its relief. |
| 3 | **Apple AirPods Pro** product page | https://www.apple.com/airpods-pro/ | Object-first hero: a big product, one short headline claim, and "Take a closer look" chapters where the camera moves to one detail at a time. Studio lighting on a clean background. | Hero = **big object + one claim**. Camera pushes in on one detail per chapter (the stack height difference, then the luck ceiling). Keep copy to a headline and one line. |
| 4 | **Apple Vision Pro** product page | https://www.apple.com/apple-vision-pro/ | Scroll-paced product rotation and exploded views with heavy, damped motion. The object is always centered and legible. | Borrow the **weighted easing** (long ease-out, no bounce on camera) for camera moves between stops. Use a gentle exploded view of one medal (face, rim, edge) only in the nerd drawer or on hover, never on the hero. |
| 5 | **UNESCO Virtual Museum of Stolen Cultural Objects** (makemepulse + DDB, architecture by Francis Kéré; Awwwards SOTD) | https://museum.unesco.org/ (case study: https://www.makemepulse.com/case-study/unesco-virtual-museum-of-stolen-cultural-objects) | A real-time 3D museum with calm, gallery-like pacing. Rooms and plinths present objects with restraint and generous space. | Use it for the **museum-room continuity**: a single limestone floor and wall, plinths that stay in the room while the camera moves, and labels like gallery plaques (engraved mono on stone) rather than UI chips. |
| 6 | **The Pudding, "Life after death?"** (a room of 1,500 people as data) | https://pudding.cool/2026/10/lifeafter | Turns a statistic into a physical room of countable objects, so the quantity is felt before it's read. Playful and instantly understandable. | Make counts **countable objects**: 46 gold discs vs 53 slots, or 46 lit plinths. The luck view becomes "luck fills about 28 slots, real fills 46", readable without numbers. |

Honourable mention (technique, not a site to copy): Codrops, "Animate a Camera Fly-through on Scroll Using Theatre.js and R3F", https://tympanus.net/codrops/2023/02/14/animate-a-camera-fly-through-on-scroll-using-theatre-js-and-react-three-fiber/. Author camera keyframes in Theatre.js and play them by view state instead of scroll position.

---

## Part 3. v2 direction

### 3.1 First-2-Seconds Hero Formula

**Goal:** at 2.0s after first paint, a stranger can say: *"It's about whether hosting the Olympics gets you more medals. Yes, hosts win about twice as many golds, and it's not luck."*

**Hierarchy (desktop 1440×900), top to bottom, one column of meaning on the left third, the object on the right two-thirds:**
1. **Kicker** (IBM Plex Mono 12px, +0.16em, `--ink-3`): `OLYMPICS 1896–2026 · 55 HOSTED GAMES`
2. **Question** (Instrument Sans 22/26, 500, `--ink-2`): "Does hosting the Olympics win you more medals?" The question becomes secondary.
3. **Answer** (Instrument Sans 64/66, 650, −0.035em, `--ink`): **"Yes."** on its own line, then **"Hosts win 2.3× more gold at home."** The multiplier is set in `--prussian` so it's the one coloured word.
4. **Proof line** (Instrument Sans 18/24, 500): "46 of 53 hosts won more gold at home." Then a second line: "Since 1992: 19 of 19." This reconciles the two fractions by labelling each.
5. **Luck chip** (mono 12px, Prussian outline stamp, −3° rotation): `NOT LUCK · UNDER 1 IN 10,000`. It's visible on the hero without a click and opens the luck view when tapped.
6. Remove the top-right "YES · 19 OF 19 SINCE 1992" pill. Remove "Show the numbers" from the hero; put it in the footer as "The numbers".

**Opening choreography (auto-play, 0 → 2.0s)**
| t (ms) | Camera | Objects | Type |
|---|---|---|---|
| 0 | Start at **CAM_INTRO**: position (0, 6.2, 21), fov 24°, lookAt (1.2, 1.6, 0). Slightly high and pulled back. The first paint already shows plinths (preloaded; no empty frame). | Both plinths present. Right plinth in GUEST state (equal stacks). Switch on GUEST. | Kicker + question fade in, 250ms |
| 0–600 | Dolly to **CAM_HERO**: (0.6, 3.4, 16.2), fov 26°, lookAt (1.4, 2.0, 0). Ease `cubic-bezier(.22,.61,.36,1)`, damped, no overshoot. | Left stacks settle with a 30ms stagger. | "Yes." rises 12px and fades in, 400ms |
| 600–800 | Hold | Switch thumb slides GUEST→HOST, spring (stiffness 420, damping 30). LED on. | |
| 800–1600 | Subtle push-in to (0.6, 3.2, 15.6) | **Only the gold stack gets falling medals.** Extra golds drop one at a time, max 3 visible in the air, each falling straight with ≤8° tilt, 55ms stagger, restitution 0.15, one small bounce. Silver and bronze stacks **grow by rising from the plinth** (scale-in discs appearing at the top, 40ms stagger) so nothing tumbles chaotically. | "Hosts win 2.3× more gold at home." fades in at 1200ms; readouts count up 600ms |
| 1600–2000 | Settle | Stacks at rest, all medals flat and aligned. | Proof line + NOT LUCK stamp land (stamp scale 1.15→1.0, 180ms) |

Skip rules: any input before 600ms jumps to the end state. `prefers-reduced-motion`: end state immediately with a 200ms fade. Repeat visits (`localStorage`): start at the end state.

**Loading:** render the plinths and GUEST stacks in the first frame (preload geometry + HDRI; show a limestone poster of the GUEST state as the placeholder). Never show a floating switch alone.

### 3.2 Guided 3D Camera Choreography: one room, four stops

**Principle:** all four views live in **one** Three.js scene on one limestone floor. Plinths are physical props that slide, sink or rise between stops. The camera moves along a rail. Nothing cross-fades between "pages".

**Camera rig:** `PerspectiveCamera`, near 0.1, far 100. Animate position + lookAt target + fov together with a critically damped spring or GSAP timeline. Default transition 900ms, ease `cubic-bezier(.65,.05,.36,1)` (weighted ease-in-out). Never roll the camera. Max yaw change between stops is 35°. Pointer parallax is ±1.5° yaw and ±1° pitch, and is disabled during transitions.

| Stop | Camera position | LookAt | fov | Framing |
|---|---|---|---|---|
| **S1 Host Switch** | (0.6, 3.2, 15.6) | (1.4, 2.0, 0) | 26° | Plinths fill ~60% of width, sitting right of centre; answer block on left third |
| **S1-Luck** (overlay state) | (0, 4.0, 17.5) | (0, 3.2, 0) | 26° | Pull back and up so the full luck tower and the frosted ceiling fit, with 80px headroom below the header |
| **S2 Before · Home · After** | (−0.4, 3.6, 17.0) | (0, 2.0, 0) | 27° | Three columns across centre; timeline rail at bottom |
| **S3 55-Host Wall** | (0, 5.4, 12.5) → settles (0, 4.8, 11.8) | (0, 3.6, −6) | 30° | Camera rises and tilts down ~12° toward a long back wall of 55 plinth-pairs on 5 shelves |
| **S4 Judge vs. Stopwatch** | (0, 2.8, 13.5) | (0, 2.2, 0) | 28° | Low, close, eye-level on a brass balance beam with two pans |

**Transitions**
- **S1 → S2:** 1,000ms. The two hero plinths slide apart; the left one becomes BEFORE and the right becomes AFTER. A third plinth rises from the floor in the middle (HOME) with a Prussian hairline ring. Camera dollies back 1.4 units. The split-flap host name appears at the top.
- **S2 → S3:** 1,200ms. Camera cranes up and back while turning ~10° toward the back wall. The three columns sink into the floor. As the camera arrives, the 55 pairs rise shelf by shelf, 80ms per shelf, top to bottom.
- **S3 → S4:** 1,100ms. Camera descends to eye level. The wall pairs sink. The balance rises from the floor at centre. The beam settles with one damped swing (≤4°).
- **S4 → S1:** 1,000ms. The balance sinks, the hero plinths rise, and the camera returns to CAM_HERO.
- **Any → Luck:** from S1 only. 700ms pull-back to S1-Luck. The right stacks morph into "hosts that improved" discs (1 disc = 1 host).
- Direct jumps (e.g. S1 → S4) use the same rail in order, compressed to 1,300ms total, so the room always reads as continuous.
- Keyboard: `1–4` go to stops, `L` opens Luck, `Esc` goes back one stop. Swipe left/right on mobile moves along the rail.

**Mobile 390×844:** the same rail, with the camera pulled back ~20% and fov 34°. The answer block sits above the stage. Transitions are 750ms. Reduced motion: 200ms cross-fade between stops, camera fixed.

### 3.3 Lighting & Materiality Upgrade

**Environment**
- HDRI: a studio light-tent with two large rectangular softboxes (left-front key, right fill) and a darker rear strip to draw edge lines on metal. Reflections only (`background={false}`). `environmentIntensity` 1.0 for metals, 0.6 for stone.
- Key: `RectAreaLight` 5×3 at (−5, 8, 6), intensity 5, `#FFF8EC`, shadow-casting via a matching directional light (map 2048, radius 8, bias −0.0002).
- Fill: `RectAreaLight` 6×5 at (6, 3, 5), intensity 1.6, `#F7F4EE`.
- Rim: directional at (1, 5, −6), intensity 0.9, to separate stack silhouettes from the wall.
- Hemisphere: `#FAF8F4` / `#E6E0D4`, 0.45.
- **Alcove pool:** a soft radial light gradient on the back wall behind the plinths, limestone lifted to `#F8F6F1` at the centre and falling to `#EFEBE2` at the edges. Very subtle, max 4% luminance difference.
- Tone mapping: ACES Filmic, exposure 1.05.

**Grounding**
- Contact shadows under every plinth and stack: `opacity 0.45`, `blur 1.8`, colour `#4E4434`, plus a tighter, darker core (opacity 0.25, blur 0.6) directly beneath. This gives a real "standing on stone" look.
- Cast shadow: soft penumbra that widens with distance, opacity ≤0.18.

**Medals as struck coins**
- Geometry: lathe profile with a **rim lip** (raised edge ~6% of radius), a **bevel** on both faces, and a slightly concave field. Reeded or smooth edge per real Olympic medal. 96 radial segments.
- Relief: a normal/height map of a generic laurel-and-figure relief (original artwork, not a reproduction of a trademarked medal design) at strength 0.35 on the face. Optional ribbon slot at the top.
- Thickness: 0.16 units, with a visible edge band slightly darker (`gold-deep #A88A2E`) so stacked discs read as separate medals.

| Material | Base | Metalness | Roughness | Clearcoat | Anisotropy | Notes |
|---|---|---|---|---|---|---|
| Champagne Burnished Gold | `#D4B24C` | 1.0 | 0.26 | 0.3 | 0.5, radial from centre | Warm studio streak across the face; edge `#A88A2E` |
| Brushed Sterling | `#C9CCCE` | 1.0 | 0.30 | 0.15 | 0.6, radial | Slightly darker than v1 so it doesn't read as white plastic |
| Aged Umber Bronze | `#8A6F52` | 0.95 | 0.42 | 0.05 | 0.3 | Patina in relief recesses via AO; stays brown, never orange |
| Honed travertine plinth | `#E3D8C6` | 0.0 | 0.78 | 0.05 | n/a | 3mm chamfer on all top edges; pore normal 0.25; subtle top-edge highlight |
| Frosted luck ceiling | `#F7F5EF` | 0.0 | 0.18 | n/a | n/a | transmission 0.9, thickness 0.3, ior 1.45, engraved Prussian edge line |
| Brass balance beam / switch thumb | `#C9A84A` | 1.0 | 0.28 | 0.3 | 0.6 circular | |
| Ceramic switch housing | `#FAF8F4` | 0.0 | 0.5 | 0.6 | n/a | Larger: 180×56px on desktop |

**Depth & post (revises v1's "no vignette")**
- Very light depth of field only during camera moves (focus on the active plinth, bokeh ≤ 2px), off at rest.
- Vignette: **warm**, corner darkening ≤ 3% toward `#EAE5DA`. No grey or black vignette.
- SMAA. No bloom, no chromatic aberration, no grain overlay above 2%.

### 3.4 Typography & Micro-Chrome Reduction

**Type scale (v2)**
| Token | Family | Desktop | Mobile | Weight | Use |
|---|---|---|---|---|---|
| `answer-yes` | Instrument Sans | 96/92, −0.04em | 56/54 | 650 | "Yes." |
| `answer` | Instrument Sans | 56/58, −0.035em | 34/36 | 650 | "Hosts win 2.3× more gold at home." |
| `display` | Instrument Sans | 44/48 | 30/34 | 650 | View headlines (Wall, Luck) |
| `question` | Instrument Sans | 22/26 | 17/22 | 500 | Header question |
| `proof` | Instrument Sans | 18/24 | 15/20 | 500 | "46 of 53 hosts…", "Since 1992: 19 of 19." |
| `readout` | Instrument Sans | 28/28 | 22/22 | 650 host / 500 away | Stack numbers |
| `kicker` | IBM Plex Mono | 12/14, +0.16em | 11/13 | 500 | Kickers, meta |
| `label` | IBM Plex Mono | 11/13, +0.12em | 10/12 | 500 | Plaque labels |
| `stamp` | IBM Plex Mono | 13/16, +0.1em | 12/14 | 600 | NOT LUCK stamp |

All numerals tabular.

**Chrome cuts**
- Header: logo/kicker left, **4-stop rail indicator** centre (small engraved ticks with labels, active = ink), nothing right.
- Dock: one context row per stop, max **5 controls**.
  - S1: `All hosts · Summer · Winter` segmented + `Gold · Silver · Bronze · Total` segmented + a single `Choose a host ▾` menu (replaces the 6 country pills and "All Countries").
  - S2: host picker + timeline rail + metal segmented.
  - S3: `Sort: Year · Lift` + season + metal.
  - S4: season + metal.
- Luck is reached from the hero NOT LUCK stamp and a single text button "Could it be luck?" under the proof line.
- Remove the duplicate "All" pills, the sliders icon, and the speaker icon until after the first interaction.
- Remove the GUEST/HOST switch from S4.
- Colour: Prussian `#1B365D` is the only accent. Ink for text. No orange, no neon.

### 3.5 Per-view v2 fixes

**S1 Host Switch:** as in 3.1. Plinths ~25% larger. Switch 180px wide, mounted on a small stone bridge between plinths so it reads as a physical control. Multiplier shown in the answer line, not a tiny pill.

**Luck:** opaque medals only (depthWrite on, no transparency). Solid stacks. Left = BY LUCK, right = FOR REAL. Before shuffling, the left stack shows the **average luck outcome** (e.g. ~28) in silver, labelled "TYPICAL LUCK", never "?". A frosted ceiling sits at the luck-max height with the label `LUCK CEILING`. Real (46) stands above it. The stamp `NOT LUCK · UNDER 1 IN 10,000` lands after the shuffle. Leave 80px headroom under the header.

**S2 Before · Home · After:** keep v1's good split-flap and timeline. Default to an aggregate or a recent host with an AFTER (e.g. Tokyo 2020), not Paris 2024 with "NO GAMES YET". Make the HOME column rise hydraulically by the lift.

**S3 55-Host Wall:** real 3D shelves on a back wall, camera slightly above. One shared scale across all pairs, or show counts only. Consistent one-line labels `PARIS '24`. One legend for colour codes: full gold = improved, stone grey = same or fewer, outline = didn't compete / odd Games. Headline stays "Yes. 46 of 53 hosts won more gold at home." at `display` 44px.

**S4 Judge vs. Stopwatch:** build the brass balance on a stone fulcrum: left pan JUDGED, right pan TIMED, with stacks showing each category's host lift. Default to **all hosts**, never Montreal 1976. Headline: "Home boost: bigger in timed sports" or whatever the verified aggregate says. Bind to verified sport-level data only.

### 3.6 Acceptance checks for v2
- At 2.0s: screenshot shows settled stacks, "Yes.", "2.3×", "46 of 53", "19 of 19 since 1992" and the NOT LUCK stamp, all visible without scrolling or clicking.
- No frame shows airborne medals tilted more than 10°, transparent medals, "?" placeholders, or an empty stage.
- View changes show continuous camera motion in one scene (no hard cuts), each ≤ 1,300ms.
- ≤ 5 dock controls per stop.
- Orange/neon scan passes (same rule as v1 §1).

---

## Part 4. Paper status
Paper MCP check on Dec 24, 2026: `get_basic_info` → "needs a fileId… no file is open by default". `list_resources` → **"Paper account setup is incomplete. Tell the user to: (1) Open https://app.paper.design and complete any setup shown there, then (2) in their MCP client, re-authenticate Paper MCP, or log out and authenticate again…"**. Stopped after 2 calls. Nothing was created in Paper.

### Paper build sheet (push once Paper is unlocked; ~6 calls)
1. `list_resources`: confirm access.
2. `create_file` name **"Olympic Host Advantage v2 — Design System & Hero"**, then `open_file`.
3. `create_tokens`: colours (`--limestone #F4F1EA`, `--limestone-deep #EAE5DA`, `--limestone-plinth #E3D8C6`, `--alabaster #FAF8F4`, `--ink #141413`, `--ink-2 #4A4843`, `--ink-3 #6E6B64`, `--prussian #1B365D`, `--hairline #DCD7CC`, `--gold #D4B24C`, `--gold-deep #A88A2E`, `--silver #C9CCCE`, `--bronze #8A6F52`), font families (Instrument Sans, IBM Plex Mono), and font sizes from §3.4.
4. `create_artboard` **"v2 Design System"**, 2400×1600, `#F4F1EA`: colour swatches, type specimens, material chips (gold/silver/bronze/travertine with PBR notes), chrome rules.
5. `create_artboard` **"v2 Hero — First 2 Seconds"**, 1440×900: left answer block (§3.1 hierarchy), right stage placeholder of two plinths with settled stacks, switch, NOT LUCK stamp.
6. `create_artboard` **"v2 Camera Rail — 4 Stops"**, 2400×900: four stop frames S1→S2→S3→S4 with camera position/fov/lookAt labels and transition durations from §3.2.
7. `write_jsx` ×2–3 to fill the artboards; `get_screenshot` to verify.
