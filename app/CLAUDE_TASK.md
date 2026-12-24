You are building a production frontend for David's flagship interactive project "Olympic Host Advantage", concept name "The Host Switch". Work in the current directory (/workspace/olympic-host-advantage/app). Get the task done end to end and verify in a closed loop.

## Product constraints (hard)
- One question: "Is there an advantage to hosting the Olympics? Will you get more gold medals?"
- ZERO scroll-story. No chapters, no beats, no long prose. The whole experience fits in the viewport (document should not scroll on desktop 1440x900; mobile may scroll minimally inside panels only if unavoidable).
- A 10-year-old gets the answer in 3 seconds from what they SEE.
- "Cheeseburger style": tactile, playful, crisp, satisfying physical 3D. No KPI card grids, no purple/blue gradients, no AI-slop dashboard. Physical motion (gravity, springs, tipping), never decorative floating.
- Small plain black typography, lots of warm limestone space; one big plain headline.

## Palette (STRICT: ZERO orange, ZERO neon anywhere in UI or 3D)
- Warm Limestone studio: #F4F1EA (background, tabletop, matte stone plinths, contact shadows)
- Champagne Burnished Gold: #D4B24C
- Brushed Sterling Silver: #C8CDD3
- Aged Umber Bronze: #8A6F52
Text: near-black warm ink (e.g. #1E1C19) and muted warm grey for secondary text. Frosted glass for the "Could It Be Luck?" ceiling must be a neutral/limestone tint, not blue. Avoid any hue between red and yellow that reads orange; bronze must stay muted umber.

## Stack
- Vite + React + TypeScript + Tailwind CSS + three + @react-three/fiber + @react-three/drei (+ @types/three). Use currently stable versions compatible with each other (React 19 is fine if R3F/drei support it; otherwise React 18). Tailwind v4 via @tailwindcss/vite is fine.
- base: '/' in vite.config. Scripts: "dev", "build" (tsc -b or tsc --noEmit then vite build), "typecheck" (tsc --noEmit or tsc -b --noEmit), "preview", "qa:smoke" (headless check, see below).
- Strict TypeScript, no any-leakage.

## Data
Teammate deliverables design/design-spec.md, blueprint.md and data-pipeline/olympics.json have NOT landed yet. Real raw data exists and has been copied to src/data/olympic_hosts.raw.json (55 host entries; schema: {metadata, hosts:[{year, season: "Summer"|"Winter", city, country, noc, gold, silver, bronze, total, total_gold_awarded, total_medals_awarded, t_minus_1, t_0, t_plus_1, nearest_appearance_before, nearest_appearance_after, anomaly_flags: string[], exclude_from_clean_modern, post_1948}]}; each t_* is null or {year, noc_code_in_table, competed, absence_reason, gold, silver, bronze, total, games_total_*_awarded, gold_share_pct, silver_share_pct, bronze_share_pct, medal_share_pct}}. Stats are in /workspace/olympic-host-advantage/stats_summary.json (read it for headline numbers; do not bundle the 4.8MB file).
- Build src/data/types.ts with a clean normalized app schema (e.g. HostEntry { id, year, season, city, country, noc, before/home/after: MedalSet | null with competed flag, anomalyFlags, boycottHost flag }, MedalSet {gold, silver, bronze, total, shares}, plus optional LuckResult and JudgeStopwatch data).
- Build src/data/adapter.ts that normalizes the raw olympic_hosts.raw.json into that schema, and is structured so that if data-pipeline/olympics.json appears with a different shape, only the adapter changes. Also accept an optional olympics.json override: if src/data/olympics.json exists, prefer it (use import.meta.glob so missing file doesn't break the build).
- Comparison rule (match the stats): "attend" mode — if the host did not compete at the neighbouring Games (competed=false), use nearest_appearance_before / nearest_appearance_after. Hosts without a previous same-season Games (Athens 1896, Chamonix 1924) are excluded from the before-vs-home count. Verify your computed headline equals the published stats: 46 of 53 hosts won more gold at home than before; since 1992: 19 of 19. Put these computations in a pure module and assert them in a tiny node test or at dev runtime via console.assert (no errors).
- Compute the "Could It Be Luck?" permutation test in the app (client-side, deterministic seeded RNG): for each comparable host, under the null randomly swap before/home labels, count how often shuffles produce a mean difference >= observed; show a kid-friendly verdict like "If hosting did nothing, luck would give a gap this big only about 1 in N shuffles." Each "Shuffle Luck" press runs one shuffle and shows a ghost/translucent stack pair or re-stacked translucent medals for that shuffle, plus a running counter of shuffles and how many beat the real gap.
- Judge vs Stopwatch: there is NO sport-level judged/timed data in the dataset. Do NOT invent numbers. Build the flip-side view with a typed optional data slot (src/data/judgeStopwatch.ts exporting null by default) that renders an honest "coming soon — needs sport-by-sport data" physical flip-card state, and renders real comparison stacks if data is supplied later.
- Anomalies to mark honestly with small physical stickers/tags: 1904 St. Louis, 1980 Moscow, 1984 Los Angeles (boycott/odd Games), hosts that didn't compete at a neighbour, Montreal 1976 (0 golds), Calgary 1988 (dropped).

## Views (all reachable from a small, obvious top or bottom view switcher; no scrolling)
1. The Host Switch (default hero): sunlit limestone tabletop with two stone plinths side by side labelled NORMAL GAMES (previous Games of same season) vs HOSTING AT HOME. Medal stacks on each plinth for the selected host; gold by default, with medal-type selector Gold / Silver / Bronze / Total (Total stacks gold+silver+bronze layers coloured accordingly). Crisp numeric readouts on/near each plinth and a plain verdict like "+6 golds at home". Big plain headline: "Yes. 46 of 53 hosts won more gold at home." Chunky physical GUEST ↔ HOST lever/switch (clickable, touch, keyboard: role="switch", aria-checked, Enter/Space) that flips between the guest baseline and hosting: flipping to HOST drops the extra home medals with real damped gravity-drop and bounce physics onto the HOSTING plinth (and vice-versa). Host/country selector: previous/next chunky buttons plus a compact picker of all 55 hosts.
2. "Could It Be Luck?": a frosted-glass ceiling plane hovers over the stacks (transmission/physical material or a translucent overlay), plus a "Shuffle Luck" button that reshuffles labels and animates the shuffled result; show count.
3. Before · Home · After toggle: three plinths showing the host's medals before, at home, and after, making the temporary boost visible; hosts missing after (Paris 2024, Milano Cortina 2026) show an empty plinth marked "not yet".
4. 55-Host Medal Wall: all 55 hosts as small physical medal pairs (before vs home gold stacks), almost all taller on the home side; filter chips Summer / Winter / Both; tap a pair to open it in The Host Switch. Use instanced meshes or lightweight 2.5D so it is smooth; must be readable on mobile 390x844 (grid of ~5-6 columns).
5. Judge vs. Stopwatch flip-side: physical card flip (see data note above).

## 3D implementation details
- PBR medals: cylinder discs with subtle bevel (use lathe/extrude or chamfered geometry), metallic ~0.9, roughness ~0.25-0.35, slight embossed rim; ribbon loop optional. Use InstancedMesh per medal colour for smooth 60fps; per-instance animation via refs in useFrame.
- Gravity: custom lightweight integrator (velocity + gravity, restitution ~0.25-0.35 bounce, settle) or staggered drop; no heavy physics dependency needed. Restack with springs when medal type/host/view changes.
- Lighting: warm softbox studio — hemisphere/ambient + directional key light with soft shadows (drei ContactShadows), environment via drei <Environment preset="studio"> or Lightformers; tone mapping ACESFilmic. Make sure gold reads as champagne gold, not orange.
- Camera: drei OrbitControls with enablePan=false, clamped polar angle (don't go below table, e.g. maxPolarAngle ~ PI/2.3), clamped azimuth (~±35°), zoom disabled or gently clamped, damping.
- prefers-reduced-motion: reduce → static stacks instantly, no drop/bounce, no camera motion. Provide a hook usePrefersReducedMotion that reacts to changes.
- WebGL unavailable → lightweight DOM/CSS or SVG stacked-medal fallback showing the same numbers (detect with a canvas WebGL check, wrap Canvas in an error boundary).
- Lazy-load the 3D scene (React.lazy) so initial JS is small; show the fallback numbers while loading.
- Mobile 390x844: genuinely polished — stacks visible and large, controls chunky (>=44px touch targets), selector usable, safe-area padding, no overlap.
- Accessibility: semantic buttons, labels, focus rings, aria-live for verdict text.

## Verification (closed loop — must pass before you finish)
1. npm run typecheck and npm run build: zero errors.
2. Write scripts/smoke.mjs (npm run qa:smoke) using Playwright if installed, else puppeteer, else playwright-core driving /usr/bin/google-chrome. It should: build+start vite preview on a free port; load at 1440x900, 390x844, and 1440x900 with reducedMotion: 'reduce'; check HTTP 200, a <canvas> mounts (or fallback under reduced motion), click/tap the GUEST ↔ HOST switch and assert its aria-checked flips and readouts update, visit every view via the switcher, collect console.error and pageerror (must be zero), and save screenshots to qa-screenshots/desktop.png, qa-screenshots/mobile.png, qa-screenshots/reduced-motion.png plus one per view. Exit non-zero on failure.
3. Look at the screenshots yourself (Read the PNG files) and fix visual problems: limestone #F4F1EA look, readable labels, no overlaps, no clipping, gold not orange, nothing neon.
4. Write a short README.md describing structure, data adapter, how to drop in olympics.json, and scripts.
Do not deploy, do not push to git remotes, do not touch files outside /workspace/olympic-host-advantage/app. At the end print a concise summary of what was built and the verification results.