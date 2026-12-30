// A phone of today (384 x 824, scale 2) and a finger on it, for the older page (node make.mjs valley).
//   const f = await phone({ how: 'rest eve desk alone', at: [scene, x, y], kept: {memory}, ms: 58000 })
//   f.tap([x, y])  f.hold([x, y], ms)  f.slide([x0, y0], [x1, y1], ms)  in places of the world; the same with 'view' as the last word: in the round close view
//   f.until('code', ms)  f.run('code')  f.wait(ms)  f.shot(name)  f.end()
// With 'fast' in `how` the clock of the page is moved by hand, three steps of the world for each picture: the same touches, the same world, and nobody waits for a busy machine.
import { pw, here } from './build.mjs'
/** Runs in the page before anything else: time goes only when __go or __until lets it. */
const CLOCK = () => {
  const real = performance.now.bind(performance), later = window.setTimeout.bind(window), ch = new MessageChannel(), rest = []; let v = real(), t0 = v, frames = [], timers = [], id = 1e6
  ch.port1.onmessage = () => rest.shift()?.(); const breathe = () => new Promise((r) => { rest.push(r); ch.port2.postMessage(0) })
  performance.now = () => v + Math.min(45, real() - t0); window.requestAnimationFrame = (f) => { frames.push([++id, f]); return id }; window.cancelAnimationFrame = (i) => { frames = frames.filter((q) => q[0] !== i) }
  window.setTimeout = (f, ms = 0, ...a) => { timers.push([++id, v + ms, f, a]); return id }; window.clearTimeout = (i) => { timers = timers.filter((q) => q[0] !== i) }
  const step = async (ms) => { v += ms; t0 = real(); const due = timers.filter((q) => q[1] <= v).sort((a, b) => a[1] - b[1]); for (const q of due) if (timers.includes(q)) { timers = timers.filter((o) => o !== q); q[2](...q[3]) } const F = frames; frames = []; for (const [, f] of F) f(v); await breathe(); await breathe(); window.__each?.() }
  window.__go = async (ms) => { for (let l = ms; l > 0.01; l -= 50) await step(Math.min(50, l)) }
  window.__until = async (code, ms) => { const f = (0, eval)('(() => (' + code + '))'); for (let l = ms; ; l -= 50) { if (f()) return true; if (l <= 0) return false; await step(50) } }
  // The big picture is only painted when somebody looks at it (a shot, or a finger); all else is done as ever.
  const get = HTMLCanvasElement.prototype.getContext; window.__see = true; HTMLCanvasElement.prototype.getContext = function (...a) { const g = get.apply(this, a); if (g && this.id === 'view' && !g.own) { g.own = 1; for (const k of ['drawImage', 'fill', 'stroke', 'fillRect']) { const f = g[k].bind(g); g[k] = (...b) => { if (window.__see) f(...b) } } } return g }
  // Until the first picture stands it goes by itself.
  const start = async () => { while (!window.walk?.stat().shown && !(window.__stay && document.querySelector('#title.ready'))) { await step(16.67); await new Promise((r) => later(r, 10)) } window.__see = false }; later(start, 0)
}
/** Opens the first page of a page somebody else has made, by a touch or a click on Play. A page without one is left alone. */
export const open = async (p) => { await p.waitForFunction(() => window.walk?.stat().shown || document.querySelector('#title.ready'), null, { timeout: 60000 }); if (await p.evaluate(() => !window.walk.stat().shown)) { await p.waitForTimeout(700); await p.locator('#t-play').click({ force: true }) } }
export const phone = async ({ how = '', at, kept, ms = 58000, slow = 1, width = 384, height = 824 } = {}) => {
  const t0 = Date.now(), b = await pw().launch(), kill = setTimeout(() => { console.log('too long'); b.close() }, ms), desk = how.includes('desk'), fast = how.includes('fast'), eve = how.includes('eve') ? 1 : 0, errors = [], asked = []
  const c = await b.newContext({ ...(desk ? { viewport: { width: 1440, height: 900 } } : { viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), reducedMotion: how.includes('rest') ? 'reduce' : 'no-preference' }), p = await c.newPage()
  p.on('pageerror', (e) => { errors.push(e.message); if (errors.length < 4) console.log('error', e.stack.slice(0, 900)) }); p.on('console', (m) => !/Canvas2D/.test(m.text()) && console.log(m.text())); p.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) asked.push(r.url()) })
  if (fast) await c.addInitScript(CLOCK)
  await c.addInitScript(([k, h]) => { if (window !== top || sessionStorage.getItem('once') || performance.getEntriesByType('navigation')[0]?.type === 'reload') return; sessionStorage.setItem('once', '1'); if (k) localStorage.setItem('valley', JSON.stringify(k)); if (h) sessionStorage.setItem('here', JSON.stringify(h)) }, [kept ?? null, at ? [...at.slice(0, 3), at[3] ?? eve] : eve ? [0, 411, 741, 1] : null])
  await p.goto('file://' + here + 'valley.html' + (how.includes('alone') ? '?alone' : ''))
  const s = await c.newCDPSession(p); if (slow > 1) await s.send('Emulation.setCPUThrottlingRate', { rate: slow })
  /** The first page: as soon as the valley stands behind the name, a finger touches Play. `how` has 'title' in it: the page is left as it is. */
  const door = async () => { for (let i = 0; i < 450; i++) { const q = await p.evaluate(() => { if (window.walk?.stat().shown) return 1; const t = document.querySelector('#title.ready'); if (!t) return 0; const r = document.querySelector('#t-play').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }).catch(() => 0); if (q === 1) return; if (q) { if (!desk) { await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q[0], y: q[1] }] }); await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } else await p.mouse.click(...q); await p.waitForTimeout(120) } else await p.waitForTimeout(100) } }
  if (how.includes('title')) return { p, c, s, errors, end: async () => { clearTimeout(kill); await b.close(); return ((Date.now() - t0) / 1000).toFixed(1) + ' s' } }
  const there = async () => { await door(); if (fast) for (let i = 0; i < 400 && !(await p.evaluate(() => !!window.walk?.stat().shown).catch(() => 0)); i++) await p.waitForTimeout(100); else await p.waitForFunction(() => window.walk?.stat().shown, null, { timeout: 45000 }); await p.evaluate(() => walk.hold(1e6)) }; await there(); const shown = Date.now() - t0
  /** So long, in the time of the page. */
  const wait = async (n) => { if (!fast) return p.waitForTimeout(n); await p.evaluate((n) => __go(n), n) }
  const css = ([x, y], view) => p.evaluate(([x, y, v]) => (v === 'screen' ? [x, y] : walk.at(...(v ? walk.closeup.at(x, y) : [x, y]))), [x, y, view]), touch = (type, q) => s.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] })
  const f = {
    p, c, s, errors, asked, shown, touch, css, wait, run: (code) => p.evaluate(code),
    tap: async (q, view) => { await touch('touchStart', await css(q, view)); await wait(70); await touch('touchEnd') },
    /** The page is closed and opened again. */
    again: async () => { await p.reload(); await there() },
    /** One of the buttons before the picture, when it has come up. */
    press: async (id) => { await f.until(`document.querySelector('${id}').matches('.on, .on *')`, 5000); await p.waitForTimeout(380); await f.tap(await f.run(`(() => { const r = document.querySelector('${id}').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`), 'screen') },
    hold: async (q, n, view) => { await touch('touchStart', await css(q, view)); await wait(n); await touch('touchEnd') },
    slide: async (a, z, n, view, keep) => { const N = Math.ceil(n / 30); await touch('touchStart', await css(a, view)); for (let i = 1; i <= N; i++) { await wait(24); await touch('touchMove', await css([a[0] + ((z[0] - a[0]) * i) / N, a[1] + ((z[1] - a[1]) * i) / N], view)) } if (!keep) await touch('touchEnd') },
    until: async (code, n = 15000) => { try { if (fast) { if (!(await p.evaluate(([c, n]) => __until(c, n), [code, n]))) throw 0 } else await p.waitForFunction(code, null, { timeout: n, polling: 100 }); return true } catch { console.log('NEVER: ' + code, JSON.stringify(await f.state().catch(() => 0))); errors.push('never ' + code); return false } },
    shot: async (name) => { if (fast) { await p.evaluate(() => { __see = true }); await wait(50); await p.waitForTimeout(60); await wait(50) } await p.screenshot({ path: here + 'shots/' + name + '.png' }); if (fast) await p.evaluate(() => { __see = false }) },
    state: () => p.evaluate(() => { const s = walk.stat(), r = (b) => [Math.round(b.x), Math.round(b.y), b.here]; return { scene: s.scene, rung: s.rung, hero: r(walk.hero), pip: r(walk.pip), dew: r(walk.dew), band: document.querySelector('#band.on')?.textContent ?? '', says: document.querySelector('#say.on #told')?.textContent ?? '', prof: [walk.stage.S.mode, walk.stage.S.done, walk.begun()].join(' '), cob: s.scene === 2 ? [walk.cellar.cob.story.phase, walk.cellar.cob.story.beds, Math.round(walk.cellar.cob.cob.x), Math.round(walk.cellar.cob.cob.y)] : walk.along.state, open: walk.cave.state().open } }),
    end: async () => { clearTimeout(kill); await b.close(); if (asked.length) console.log('ASKED OUTSIDE', asked); return ((Date.now() - t0) / 1000).toFixed(1) + ' s' },
  }
  return f
}
