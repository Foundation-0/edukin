// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays at a phone's size.
//
// The picture table (src/engine/table.ts): a plant leaning in the wind is looked up, not drawn afresh.
//   1. The check is fair: the frame drawn the long way before and after the others is the same picture, so
//      nothing else moved meanwhile.
//   2. Drawn from the table it is the same picture, pixel for pixel: in a breeze, in a storm and at night,
//      standing in several places, the first time (each picture is painted then) and the second (looked up).
//   3. The check can fail: with one looked-up picture stamped one pixel to the side, the frame differs.
//   4. The table spends far fewer image calls: a frame from the table stays under a stated number of them, and
//      under half of what the long way takes in the same frame.
//   5. A plant the player is standing behind is drawn see-through, and the frame is still the same both ways.
//   6. The table stays inside its room.
//
// Math.random is pinned so the weather is the same each run. While a frame is compared the game's clock is held
// and the stir (which follows the page's clock) is stilled, so every drawing is of the same instant. Counts are of calls, not of time: they do not depend on the
// machine.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
/** Hours in the valley the pinned Math.random makes: a breezy sunny morning, a thunderstorm, a moonlit night. */
const HOURS = { breeze: 199280, storm: 205280, night: 194300 }
/** Where to stand, as steps from where a new game begins. */
const PLACES = [
  [0, 0],
  [-160, 40],
  [140, -120],
]
/**
 * The most image calls a frame from the table may make in the breeze, from where a new game begins. It makes 227
 * (176 at a phone's size); the long way makes about 880 (680).
 */
const CALLS = mobile ? 240 : 300

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile })
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on(
    'console',
    (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()),
  )
  await page.addInitScript(() => {
    Math.random = () => 0.42
  })
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  const home = await page.evaluate(() => ({ ...window.edumonDev.g.position }))

  /**
   * One instant drawn five times: the long way, from the table twice, from the table with one picture out of
   * place, and the long way again. Gives a number standing for each picture, and how many image calls each way made.
   */
  const compare = (t) =>
    page.evaluate((t) => {
      const d = window.edumonDev,
        world = window.edumonWorld
      const canvas = document.querySelector('#world'),
        ctx = canvas.getContext('2d')
      const P = CanvasRenderingContext2D.prototype,
        real = P.drawImage
      const long = new Set()
      let table = false,
        calls = 0,
        leaning = 0,
        nudge = -1,
        seeThrough = 0,
        largest = { at: -1, area: 0 }
      P.drawImage = function (...a) {
        if (this === ctx) calls++
        // A strip of a picture drawn part see-through: a plant the player is standing behind, leaning.
        if (this === ctx && a.length === 9 && this.globalAlpha < 1) seeThrough++
        // A looked-up picture is a sheet stamped whole on the world that the long way never stamps.
        if (this === ctx && a.length === 3 && !table) long.add(a[0])
        else if (this === ctx && a.length === 3 && !long.has(a[0])) {
          leaning++
          // How much of it lands on the canvas: the one showing most is the one to put out of place.
          const m = this.getTransform(),
            x = a[1] + m.e,
            y = a[2] + m.f
          const area =
            Math.max(0, Math.min(canvas.width, x + a[0].width) - Math.max(0, x)) *
            Math.max(0, Math.min(canvas.height, y + a[0].height) - Math.max(0, y))
          // Its foot, in the valley's own measure: the middle of its lower edge.
          if (area > largest.area)
            largest = { at: leaning, area, foot: { x: a[1] + a[0].width / 2, y: a[2] + a[0].height } }
          if (leaning === nudge) return real.call(this, a[0], a[1] + 1, a[2])
        }
        return real.apply(this, a)
      }
      // The picture as one number (FNV-1a over every byte).
      const drawn = () => {
        d.g.living.t = t
        calls = leaning = seeThrough = 0
        largest = { at: -1, area: 0 }
        world.draw()
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        let h = 0x811c9dc5
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 0x01000193)
        return { hash: h >>> 0, calls, leaning, seeThrough, foot: largest.foot }
      }
      try {
        // What moves on the music's notes moves with the page's own clock, which cannot be held. It is stilled
        // while the frames are compared; the plants go on leaning, which is the wind's doing.
        d.stir.exaggerate(0)
        d.engine.kept().clear()
        d.engine.useTable(false)
        // Shadows are finished a few at a time over the frames after arriving, and shown all at once when done:
        // the picture can hold still and then change. So it must hold for sixty frames before it counts as settled.
        for (let i = 0, last = -1, held = 0; i < 900 && held < 60; i++) {
          const now = drawn().hash
          held = now === last ? held + 1 : 0
          last = now
        }
        const before = drawn()
        d.engine.useTable((table = true))
        const first = drawn(),
          second = drawn()
        nudge = largest.at
        const off = drawn()
        nudge = -1
        // The long way once more, last of all: had anything else moved meanwhile, this would show it.
        d.engine.useTable((table = false))
        const again = drawn()
        return {
          long: before,
          again,
          first,
          second,
          off,
          tally: d.engine.kept().tally(),
          pixels: canvas.width * canvas.height,
        }
      } finally {
        P.drawImage = real
        d.engine.useTable(true)
        d.stir.exaggerate(1)
      }
    }, t)

  let frames = 0,
    stamped = 0
  for (const [hour, t] of Object.entries(HOURS))
    for (const [dx, dy] of PLACES) {
      // Stand there at that hour, and let the valley settle into it: the wind picks up and the plants lean.
      await page.evaluate(
        ({ t, x, y }) => {
          const g = window.edumonDev.g
          g.living.t = t
          g.position.x = x
          g.position.y = y
        },
        { t, x: home.x + dx, y: home.y + dy },
      )
      await page.waitForTimeout(1500)
      const r = await compare(t)
      const where = `${hour} at ${dx},${dy}`
      assert.equal(r.long.hash, r.again.hash, `${where}: the long way, before and after, is one picture`)
      assert.equal(r.first.hash, r.long.hash, `${where}: painted into the table, the same picture`)
      assert.equal(r.second.hash, r.long.hash, `${where}: looked up from the table, the same picture`)
      if (r.second.leaning) assert.notEqual(r.off.hash, r.long.hash, `${where}: a picture out of place shows`)
      assert.ok(r.second.calls <= r.long.calls, `${where}: the table never costs calls`)
      if (hour === 'breeze' && !dx && !dy) {
        assert.ok(r.second.leaning >= 20, `plants lean in the breeze: ${r.second.leaning}`)
        assert.ok(
          r.second.calls <= CALLS,
          `a frame from the table makes ${r.second.calls} image calls, at most ${CALLS}`,
        )
        assert.ok(
          r.second.calls * 2 < r.long.calls,
          `under half the long way's ${r.long.calls}: ${r.second.calls}`,
        )
        console.log(
          `  breeze: ${r.long.calls} image calls the long way, ${r.second.calls} from the table (${r.second.leaning} plants leaning)`,
        )
      }
      frames++
      stamped += r.second.leaning
    }
  // A plant the player stands behind is drawn see-through, and that is the one case kept out of the table (the
  // browser blends a whole picture and a strip of one a colour level apart). Stand behind the most visible
  // leaning plant, and the frame must still be the same both ways.
  const stand = (t, x, y) =>
    page.evaluate(
      ({ t, x, y }) => {
        const g = window.edumonDev.g
        g.living.t = t
        g.position.x = x
        g.position.y = y
      },
      { t, x, y },
    )
  let behind
  for (let tries = 0; tries < 8 && !behind?.second.seeThrough; tries++) {
    await stand(HOURS.breeze, home.x + PLACES[tries % 3][0], home.y + PLACES[tries % 3][1])
    await page.waitForTimeout(900)
    const { second } = await compare(HOURS.breeze)
    if (!second.foot) continue
    await stand(HOURS.breeze, second.foot.x, second.foot.y - 6)
    await page.waitForTimeout(700)
    behind = await compare(HOURS.breeze)
    assert.equal(
      behind.long.hash,
      behind.again.hash,
      'behind a plant: the long way, before and after, is one picture',
    )
    assert.equal(
      behind.first.hash,
      behind.long.hash,
      'behind a plant: painted into the table, the same picture',
    )
    assert.equal(
      behind.second.hash,
      behind.long.hash,
      'behind a plant: looked up from the table, the same picture',
    )
    frames++
  }
  assert.ok(behind?.second.seeThrough > 0, 'a leaning plant was drawn see-through, with the player behind it')

  const tally = await page.evaluate(() => window.edumonDev.engine.kept().tally())
  const room = 1_500_000
  assert.ok(tally.pixels <= room, `the table holds ${tally.pixels} pixels, within its ${room}`)
  assert.ok(stamped > 60, `leaning plants were compared: ${stamped}`)
  assert.deepEqual(errors, [])
  console.log(
    `engine ok (${mobile ? 'phone' : 'desktop'}): ${frames} frames the same pixel for pixel, ${stamped} leaning plants among them; ` +
      `the table holds ${tally.kept} pictures in ${tally.pixels} pixels`,
  )
} finally {
  await browser.close()
}
