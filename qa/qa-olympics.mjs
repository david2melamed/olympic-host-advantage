#!/usr/bin/env node
// Olympic Host Advantage — closed-loop QA & verification harness.
// See qa-plan.md for the contract. Exit 0 = full PASS, 1 = any gate failure, 2 = harness/usage error.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const QA_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(QA_DIR, '..');

// ---------------------------------------------------------------- CLI
const argv = process.argv.slice(2);
const opts = {
  dataOnly: false,
  dist: path.join(PROJECT_ROOT, 'app', 'dist'),
  port: 0,
  artifacts: path.join(PROJECT_ROOT, 'qa-artifacts'),
  data: null,
  stats: null,
  headed: false,
  timeout: 30000,
};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => { const v = argv[++i]; if (v === undefined) usage('missing value for ' + a); return v; };
  if (a === '--data-only') opts.dataOnly = true;
  else if (a === '--dist') opts.dist = path.resolve(next());
  else if (a === '--port') opts.port = Number(next());
  else if (a === '--artifacts') opts.artifacts = path.resolve(next());
  else if (a === '--data') opts.data = path.resolve(next());
  else if (a === '--stats') opts.stats = path.resolve(next());
  else if (a === '--headed') opts.headed = true;
  else if (a === '--timeout') opts.timeout = Number(next());
  else if (a === '-h' || a === '--help') usage();
  else usage('unknown argument ' + a);
}
function usage(err) {
  if (err) console.error('qa-olympics: ' + err);
  console.error('Usage: node qa-olympics.mjs [--data-only] [--dist <dir>] [--port <n>] [--artifacts <dir>] [--data <json>] [--stats <json>] [--headed]');
  process.exit(err ? 2 : 0);
}

// ---------------------------------------------------------------- report
const report = {
  harness: 'qa-olympics',
  startedAt: new Date().toISOString(),
  mode: opts.dataOnly ? 'data-only' : 'full',
  options: { dist: opts.dist, artifacts: opts.artifacts },
  overall: 'PENDING',
  gates: {},
  dataset: null,
  screenshots: [],
  missingTestIds: [],
  fallbackSelectorsUsed: [],
  warnings: [],
};
function gate(name) {
  if (!report.gates[name]) report.gates[name] = { status: 'PASS', checks: [], failures: [] };
  return report.gates[name];
}
function check(gateName, ok, label, detail) {
  const g = gate(gateName);
  g.checks.push({ label, ok: !!ok, ...(detail !== undefined ? { detail } : {}) });
  if (!ok) { g.status = 'FAIL'; g.failures.push(detail !== undefined ? label + ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : label); }
  return !!ok;
}
function warn(msg) { report.warnings.push(msg); }

// ---------------------------------------------------------------- data truth
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
function resolveHostsFile() {
  const cands = opts.data ? [opts.data] : [
    path.join(PROJECT_ROOT, 'data-pipeline', 'olympics.json'),
    path.join(PROJECT_ROOT, 'olympic_hosts.json'),
  ];
  for (const c of cands) if (fs.existsSync(c)) return c;
  return null;
}
// Normalize any supported dataset shape into the olympic_hosts.json host shape:
// {id, year, season: 'Summer'|'Winter', city, country, gold..total, t_0, t_minus_1, t_plus_1, nearest_appearance_before, excluded}
const cap = (x) => String(x).charAt(0).toUpperCase() + String(x).slice(1).toLowerCase();
function snapToLegacy(sn) {
  if (!sn) return null;
  return { year: sn.year, competed: sn.competed !== false, gold: sn.medals?.gold, silver: sn.medals?.silver, bronze: sn.medals?.bronze, total: sn.medals?.total };
}
function normalizeGames(games) {
  return games.map((g) => ({
    id: g.id ?? (g.year + '-' + String(g.season).toLowerCase()),
    year: g.year, season: cap(g.season), city: g.city, country: g.country, noc: g.noc,
    gold: g.home?.medals?.gold, silver: g.home?.medals?.silver, bronze: g.home?.medals?.bronze, total: g.home?.medals?.total,
    t_0: snapToLegacy(g.home), t_minus_1: snapToLegacy(g.before), t_plus_1: snapToLegacy(g.after),
    nearest_appearance_before: snapToLegacy(g.baselineBefore), nearest_appearance_after: snapToLegacy(g.baselineAfter),
    excluded: !!g.excludedWhenClean,
  }));
}
function normalizeLegacy(hosts) {
  return hosts.map((h) => ({ ...h, id: h.id ?? (h.year + '-' + String(h.season).toLowerCase()), season: cap(h.season), excluded: !!h.exclude_from_clean_modern }));
}
let loadedDoc = null;
// Returns { hosts, schema } or null.
function extractHosts(doc) {
  loadedDoc = doc;
  if (Array.isArray(doc)) return doc.length && doc[0].home ? { hosts: normalizeGames(doc), schema: 'games' } : { hosts: normalizeLegacy(doc), schema: 'hosts' };
  if (!doc || typeof doc !== 'object') return null;
  if (Array.isArray(doc.games)) return { hosts: normalizeGames(doc.games), schema: 'games' };
  for (const k of ['hosts', 'hostEntries', 'host_games', 'hostGames']) if (Array.isArray(doc[k])) return { hosts: normalizeLegacy(doc[k]), schema: 'hosts' };
  if (doc.data) return extractHosts(doc.data);
  return null;
}
function medal(o, m) {
  if (!o) return null;
  if (m === 'total') return typeof o.total === 'number' ? o.total : (o.gold ?? 0) + (o.silver ?? 0) + (o.bronze ?? 0);
  return typeof o[m] === 'number' ? o[m] : null;
}
function baseline(h, m) {
  const tm = h.t_minus_1;
  if (!tm) return null; // Athens 1896 / Chamonix 1924: no previous same-season Games
  // "attend" mode: a host that did not compete at the previous Games uses its nearest attended Games.
  if (tm.competed === false && h.nearest_appearance_before) return medal(h.nearest_appearance_before, m);
  return medal(tm, m);
}
function countMore(hosts, m, filter = () => true) {
  let more = 0, same = 0, fewer = 0, n = 0;
  for (const h of hosts) {
    if (!filter(h)) continue;
    const b = baseline(h, m); if (b === null) continue;
    const v = medal(h.t_0 ?? h, m);
    n++; if (v > b) more++; else if (v === b) same++; else fewer++;
  }
  return { more, same, fewer, n };
}
const label = (h) => (h.city + ' ' + h.year);
function findHost(hosts, city, year) { return hosts.find((h) => h.year === year && String(h.city).toLowerCase().includes(city.toLowerCase())); }

function statsLookup(stats, subset, medalKey) {
  try { return stats.results[subset].attend.prev[medalKey].count; } catch { return null; }
}
function statsHeadline(stats, subset) {
  try { const g = stats.headline.by_subset[subset].prev.gold; return { more: g.hosts_more, n: g.n }; } catch { return null; }
}

function runDataTruth() {
  const G = 'data-truth';
  const hostsFile = resolveHostsFile();
  if (!check(G, hostsFile, 'host dataset found', hostsFile ?? 'neither data-pipeline/olympics.json nor olympic_hosts.json exists')) return null;
  let hosts, schema, primaryDoc;
  try { const ex0 = extractHosts(readJson(hostsFile)); hosts = ex0?.hosts; schema = ex0?.schema; primaryDoc = loadedDoc; } catch (e) { check(G, false, 'host dataset parses as JSON', String(e)); return null; }
  if (!check(G, Array.isArray(hosts) && hosts.length > 0, 'host dataset exposes games[] (olympics.json) or hosts[] (olympic_hosts.json)', hostsFile)) return null;
  check(G, true, 'dataset schema: ' + schema, hostsFile);
  const required = ['id', 'year', 'season', 'city', 'country', 'gold', 't_0', 't_minus_1'];
  const ids = hosts.map((h) => h.id); check(G, new Set(ids).size === ids.length, 'host ids are unique (season disambiguates 1924/1980/1984)');
  const bad = hosts.filter((h) => required.some((k) => !(k in h))).map(label);
  check(G, bad.length === 0, 'host schema has ' + required.join(', '), bad.length ? 'missing in: ' + bad.join(', ') : undefined);

  const statsFile = opts.stats ?? path.join(PROJECT_ROOT, 'stats_summary.json');
  let stats = null;
  if (check(G, fs.existsSync(statsFile), 'stats_summary.json found', statsFile)) {
    try { stats = readJson(statsFile); } catch (e) { check(G, false, 'stats_summary.json parses', String(e)); }
  }

  const gold = countMore(hosts, 'gold');
  const gold92 = countMore(hosts, 'gold', (h) => h.year >= 1992);
  const silver = countMore(hosts, 'silver');
  const bronze = countMore(hosts, 'bronze');
  const bronze92 = countMore(hosts, 'bronze', (h) => h.year >= 1992);
  const total = countMore(hosts, 'total');
  const summer = countMore(hosts, 'gold', (h) => h.season === 'Summer');
  const winter = countMore(hosts, 'gold', (h) => h.season === 'Winter');
  const summer92 = countMore(hosts, 'gold', (h) => h.season === 'Summer' && h.year >= 1992);
  const winter92 = countMore(hosts, 'gold', (h) => h.season === 'Winter' && h.year >= 1992);

  const ds = {
    hostsFile, statsFile: stats ? statsFile : null,
    totalHosts: hosts.length,
    gold: { ...gold, text: gold.more + ' of ' + gold.n },
    goldSince1992: { ...gold92, text: gold92.more + ' of ' + gold92.n },
    silver: { ...silver, text: silver.more + ' of ' + silver.n },
    bronze: { ...bronze, text: bronze.more + ' of ' + bronze.n },
    bronzeSince1992: { ...bronze92, text: bronze92.more + ' of ' + bronze92.n },
    totalMedals: { ...total, text: total.more + ' of ' + total.n },
    summerGold: { ...summer, text: summer.more + ' of ' + summer.n },
    winterGold: { ...winter, text: winter.more + ' of ' + winter.n },
    summerGoldSince1992: { ...summer92, text: summer92.more + ' of ' + summer92.n },
    winterGoldSince1992: { ...winter92, text: winter92.more + ' of ' + winter92.n },
    examples: {},
  };
  const ex = (key, city, year) => {
    const h = findHost(hosts, city, year);
    if (!h) { check(G, false, 'example host present: ' + city + ' ' + year); return; }
    const e = {
      label: label(h), season: h.season, country: h.country,
      before: { gold: baseline(h, 'gold'), silver: baseline(h, 'silver'), bronze: baseline(h, 'bronze'), total: baseline(h, 'total') },
      home: { gold: h.gold, silver: h.silver, bronze: h.bronze, total: h.total },
      after: h.t_plus_1 ? { gold: h.t_plus_1.gold, silver: h.t_plus_1.silver, bronze: h.t_plus_1.bronze, total: h.t_plus_1.total, competed: h.t_plus_1.competed } : null,
    };
    ds.examples[key] = e;
  };
  ex('paris2024', 'Paris', 2024);
  ex('milanoCortina2026', 'Milano', 2026);
  ex('montreal1976', 'Montreal', 1976);
  ex('calgary1988', 'Calgary', 1988);

  check(G, hosts.length === 55, 'total hosts = 55', 'computed ' + hosts.length);

  if (stats) {
    const cmp = (name, computed, subset, key = 'gold') => {
      const s = statsLookup(stats, subset, key);
      if (!s) { check(G, false, 'stats_summary has ' + subset + '.' + key); return; }
      check(G, computed.more === s.hosts_more && computed.n === s.n, name + ' recomputed from hosts == stats_summary',
        'hosts: ' + computed.more + '/' + computed.n + ', stats: ' + s.hosts_more + '/' + s.n);
    };
    cmp('gold all hosts', gold, 'all_games');
    cmp('gold since 1992', gold92, 'since_1992');
    cmp('silver all hosts', silver, 'all_games', 'silver');
    cmp('bronze all hosts', bronze, 'all_games', 'bronze');
    cmp('bronze since 1992', bronze92, 'since_1992', 'bronze');
    cmp('total medals all hosts', total, 'all_games', 'total');
    cmp('summer gold', summer, 'summer_only');
    cmp('winter gold', winter, 'winter_only');
    for (const [subset, c] of [['all_games', gold], ['since_1992', gold92]]) {
      const h = statsHeadline(stats, subset);
      if (h) check(G, h.more === c.more && h.n === c.n, 'headline.' + subset + ' agrees', 'headline ' + h.more + '/' + h.n + ', computed ' + c.more + '/' + c.n);
    }
  }
  // Cross-check the two source files against each other when both exist.
  const legacyFile = path.join(PROJECT_ROOT, 'olympic_hosts.json');
  if (!opts.data && schema === 'games' && fs.existsSync(legacyFile)) {
    try {
      const lg = extractHosts(readJson(legacyFile)).hosts;
      const diffs = [];
      for (const h of hosts) {
        const o = lg.find((x) => x.year === h.year && x.season === h.season);
        if (!o) { diffs.push(h.id + ' missing in olympic_hosts.json'); continue; }
        for (const m of ['gold', 'silver', 'bronze', 'total']) if (o[m] !== h[m]) diffs.push(h.id + ' home ' + m + ' ' + h[m] + ' vs ' + o[m]);
        for (const m of ['gold', 'total']) if (baseline(o, m) !== baseline(h, m)) diffs.push(h.id + ' before ' + m + ' ' + baseline(h, m) + ' vs ' + baseline(o, m));
      }
      check(G, diffs.length === 0 && lg.length === hosts.length, 'data-pipeline/olympics.json agrees with olympic_hosts.json (home + before, all hosts)', diffs.length ? diffs.slice(0, 6).join(' | ') : undefined);
    } catch (e) { check(G, false, 'olympic_hosts.json cross-check ran', String(e)); }
  }
  // Luck slices shipped in olympics.json must agree with recomputation.
  if (schema === 'games' && primaryDoc?.luck?.slices) {
    const sl = primaryDoc.luck.slices;
    const pairs = [
      ['all|include|prev|gold|count', gold], ['all|exclude|prev|gold|count', countMore(hosts, 'gold', (h) => !h.excluded)],
      ['summer|include|prev|gold|count', summer], ['winter|include|prev|gold|count', winter],
      ['all|include|prev|silver|count', silver], ['all|include|prev|bronze|count', bronze], ['all|include|prev|total|count', total],
    ];
    for (const [k, c] of pairs) {
      const x = sl[k];
      if (!x) { check(G, false, 'luck slice present: ' + k); continue; }
      check(G, x.more === c.more && x.same === c.same && x.fewer === c.fewer && x.n === c.n, 'luck slice ' + k + ' == recomputed',
        'slice ' + x.more + '/' + x.same + '/' + x.fewer + ' of ' + x.n + ', recomputed ' + c.more + '/' + c.same + '/' + c.fewer + ' of ' + c.n);
    }
    const d = sl['all|include|prev|gold|count'];
    if (d?.wins) ds.luckDefault = { observedWins: d.wins.observed, atLeastAsExtreme: d.wins.atLeastAsExtreme, p: d.wins.p, maxTrial: d.wins.maxTrial, verdict: d.verdict, trials: primaryDoc.luck.trials };
    check(G, primaryDoc.luck.trials === 10000, 'luck trials = 10000', 'got ' + primaryDoc.luck.trials);
  }
  if (schema === 'games' && primaryDoc?.judgedVsTimed) {
    ds.judgedVsTimed = Object.fromEntries(Object.entries(primaryDoc.judgedVsTimed).map(([k, v]) => [k, { hosts: v.judged?.hosts, judgedUp: v.judged?.up, judgedMedianPp: v.judged?.medianSharePp, timedUp: v.timed?.up, timedMedianPp: v.timed?.medianSharePp }]));
  }
  // Chief Engineer assertions (Dec 24): luck verdicts, absence labels, China judged vs objective.
  if (schema === 'games' && primaryDoc?.luck?.slices) {
    const sl = primaryDoc.luck.slices;
    const cbl = Object.entries(sl).filter(([, v]) => v?.verdict === 'could-be-luck').map(([k]) => k);
    const expectedCbl = ['winter|exclude|prev|bronze|share', 'winter|exclude|surrounding|bronze|count', 'winter|exclude|surrounding|bronze|share',
      'winter|include|prev|bronze|share', 'winter|include|surrounding|bronze|count', 'winter|include|surrounding|bronze|share'];
    const got = [...cbl].sort();
    check(G, got.length === 6 && JSON.stringify(got) === JSON.stringify([...expectedCbl].sort()),
      'exactly 6 luck slices are "could-be-luck", all Winter bronze', 'got ' + got.length + ': ' + got.join(', '));
    const allWinterBronze = cbl.every((k) => { const p = k.split('|'); return p[0] === 'winter' && p[3] === 'bronze'; });
    check(G, cbl.length > 0 && allWinterBronze, 'every "could-be-luck" slice is Winter bronze', cbl.join(', '));
    // Verdict must follow the blueprint p thresholds: not-luck p<0.01, probably-not-luck p<0.05, else could-be-luck.
    const badV = Object.entries(sl).filter(([, v]) => {
      const p = Math.max(v?.lift?.p ?? 1, v?.wins?.p ?? 1); // verdict uses the less significant of the two tests
      const want = p < 0.01 ? 'not-luck' : p < 0.05 ? 'probably-not-luck' : 'could-be-luck';
      return v?.verdict !== want;
    }).map(([k]) => k);
    check(G, badV.length === 0, 'all ' + Object.keys(sl).length + ' luck verdicts match p thresholds (<0.01 / <0.05 / else)', badV.length ? badV.join(', ') : undefined);
    ds.luckVerdicts = Object.fromEntries(['not-luck', 'probably-not-luck', 'could-be-luck'].map((v) => [v, Object.values(sl).filter((x) => x?.verdict === v).length]));
    ds.luckCouldBeLuck = cbl;
  }
  if (schema === 'games' && Array.isArray(primaryDoc?.games)) {
    const labels = [];
    const mismatch = [];
    for (const g of primaryDoc.games) {
      for (const a of g.anomalies ?? []) {
        if (/^Didn't compete (before|after)$/.test(a.label ?? '')) labels.push(g.id + '|' + a.code);
      }
      for (const [ph, code] of [['before', 'absent-before'], ['after', 'absent-after']]) {
        const absent = g[ph] && g[ph].competed === false;
        const hasLabel = (g.anomalies ?? []).some((a) => a.code === code && a.label === "Didn't compete " + ph);
        if (!!absent !== hasLabel) mismatch.push(g.id + ' ' + ph + ' competed=' + (g[ph] ? g[ph].competed : 'n/a') + ' label=' + hasLabel);
      }
    }
    const expectedAbs = ['1900-summer|absent-after', '1936-summer|absent-after', '1976-summer|absent-after', '1980-summer|absent-after', '1984-summer|absent-before', '1936-winter|absent-after'];
    check(G, JSON.stringify([...labels].sort()) === JSON.stringify([...expectedAbs].sort()),
      '"Didn\'t compete" absence labels on exactly 6 host entries (1900/1936S/1976/1980 after, 1984 before, 1936W after)', 'got ' + labels.length + ': ' + labels.join(', '));
    check(G, mismatch.length === 0, '"Didn\'t compete" labels agree with competed=false on before/after snapshots', mismatch.length ? mismatch.join(' | ') : undefined);
    ds.absenceLabels = labels;

    const bj = primaryDoc.games.find((g) => g.id === '2008-summer');
    const jB = bj?.before?.sportSplit?.judged?.host, jH = bj?.home?.sportSplit?.judged?.host;
    check(G, jB === 14 && jH === 34, 'China 2008 judged sportSplit 2004 → 2008 = 14 → 34', 'got ' + jB + ' → ' + jH);
    const fj = (primaryDoc.findings ?? []).find((f) => f.id === 'china-judged-2004-2008-2012')?.claim ?? '';
    const fo = (primaryDoc.findings ?? []).find((f) => f.id === 'china-objective-2004-2008-2012')?.claim ?? '';
    const seq = (s) => { const m = s.match(/:\s*(\d+)\s*\(2004\)\s*->\s*(\d+)\s*\(2008[^)]*\)\s*->\s*(\d+)\s*\(2012\)/); return m ? m[1] + ' → ' + m[2] + ' → ' + m[3] : null; };
    check(G, seq(fj) === '14 → 34 → 27', 'China judged medals 2004 → 2008 → 2012 = 14 → 34 → 27', 'finding says ' + seq(fj));
    check(G, seq(fo) === '12 → 16 → 27', 'China objective medals 2004 → 2008 → 2012 = 12 → 16 → 27', 'finding says ' + seq(fo));
    ds.china = { judged: seq(fj), objective: seq(fo), judgedSportSplitBeforeHome: jB + ' → ' + jH };
  }
  // Brief-level expected facts. If the dataset ever changes, this fails loudly instead of drifting silently.
  const expect = [
    ['headline gold', ds.gold.text, '46 of 53'],
    ['gold since 1992', ds.goldSince1992.text, '19 of 19'],
    ['Paris 2024 gold before→home', ds.examples.paris2024 && ds.examples.paris2024.before.gold + ' → ' + ds.examples.paris2024.home.gold, '10 → 16'],
    ['Paris 2024 medals before→home', ds.examples.paris2024 && ds.examples.paris2024.before.total + ' → ' + ds.examples.paris2024.home.total, '33 → 64'],
    ['Milano Cortina 2026 gold before→home', ds.examples.milanoCortina2026 && ds.examples.milanoCortina2026.before.gold + ' → ' + ds.examples.milanoCortina2026.home.gold, '2 → 10'],
    ['Milano Cortina 2026 medals before→home', ds.examples.milanoCortina2026 && ds.examples.milanoCortina2026.before.total + ' → ' + ds.examples.milanoCortina2026.home.total, '17 → 30'],
    ['Montreal 1976 home golds', ds.examples.montreal1976 && String(ds.examples.montreal1976.home.gold), '0'],
  ];
  for (const [name, got, want] of expect) check(G, got === want, 'brief fact: ' + name + ' = ' + want, got === want ? undefined : 'dataset says ' + got);
  ds.hosts = hosts.map((h) => ({ id: h.id ?? null, year: h.year, season: h.season, city: h.city, country: h.country, gold: h.gold }));
  report.dataset = { ...ds, hosts: undefined };
  report._hosts = ds.hosts;
  return ds;
}

// ---------------------------------------------------------------- strict static server
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
function startStaticServer(root, port) {
  const rootAbs = path.resolve(root);
  const server = http.createServer((req, res) => {
    const send404 = () => { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404 Not Found'); };
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { return send404(); }
    if (pathname.includes('\0')) return send404();
    let file = path.normalize(path.join(rootAbs, pathname));
    if (file !== rootAbs && !file.startsWith(rootAbs + path.sep)) return send404();
    try {
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send404(); // NO SPA fallback
      const body = fs.readFileSync(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { send404(); }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port, url: 'http://127.0.0.1:' + server.address().port + '/' }));
  });
}
async function httpGet(url) {
  return new Promise((resolve) => {
    http.get(url, (res) => { const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) })); }).on('error', (e) => resolve({ status: 0, error: String(e) }));
  });
}

// ---------------------------------------------------------------- playwright
async function loadPlaywright() {
  const req = createRequire(import.meta.url);
  const bases = [QA_DIR, path.join(PROJECT_ROOT, 'app'), PROJECT_ROOT, process.cwd(), '/workspace/atlas-redesign'];
  for (const b of bases) {
    try { const p = req.resolve('playwright', { paths: [b] }); return await import(pathToFileURL(p).href.replace(/playwright\/index\.js$/, 'playwright/index.mjs')).then((m) => m.chromium ? m : m.default); } catch {}
    try { const p = req.resolve('playwright', { paths: [b] }); const m = req(p); if (m.chromium) return m; } catch {}
  }
  throw new Error('playwright not found (looked in ' + bases.join(', ') + ')');
}

// ---------------------------------------------------------------- selector contract
// Primary: data-testid. Fallback: accessible role/name or visible text. Fallbacks are reported, never silent.
// Contract key -> accepted data-testid hooks, in priority order:
//   1. blueprint.md section 5 (Systems Engineer's frozen contract)
//   2. ids used by the current app/ implementation (app/CLAUDE_TASK.md build)
//   3. the generic ids named in the QA brief
// A key counts as "missing" only if none of its hooks exist. Then role/text fallbacks apply (reported, never silent).
const TID = {
  appRoot: ['app-root'],
  canvas: ['stage-canvas', 'stage-2d', 'scene', 'scene-canvas'],
  stage: ['stage', 'scene'],
  headline: ['sentence', 'headline'],
  statHeadline: ['sentence', 'stat-headline'],
  statSince1992: ['stat-since-1992'],
  modeToggle: ['switch-lever', 'host-switch', 'mode-toggle'],
  readoutBefore: ['switch-value-away', 'readout-before'],
  readoutHome: ['switch-value-home', 'readout-home'],
  readoutAfter: ['podium-after', 'readout-after'],
  stageReadout: ['readout'],
  verdict: ['verdict'],
  hostSelected: ['host-select', 'host-selected', 'game-picker'],
  hostPrev: ['host-prev'],
  hostNext: ['host-next'],
  viewLuck: ['mode-luck', 'view-luck'],
  luckPanel: ['luck-panel'],
  shuffleLuck: ['luck-shuffle', 'shuffle', 'shuffle-luck'],
  luckCount: ['luck-count', 'luck-sample'],
  viewBha: ['mode-podium', 'view-journey', 'view-before-home-after'],
  bhaToggle: ['mode-podium', 'view-journey', 'bha-toggle'],
  plinthBefore: ['podium-before', 'plinth-before'],
  plinthHome: ['podium-home', 'plinth-home'],
  plinthAfter: ['podium-after', 'plinth-after'],
  viewWall: ['mode-wall', 'view-wall', 'view-medal-wall'],
  medalWall: ['wall-grid', 'wall', 'medal-wall'],
  wallHost: ['wall-tile-', 'wall-host'],
  hostDetail: ['host-detail'],
  seasonSummer: ['filter-season-summer', 'season-summer'],
  seasonWinter: ['filter-season-winter', 'season-winter'],
  seasonBoth: ['filter-season-all', 'season-both'],
  medalGold: ['metric-gold', 'medal-gold'],
  medalSilver: ['metric-silver', 'medal-silver'],
  medalBronze: ['metric-bronze', 'medal-bronze'],
  medalTotal: ['metric-total', 'medal-total'],
  viewJudge: ['mode-judge', 'view-judge', 'view-judge-stopwatch'],
  judgePanel: ['judge-view', 'flip-card', 'judge-stopwatch-panel'],
  viewHostSwitch: ['mode-switch', 'view-switch', 'view-host-switch'],
};
const tidSel = (key) => TID[key].map((t) => (t.endsWith('-') ? '[data-testid^="' + t + '"]' : '[data-testid="' + t + '"]')).join(', ');
const FALLBACK = {
  canvas: ['canvas', '[data-testid="scene"] svg[role="img"]', 'svg[role="img"]'],
  headline: ['h1', '[role="heading"][aria-level="1"]'],
  statHeadline: ['h1', '[data-stat="headline"]'],
  statSince1992: ['[data-stat="since-1992"]', 'p:has-text("Since 1992")'],
  modeToggle: ['[role="switch"]', 'button:has-text("HOST")'],
  readoutBefore: ['[data-readout="before"]'],
  readoutHome: ['[data-readout="home"]'],
  readoutAfter: ['[data-readout="after"]'],
  verdict: ['[data-testid="verdict"]', 'main [aria-live="polite"]'],
  hostSelected: ['select[aria-label*="host" i]', '[data-selected-host]', '[aria-label="Choose a host"]'],
  viewLuck: ['role=tab[name=/luck/i]', 'role=button[name=/luck/i]', 'role=link[name=/luck/i]'],
  luckPanel: ['[data-view="luck"]', '[data-testid="luck-count"]', '[aria-label*="luck" i]:not(nav *):not(button)'],
  shuffleLuck: ['role=button[name=/shuffle luck/i]', 'role=button[name=/^shuffle$/i]'],
  viewBha: ['role=tab[name=/before.*home.*after/i]', 'role=button[name=/before.*home.*after/i]', 'role=switch[name=/before.*after/i]'],
  bhaToggle: ['role=button[name=/before.*home.*after/i]', 'role=switch[name=/before.*after/i]'],
  viewWall: ['role=tab[name=/medal wall|55[- ]?hosts?|all 55|wall/i]', 'role=button[name=/medal wall|55[- ]?hosts?|all 55|wall/i]'],
  medalWall: ['[aria-label*="medal wall" i]', '[aria-label*="host wall" i]', '.wall'],
  seasonSummer: ['role=tab[name=/^\W*summer/i]', 'role=button[name=/^\W*summer/i]', 'role=radio[name=/summer/i]'],
  seasonWinter: ['role=tab[name=/^\W*winter/i]', 'role=button[name=/^\W*winter/i]', 'role=radio[name=/winter/i]'],
  seasonBoth: ['role=tab[name=/^(both|all)$/i]', 'role=button[name=/^(both|all)$/i]'], // exact: must not match the "All 55 Hosts" nav button
  medalGold: ['role=tab[name=/^\W*gold/i]', 'role=button[name=/^\W*gold/i]', 'role=radio[name=/gold/i]'],
  medalSilver: ['role=tab[name=/^\W*silver/i]', 'role=button[name=/^\W*silver/i]', 'role=radio[name=/silver/i]'],
  medalBronze: ['role=tab[name=/^\W*bronze/i]', 'role=button[name=/^\W*bronze/i]', 'role=radio[name=/bronze/i]'],
  viewJudge: ['role=tab[name=/judge.*stopwatch/i]', 'role=button[name=/judge.*stopwatch/i]'],
  judgePanel: ['[data-view="judge"]', '[aria-label*="judge" i]'],
  viewHostSwitch: ['role=tab[name=/host switch/i]', 'role=button[name=/host switch|^switch$/i]'],
};
const missingIds = new Set();
const fallbackUsed = new Set();

async function firstVisible(page, locator) {
  const n = await locator.count();
  for (let i = 0; i < n; i++) { const l = locator.nth(i); if (await l.isVisible().catch(() => false)) return l; }
  return n > 0 ? locator.first() : null;
}
// Resolve a contract key. Returns { loc, via } or null.
async function resolve(page, key, { allowHidden = false } = {}) {
  const tid = TID[key][0];
  let loc = null;
  for (const t of TID[key]) {
    const primary = page.locator(t.endsWith('-') ? '[data-testid^="' + t + '"]' : '[data-testid="' + t + '"]');
    loc = allowHidden ? ((await primary.count()) ? primary.first() : null) : await firstVisible(page, primary);
    if (loc) return { loc, via: 'testid:' + t };
  }
  missingIds.add(TID[key].join('|'));
  for (const sel of FALLBACK[key] ?? []) {
    const cand = page.locator(sel);
    loc = allowHidden ? ((await cand.count()) ? cand.first() : null) : await firstVisible(page, cand);
    if (loc) { fallbackUsed.add(TID[key].join('|') + ' ← ' + sel); return { loc, via: 'fallback:' + sel }; }
  }
  return null;
}
async function clickKey(page, key) {
  const r = await resolve(page, key);
  if (!r) return null;
  await r.loc.scrollIntoViewIfNeeded().catch(() => {});
  await r.loc.click({ timeout: 5000 });
  await settle(page);
  return r;
}
async function settle(page, ms = 900) { await page.waitForTimeout(ms); }
async function textOf(loc) { return ((await loc.innerText().catch(() => '')) || (await loc.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim(); }
async function pageText(page) { return (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' '); }
async function stateSig(page) {
  return page.evaluate(() => {
    const pressed = [...document.querySelectorAll('[aria-pressed],[aria-checked],[aria-selected],[data-state],[data-mode],[data-view],[data-season],[data-medal]')]
      .map((e) => [e.getAttribute('data-testid') || e.tagName, e.getAttribute('aria-pressed'), e.getAttribute('aria-checked'), e.getAttribute('aria-selected'), e.getAttribute('data-state'), e.getAttribute('data-mode'), e.getAttribute('data-view'), e.getAttribute('data-season'), e.getAttribute('data-medal')].join(':')).join('|');
    const ids = [...document.querySelectorAll('[data-testid]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-testid')).sort().join(',');
    return document.body.innerText.replace(/\s+/g, ' ') + '##' + pressed + '##' + ids + '##' + location.hash + location.search;
  });
}
async function canvasSig(page) {
  return page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => {
    try { const d = c.toDataURL('image/png'); let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d.charCodeAt(i)) >>> 0; return c.width + 'x' + c.height + ':' + h + ':' + d.length; } catch (e) { return 'unreadable'; }
  }).join('|'));
}

// ---------------------------------------------------------------- layout checks
async function layoutCheck(page, gateName, label) {
  const r = await page.evaluate(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const doc = document.documentElement;
    const out = { scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth), vw, overflow: [], clipped: [], overlap: [], offscreen: [] };
    const visible = (e) => { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const desc = (e) => (e.getAttribute('data-testid') ? '[data-testid=' + e.getAttribute('data-testid') + ']' : e.tagName.toLowerCase() + (e.id ? '#' + e.id : '')) + ' "' + (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '"';
    // elements sticking out past the right/left edge (ignore those inside a horizontally scrollable container)
    const inHScroll = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
    for (const e of document.body.querySelectorAll('*')) {
      if (e.closest('canvas') || e.tagName === 'CANVAS' || !visible(e)) continue;
      const b = e.getBoundingClientRect();
      if ((b.right > vw + 1 || b.left < -1) && !inHScroll(e)) {
        if (e.children.length === 0 || e.innerText) out.overflow.push(desc(e) + ' L' + Math.round(b.left) + ' R' + Math.round(b.right));
      }
    }
    // clipped text: element whose own text overflows a hidden/clip box
    for (const e of document.body.querySelectorAll('h1,h2,h3,h4,p,span,button,a,li,label,div,strong,b,output,[aria-live]')) {
      if (!visible(e) || e.closest('[aria-hidden="true"]') || e.closest('.sr-only,[class*="sr-only"]')) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) continue;
      const s = getComputedStyle(e);
      const clipX = ['hidden', 'clip'].includes(s.overflowX), clipY = ['hidden', 'clip'].includes(s.overflowY);
      const ell = s.textOverflow === 'ellipsis';
      if ((clipX && e.scrollWidth > e.clientWidth + 2) || (clipY && e.scrollHeight > e.clientHeight + 2 && !ell && s.webkitLineClamp === 'none')) out.clipped.push(desc(e) + ' scroll ' + e.scrollWidth + 'x' + e.scrollHeight + ' client ' + e.clientWidth + 'x' + e.clientHeight);
      if (ell && e.scrollWidth > e.clientWidth + 2) out.clipped.push(desc(e) + ' ellipsized');
    }
    // overlapping primary controls
    const ctrls = [...document.querySelectorAll('button,a[href],[role="button"],[role="switch"],[role="tab"],[role="radio"],input,select,[data-testid="wall-host"]')]
      .filter((e) => visible(e) && !e.closest('[aria-hidden="true"]') && !e.disabled && getComputedStyle(e).pointerEvents !== 'none');
    const rects = ctrls.map((e) => ({ e, b: e.getBoundingClientRect() }));
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const A = rects[i], B = rects[j];
      if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
      const ix = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left);
      const iy = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
      if (ix > 2 && iy > 2) {
        const area = ix * iy, minA = Math.min(A.b.width * A.b.height, B.b.width * B.b.height);
        if (area / minA > 0.1) out.overlap.push(desc(A.e) + ' ∩ ' + desc(B.e));
      }
    }
    // primary controls fully outside the viewport horizontally
    for (const { e, b } of rects) if (b.right < 0 || b.left > vw) out.offscreen.push(desc(e));
    out.overflow = [...new Set(out.overflow)].slice(0, 8); out.clipped = [...new Set(out.clipped)].slice(0, 8); out.overlap = [...new Set(out.overlap)].slice(0, 8);
    return out;
  });
  const okH = r.scrollWidth <= r.vw + 1;
  check(gateName, okH && r.overflow.length === 0, label + ': 0 horizontal overflow', okH && !r.overflow.length ? undefined : 'scrollWidth ' + r.scrollWidth + ' > ' + r.vw + (r.overflow.length ? '; ' + r.overflow.join(' | ') : ''));
  check(gateName, r.clipped.length === 0, label + ': 0 clipped text', r.clipped.length ? r.clipped.join(' | ') : undefined);
  check(gateName, r.overlap.length === 0, label + ': 0 overlapping primary controls', r.overlap.length ? r.overlap.join(' | ') : undefined);
  check(gateName, r.offscreen.length === 0, label + ': 0 primary controls off-screen horizontally', r.offscreen.length ? r.offscreen.join(' | ') : undefined);
  return r;
}

// ---------------------------------------------------------------- health collectors
const WEBGL_FATAL = /(webgl.*(context lost|not supported|unavailable|failed)|context lost|THREE\.WebGLProgram|shader (compile|link)|fragment shader|vertex shader|Error creating WebGL|unable to (create|initialize) webgl|INVALID_OPERATION|GL_INVALID)/i;
const IGNORED_404 = /\/favicon\.ico(\?|$)/;
function attachCollectors(page, baseUrl) {
  const c = { consoleErrors: [], pageErrors: [], failedRequests: [], webglFatal: [], ignored: [] };
  page.on('console', (m) => {
    const t = m.text();
    if (WEBGL_FATAL.test(t)) c.webglFatal.push('console: ' + t.slice(0, 300));
    if (m.type() === 'error') {
      const url = m.location()?.url || '';
      if (/Failed to load resource/i.test(t) && IGNORED_404.test(url)) { c.ignored.push('favicon 404'); return; }
      c.consoleErrors.push(t.slice(0, 400) + (url ? ' @ ' + url : ''));
    }
  });
  page.on('pageerror', (e) => { const t = String(e && (e.stack || e.message) || e); c.pageErrors.push(t.slice(0, 400)); if (WEBGL_FATAL.test(t)) c.webglFatal.push('pageerror: ' + t.slice(0, 300)); });
  page.on('requestfailed', (r) => { const f = r.failure()?.errorText || ''; if (/ERR_ABORTED/.test(f) && r.resourceType() === 'media') return; c.failedRequests.push(r.method() + ' ' + r.url() + ' ' + f); });
  page.on('response', (r) => { if (r.status() >= 400) { if (IGNORED_404.test(r.url())) { c.ignored.push('favicon 404'); return; } c.failedRequests.push(r.status() + ' ' + r.url()); } });
  page.on('crash', () => c.pageErrors.push('page crashed'));
  return c;
}
function healthAssert(c, gateName, label) {
  check(gateName, c.consoleErrors.length === 0, label + ': 0 console.error', c.consoleErrors.length ? c.consoleErrors.slice(0, 5).join(' | ') : undefined);
  check(gateName, c.pageErrors.length === 0, label + ': 0 uncaught page errors', c.pageErrors.length ? c.pageErrors.slice(0, 5).join(' | ') : undefined);
  check(gateName, c.failedRequests.length === 0, label + ': 0 failed network requests', c.failedRequests.length ? c.failedRequests.slice(0, 5).join(' | ') : undefined);
  check(gateName, c.webglFatal.length === 0, label + ': 0 WebGL fatal errors', c.webglFatal.length ? c.webglFatal.slice(0, 5).join(' | ') : undefined);
}
async function canvasAssert(page, gateName, label, vp) {
  const info = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => {
    const b = c.getBoundingClientRect();
    let gl = false; try { gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch {}
    const cs = getComputedStyle(c); const wrap = c.parentElement ? getComputedStyle(c.parentElement) : cs;
    return { w: Math.round(b.width), h: Math.round(b.height), bw: c.width, bh: c.height, gl, hidden: cs.visibility === 'hidden' || wrap.visibility === 'hidden' };
  }));
  const twoD = await page.evaluate(() => [...document.querySelectorAll('[data-testid="stage-2d"], [data-testid="scene-fallback"], [data-webgl-fallback], [data-testid="renderer-notice"], [data-testid="wall"] svg, [data-testid="flip-card"], svg[role="img"]')]
    .map((e) => { const b = e.getBoundingClientRect(); return { id: e.getAttribute('data-testid') || e.tagName, w: Math.round(b.width), h: Math.round(b.height) }; }).filter((x) => x.w > 0 && x.h > 0));
  const good = info.filter((c) => c.w > 0 && c.h > 0 && c.bw > 0 && c.bh > 0 && !c.hidden);
  if (good.length === 0 && twoD.length > 0) { check(gateName, true, label + ': stage renders via declared 2D/SVG fallback (non-zero box)', JSON.stringify(twoD.slice(0, 3))); return; }
  check(gateName, good.length > 0, label + ': <canvas> renders with non-zero bounding box', good.length ? undefined : 'canvases: ' + JSON.stringify(info) + ', 2D fallback: ' + JSON.stringify(twoD));
  if (good.length) check(gateName, good.some((c) => c.gl) || twoD.length > 0, label + ': canvas has a live WebGL context (or declared fallback)', JSON.stringify(good));
}
async function waitSettled(page, ms = 2500) {
  const ok = await page.waitForFunction(() => {
    const api = window.__OLYMPICS_TEST_API__;
    if (api && typeof api.isSettled === 'function') { try { return api.isSettled(); } catch { return true; } }
    const sc = document.querySelector('[data-settled]');
    if (sc) return sc.getAttribute('data-settled') === 'true';
    const st = document.querySelector('[data-testid="stage"][data-state]');
    if (st) return st.getAttribute('data-state') === 'settled';
    return true;
  }, null, { timeout: ms }).then(() => true).catch(() => false);
  await page.waitForTimeout(250);
  return ok;
}

// ---------------------------------------------------------------- number helpers
const NUMRE = (a, b) => new RegExp('(^|\\D)' + a + '\\s*(of|out of|/|\\/)\\s*' + b + '(\\D|$)', 'i');
async function visibleNumbers(loc) {
  const t = await textOf(loc);
  return (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
}
// Read a contract readout; returns numbers found or null.
async function readout(page, key) {
  const r = await resolve(page, key);
  if (!r) return null;
  const t = (await textOf(r.loc)) || (await r.loc.getAttribute('aria-label')) || (await r.loc.getAttribute('data-value')) || '';
  const dv = await r.loc.getAttribute('data-value');
  const nums = ((dv ?? '') + ' ' + t).match(/\d+(?:\.\d+)?/g);
  return { text: t, nums: (nums || []).map(Number) };
}

// Stage description exposed to assistive tech (current app: [data-testid=readout]).
async function stageDescription(page) {
  const r = await resolve(page, 'stageReadout', { allowHidden: true });
  if (r) return (await r.loc.textContent() || '').replace(/\s+/g, ' ').trim();
  const svg = page.locator('svg[role="img"][aria-label]');
  if (await svg.count()) return (await svg.first().getAttribute('aria-label')) || '';
  return '';
}
function parseSwitchDesc(t) {
  const m = t.match(/Normal Games:\s*(\d+|none)\.\s*Hosting at home:\s*(\d+|hidden[^.]*)/i);
  return m ? { before: m[1] === 'none' ? null : Number(m[1]), home: /^\d+$/.test(m[2]) ? Number(m[2]) : null, homeRaw: m[2] } : null;
}
function parseJourneyDesc(t) {
  const m = t.match(/Before:\s*(\d+|none)\.\s*At home:\s*(\d+)\.\s*After:\s*(\d+|not yet|none)/i);
  return m ? { before: m[1] === 'none' ? null : Number(m[1]), home: Number(m[2]), after: /^\d+$/.test(m[3]) ? Number(m[3]) : m[3] } : null;
}

// ---------------------------------------------------------------- views
async function gotoHome(page, url) { await page.goto(url, { waitUntil: 'load', timeout: opts.timeout }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await settle(page, 1500); }

async function openView(page, viewKey, panelKey) {
  // already open?
  if (panelKey) { const p = await resolve(page, panelKey); if (p && (await p.loc.isVisible().catch(() => false)) && viewKey !== 'viewBha') return { ok: true, already: true }; }
  const r = await clickKey(page, viewKey);
  return { ok: !!r, via: r?.via };
}
async function backToHostSwitch(page) {
  const r = await resolve(page, 'viewHostSwitch');
  if (r) { await r.loc.click().catch(() => {}); await settle(page); }
}

async function selectHostByName(page, host) {
  // Prefer the wall; else prev/next/picker on the host switch.
  const wall = await resolve(page, 'medalWall');
  if (!wall || !(await wall.loc.isVisible().catch(() => false))) {
    const v = await clickKey(page, 'viewWall');
    if (!v) return { ok: false, why: 'cannot open medal wall' };
  }
  const items = page.locator(tidSel('wallHost'));
  const n = await items.count();
  for (let i = 0; i < n; i++) {
    const it = items.nth(i);
    const attrs = ((await it.getAttribute('data-host-id')) || '') + ' ' + ((await it.getAttribute('data-year')) || '') + ' ' + ((await it.getAttribute('aria-label')) || '') + ' ' + (await textOf(it)) + ' ' + ((await it.getAttribute('data-testid')) || '');
    const yearOk = attrs.includes(String(host.year));
    const cityOk = attrs.toLowerCase().includes(host.city.toLowerCase().split(' ')[0]) || attrs.includes(host.year + '-' + host.season.toLowerCase()) || attrs.toLowerCase().includes(host.season.toLowerCase() + '-' + host.year);
    if (yearOk && cityOk && (await it.isVisible().catch(() => false))) {
      try { await it.click({ timeout: 4000 }); } catch { await it.evaluate((e) => e.click()); }
      await settle(page, 1200); await waitSettled(page);
      return { ok: true, via: 'wall-host' };
    }
  }
  // fallback: any clickable with city + year text
  const wallBox = await resolve(page, 'medalWall');
  const scope = wallBox ? wallBox.loc : page.locator('main');
  const cityRe = new RegExp(host.city.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  let c = null;
  const byLabel = scope.locator('button, [role="button"], a');
  const nb = await byLabel.count();
  for (let i = 0; i < nb && !c; i++) {
    const b = byLabel.nth(i);
    const txt = ((await b.getAttribute('aria-label')) || '') + ' ' + (await b.textContent() || '');
    if (txt.includes(String(host.year)) && cityRe.test(txt) && (await b.isVisible().catch(() => false))) c = b;
  }
  if (c) {
    try { await c.click({ timeout: 4000 }); } catch { await c.evaluate((e) => e.click()); }
    await settle(page, 1200); await waitSettled(page);
    fallbackUsed.add(TID.wallHost.join('|') + ' ← wall button aria-label/text "' + host.city + ' ' + host.year + '"');
    return { ok: true, via: 'fallback' };
  }
  return { ok: false, why: 'no wall item for ' + host.city + ' ' + host.year + ' (' + n + ' wall-host items found)' };
}

async function selectedHostText(page) {
  const r = await resolve(page, 'hostSelected');
  if (r) {
    const tag = await r.loc.evaluate((e) => e.tagName).catch(() => '');
    if (tag === 'SELECT') {
      const v = await r.loc.inputValue().catch(() => '');
      const t = await r.loc.evaluate((e) => e.selectedOptions[0]?.textContent || '').catch(() => '');
      return v + ' ' + t;
    }
    return (await textOf(r.loc)) + ' ' + ((await r.loc.getAttribute('aria-label')) || '') + ' ' + ((await r.loc.getAttribute('data-host-id')) || '') + ' ' + ((await r.loc.getAttribute('data-game')) || '');
  }
  const root = page.locator('[data-testid="app-root"]');
  if (await root.count()) return (await root.getAttribute('data-game')) || '';
  return pageText(page);
}

async function toggleState(loc) {
  return (await loc.getAttribute('aria-checked')) ?? (await loc.getAttribute('aria-pressed')) ?? (await loc.getAttribute('data-state')) ?? (await loc.getAttribute('data-mode'));
}
async function ensureHome(page) {
  const t = await resolve(page, 'modeToggle');
  if (!t) return;
  const st = await toggleState(t.loc);
  const isAway = st === 'false' || st === 'away' || st === 'guest';
  if (isAway) { await t.loc.click().catch(() => {}); await settle(page, 1200); }
}

// ---------------------------------------------------------------- interactions
async function verifyExampleHost(page, G, ds, key, vpLabel) {
  const ex = ds.examples[key]; if (!ex) return;
  const sel = await selectHostByName(page, { ...ex, city: ex.label.replace(/ \d+$/, ''), year: Number(ex.label.match(/\d+$/)[0]) });
  if (!check(G, sel.ok, vpLabel + ' select ' + ex.label + ' from medal wall', sel.why)) return;
  const who = await selectedHostText(page);
  const city = ex.label.replace(/ \d+$/, '');
  check(G, who.includes(String(ex.label.match(/\d+$/)[0])) && who.toLowerCase().includes(city.toLowerCase().split(' ')[0]), vpLabel + ' ' + ex.label + ' is the selected host', 'selected text: ' + who.slice(0, 160));
  // ensure Gold medal type and HOST position so the home value is shown
  const g = await resolve(page, 'medalGold'); if (g) { await g.loc.click().catch(() => {}); await settle(page, 600); }
  await ensureHome(page);
  await waitSettled(page);
  const rb = await readout(page, 'readoutBefore');
  const rh = await readout(page, 'readoutHome');
  let shownHome = null;
  if (rb && rh) {
    check(G, rb.nums.includes(ex.before.gold), vpLabel + ' ' + ex.label + ' before gold readout = ' + ex.before.gold, 'readout-before: "' + rb.text + '"');
    check(G, rh.nums.includes(ex.home.gold), vpLabel + ' ' + ex.label + ' home gold readout = ' + ex.home.gold, 'readout-home: "' + rh.text + '"');
    shownHome = rh.nums.includes(ex.home.gold);
  } else {
    const desc = await stageDescription(page);
    const ps = parseSwitchDesc(desc);
    if (ps) {
      check(G, ps.before === ex.before.gold, vpLabel + ' ' + ex.label + ' stage shows before gold = ' + ex.before.gold, 'stage readout: "' + desc + '"');
      check(G, ps.home === ex.home.gold, vpLabel + ' ' + ex.label + ' stage shows home gold = ' + ex.home.gold, 'stage readout: "' + desc + '"');
      shownHome = ps.home === ex.home.gold;
    } else {
      // last resort: the verdict/page text must contain both numbers for this host
      const t = await pageText(page);
      const nums = (t.match(/\d+/g) || []).map(Number);
      check(G, nums.includes(ex.before.gold) && nums.includes(ex.home.gold), vpLabel + ' ' + ex.label + ' shows before ' + ex.before.gold + ' and home ' + ex.home.gold + ' (no readout hooks)', 'text: ' + t.slice(0, 200));
      fallbackUsed.add('readouts ← page text');
    }
  }
  if (key === 'montreal1976') {
    const t = await pageText(page);
    const desc = await stageDescription(page);
    check(G, shownHome === true || /\b0\s*golds?\b|\bgolds?\s*[:=]?\s*0\b/i.test(t), vpLabel + ' Montreal 1976 shows 0 golds', 'stage readout: "' + desc + '"');
  }
}

async function runViewport(browser, baseUrl, vp, ds, artifacts) {
  const label = vp.name;
  const HG = 'health:' + label, UG = 'ux:' + label, DG = 'ui-data:' + label;
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    hasTouch: !!vp.mobile, isMobile: !!vp.mobile, deviceScaleFactor: vp.mobile ? 2 : 1,
    reducedMotion: vp.reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const c = attachCollectors(page, baseUrl);
  const shot = async (name) => {
    if (!vp.shots) return;
    const dir = path.join(artifacts, vp.shots);
    fs.mkdirSync(dir, { recursive: true });
    const p = path.join(dir, name + '.png');
    await page.screenshot({ path: p, fullPage: false }).catch((e) => warn('screenshot failed ' + p + ': ' + e.message));
    if (fs.existsSync(p)) report.screenshots.push(p);
  };
  try {
    const resp = await page.goto(baseUrl, { waitUntil: 'load', timeout: opts.timeout });
    check(HG, resp && resp.status() === 200, label + ': / returns HTTP 200', resp ? 'status ' + resp.status() : 'no response');
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await settle(page, 1800);
    // Wait for initial GUEST→HOST auto-flip to settle (lazy WebGL/SwiftShader on 2x mobile can delay mount)
    if (!vp.reducedMotion) {
      const mt = await resolve(page, "modeToggle");
      if (mt) {
        const deadline = Date.now() + 3500;
        while (Date.now() < deadline) {
          const cur = await mt.loc.getAttribute("aria-checked");
          if (cur === "true") break;
          await page.waitForTimeout(150);
        }
        await settle(page, 600);
      }
    }
    await canvasAssert(page, HG, label + ' load', vp);
    await layoutCheck(page, HG, label + ' load');
    await shot('01-load-host-switch');

    // ---- UI data truth
    const hl = await resolve(page, 'headline');
    const st = await resolve(page, 'statHeadline');
    const body = await pageText(page);
    const hlText = ((hl ? await textOf(hl.loc) : '') + ' ' + (st ? await textOf(st.loc) : '')).trim();
    const headRe = NUMRE(ds.gold.more, ds.gold.n);
    check(DG, headRe.test(hlText) || (!hl && headRe.test(body)), label + ': headline shows "' + ds.gold.text + '"', 'headline text: "' + (hlText || body.slice(0, 160)) + '"');
    // any contradictory "X of 53" headline number = drift
    const ofN = [...body.matchAll(new RegExp('(\\d+)\\s*(?:of|out of|/)\\s*' + ds.gold.n + '(?!\\d)', 'gi'))].map((m) => Number(m[1]));
    const drift = ofN.filter((x) => x !== ds.gold.more);
    check(DG, drift.length === 0, label + ': no headline drift vs "of ' + ds.gold.n + '"', drift.length ? 'page also shows ' + drift.join(', ') + ' of ' + ds.gold.n : undefined);
    const s92 = await resolve(page, 'statSince1992');
    if (s92) {
      const t = await textOf(s92.loc);
      check(DG, NUMRE(ds.goldSince1992.more, ds.goldSince1992.n).test(t), label + ': stat-since-1992 shows "' + ds.goldSince1992.text + '"', 'text: "' + t + '"');
    } else if (new RegExp('since 1992|1992', 'i').test(body)) {
      check(DG, NUMRE(ds.goldSince1992.more, ds.goldSince1992.n).test(body), label + ': page mentions since-1992 and shows "' + ds.goldSince1992.text + '"');
    } else warn(label + ': since-1992 stat not visible on load (checked when filters expose it)');

    // ---- 1. GUEST <-> HOST
    {
      const before = await stateSig(page); const cb = await canvasSig(page);
      const t = await resolve(page, 'modeToggle');
      if (check(UG, !!t, label + ': GUEST ↔ HOST toggle found')) {
        const a0 = (await t.loc.getAttribute('aria-checked')) ?? (await t.loc.getAttribute('aria-pressed')) ?? (await t.loc.getAttribute('data-state')) ?? (await t.loc.getAttribute('data-mode'));
        await t.loc.click(); await settle(page, 1600);
        const a1 = (await t.loc.getAttribute('aria-checked')) ?? (await t.loc.getAttribute('aria-pressed')) ?? (await t.loc.getAttribute('data-state')) ?? (await t.loc.getAttribute('data-mode'));
        const after = await stateSig(page); const ca = await canvasSig(page);
        check(UG, a0 !== a1 || before !== after || cb !== ca, label + ': flipping GUEST ↔ HOST changes state', 'aria/state ' + a0 + ' → ' + a1 + ', dom changed: ' + (before !== after) + ', canvas changed: ' + (cb !== ca));
        if (a0 !== null && a1 !== null) check(UG, a0 !== a1, label + ': GUEST ↔ HOST toggle state attribute flips', a0 + ' → ' + a1);
        await shot('02-mode-flipped');
        await t.loc.click().catch(() => {}); await settle(page, 1200);
        const a2 = (await t.loc.getAttribute('aria-checked')) ?? (await t.loc.getAttribute('aria-pressed')) ?? (await t.loc.getAttribute('data-state')) ?? (await t.loc.getAttribute('data-mode'));
        if (a0 !== null && a2 !== null) check(UG, a2 === a0, label + ': flipping back restores GUEST ↔ HOST state', a1 + ' → ' + a2);
      }
      await layoutCheck(page, UG, label + ' after GUEST ↔ HOST');
    }

    // ---- 2. Could It Be Luck? / Shuffle Luck
    {
      const ov = await openView(page, 'viewLuck', 'luckPanel');
      const sh = await resolve(page, 'shuffleLuck');
      if (!ov.ok && !sh) check(UG, false, label + ': "Could It Be Luck?" view reachable', 'neither view-luck nor shuffle-luck found');
      else if (check(UG, !!sh, label + ': "Shuffle Luck" button found')) {
        await shot('03-luck');
        const b = await stateSig(page);
        const cnt0 = await resolve(page, 'luckCount'); const c0 = cnt0 ? await textOf(cnt0.loc) : null;
        await sh.loc.click(); await settle(page, 1600);
        const a = await stateSig(page);
        const cnt1 = await resolve(page, 'luckCount'); const c1 = cnt1 ? await textOf(cnt1.loc) : null;
        check(UG, a !== b || (c0 !== null && c0 !== c1), label + ': "Shuffle Luck" updates DOM state', c0 !== null ? 'luck-count "' + c0 + '" → "' + c1 + '"' : 'dom changed: ' + (a !== b));
        await sh.loc.click().catch(() => {}); await settle(page, 1200);
        await shot('04-luck-shuffled');
        await layoutCheck(page, UG, label + ' after Shuffle Luck');
      }
      await backToHostSwitch(page);
    }

    // ---- 3. Before · Home · After
    {
      const r = (await resolve(page, 'viewBha')) || (await resolve(page, 'bhaToggle'));
      if (check(UG, !!r, label + ': Before · Home · After toggle found')) {
        const b = await stateSig(page); const cb = await canvasSig(page);
        await r.loc.click(); await settle(page, 1600);
        const a = await stateSig(page); const ca = await canvasSig(page);
        check(UG, a !== b || cb !== ca, label + ': Before · Home · After changes DOM or canvas', 'dom changed: ' + (a !== b) + ', canvas changed: ' + (cb !== ca));
        const pa = await resolve(page, 'plinthAfter'); const pb = await resolve(page, 'plinthBefore');
        if (pa || pb) check(UG, true, label + ': before/after plinth readouts present');
        const ra = await readout(page, 'readoutAfter');
        if (ra) check(UG, ra.text.length > 0, label + ': readout-after rendered in Before · Home · After', ra.text);
        await shot('05-before-home-after');
        await layoutCheck(page, UG, label + ' after Before · Home · After');
        await r.loc.click().catch(() => {}); await settle(page, 800);
      }
      await backToHostSwitch(page);
    }

    // ---- 4. 55-Host Medal Wall + select a host
    {
      const v = await clickKey(page, 'viewWall');
      const wall = await resolve(page, 'medalWall');
      if (check(UG, !!wall, label + ': 55-Host Medal Wall opens', v ? undefined : 'view-medal-wall control not found')) {
        const items = page.locator(tidSel('wallHost'));
        const n = await items.count();
        if (n > 0) check(UG, n === ds.totalHosts, label + ': Medal Wall has ' + ds.totalHosts + ' host items', 'found ' + n);
        else { missingIds.add(TID.wallHost.join('|')); const btns = await wall.loc.locator('button, [role="button"]').count(); check(UG, btns >= ds.totalHosts, label + ': Medal Wall exposes ' + ds.totalHosts + ' host items (fallback: buttons inside wall)', 'found ' + btns); }
        await shot('06-medal-wall');
        await layoutCheck(page, UG, label + ' medal wall');
        // season filters while on the wall
        for (const [k, nm, exp] of [['seasonSummer', 'Summer', ds.summerGold], ['seasonWinter', 'Winter', ds.winterGold]]) {
          const f = await resolve(page, k);
          if (!check(UG, !!f, label + ': ' + nm + ' season filter found')) continue;
          const b = await stateSig(page);
          await f.loc.click(); await settle(page, 1200);
          const a = await stateSig(page);
          const pressed = (await f.loc.getAttribute('aria-pressed')) ?? (await f.loc.getAttribute('aria-selected')) ?? (await f.loc.getAttribute('aria-checked'));
          check(UG, a !== b || pressed === 'true', label + ': ' + nm + ' filter changes state', 'state attr ' + pressed);
          const txt = await pageText(page);
          const m = [...txt.matchAll(/(\d+)\s*(?:of|out of|\/)\s*(\d+)/gi)].map((x) => x[1] + ' of ' + x[2]);
          if (m.length) check(DG, m.includes(exp.text) || !m.some((x) => x.endsWith(' of ' + exp.n) && x !== exp.text) , label + ': ' + nm + ' headline consistent with ' + exp.text, 'counts on page: ' + m.join(', '));
          await shot(k === 'seasonSummer' ? '07-season-summer' : '08-season-winter');
          await layoutCheck(page, UG, label + ' ' + nm + ' filter');
        }
        const both = await resolve(page, 'seasonBoth'); if (both) { await both.loc.click().catch(() => {}); await settle(page, 800); }
        // select Paris 2024
        await verifyExampleHost(page, DG, ds, 'paris2024', label + ':');
        await shot('09-host-paris-2024');
        await layoutCheck(page, UG, label + ' after selecting Paris 2024');
        await verifyExampleHost(page, DG, ds, 'milanoCortina2026', label + ':');
        await shot('10-host-milano-cortina-2026');
        await verifyExampleHost(page, DG, ds, 'montreal1976', label + ':');
        await shot('11-host-montreal-1976');
        await layoutCheck(page, UG, label + ' after selecting Montreal 1976');
      }
    }

    // ---- 5. Gold / Silver / Bronze
    {
      await backToHostSwitch(page);
      for (const [k, nm, exp] of [['medalSilver', 'Silver', ds.silver], ['medalBronze', 'Bronze', ds.bronze], ['medalGold', 'Gold', ds.gold]]) {
        const f = await resolve(page, k);
        if (!check(UG, !!f, label + ': ' + nm + ' medal selector found')) continue;
        const b = await stateSig(page); const cb = await canvasSig(page);
        await f.loc.click(); await settle(page, 1300);
        const a = await stateSig(page); const ca = await canvasSig(page);
        const pressed = (await f.loc.getAttribute('aria-pressed')) ?? (await f.loc.getAttribute('aria-selected')) ?? (await f.loc.getAttribute('aria-checked'));
        check(UG, a !== b || cb !== ca || pressed === 'true', label + ': ' + nm + ' selector changes DOM/canvas state');
        const hl2 = await resolve(page, 'headline'); const st2 = await resolve(page, 'statHeadline');
        const t = ((hl2 ? await textOf(hl2.loc) : '') + ' ' + (st2 ? await textOf(st2.loc) : '')).trim() || (await pageText(page));
        const counts = [...t.matchAll(/(\d+)\s*(?:of|out of|\/)\s*(\d+)/gi)].map((x) => x[1] + ' of ' + x[2]);
        if (counts.length) check(DG, counts.includes(exp.text), label + ': ' + nm + ' headline shows "' + exp.text + '"', 'counts: ' + counts.join(', '));
        await shot(nm === 'Silver' ? '12-medal-silver' : nm === 'Bronze' ? '13-medal-bronze' : '14-medal-gold');
        await layoutCheck(page, UG, label + ' ' + nm);
      }
      // season filters from host switch if not already exercised on wall
    }

    // ---- 6. Judge vs. Stopwatch
    {
      const r = await clickKey(page, 'viewJudge');
      const panel = await resolve(page, 'judgePanel');
      if (check(UG, !!r || !!panel, label + ': Judge vs. Stopwatch opens')) {
        let t = (panel ? (await textOf(panel.loc)) + ' ' + ((await panel.loc.getAttribute('aria-label')) || '') : '') + ' ' + (await pageText(page));
        const flip = await resolve(page, 'judgePanel');
        if (!(/judge/i.test(t) && /stopwatch/i.test(t)) && flip) { await flip.loc.click().catch(() => {}); await settle(page, 900); t += ' ' + (await pageText(page)); }
        check(UG, /judge/i.test(t) && /stopwatch/i.test(t), label + ': Judge vs. Stopwatch panel shows Judge and Stopwatch', t.slice(0, 160));
        if (flip && (await flip.loc.getAttribute('aria-pressed')) !== null) {
          const p0 = await flip.loc.getAttribute('aria-pressed');
          await flip.loc.click().catch(() => {}); await settle(page, 900);
          const p1 = await flip.loc.getAttribute('aria-pressed');
          check(UG, p0 !== p1, label + ': Judge vs. Stopwatch card flips', p0 + ' → ' + p1);
          await shot('16-judge-vs-stopwatch-flipped');
        }
        check(UG, !/\bNaN\b|undefined/.test(t), label + ': Judge vs. Stopwatch has no NaN/undefined', t.slice(0, 160));
        await shot('15-judge-vs-stopwatch');
        await layoutCheck(page, UG, label + ' Judge vs. Stopwatch');
      }
      await backToHostSwitch(page);
    }

    await canvasAssert(page, HG, label + ' end', vp);
    await layoutCheck(page, HG, label + ' end');
  } catch (e) {
    check(UG, false, label + ': suite ran without harness exception', String(e && e.stack || e).slice(0, 500));
  } finally {
    healthAssert(c, HG, label);
    if (c.ignored.length) warn(label + ': ignored ' + c.ignored.length + ' favicon.ico 404(s)');
    await context.close().catch(() => {});
  }
}

// ---------------------------------------------------------------- main
async function main() {
  const ds = runDataTruth();
  fs.mkdirSync(opts.artifacts, { recursive: true });
  if (opts.dataOnly) return finish();

  const SG = 'static-server';
  if (!check(SG, fs.existsSync(path.join(opts.dist, 'index.html')), 'dist/index.html exists', opts.dist)) return finish();
  const srv = await startStaticServer(opts.dist, opts.port);
  report.server = { url: srv.url, dist: opts.dist, spaFallback: false };
  try {
    const root = await httpGet(srv.url);
    check(SG, root.status === 200 && /text\/html/.test(root.headers['content-type'] || ''), 'GET / → 200 text/html', root.status + ' ' + root.headers['content-type']);
    const miss = await httpGet(srv.url + '__qa_missing_' + Date.now() + '.js');
    check(SG, miss.status === 404, 'missing asset → 404 (no SPA fallback)', 'status ' + miss.status);
    const missRoute = await httpGet(srv.url + '__qa_missing_route_' + Date.now());
    check(SG, missRoute.status === 404, 'missing route → 404 (no SPA fallback)', 'status ' + missRoute.status);
    const trav = await httpGet(srv.url + '..%2f..%2fpackage.json');
    check(SG, trav.status === 404 || trav.status === 400, 'path traversal blocked', 'status ' + trav.status);
    // referenced assets exist + MIME
    const html = root.body.toString('utf8');
    const refs = [...html.matchAll(/(?:src|href)=["']([^"'#?]+)["']/g)].map((m) => m[1]).filter((u) => !/^(https?:)?\/\//.test(u) && !u.startsWith('data:'));
    for (const ref of refs) {
      const u = new URL(ref, srv.url).href;
      const r = await httpGet(u);
      const ext = path.extname(new URL(u).pathname).toLowerCase();
      const wantMime = MIME[ext];
      check(SG, r.status === 200, 'referenced asset ' + ref + ' → 200', 'status ' + r.status);
      if (r.status === 200 && wantMime) check(SG, (r.headers['content-type'] || '') === wantMime, 'MIME for ' + ref + ' = ' + wantMime, 'got ' + r.headers['content-type']);
    }
    // bundled data under /data if present
    const dataDir = path.join(opts.dist, 'data');
    if (fs.existsSync(dataDir)) for (const f of fs.readdirSync(dataDir)) {
      const r = await httpGet(srv.url + 'data/' + f);
      check(SG, r.status === 200, '/data/' + f + ' served', 'status ' + r.status);
    }
    if (!ds) return finish();

    const pw = await loadPlaywright();
    const browser = await pw.chromium.launch({ headless: !opts.headed, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const VPS = [
      { name: 'desktop-1440x900', width: 1440, height: 900, shots: 'desktop' },
      { name: 'laptop-1280x800', width: 1280, height: 800 },
      { name: 'mobile-390x844', width: 390, height: 844, mobile: true, shots: 'mobile' },
      { name: 'reduced-motion-1440x900', width: 1440, height: 900, reducedMotion: true },
    ];
    try {
      for (const vp of VPS) await runViewport(browser, srv.url, vp, ds, opts.artifacts);
    } finally { await browser.close().catch(() => {}); }
  } finally {
    srv.server.close();
  }
  return finish();
}

function finish() {
  report.missingTestIds = [...missingIds].sort();
  report.fallbackSelectorsUsed = [...fallbackUsed].sort();
  if (report.missingTestIds.length) warn('missing data-testid contract hooks (fallbacks used where possible): ' + report.missingTestIds.join(', '));
  const failed = Object.entries(report.gates).filter(([, g]) => g.status !== 'PASS').map(([n]) => n);
  report.overall = failed.length ? 'FAIL' : 'PASS';
  report.failedGates = failed;
  report.finishedAt = new Date().toISOString();
  delete report._hosts;
  fs.mkdirSync(opts.artifacts, { recursive: true });
  const rp = path.join(opts.artifacts, opts.dataOnly ? 'report-data-only.json' : 'report.json');
  fs.writeFileSync(rp, JSON.stringify(report, null, 2));
  // console summary
  console.log('\nOlympic Host Advantage QA — ' + report.mode);
  if (report.dataset) {
    const d = report.dataset;
    console.log('Dataset: ' + d.hostsFile);
    console.log('  hosts=' + d.totalHosts + ' | gold ' + d.gold.text + ' (same ' + d.gold.same + ', fewer ' + d.gold.fewer + ') | since 1992 gold ' + d.goldSince1992.text +
      ' | silver ' + d.silver.text + ' | bronze ' + d.bronze.text + ' | bronze since 1992 ' + d.bronzeSince1992.text + ' | total ' + d.totalMedals.text +
      ' | summer ' + d.summerGold.text + ' | winter ' + d.winterGold.text);
    for (const [k, e] of Object.entries(d.examples)) console.log('  ' + e.label + ': gold ' + e.before.gold + ' → ' + e.home.gold + ', medals ' + e.before.total + ' → ' + e.home.total + (e.after ? ', after gold ' + e.after.gold : ', after n/a'));
  }
  for (const [n, g] of Object.entries(report.gates)) {
    const ok = g.checks.filter((c) => c.ok).length;
    console.log((g.status === 'PASS' ? 'PASS ' : 'FAIL ') + n + ' (' + ok + '/' + g.checks.length + ')');
    for (const f of g.failures) console.log('   ✗ ' + f);
  }
  for (const w of report.warnings) console.log('WARN ' + w);
  if (!opts.dataOnly) console.log('Screenshots: ' + report.screenshots.length);
  console.log('Report: ' + rp);
  console.log('OVERALL: ' + report.overall);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error('qa-olympics harness error:', e && e.stack || e);
  report.overall = 'ERROR'; report.harnessError = String(e && e.stack || e);
  try { fs.mkdirSync(opts.artifacts, { recursive: true }); fs.writeFileSync(path.join(opts.artifacts, 'report.json'), JSON.stringify(report, null, 2)); } catch {}
  process.exit(2);
});
