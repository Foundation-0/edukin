// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
//
// Walking has to look smooth on every screen. Physics moves in 60 whole steps a second and a screen may draw 30, 75 or
// 144 pictures in that second, so most pictures fall between two steps. This check drives the drawing by hand with
// exact frame times (so a busy machine changes nothing) and looks at where the pictures were drawn:
//   1. at every frame rate a walking hero is drawn along an even line: no picture stands still and none jumps;
//   2. the hero does not shiver in the view: on the screen it only slides one way while the view catches up, then stays;
//   3. the companion walks as evenly, and about 32 units behind;
//   4. a page that was away or a card that opened in mid stride leaves nobody sliding on;
//   5. a filmed moment that begins in mid stride starts from the view as it is.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { halfH, halfW, river, riverWidth, water } from '../src/land.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'

const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await page.addInitScript(() => {
    Math.random = () => 0.42
    // Once `hand` is on, pictures are drawn only when the check says so, at the times it says.
    const real = window.requestAnimationFrame.bind(window)
    let queue = [],
      now = 0
    window.hand = {
      on: false,
      frames(n, ms, each) {
        for (let i = 0; i < n; i++) {
          now += ms
          const due = queue
          queue = []
          for (const f of due) f(now)
          each?.(i)
        }
      },
    }
    window.requestAnimationFrame = (f) => {
      if (window.hand.on) return queue.push(f)
      return real((ms) => {
        now = Math.max(now, ms)
        if (window.hand.on) queue.push(f)
        else f(ms)
      })
    }
  })
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  await page.waitForFunction(() => window.edumonDev?.physics?.state().tick > 30, null, { timeout: 10000 })

  // A clear run of 300 units to the west: dry, walkable, away from the river.
  const from = await page.evaluate(() => window.edumonDev.physics.state().hero)
  let start
  for (let r = 40; r <= 1400 && !start; r += 24)
    for (let k = 0; k < 16 && !start; k++) {
      const a = (k / 16) * Math.PI * 2,
        p = { x: Math.round(from.x + Math.cos(a) * r), y: Math.round(from.y + Math.sin(a) * r) }
      if (Math.abs(p.x) > halfW - 620 || Math.abs(p.y) > halfH - 320) continue
      const line = []
      for (let d = -40; d <= 300; d += 5) for (const dy of [-6, 0, 6]) line.push({ x: p.x - d, y: p.y + dy })
      if (line.some((q) => water(q.x, q.y) || Math.abs(q.x - river(q.y)) < riverWidth(q.y) + 20)) continue
      if (await page.evaluate((l) => l.every((q) => window.edumonWorld.paths.walkable(q.x, q.y)), line)) start = p
    }
  assert.ok(start, 'there is a long clear run in the meadow')
  await page.evaluate(() => {
    window.hand.on = true
    window.edumonDev.physics.feelSlope = window.edumonDev.physics.feelWind = false
  })
  await page.waitForTimeout(120)

  /** The most a list strays from its own straight line, and its slope. */
  const line = (list) => {
    const n = list.length,
      mx = (n - 1) / 2,
      my = list.reduce((a, b) => a + b, 0) / n
    let a = 0,
      b = 0
    list.forEach((y, x) => ((a += (x - mx) * (y - my)), (b += (x - mx) ** 2)))
    const slope = a / b
    return { slope, off: Math.max(...list.map((y, x) => Math.abs(y - (my + slope * (x - mx))))) }
  }
  const turns = (list) => {
    let n = 0,
      way = 0
    for (let i = 1; i < list.length; i++) {
      const s = Math.sign(list[i] - list[i - 1])
      if (s && way && s !== way) n++
      if (s) way = s
    }
    return n
  }

  /** Stands the hero at the start of the run for a second. */
  const put = (hz) =>
    page.evaluate(
      ({ hz, start }) => {
        Object.assign(window.edumonDev.g.position, start)
        window.hand.frames(hz, 1000 / hz)
      },
      { hz, start },
    )
  for (const hz of [30, 60, 75, 90, 120, 144]) {
    await put(hz)
    await page.keyboard.down('ArrowLeft')
    const seen = await page.evaluate(
      ({ hz }) => {
        const d = window.edumonDev
        const out = []
        window.hand.frames(Math.round(hz * 2.6), 1000 / hz, () => {
          const s = d.physics.state()
          out.push({ hero: s.drawn.hero, pal: s.drawn.partner, cam: s.cam, vx: s.hero.vx, grip: s.hero.grip })
        })
        return out
      },
      { hz },
    )
    await page.keyboard.up('ArrowLeft')
    assert.ok(Math.abs(seen.at(-1).vx + 104) < 1, `${hz} Hz: the hero is at a full walk (${seen.at(-1).vx})`)
    const walk = seen.slice(Math.round(hz * 1.3)),
      hero = line(walk.map((s) => s.hero.x)),
      cam = line(walk.map((s) => s.cam.x)),
      pal = line(walk.map((s) => s.pal.x))
    assert.ok(Math.abs(hero.slope + 104 / hz) < 0.03, `${hz} Hz: ${hero.slope} units a picture`)
    // Whole pixels stray up to a half from a true line, and a figure pinned to the view up to three quarters more.
    for (const [who, l] of Object.entries({ hero, view: cam, companion: pal }))
      assert.ok(l.off < (who === 'companion' ? 1.35 : 0.8), `${hz} Hz: the ${who} is drawn along an even line (it strays ${l.off.toFixed(2)} units)`)
    const onScreen = seen.map((s) => s.hero.x - s.cam.x)
    // Setting off it slides one way and may settle back once. It never shivers.
    assert.ok(turns(onScreen) <= 2, `${hz} Hz: the hero turned ${turns(onScreen)} times on the screen`)
    const steady = new Set(walk.map((s) => s.hero.x - s.cam.x))
    assert.ok(steady.size <= 2, `${hz} Hz: at a steady walk the hero stays put on the screen: ${[...steady]}`)
    const gap = walk.at(-1).pal.x - walk.at(-1).hero.x
    assert.ok(gap > 26 && gap < 40, `${hz} Hz: the companion is about 32 behind (${gap})`)
    console.log(
      `ok ${hz} Hz: hero strays ${hero.off.toFixed(2)}, view ${cam.off.toFixed(2)}, companion ${pal.off.toFixed(2)}, gap ${gap}, on screen ${turns(onScreen)} turns`,
    )
  }

  // ---- put away in mid stride ----
  await put(60)
  await page.keyboard.down('ArrowLeft')
  const away = await page.evaluate(() => {
    const d = window.edumonDev
    window.hand.frames(60, 1000 / 60)
    const before = d.physics.state().hero
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    window.dispatchEvent(new Event('blur'))
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
    window.hand.frames(1, 5000)
    window.hand.frames(60, 1000 / 60)
    return { before, after: d.physics.state().hero }
  })
  await page.keyboard.up('ArrowLeft')
  assert.ok(away.before.vx < -90, 'the hero was walking when the page went away')
  assert.ok(Math.abs(away.after.x - away.before.x) < 0.01, `it stands where it was (${away.after.x - away.before.x})`)
  console.log('ok: a page put away in mid stride comes back to a hero that stands still')

  // ---- a card opened in mid stride ----
  await put(60)
  await page.keyboard.down('ArrowLeft')
  await page.evaluate(() => window.hand.frames(60, 1000 / 60))
  await page.keyboard.press('m')
  await page.waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 5000 })
  const open = await page.evaluate(() => {
    window.hand.frames(90, 1000 / 60)
    return window.edumonDev.physics.state()
  })
  await page.keyboard.up('ArrowLeft')
  assert.equal(open.hero.vx, 0, 'the hero stands while the card is open')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('#overlay').hidden, null, { timeout: 5000 })
  const shut = await page.evaluate(() => {
    window.hand.frames(60, 1000 / 60)
    return window.edumonDev.physics.state()
  })
  assert.ok(Math.abs(shut.hero.x - open.hero.x) < 0.01, `nobody slides on when it is closed (${shut.hero.x - open.hero.x})`)
  assert.ok(Math.abs(shut.cam.x - open.cam.x) <= 1, `and the view had come to rest behind the card (${shut.cam.x - open.cam.x})`)
  console.log('ok: a card opened in mid stride leaves nobody sliding on')

  // ---- a filmed moment that begins in mid stride ----
  await put(60)
  await page.keyboard.down('ArrowLeft')
  const film = await page.evaluate(() => {
    const d = window.edumonDev,
      cams = []
    const look = () => cams.push(d.physics.state().cam)
    if (!d.g.team.some((m) => m.id === 'pip')) d.g.team.push({ id: 'pip', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 })
    window.hand.frames(70, 1000 / 60)
    look()
    const began = window.edumonWorld.startCeremony('pip', true)
    window.hand.frames(50, 1000 / 60, look)
    return { began, cams }
  })
  await page.keyboard.up('ArrowLeft')
  assert.ok(film.began, 'the ceremony began')
  const jump = Math.max(...film.cams.slice(1).map((c, i) => Math.hypot(c.x - film.cams[i].x, c.y - film.cams[i].y)))
  assert.ok(jump <= 5, `the view does not jump when a filmed moment begins (${jump.toFixed(1)} units in a picture)`)
  console.log(`ok: a filmed moment begins from the view as it is (at most ${jump.toFixed(1)} units in a picture)`)

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`motion ${mobile ? 'mobile' : 'desktop'} ok`)
} finally {
  await browser.close()
}
