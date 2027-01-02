// End-to-end checks from blueprint section 5, against the built dist/. Parts run side by side.
// usage: node scripts/smoke.mjs [part ...]
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import axe from 'axe-core'
import { chromium } from 'playwright'
import { CHROME_ARGS, serveDist } from './serve.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const shots = `${root}qa-screenshots/`
const data = JSON.parse(readFileSync(`${root}public/data/olympics.json`, 'utf8'))
if (!existsSync(`${root}dist/index.html`)) throw new Error('Run "npm run build" first')
mkdirSync(shots, { recursive: true })

const DESKTOP = { viewport: { width: 1440, height: 900 } }
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const REDUCED = { ...DESKTOP, reducedMotion: 'reduce' }
const MODES = ['switch', 'podium', 'wall', 'judge', 'luck']
const VIEWS = [
  ['', '?'], ['podium', '?mode=podium&game=2000-summer'], ['wall', '?mode=wall'], ['judge', '?mode=judge&game=2008-summer'],
  ['judge-average', '?mode=judge&game=2024-summer'], ['luck', '?mode=luck'], ['guest', '?pos=away&game=2008-summer'],
  ['zero', '?mode=podium&game=1976-summer'], ['didnt-compete', '?mode=podium&game=1984-summer'], ['first-games', '?game=1896-summer'],
]

const failures = []
let passed = 0
const server = await serveDist()

/** One browser page plus the helpers every part uses. */
async function open(part, options) {
  const browser = await chromium.launch({ args: CHROME_ARGS })
  const page = await (await browser.newContext(options)).newPage()
  const problems = []
  const requests = []
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => requests.push(r.url()))
  const id = (name) => page.getByTestId(name)
  const t = {
    page, id, requests, problems,
    check(ok, label, got) {
      if (ok) passed++
      else { failures.push(`${part}: ${label}`); console.log(`  ✗ ${part}: ${label}${got === undefined ? '' : ` (got ${JSON.stringify(got)})`}`) }
    },
    equal(got, want, label) { t.check(JSON.stringify(got) === JSON.stringify(want), label, got) },
    attr: (name, a) => id(name).getAttribute(a),
    state: () => page.evaluate(() => window.__OLYMPICS_TEST_API__.getState()),
    medals: () => page.evaluate(() => window.__OLYMPICS_TEST_API__.getMedals()),
    stats: () => page.evaluate(() => window.__OLYMPICS_TEST_API__.getFrameStats()),
    settle: async () => {
      await page.waitForFunction(() => window.__OLYMPICS_TEST_API__ && document.querySelector('[data-testid=app-root][data-state=ready]') && !window.__OLYMPICS_TEST_API__.getState().intro, null, { timeout: 30000 })
      await page.waitForTimeout(150)
      await page.evaluate(() => window.__OLYMPICS_TEST_API__.whenSettled(30000))
    },
    go: async (query) => { await page.goto(server.url + query); await t.settle() },
    shot: async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}${name}.png` }) },
    noScroll: async (where) => {
      const d = await page.evaluate(() => { const e = document.documentElement; return [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight] })
      t.check(d[0] <= 0 && d[1] <= 0, `${where}: the page does not scroll`, d)
    },
    done: async () => { t.equal(problems, [], 'no console or page errors'); await browser.close() },
  }
  return t
}

/** Every view on one device: no scroll, inside the budget, still at rest, photographed. */
async function gallery(part, options, prefix, views, renderer = '') {
  const t = await open(part, options)
  for (const [name, query] of views) {
    const where = name || 'switch'
    await t.go(query + (renderer ? `${query.length > 1 ? '&' : ''}renderer=${renderer}` : ''))
    if (query === '?mode=luck') { await t.id('luck-reveal').click(); await t.settle() }
    await t.shot([prefix, name].filter(Boolean).join('-'))
    await t.noScroll(where)
    const s = await t.stats()
    t.check(s.drawCalls <= 60 && s.triangles <= 120000, `${where}: within 60 draw calls and 120k triangles`, s)
    await t.page.waitForTimeout(300)
    const before = (await t.stats()).frames
    await t.page.waitForTimeout(1000)
    t.equal((await t.stats()).frames - before, 0, `${where}: no frames are drawn at rest`)
  }
  await t.done()
}

const half = Math.ceil(VIEWS.length / 2)
const flat = async (part, options, prefix) => {
  const t = await open(part, options)
  for (const [name, query] of VIEWS) {
    await t.go(`${query}${query.length > 1 ? '&' : ''}renderer=2d`)
    if (query === '?mode=luck') { await t.id('luck-reveal').click(); await t.settle() }
    await t.shot([prefix, name].filter(Boolean).join('-'))
    await t.noScroll(name || 'switch')
    t.check(await t.id('stage-2d').count() === 1 && await t.page.locator('canvas').count() === 0, `${name || 'switch'}: 2D stage and no canvas`)
  }
  t.equal(t.requests.filter((u) => /Canvas3D|three/i.test(u)), [], 'the 3D chunk is never requested')
  await t.done()
}

async function sizes(part, width, height) {
  const t = await open(part, { viewport: { width, height } })
  for (const mode of MODES) {
    await t.go(`?mode=${mode}`)
    await t.noScroll(mode)
    await t.shot(`${width}-${mode}`)
  }
  await t.done()
}

const PARTS = {
  'desktop-a': () => gallery('desktop-a', DESKTOP, 'desktop', VIEWS.slice(0, half)),
  'desktop-b': () => gallery('desktop-b', DESKTOP, 'desktop', VIEWS.slice(half)),
  'mobile-a': () => gallery('mobile-a', PHONE, 'mobile', VIEWS.slice(0, half)),
  'mobile-b': () => gallery('mobile-b', PHONE, 'mobile', VIEWS.slice(half)),
  'reduced-a': () => gallery('reduced-a', REDUCED, 'reduced-motion', VIEWS.slice(0, half)),
  'reduced-b': () => gallery('reduced-b', REDUCED, 'reduced-motion', VIEWS.slice(half)),
  'flat-desktop': () => flat('flat-desktop', DESKTOP, 'renderer-2d'),
  'flat-mobile': () => flat('flat-mobile', PHONE, 'renderer-2d-mobile'),

  async drop() {
    const t = await open('drop', DESKTOP)
    await t.go('?game=2024-summer&pos=away')
    t.equal([await t.attr('switch-value-away', 'data-value'), await t.attr('switch-value-home', 'data-value')], ['10', '16'], 'Paris 10 to 16')
    const start = await t.medals()
    await t.id('switch-lever').click()
    await t.page.waitForTimeout(350)
    await t.page.screenshot({ path: `${shots}desktop-mid-drop.png` })
    await t.settle()
    const end = await t.medals()
    t.equal([await t.attr('switch-lever', 'data-state'), end.settled, end.awake], ['home', end.target, 0], 'the flip lands every medal')
    t.check(end.target > start.target, 'hosting adds medals', [start, end])
    await t.done()
  },

  'laptop-1280': () => sizes('laptop-1280', 1280, 800),
  'large-1920': () => sizes('large-1920', 1920, 1080),

  async games() {
    const t = await open('games', REDUCED)
    const s = (v) => (v === null || v === undefined ? '' : String(v))
    await t.go('?renderer=2d')
    for (const g of data.games) {
      await t.page.evaluate((q) => { history.pushState(null, '', q); dispatchEvent(new PopStateEvent('popstate')) }, `?game=${g.id}&renderer=2d`)
      await t.page.waitForFunction((x) => document.querySelector('[data-testid=app-root]')?.dataset.game === x, g.id)
      const away = g.baselineBefore
      t.equal([await t.attr('switch-value-away', 'data-value'), await t.attr('switch-value-home', 'data-value')], [s(away?.medals.gold), s(g.home.medals.gold)], `${g.id}: switch equals the data`)
      await t.page.evaluate((q) => { history.pushState(null, '', q); dispatchEvent(new PopStateEvent('popstate')) }, `?mode=podium&game=${g.id}&renderer=2d`)
      await t.id('podium-home').waitFor()
      t.equal(await t.attr('podium-home', 'data-value'), s(g.home.medals.gold), `${g.id}: podium home equals the data`)
      for (const side of ['before', 'after']) {
        const el = t.id(`podium-${side}`)
        const [state, value] = [await el.getAttribute('data-state'), await el.getAttribute('data-value')]
        const real = g[side]?.competed ? s(g[side].medals.gold) : ''
        t.equal([state === 'value', s(value)], [real !== '', real], `${g.id}: podium ${side} equals the data, or says why not`)
      }
    }
    await t.go('?game=1984-summer&renderer=2d')
    t.equal([await t.attr('switch-value-away', 'data-value'), await t.attr('switch-value-away', 'data-year'), await t.attr('switch-value-away', 'data-substituted')], ['34', '1976', 'true'], '1984: 34 from 1976, marked')
    for (const [game, side, want] of [['1984-summer', 'before', 'absent'], ['1896-summer', 'before', 'none-before'], ['1924-winter', 'before', 'none-before'], ['2024-summer', 'after', 'not-yet'], ['2026-winter', 'after', 'not-yet'], ['1976-summer', 'home', 'value'], ['1984-winter', 'home', 'value']]) {
      await t.go(`?mode=podium&game=${game}&renderer=2d`)
      t.equal(await t.attr(`podium-${side}`, 'data-state'), want, `${game} ${side} is ${want}`)
    }
    t.equal(await t.attr('podium-home', 'data-value'), '0', 'Sarajevo is a real zero')
    await t.done()
  },

  async answers() {
    const t = await open('answers', REDUCED)
    const wall = async () => Promise.all(['data-more', 'data-same', 'data-fewer', 'data-counted'].map((a) => t.attr('wall-grid', a)))
    await t.go('?mode=wall&renderer=2d')
    t.equal(await wall(), ['46', '4', '3', '53'], 'wall is 46 / 4 / 3 of 53')
    await t.go('?mode=wall&anomalies=exclude&renderer=2d')
    t.equal(await wall(), ['43', '4', '3', '50'], 'without odd Games 43 / 4 / 3 of 50')
    t.equal(await t.attr('wall-tile-1984-winter', 'data-counted'), 'true', 'Sarajevo still counts')
    await t.go('?mode=luck&renderer=2d')
    await t.id('luck-shuffle').click()
    t.equal(await t.attr('luck-sample', 'data-wins'), '23', 'first shuffle gives 23')
    await t.id('luck-reveal').click()
    t.equal(await Promise.all(['data-max-trial', 'data-observed', 'data-at-least'].map((a) => t.attr('luck-ceiling', a))), ['38', '46', '0'], 'best shuffle 38, real 46')
    t.check(!/p\s*=\s*0(?![.\d])/i.test(await t.page.locator('body').innerText()), 'never claims p = 0')
    await t.go('?mode=luck&season=winter&metric=bronze&base=surrounding&renderer=2d')
    await t.id('luck-reveal').click()
    t.equal(await t.attr('luck-ceiling', 'data-verdict'), 'could-be-luck', 'Winter bronze could be luck')
    await t.go('?mode=judge&game=2024-summer&renderer=2d')
    t.equal(await t.attr('judge-view', 'data-kind'), 'average', 'Paris shows the season average')
    t.check(Boolean(await t.attr('judge-view', 'data-reason')), 'and says why')
    await t.id('judge-try-example').click()
    t.equal(await t.attr('judge-view', 'data-kind'), 'game', 'Beijing has a real split')
    const share = Number(await t.attr('judge-judged', 'data-home-share'))
    t.check([34 / 128, 3400 / 128].some((v) => Math.abs(share - v) < 0.06 * Math.max(1, v / 26)), 'Beijing judged share is 34 of 128', share)
    await t.done()
  },

  async links() {
    const t = await open('links', REDUCED)
    for (const mode of MODES) {
      await t.go(`?mode=${mode}&season=summer&metric=silver&utm_source=x&renderer=2d`)
      const before = await t.state()
      t.equal([before.mode, before.season, before.metric], [mode, 'summer', 'silver'], `${mode}: deep link`)
      await t.page.reload(); await t.settle()
      t.equal(await t.state(), before, `${mode}: survives a reload`)
      t.check(t.page.url().includes('utm_source=x'), `${mode}: keeps unknown parameters`)
    }
    await t.go('?renderer=2d')
    for (const mode of ['podium', 'wall', 'judge', 'luck']) await t.id(`mode-${mode}`).click()
    for (const mode of ['judge', 'wall', 'podium', 'switch']) { await t.page.goBack(); await t.page.waitForTimeout(80); t.equal((await t.state()).mode, mode, `Back returns to ${mode}`) }
    await t.page.goForward(); await t.page.waitForTimeout(80)
    t.equal((await t.state()).mode, 'podium', 'Forward works')
    await t.go('?mode=nope&game=1897-summer&season=winter&renderer=2d')
    const s = await t.state()
    t.equal([s.mode, s.season], ['switch', 'winter'], 'bad parameters correct themselves')
    t.check(!/nope|1897/.test(t.page.url()), 'and leave the address bar', t.page.url())
    t.equal((await t.page.request.get(`${server.url}wall`)).status(), 404, '/wall is a 404')
    await t.done()
  },

  async contextLoss() {
    const t = await open('contextLoss', DESKTOP)
    await t.go('?mode=podium&game=2000-summer&metric=silver&renderer=webgl')
    const before = await t.state()
    await t.page.evaluate(() => { const c = document.querySelector('canvas'); (c.getContext('webgl2')).getExtension('WEBGL_lose_context').loseContext() })
    await t.id('stage-2d').waitFor({ timeout: 10000 })
    t.equal(await t.state(), before, 'the same state after the context is lost')
    t.equal(await t.attr('renderer-notice', 'data-reason'), 'context-lost', 'a quiet notice says why')
    t.problems.splice(0, t.problems.length, ...t.problems.filter((p) => !/context lost/i.test(p)))
    await t.done()
  },

  async keyboard() {
    const t = await open('keyboard', DESKTOP)
    await t.go('?game=2008-summer')
    const lever = () => t.attr('switch-lever', 'data-state')
    const press = async (k) => { await t.page.keyboard.press(k); await t.page.waitForTimeout(120) }
    await press('ArrowLeft'); t.equal(await lever(), 'away', 'Left is GUEST')
    await press('ArrowRight'); t.equal(await lever(), 'home', 'Right is HOST')
    await press('Space'); t.equal(await lever(), 'away', 'Space flips')
    for (const [k, mode] of [['2', 'podium'], ['3', 'wall'], ['4', 'judge'], ['1', 'switch'], ['l', 'luck']]) { await press(k); t.equal((await t.state()).mode, mode, `${k} opens ${mode}`) }
    // The Judge averages have no lever, so its keys must not flip one the visitor cannot see.
    await t.go('?mode=judge&renderer=2d')
    t.equal(await t.id('switch-lever').count(), 0, 'the Judge averages have no lever')
    for (const k of ['ArrowLeft', 'Space']) {
      await press(k)
      t.equal([(await t.state()).switchPos, new URL(t.page.url()).searchParams.get('pos')], ['home', null], `${k} does nothing without a lever`)
    }
    await t.go('?mode=judge&game=2008-summer&renderer=2d')
    await press('ArrowLeft'); t.equal(await lever(), 'away', 'Left still works on a Judge view with a lever')
    await t.go('?mode=luck')
    await t.id('details-toggle').click()
    await t.id('details-drawer').waitFor()
    await press('Escape')
    t.equal((await t.state()).detailsOpen, false, 'Escape closes the drawer')
    await t.go('?')
    const seen = new Set()
    for (let i = 0; i < 40; i++) { await t.page.keyboard.press('Tab'); const x = await t.page.evaluate(() => document.activeElement?.getAttribute('data-testid')); if (x) seen.add(x) }
    for (const want of ['mode-wall', 'switch-lever', 'details-toggle', 'metric-silver', 'filter-season-winter', 'mode-luck']) t.check(seen.has(want), `Tab reaches ${want}`)
    await t.page.emulateMedia({ reducedMotion: 'reduce' }); 
    const live = await t.page.waitForSelector('[data-testid=stage][data-reduced-motion=true]', { timeout: 5000 }).then(() => true, () => false)
    t.check(live, 'reduced motion is picked up live')
    await t.id('switch-lever').click(); await t.page.waitForTimeout(250)
    t.equal((await t.medals()).awake, 0, 'and medals are placed, not dropped')
    await t.done()
  },

  /** A held key auto-repeats. One press is one flip, with or without focus on the lever. */
  async hold() {
    const t = await open('hold', REDUCED)
    const lever = () => t.attr('switch-lever', 'data-state')
    // An even number of key downs, so flipping on every repeat would end where it began.
    const hold = async (k) => { for (let i = 0; i < 4; i++) await t.page.keyboard.down(k); await t.page.keyboard.up(k); await t.page.waitForTimeout(120) }
    await t.go('?game=2008-summer&renderer=2d')
    await hold('Space'); t.equal(await lever(), 'away', 'holding Space flips once')
    await t.go('?game=2008-summer&renderer=2d')
    await t.id('switch-lever').focus()
    await hold('Enter'); t.equal(await lever(), 'away', 'holding Enter on the lever flips once')
    await t.go('?game=2008-summer&renderer=2d')
    await t.id('switch-lever').focus()
    await hold('Space'); t.equal(await lever(), 'away', 'holding Space on the lever flips once')
    await t.go('?mode=podium&game=2008-summer&renderer=2d')
    await hold('ArrowRight'); t.equal((await t.state()).gameId, '2016-summer', 'holding an arrow still runs through the Games')
    await t.done()
  },

  /** A mouse drag ends in a click, a touch drag does not. Neither may cost the visitor their next press. */
  async lever() {
    const state = (t) => t.attr('switch-lever', 'data-state')
    const middle = async (t) => { const b = await t.id('switch-lever').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }

    const phone = await open('lever phone', { ...PHONE, reducedMotion: 'reduce' })
    await phone.go('?game=2008-summer&renderer=2d')
    const cdp = await phone.page.context().newCDPSession(phone.page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const swipe = async (dx) => {
      const { x, y } = await middle(phone)
      await touch('touchStart', [{ x: x - dx / 2, y }])
      for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: x - dx / 2 + (dx * i) / 6, y }])
      await touch('touchEnd', [])
      await phone.page.waitForTimeout(400)
    }
    await swipe(-80); phone.equal(await state(phone), 'away', 'a swipe left is GUEST')
    await phone.id('switch-lever').tap(); phone.equal(await state(phone), 'home', 'the first tap after a swipe flips')
    await swipe(-80); phone.equal(await state(phone), 'away', 'a second swipe works')
    await phone.id('switch-lever').press('Enter'); phone.equal(await state(phone), 'home', 'the first key press after a swipe flips')
    await phone.done()

    const desk = await open('lever desktop', REDUCED)
    await desk.go('?game=2008-summer&renderer=2d')
    const { x, y } = await middle(desk)
    await desk.page.mouse.move(x + 35, y)
    await desk.page.mouse.down()
    await desk.page.mouse.move(x - 35, y, { steps: 6 })
    await desk.page.mouse.up()
    desk.equal(await state(desk), 'away', 'the click that ends a mouse drag does not flip it back')
    await desk.id('switch-lever').click(); desk.equal(await state(desk), 'home', 'and the next click flips')
    await desk.done()
  },

  /** The list is long: it must open at the current choice and say which one that is, not only colour it. */
  async picker() {
    for (const [device, options] of [['desktop', REDUCED], ['phone', { ...PHONE, reducedMotion: 'reduce' }]]) {
      const t = await open(`picker ${device}`, options)
      const pressed = () => t.page.locator('[role=dialog] [aria-pressed=true]').evaluateAll((all) => all.map((e) => e.dataset.testid))
      const focused = () => t.page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
      for (const [query, want] of [['?game=1896-summer', '1896-summer'], ['?mode=podium&game=1936-winter', '1936-winter'], ['?game=usa', 'usa'], ['?', 'all']]) {
        await t.go(`${query}${query.length > 1 ? '&' : ''}renderer=2d`)
        await t.id('game-picker').press('Enter')
        await t.page.getByRole('dialog').waitFor()
        await t.page.waitForTimeout(100)
        const name = `game-option-${want}`
        t.equal(await pressed(), [name], `${want}: only the current choice is announced as chosen`)
        t.equal(await focused(), name, `${want}: the list opens on the current choice`)
        const seen = await t.id(name).evaluate((e) => { const a = e.getBoundingClientRect(); const b = e.closest('[role=dialog]').getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom })
        t.check(seen, `${want}: the current choice is scrolled into view`)
        await t.page.keyboard.press('Escape')
        await t.page.getByRole('dialog').waitFor({ state: 'detached' })
        t.equal(await focused(), 'game-picker', `${want}: Escape returns to the picker`)
      }
      await t.done()
    }
  },

  async axe() {
    for (const [device, options] of [['desktop', REDUCED], ['phone', { ...PHONE, reducedMotion: 'reduce' }]]) {
      const t = await open(`axe ${device}`, options)
      for (const mode of MODES) {
        await t.go(`?mode=${mode}&renderer=2d`)
        await t.page.evaluate(axe.source)
        await t.page.waitForTimeout(400)
        const bad = await t.page.evaluate(async () => (await window.axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`))
        t.equal(bad, [], `${mode}: axe finds nothing serious`)
      }
      await t.done()
    }
  },
}

const wanted = process.argv.slice(2)
const queue = Object.entries(PARTS).filter(([name]) => !wanted.length || wanted.includes(name))
const workers = Number(process.env.SMOKE_WORKERS) || Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2) + 1))
await Promise.all(Array.from({ length: workers }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, run] = next
    const start = performance.now()
    try { await run() } catch (e) { failures.push(`${name}: ${e.message}`); console.log(`  ✗ ${name}: ${String(e.message).slice(0, 400)}`) }
    console.log(`${name} done in ${((performance.now() - start) / 1000).toFixed(1)} s`)
  }
}))
server.close()
console.log(failures.length ? `\nFAIL: ${failures.length} failed, ${passed} passed` : `\nPASS: ${passed} checks`)
process.exit(failures.length ? 1 : 0)
