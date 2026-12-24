# The Host Switch: Design & Build Specification
**Olympic Host Advantage**, an interactive web instrument
Designer · Dec 24, 2026 · Status: design locked for build (hero mockup approved for engineering reference)

Reference render: \`/workspace/olympic-host-advantage/design/hero-mockup.png\` (1920×1080)
Source: \`design/src/hero-mockup.html\` + \`design/src/centerpiece-clean.png\` (text-free 3D centerpiece, background keyed to exactly #F4F1EA)
Preview: \`design/hero-mockup-preview.jpg\` (1600×900)

---

## 0. Product in one paragraph

One screen answers one question: **"Does hosting the Olympics win you more medals?"** The answer is physical. Two honed limestone plinths stand side by side. The left one holds the host country's medal stacks in its **normal games (away)**; the right one holds its stacks **hosting at home**. A chunky brass-and-ceramic **GUEST ↔ HOST** switch flips the right plinth between the two states, and medals drop onto the stacks with gravity and a clink. It is a single 100vh viewport instrument: no scrolling, no chapters, no narrative beats. Four views are modes of the same instrument, switched from a pill bar in the header: **Host Switch · Before · Home · After · 55-Host Wall · Judge vs. Stopwatch**.

Design lineage: david-hckh.com (objects that look pick-up-able, warm paper), Chris Halaska (plain black type, few big numbers, nothing decorative), Cedar Creative (the scene *is* the page, tiny UI at the edges), Teenage Engineering / Swiss museum (physical controls, engraved-plaque labels).

### Hard rules
- **Zero orange.** Gold is cool champagne brass \`#D4B24C\`. Bronze is aged umber \`#8A6F52\`. No copper, no amber UI accents.
- **Zero neon, zero dark sci-fi, zero gradient meshes, zero glassmorphism panels, zero KPI card grids.**
- **No scroll story.** The document never scrolls at desktop sizes. Drawers and sheets overlay.
- **10-year-old clarity.** No label may need a sentence. If it does, redesign the label.
- **Motion is physical** (gravity, springs, tipping, detents). Nothing floats decoratively or loops idly.

---

## 1. Color & surface tokens

\`\`\`css
:root {
  /* Surfaces */
  --limestone:        #F4F1EA;  /* page background, gallery wall + floor */
  --limestone-deep:   #EAE5DA;  /* floor falloff, recessed wells */
  --limestone-plinth: #E3D8C6;  /* honed travertine plinth body (3D base color) */
  --alabaster:        #FAF8F4;  /* dock, pills, verdict badge, ceramic switch housing */
  --alabaster-shade:  #EFEBE2;  /* segmented-control track, soft active pill */

  /* Ink */
  --ink:              #141413;  /* primary type, active pill fill */
  --ink-2:            #4A4843;  /* secondary type, inactive pills */
  --ink-3:            #6E6B64;  /* mono kickers, captions (≥ 4.6:1 on limestone) */
  --prussian:         #1B365D;  /* verdict, lift tag, proof button, switch LED */
  --prussian-deep:    #142A49;  /* proof button pressed */

  /* Lines */
  --hairline:         #DCD7CC;  /* 1px borders, dividers */
  --hairline-strong:  #CFC9BC;  /* switch housing outline */

  /* Medals (the only strong colors in the product) */
  --gold:             #D4B24C;  /* Champagne Burnished Gold */
  --gold-hi:          #E6D28A;  /* gold highlight / sparkle glyph on Prussian */
  --gold-deep:        #A88A2E;  /* gold shadow edge */
  --silver:           #B9BCBE;  /* Brushed Sterling (UI dot) */
  --silver-3d:        #C9CCCE;
  --bronze:           #8A6F52;  /* Aged Umber Bronze */
  --bronze-deep:      #6B543D;

  /* Semantic, derived only from the above */
  --lift-up:          var(--prussian);   /* more medals at home */
  --lift-down:        #6E6B64;           /* fewer / same: neutral ink, never red or orange */
  --focus-ring:       #1B365D;
}
\`\`\`

Banned values (QA fails if any appear in computed styles, SVG fills, textures or lights): any hex whose HSL hue is 10°–32° **and** saturation > 55% (true oranges such as \`#FF7A00\`, \`#F28C28\`, \`#E07A2F\`, \`#FF6B35\`, \`#FB923C\`), plus any neon (\`#00FF**\`, \`#FF00FF\`, \`#39FF14\`, saturated cyan/magenta glows), and pure black \`#000000\` for large surfaces.

Note on hue: umber bronze \`#8A6F52\` sits near hue 31° but at ~41% saturation, which reads as earthy brown. That is why the orange test also requires saturation > 55%.

Contrast (computed): \`--ink\` on \`--limestone\` 16.3:1 · \`--ink-2\` 8.0:1 · \`--ink-3\` 4.6:1 · \`--prussian\` on \`--alabaster\` 11.4:1 · \`--alabaster\` on \`--prussian\` 11.4:1. \`--ink-3\` is used only at ≥ 10.5px uppercase mono with tracking; never for body copy.

---

## 2. Three.js / R3F: PBR materials, lighting, shadows

Renderer: \`three\` r16x + \`@react-three/fiber\`, \`@react-three/drei\`. \`ACESFilmicToneMapping\`, \`toneMappingExposure 1.0\`, \`outputColorSpace SRGBColorSpace\`, \`shadows\` on (\`PCFSoftShadowMap\`). Canvas \`alpha: true\` over a CSS \`--limestone\` background, **or** opaque clear color \`#F4F1EA\`. Never a gradient skybox visible behind the scene. Environment: \`<Environment>\` with a studio HDRI (drei preset \`studio\` or a custom light-tent HDR), used for reflections only (\`background={false}\`).

### 2.1 Materials

| Material | Component | color | metalness | roughness | envMapIntensity | clearcoat | clearcoatRoughness | other |
|---|---|---|---|---|---|---|---|---|
| Champagne Burnished Gold | \`MeshPhysicalMaterial\` | \`#D4B24C\` | 1.0 | 0.30 | 1.15 | 0.25 | 0.35 | anisotropy 0.35, anisotropyRotation π/2 (radial brushed from center hole); subtle normal map, strength 0.15 |
| Brushed Sterling | \`MeshPhysicalMaterial\` | \`#C9CCCE\` | 1.0 | 0.34 | 1.05 | 0.15 | 0.40 | anisotropy 0.45, radial brush |
| Aged Umber Bronze | \`MeshPhysicalMaterial\` | \`#8A6F52\` | 0.92 | 0.46 | 0.90 | 0.05 | 0.60 | anisotropy 0.25; slight patina in crevices via AO, never orange |
| Honed Limestone Plinth | \`MeshPhysicalMaterial\` | \`#E3D8C6\` | 0.0 | 0.82 | 0.35 | 0.0 | n/a | travertine albedo + subtle pore normal (strength 0.25); \`sheen 0.15\`, \`sheenColor #F4F1EA\` |
| Gallery floor (shadow catcher) | \`ShadowMaterial\` | n/a | n/a | n/a | n/a | n/a | n/a | \`opacity 0.22\`, color \`#5A4E3A\`; floor itself is the page background |
| Frosted-Glass Luck Ceiling | \`MeshPhysicalMaterial\` | \`#F7F5EF\` | 0.0 | 0.18 | 1.0 | n/a | n/a | \`transmission 0.92\`, \`thickness 0.35\`, \`ior 1.45\`, \`attenuationColor #E9E4D8\`, \`attenuationDistance 4\`; engraved edge line \`#DCD7CC\` |
| Ceramic switch housing | \`MeshPhysicalMaterial\` | \`#FAF8F4\` | 0.0 | 0.55 | 0.5 | 0.6 | 0.25 | matte glaze |
| Switch slot (recess) | \`MeshStandardMaterial\` | \`#E6E1D6\` | 0.0 | 0.7 | 0.3 | n/a | n/a | AO darkening in the slot |
| Brushed brass thumb | \`MeshPhysicalMaterial\` | \`#D4B24C\` | 1.0 | 0.28 | 1.2 | 0.3 | 0.3 | anisotropy 0.6, circular brush |
| Prussian LED dot | \`MeshStandardMaterial\` | \`#1B365D\` | 0.0 | 0.3 | 0.6 | n/a | n/a | \`emissive #1B365D\`, \`emissiveIntensity 0.25\` when HOST (no glow bloom) |

Medal geometry: cylinder, radius 0.50 units, thickness 0.075, bevel 0.012 (use a lathe or \`RoundedBox\`-style bevel), 64 radial segments. A 0.06-radius hole near the top edge is optional; in the mockup it reads as a small dot. **No ribbons, no engravings, no text on medals.** Stack pitch = 0.082 (slight gap so each disc edge reads). Slight per-medal rotation jitter ±4° and x/z jitter ±0.006 for the "slightly organic" stack.

Plinth geometry: box with 0.03 bevel. Footprint 3.6 × 1.5 units, height 1.05 (left) and 1.25 (right). The right plinth is taller as a block, as in the mockup. Gap between plinths 0.35.

### 2.2 Lighting (bright, soft architectural gallery)
| Light | Type | Position | Intensity | Color | Notes |
|---|---|---|---|---|---|
| Key | \`DirectionalLight\` / \`RectAreaLight\` 6×6 | (−6, 9, 5) | 2.6 (dir) / 6 (rect) | \`#FFF9EE\` | casts shadows, \`shadow.mapSize 2048\`, \`shadow.radius 6\`, \`shadow.bias −0.0002\`, camera bounds ±8 |
| Fill | \`RectAreaLight\` 8×6 | (7, 4, 6) | 2.2 | \`#F6F3EC\` | softens the right sides |
| Rim | \`DirectionalLight\` | (2, 6, −7) | 0.8 | \`#FFFFFF\` | separates stack edges from the wall |
| Ambient | \`HemisphereLight\` | sky \`#FAF8F4\` / ground \`#EAE5DA\` | 0.55 | n/a | lifts shadows so nothing goes muddy |

Contact shadows: drei \`<ContactShadows>\` under each plinth, \`opacity 0.38\`, \`blur 2.4\`, \`scale 14\`, \`far 3\`, \`resolution 1024\`, \`color #5A4E3A\`, plus the directional shadow for the cast shadow to the right (as in the mockup, light from upper left).

Post-processing: none required. If used, only \`SMAA\`. **No bloom, no chromatic aberration, no vignette overlay.**

### 2.3 Camera
- Desktop: \`PerspectiveCamera\` fov 26°, position (0, 3.1, 17.5), lookAt (0, 2.2, 0). Near-orthographic feel, slight top-down so the plinth tops are visible.
- Parallax on pointer: yaw ±2.5°, pitch ±1.5°, critically damped spring (stiffness 60, damping 18). Disabled on touch and under reduced motion.
- Mobile portrait: fov 34°, camera pulled back so both plinths plus the falling-medal headroom fit within the width (see §5.3).

---

## 3. Typography

Families: **Instrument Sans** (UI, titles, numerals) and **IBM Plex Mono** (kickers, metadata, stamps). Both are open-licensed on Google Fonts. Fallbacks: \`'Instrument Sans', 'Inter', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif\` and \`'IBM Plex Mono', 'DejaVu Sans Mono', ui-monospace, Menlo, monospace\`. Self-host WOFF2 subsets (latin) with \`font-display: swap\`.

**All numerals** (readouts, counters, years, percentages, p-values) use \`font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;\`. Counters animate by value, never by width.

| Token | Family | Size / line-height | Weight | Tracking | Case | Use |
|---|---|---|---|---|---|---|
| \`display\` | Instrument Sans | 56 / 60 | 650 | −0.035em | sentence | Wall verdict "Yes. 46 of 53…" (View 3), Luck stamp result |
| \`title\` | Instrument Sans | 27 / 30 | 650 | −0.03em | sentence | Header question (as in mockup) |
| \`readout-host\` | Instrument Sans | 24 / 24 | 650 | −0.02em | n/a | Right-plinth numbers (hosting) |
| \`readout-away\` | Instrument Sans | 24 / 24 | 500 | −0.02em | n/a | Left-plinth numbers (normal) |
| \`counter-lg\` | Instrument Sans | 40 / 42 | 650 | −0.03em | n/a | Split-flap year, big counts |
| \`ui\` | Instrument Sans | 14.5 / 18 | 520 | −0.005em | sentence | Dock pills |
| \`ui-strong\` | Instrument Sans | 14.5 / 18 | 600 | −0.005em | sentence | Active pills, proof button (15px) |
| \`mode\` | Instrument Sans | 14 / 18 | 520 / 600 active | −0.005em | sentence | Header mode switcher |
| \`kicker\` | IBM Plex Mono | 12 / 14 | 500 (600 host) | +0.18em | UPPER | \`NORMAL GAMES (AWAY)\`, \`HOSTING AT HOME\` |
| \`meta\` | IBM Plex Mono | 11.5 / 14 | 500 | +0.14em | UPPER | \`1896 – 2026 · 55 HOSTED GAMES\` |
| \`label-xs\` | IBM Plex Mono | 10.5 / 12 | 500 | +0.14em | UPPER | \`GOLD · SILVER · BRONZE · TOTAL AVG\` |
| \`badge\` | IBM Plex Mono | 13 / 16 | 600 | +0.08em | UPPER | Verdict badge, lift tag (12px) |
| \`stamp\` | IBM Plex Mono | 18 / 22 | 600 | +0.12em | UPPER | \`NOT LUCK · < 1 IN 10,000\` archival stamp |
| \`nerd\` | IBM Plex Mono | 12.5 / 18 | 400 | 0 | sentence | Stats drawer table |

Mobile: \`title\` 20/24, \`readout\` 20/20, \`display\` 36/40, kickers 11px.

---

## 4. Spacing, radii, elevation, hairlines

- **Grid:** 8px base, 4px half-step allowed for icon gaps. Page margins: 56px at ≥1440, 40px at 1280, 20px on mobile.
- **Radii:** pills/dock/badges \`999px\`; switch housing \`999px\`; sheets and drawers \`20px\` top corners; stamp \`4px\`; label plates \`6px\`.
- **Hairlines:** \`1px solid var(--hairline)\`. On retina keep 1 device px via \`0.5px\` only if it renders crisply; otherwise 1px.
- **Elevation (warm shadows only, never pure black):**
  - Dock: \`inset 0 1px 0 rgba(255,255,255,.9), 0 18px 40px -22px rgba(60,52,36,.30), 0 2px 6px -3px rgba(60,52,36,.10)\`
  - Active charcoal pill: \`0 1px 2px rgba(20,20,19,.20)\`
  - Verdict badge: \`0 1px 0 rgba(27,54,93,.06), 0 6px 18px -12px rgba(27,54,93,.35)\`
  - Proof button: \`inset 0 1px 0 rgba(255,255,255,.12), inset 0 -2px 0 rgba(0,0,0,.18), 0 8px 18px -10px rgba(27,54,93,.60)\`
  - Switch housing: \`0 0 0 1px #D9D3C6, inset 0 1px 0 #fff, inset 0 -2px 3px rgba(120,105,80,.10), 0 14px 22px -12px rgba(70,60,40,.38), 0 3px 6px -3px rgba(70,60,40,.18)\`
  - Brass thumb: \`0 0 0 1px rgba(120,95,25,.55), inset 0 1.5px 1px rgba(255,250,225,.75), inset 0 -2px 3px rgba(90,70,15,.35), 0 6px 10px -3px rgba(60,48,20,.45)\`
  - Drawer/sheet: \`0 -24px 60px -30px rgba(60,52,36,.35)\` with a \`rgba(20,20,19,.18)\` scrim.
- **Focus:** \`outline: 2px solid var(--focus-ring); outline-offset: 3px\` on every interactive element, visible for keyboard only (\`:focus-visible\`).
- **Hit targets:** ≥ 44×44px on touch, ≥ 36px tall on desktop pills.

---

## 5. Layout architecture & responsive rules

The app is a fixed 100dvh stage with three chrome layers over the 3D canvas: **header** (top), **stage annotations + switch** (anchored to the plinths), **dock** (bottom). Nothing scrolls.

### 5.1 Desktop 1440×900 (primary) and 1920×1080 (mockup)
Mockup coordinates at 1920×1080 (scale proportionally; the stage is centered):

| Element | Position / size |
|---|---|
| Header row | x 56 → 1864, y 34, height 52 |
| Title block | left 56; title baseline ≈ 58; mono subtitle 7px below |
| Mode switcher | right-aligned cluster, 18px gap before verdict; pill height 42 (34 inner + 4 pad) |
| Verdict badge | far right, height 44, right edge 1864 |
| 3D centerpiece | image box 1441×811 at (239, 66); plinth bottoms at y ≈ 784 |
| GUEST ↔ HOST switch | centered x 960, housing 132×58, top 713 (mounted on the plinth front faces near the base); \`GUEST\` label plate left of housing, \`HOST\` right, gap 16 |
| Left annotation | centered x 670 (under left plinth), top 806: kicker, 12px gap, readout row, 42px reserved |
| Right annotation | centered x 1175 (under right plinth), top 806: kicker, readout, 14px gap, lift tag |
| Dock | centered horizontally, bottom 36, height 68 |

At 1440×900: header y 24, margins 40–48; stage scales to ≈ 0.80 of the mockup; annotations sit 18px below plinth bottoms; dock bottom 24, height 64. At 1280×800: stage ≈ 0.70; dock may drop the \`All Countries ▾\` label to \`Countries ▾\`; mode switcher labels stay full.

Vertical rhythm rule: the gap between the plinth bottoms and the kickers is 18–24px; the gap between annotation bottoms and the dock top is ≥ 32px.

### 5.2 1280×800 specifics
- Title 24px. Mode switcher 13.5px. Verdict badge 12px.
- Dock: country pills keep \`All 55 Hosts · USA · France '24 · Japan '20\` and collapse \`UK '12 · China '08\` into \`Countries ▾\` if the dock would exceed viewport width − 48px.

### 5.3 Mobile 390×844 (portrait)
- Header: row 1 = title (20px) + verdict badge compact (\`YES · 19/19\`); row 2 = mode switcher as a horizontally swipeable segmented control, full width, 40px tall.
- Stage: camera fov 34°, both plinths side by side, occupying ~86% of width. The switch sits **below** the plinths, centered, 148×64, with \`GUEST\` / \`HOST\` on either side.
- Annotations: two compact columns under each plinth: kicker + \`Gold\` value large (22px) + \`S 10.1 · B 9.8 · Total 31.1\` in one mono line. Lift tag under the right column.
- Dock becomes a **bottom sheet handle bar** (fixed, 64px + safe-area): \`All 55 Hosts ▾\` · \`Summer | Winter\` · \`All medals ▾\` · proof button as a 48px Prussian circle/pill \`✦ Luck?\`. Tapping a group opens a bottom sheet (spring up, 320ms) with large 48px rows.
- **No horizontal scroll** anywhere: \`overflow-x: hidden\` on \`html, body\`, and \`document.documentElement.scrollWidth === innerWidth\`.
- Landscape phones (< 500px tall): show a small "Rotate for the full instrument" plaque; optional.

### 5.4 Layering (z-index)
canvas 0 · floor shade 1 · annotations/switch 10 · header 20 · dock 20 · scrim 40 · drawer/sheet 50 · stamp 60 · tooltip 70.

---

## 6. Data binding (read this before wiring numbers)

Source of truth: \`/workspace/olympic-host-advantage/olympic_hosts.json\` (55 hosted Games, 1896–2026) and \`stats_summary.json\`. Default comparison: **vs the previous Games of the same season**, "attend" mode (a host absent from its neighbouring Games uses its nearest attended same-season Games), all hosts.

> **Discrepancy found while designing.** The brief's mockup readouts, **11.2 / 10.1 / 9.8 / 31.1** (away) and **19.1 / 15.8 / 14.7 / 49.6** (home), with **+70% gold · 1.7×**, do not match any subset of the dataset (checked all subsets × literal/attend × previous/surrounding). The mockup keeps them because they were specified. **The build must not hard-code them.** Bind every readout to the dataset. The default "All 55 Hosts" state will show the verified numbers below.

Verified figures (mean medals per host, attend mode, vs previous same-season Games):

| Selection | Gold away → home | Silver | Bronze | Total | Gold lift | Hosts with more gold |
|---|---|---|---|---|---|---|
| **All hosts** | **7.3 → 16.5** | 7.1 → 14.4 | 7.2 → 12.5 | 21.6 → 43.4 | +126% (2.3×) | **46 of 53** |
| Summer | 11.3 → 26.0 | 10.6 → 22.8 | 11.0 → 19.8 | 33.0 → 68.6 | +129% | 26 of 29 |
| Winter | 2.4 → 5.0 | 2.8 → 4.3 | 2.6 → 3.7 | 7.9 → 13.0 | +109% | 20 of 24 |
| **Since 1992** | 8.6 → 15.1 | 7.9 → 11.6 | 9.5 → 10.6 | 26.1 → 37.4 | +76% (1.8×) | **19 of 19** |
| Excl. 1904/1980/1984 | 5.7 → 12.6 | 5.7 → 11.0 | 6.2 → 10.1 | 17.6 → 33.7 | +122% | 43 of 50 |

Single-host pills (before → home):

| Pill | Gold | Silver | Bronze | Total |
|---|---|---|---|---|
| France '24 (Paris 2024) | 10 → 16 | 12 → 26 | 11 → 22 | 33 → 64 |
| Japan '20 (Tokyo 2020) | 12 → 27 | 8 → 14 | 21 → 17 | 41 → 58 |
| UK '12 (London 2012) | 19 → 29 | 13 → 18 | 19 → 18 | 51 → 65 |
| China '08 (Beijing 2008) | 32 → 48 | 17 → 22 | 14 → 30 | 63 → 100 |
| USA (multi-host) | aggregate the USA hostings (1904, 1932 S, 1932 W, 1980 W, 1984 S, 1996, 2002 W) as the mean, and label it \`USA · 7 HOSTINGS\` | | | |

Stack heights: one medal disc = 1 medal for single hosts. For averages, one disc = 1 medal, rounded to the nearest whole disc, with the fractional value shown in the readout. If a stack would exceed 32 discs (e.g. summer totals), switch that stack to a scale where 1 disc = 2 medals and show a tiny \`1 DISC = 2\` mono note. Keep left and right on the same scale.

Significance (for the Luck view): all hosts, gold, vs previous: paired t p ≈ 9.5×10⁻⁶, Wilcoxon p ≈ 1.3×10⁻⁸. Since 1992 bronze is **not** significant (9 of 19, p ≈ 0.44), and the bronze readout and Luck stamp must say so honestly.

Anomalies: 1904 St. Louis, 1980 Moscow and 1984 Los Angeles get a small engraved \`ODD GAMES\` tag. Hosts that did not attend a neighbouring Games show a \`DIDN'T COMPETE\` marker instead of a zero stack. Montreal 1976 (0 golds) shows an empty gold position with a \`0\` tag.

---

## 7. View 1: Host Switch (hero)

### 7.1 Composition
As in the mockup: left plinth **NORMAL GAMES (AWAY)** with short stacks, right plinth **HOSTING AT HOME** with tall stacks and two gold medals caught mid-drop. The switch is mounted on the front faces near the base, between the plinths. Readouts are engraved-plaque style: no cards, no boxes, no borders, just type on limestone.

### 7.2 Switch states
- **HOST** (default, as in the mockup): brass thumb on the right, Prussian LED lit, right plinth shows home stacks.
- **GUEST**: thumb on the left, LED off (\`#B9B3A6\`), right plinth re-stacks to the same values as the left plinth. The two sides match, which proves the right side only grows *because* of hosting. The lift tag changes to \`SAME AS AWAY\`.
- Also allow dragging the thumb; it snaps to the nearest detent past 50%.

### 7.3 Micro-interactions & timing
| Interaction | Motion | Timing / physics |
|---|---|---|
| Thumb slide | translate X with spring | stiffness 420, damping 30, mass 1 (slight overshoot ≈ 3%, settles ≈ 260ms) |
| Thumb press | scale 0.97 | 80ms ease-out; release spring back |
| Detent | tiny 1px settle + haptic \`navigator.vibrate(8)\` on supported touch devices | at snap |
| HOST → medals drop | extra medals spawn 2.2 units above their stack, fall under gravity | gravity −22 units/s², restitution 0.18, 1 small bounce; **stagger 55ms** per medal, gold stack first, then silver (+120ms), then bronze (+240ms) |
| Landing | squash 1.00 → 0.96 → 1.00 on y | 90ms |
| GUEST → medals lift off | top medals hop up and arc off-stage to the right, reverse stagger | 420ms total, ease \`cubic-bezier(.4,0,.2,1)\` |
| Readout count | number tween from old to new value | 600ms, ease-out cubic, tabular nums so no jitter |
| Lift tag | fade + 4px rise after stacks settle | delay = drop end, 220ms |
| Verdict badge | never animates on load except a 300ms fade-in | static thereafter |
| Pill hover | background \`#EFEBE2\` | 120ms |
| Pill press | scale 0.98 | 80ms |

Initial load: plinths rise 12px and fade in (500ms), left stacks are already built, right stacks build in GUEST state, then the switch auto-flips to HOST once (after 700ms) so the first thing a visitor sees is the medals dropping. Skip the auto-flip if the user interacts first or prefers reduced motion.

Audio (muted by default): a short metallic clink per landing, pitch varied ±6%, volume −18 dBFS. A speaker toggle sits at the header's far right only after the first interaction, or in a small corner icon. Remember the choice in \`localStorage\`.

Keyboard: \`←/→\` or \`Space\` toggles GUEST/HOST; \`1–4\` switch views; \`L\` opens Could It Be Luck?; \`Esc\` closes drawers.

### 7.4 "Could It Be Luck?" (Shuffle Luck) proof
Triggered by the Prussian dock button \`✦ Could It Be Luck?\`.
1. **0–250ms:** the button depresses (1px), and the stage dims 6% (limestone → slightly deeper), not a dark overlay.
2. **250–700ms:** a **frosted-glass ceiling** pane (transmission 0.92, ior 1.45) slides in horizontally above the right plinth at the height of the left plinth's gold stack plus a small margin. It is the "what luck alone could reach" line. Label on its left edge in mono: \`LUCK CEILING\`.
3. **700–3,100ms:** **Shuffle Luck** runs. The right stacks collapse and rebuild from randomly shuffled "as-if-not-hosting" outcomes drawn from the hosts' own non-host Games (permutation of host labels), 24 shuffles at 100ms each. A mono counter reads \`SHUFFLE 07 / 1,000\`. In almost every shuffle the stacks stay under the ceiling.
4. **3,100–3,600ms:** stacks return to the real HOST heights, which stand clearly **above** the ceiling.
5. **3,600–4,000ms:** an **archival stamp** lands on the right side of the stage, rotated −6°: \`NOT LUCK · < 1 IN 10,000\`, Prussian ink, slightly imperfect ink texture, stamp impact scale 1.25 → 1.0 with a 2px settle. For bronze since 1992 the stamp reads \`COULD BE LUCK\` in \`--ink-3\`.
6. A small text link under the stamp, \`Show the numbers\`, opens the **stats-nerd drawer** from the right (420px wide desktop, bottom sheet on mobile): paired t, Wilcoxon, 95% CI, Cohen's dz, sign test, n, comparison mode, subset, and the data source note. Drawer slides in 320ms \`cubic-bezier(.2,.8,.2,1)\`.
Reduced motion: skip shuffles; show the ceiling, final stacks and stamp with cross-fades (≤ 200ms).

---

## 8. View 2: Before · Home · After

**Purpose:** show that the boost is real *and temporary*.

- **Stage:** three honed travertine **hydraulic podium columns** in a row: \`BEFORE\` (previous same-season Games), \`HOME\` (host year, slightly taller column base, Prussian hairline ring on its top edge), \`AFTER\` (next same-season Games). Each column top carries the three medal stacks (gold, silver, bronze). Column heights can stay equal; the stacks carry the data. If the hydraulic metaphor is used, the HOME column rises by the lift amount.
- **Header:** a **split-flap chronometer** shows the selected host, e.g. \`PARIS\` \`2024\`, \`FRANCE\`. Flaps are alabaster cards with ink glyphs and a hairline split. Each character flip is 60ms, staggered 30ms.
- **Track scrubber:** a horizontal \`1896 – 2026\` rail at the bottom, styled like a running-track lane (two hairlines with lane ticks), with 55 tick marks, one per hosted Games. Summer ticks are ink, Winter ticks are ink at 45%. The thumb is a brass disc. Dragging or arrow keys move between hosts; the columns re-stack with the drop physics from View 1.
- **Readouts:** under each column, year + mono medal counts. Between columns, small lift tags: \`BEFORE → HOME +6 GOLD\` and \`HOME → AFTER −…\`.
- **Timing:** column change 520ms spring (stiffness 180, damping 22); stack rebuild uses the View 1 drop stagger; split-flap total ≤ 480ms; scrubber thumb spring stiffness 300, damping 28.
- **Edge cases:** 1896 has no BEFORE; 2024/2026 may have no AFTER for the same season yet. Show an empty column with \`NO GAMES YET\` / \`FIRST GAMES\`.
- Entry: choosing a country pill in View 1, or tapping a host on the Wall, opens this view for that host.

---

## 9. View 3: 55-Host Wall

**Purpose:** the whole answer at one glance.

- **Headline** (display token, top-left under the header): \`Yes. 46 of 53 hosts won more gold at home.\` It updates with filters (e.g. \`19 of 19 since 1992\`, bronze \`33 of 53\`).
- **Wall:** a panoramic museum arrangement of all 55 hosted Games, 1896–2026, as **objects, not cards**: each host is a small pair of gold stacks (left = before, right = at home) standing on a thin limestone shelf line. Arrange chronologically in rows by era, or 11 columns × 5 rows on desktop (6 × 10 at 1280 if needed; 5 × 11 on mobile with vertical scroll allowed **only inside the wall**, never the page, if it cannot fit; prefer fitting all 55).
- Labels under each pair: mono 10.5px \`PARIS '24\`. Home taller → stacks in full medal color. Home shorter or equal → right stack in \`--ink-3\` tinted stone grey, never red.
- **Small-multiple lift bars:** optional thin engraved tick beside each pair showing the lift; default off.
- **Sort/filter rail** (dock): \`Sort: Year · Lift · Country\`, \`Summer | Winter | Both\`, \`Gold · Silver · Bronze · Total\`, \`Count | Share\`, \`All · Without odd Games\`.
- **Click-through:** tapping a pair lifts it off the wall (scale 1 → 1.08, 180ms, shadow deepens) and opens it in View 2 (default) with a secondary link \`See in Host Switch\`. \`Esc\` returns to the wall with the pair settling back (240ms).
- **Timing:** filter/sort re-layout uses FLIP animation, 480ms \`cubic-bezier(.2,.8,.2,1)\`; stacks re-stack with 40ms stagger across the wall (wave from left to right, max 600ms total).

---

## 10. View 4: Judge vs. Stopwatch

**Purpose:** split the host advantage into judged sports (gymnastics, diving, figure skating, boxing scoring, etc.) versus timed/measured sports (track, swimming, weightlifting, etc.), to see how much comes from crowd/judges and how much from home performance.

- **Visual:** a physical **split balance / two-column instrument**. A central honed stone fulcrum holds a brushed brass beam. The left pan is \`JUDGED\` (a small engraved judge's paddle icon), the right pan is \`TIMED\` (a stopwatch icon). Each pan holds a gold stack for the host lift in that category. The beam tips toward the larger lift. Alternatively, two columns side by side with the same stack language as View 1. Prefer the two-column version if the balance reads as ambiguous; the tip direction must never be misread.
- **Readouts:** lift per category in gold medals and %, plus \`hosts with more gold\` counts. A mono sentence-free tag: \`JUDGED +x.x\` · \`TIMED +x.x\`.
- **Toggle:** \`Gold · Silver · Bronze\`, \`Summer | Winter\`.
- **Flip transition from View 1:** the whole stage rotates 180° around Y like turning a museum plaque over, 700ms \`cubic-bezier(.65,0,.35,1)\`.
- **Data dependency:** the current dataset is medal tables per Games, **not** sport-level. This view needs per-sport medal data for host countries (e.g. Olympedia or the Kaggle "120 years of Olympic history" athlete-events file already in \`/workspace/olympics-host/athlete_events.csv\`). Until that is computed and verified, the view must show a neutral \`DATA COMING\` plaque. **Never invent category numbers.**

---

## 11. Global motion & accessibility

- Easing tokens: \`--ease-out: cubic-bezier(.2,.8,.2,1)\`; \`--ease-in-out: cubic-bezier(.65,0,.35,1)\`; springs as listed per view.
- Durations: micro 80–160ms, UI 200–320ms, physical set pieces 500–900ms, Luck sequence ≈ 4s.
- \`prefers-reduced-motion: reduce\`: no drops, bounces, parallax, split-flap or shuffle; use 150–200ms cross-fades and instant stack heights. Counters jump to their value.
- Frame rate: target 60fps on a 2020 laptop iGPU; DPR capped at 2; medal instances via \`InstancedMesh\` per metal; physics can be kinematic (precomputed ballistic curves) rather than a full engine.
- Fallback if WebGL is unavailable: a pre-rendered still of each state (the centerpiece PNG approach) with CSS cross-fades.
- Screen readers: the stage has an \`aria-live="polite"\` summary, e.g. "All hosts: normal games 7.3 gold, hosting at home 16.5 gold. Yes, 46 of 53 hosts won more gold at home." Switch is \`role="switch"\` with \`aria-checked\`.
- Language: plain words only. "Normal games", "hosting at home", "Could it be luck?". No "p-value" outside the nerd drawer.

---

## 12. QA & anti-AI-slop checklist (Harness Engineer)

**Visual / tokens**
- [ ] Computed styles, SVG attributes, CSS variables, canvas clear color and Three.js material \`color\` values contain no banned orange (HSL hue 10°–32° with saturation > 55%) and no neon. Script suggestion: parse CSS + JS for hex/rgb literals and test HSL.
- [ ] Page background equals \`rgb(244, 241, 234)\` at all four corners.
- [ ] Gold renders as champagne brass, bronze as umber brown; screenshot sample of gold stack median hue ≥ 40°, bronze saturation ≤ 50%.
- [ ] No element uses \`backdrop-filter\` blur panels except the Luck frosted ceiling in 3D. No gradient backgrounds, no card grids, no drop shadows with pure black.
- [ ] Fonts loaded: \`document.fonts.check('650 27px "Instrument Sans"')\` and \`document.fonts.check('500 12px "IBM Plex Mono"')\` are true.

**Layout**
- [ ] At 1440×900, 1280×800, 1920×1080 and 390×844: \`document.documentElement.scrollWidth <= innerWidth\` and \`scrollHeight <= innerHeight\` (no page scroll, no horizontal overflow).
- [ ] No overlapping text: bounding boxes of header items, annotations, switch labels and dock groups are pairwise disjoint.
- [ ] No clipped text: every text node's \`scrollWidth <= clientWidth + 1\`.
- [ ] Both plinths fully visible in portrait 390×844 with ≥ 12px side margins.
- [ ] Dock bottom offset ≥ 24px desktop, ≥ safe-area + 12px mobile.

**Content / data**
- [ ] All readouts come from the dataset. Default All Hosts shows gold 7.3 → 16.5 (not the mockup's placeholder 11.2 → 19.1).
- [ ] Verdict badge reads \`YES · 19 OF 19 SINCE 1992\` and matches computed count.
- [ ] Every counter, year and percentage has \`font-variant-numeric: tabular-nums\`.
- [ ] Single-host pills match §6 table (France '24 gold 10 → 16, etc.).
- [ ] Anomaly markers present for 1904, 1980, 1984; \`DIDN'T COMPETE\` shown instead of zero stacks where applicable.
- [ ] View 4 shows no invented numbers before sport-level data is verified.

**Contrast & accessibility**
- [ ] Text contrast ≥ 4.5:1 for all text (kickers in \`--ink-3\` ≥ 4.5:1 on \`#F4F1EA\`).
- [ ] All controls reachable by keyboard with visible focus; switch operable with arrow keys/Space.
- [ ] \`prefers-reduced-motion\` disables drops, shuffles, parallax and split-flaps.

**Performance**
- [ ] Median frame time ≤ 16.7ms during the HOST drop sequence on the test machine; no frame > 50ms after warm-up.
- [ ] Initial JS (gzipped) budget ≤ 450KB including three; first meaningful render ≤ 2.5s on Fast 3G emulation.
- [ ] Audio muted by default; no autoplay.

**Anti-slop review (human or Designer)**
- [ ] Could a 10-year-old say "yes, the home stacks are taller" within 3 seconds?
- [ ] Does any screen resemble the Jewish Intellectual Atlas scroll story? If yes, fail.
- [ ] Are labels plaque-like and minimal, with no explanatory paragraphs on the main views?
