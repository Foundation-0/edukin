// Run against the Vite dev server (the default) or set BASE_URL to its afield/ page. MOBILE=1 plays with touch.
//
// Afield (docs/afield.md), the way a player meets it:
//   1. the landing page offers both versions, and its second card opens this one;
//   2. the valley is drawn, and the hero walks when asked (keys, or a thumb on the left of the screen);
//   3. a hug at the spring's stones warms Cindrift and cools the stones, and Cindrift asks why;
//   4. the talk: a wrong answer is tried and set aside, not marked wrong; the right ones lead to the kin telling
//      it back and gaining a knack;
//   5. the cold kin by the river joins once it has been hugged warm; it fills at the river and pours on the warm
//      stones, which steam and then dry themselves cooler;
//   6. over the spring the kite is carried up;
//   7. the close look opens and says what the bits are doing;
//   8. nothing sounds before the first touch, the music plays after it, and Sound off stops it;
//   9. what has been found is still there after the page is loaded again.
// Along the way: a kin faces what it is doing, a tap on a kin answers, no button moves when another appears, a press
// with nothing to do is answered, the thumb's stick is drawn and towed, and after a talk a kin is curious about
// something else.
//
// The page is driven two ways. Real key presses and touches prove the hands work. Everything that has to take a
// known time is stepped through the page's own clock (the dev build's `afieldDev`), so a slow machine cannot
// change the result.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/afield/').replace(/[?#].*$/, '')
const mobile = process.env.MOBILE === '1'
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile })
  const errors = []
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on(
    'console',
    (m) =>
      m.type() === 'error' && !/403|favicon|GPU stall/.test(m.text()) && errors.push('console: ' + m.text()),
  )
  // What the page plays is counted, not assumed: every audio context made and every note started.
  await page.addInitScript(() => {
    const heard = (window.__heard = { made: 0, started: 0 })
    const Real = window.AudioContext
    window.AudioContext = class extends Real {
      constructor(...a) {
        super(...a)
        heard.made++
      }
    }
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...a) {
      heard.started++
      return start.apply(this, a)
    }
  })
  const heard = () => page.evaluate(() => ({ ...window.__heard }))
  const cdp = await context.newCDPSession(page)
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const ready = async () => {
    await page.waitForFunction(() => window.afieldDev, null, { timeout: 90000 })
    // The veil over the first frame fades and is taken away.
    await page.waitForFunction(() => !document.querySelector('.veil:not(.gone)'))
  }
  const ev = (fn, arg) => page.evaluate(fn, arg)
  /** Runs the game's own clock for `seconds` with these keys held. */
  const run = (seconds, keys = []) =>
    ev(
      ([seconds, keys]) => {
        const d = window.afieldDev
        for (const k of keys) d.keys.add(k)
        for (let t = 0; t < seconds - 1e-9; t += 1 / 30) d.step(1 / 30)
        for (const k of keys) d.keys.delete(k)
      },
      [seconds, keys],
    )
  /** Stands the hero at (x, z) facing (toX, toZ), the camera behind, the kin that walk with them at their heels. */
  const face = (x, z, toX, toZ) =>
    ev(
      ([x, z, toX, toZ]) => {
        const d = window.afieldDev,
          a = Math.atan2(toX - x, -(toZ - z))
        Object.assign(d.hero, { x, z, heading: a })
        d.cam.yaw = a
        for (const k of d.game.kin)
          if (k.joined) Object.assign(k, { x: x - Math.sin(a) * 20, z: z + Math.cos(a) * 20 })
      },
      [x, z, toX, toZ],
    )
  const state = () =>
    ev(() => {
      const d = window.afieldDev,
        [ember, dew] = d.game.kin,
        spring = d.game.rocks.at(-1)
      return {
        hero: { x: d.hero.x, y: d.hero.y, z: d.hero.z, gliding: d.hero.gliding },
        ember: { temp: ember.body.temp, joined: ember.joined },
        dew: { temp: dew.body.temp, joined: dew.joined, cups: dew.cups, x: dew.x, z: dew.z },
        spring: { x: spring.x, z: spring.z, temp: spring.body.temp, wet: spring.body.wet },
        lead: d.game.kin[d.game.lead].id,
        wonders: { ...d.game.wonders },
        knacks: [...d.game.knacks],
        air: d.air().air,
      }
    })

  // ---- 1. The landing page ----
  await page.goto(new URL('../', base).href)
  const cards = page.locator('a.card')
  assert.equal(await cards.count(), 2, 'the landing page should offer two versions')
  assert.match(await cards.nth(0).getAttribute('href'), /valley\/index\.html$/)
  assert.match(await cards.nth(1).getAttribute('href'), /afield\/index\.html$/)
  for (const img of await page.locator('a.card img').all())
    assert.ok(await img.evaluate((i) => i.complete && i.naturalWidth > 0), 'a preview picture did not load')
  await cards.nth(1).click()
  await page.waitForURL(/afield\/index\.html/)
  await ready()

  // ---- 2. A new day: the valley is drawn and the hero walks ----
  await page.goto(base + '?fresh')
  await ready()
  const drawn = await ev(() => {
    const d = window.afieldDev,
      c = document.querySelector('#view'),
      gl = c.getContext('webgl2') || c.getContext('webgl')
    d.step(1 / 60)
    const px = new Uint8Array(c.width * c.height * 4)
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const seen = new Set()
    for (let i = 0; i < px.length; i += 4 * 7) seen.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2])
    return { colours: seen.size, w: c.width, h: c.height }
  })
  assert.ok(drawn.colours > 200, `the valley was not drawn (${drawn.colours} colours)`)
  // Pixel art: the picture is a whole number of screen pixels to each of its own.
  assert.ok(drawn.w <= size.width && drawn.h <= size.height && drawn.w >= size.width / 4)
  const start = await state()
  // The first frame is turned to the spring: it is near the middle of the picture, and the walking tip shows.
  const first = await ev(() => {
    const d = window.afieldDev,
      h = d.spring
    return d.project(h.x, h.y + 10, h.z)
  })
  assert.ok(
    first.w > 0 && Math.abs(first.x) < 0.45 && Math.abs(first.y) < 0.6,
    `the spring is at ${first.x}, ${first.y}`,
  )
  assert.ok(await page.locator('.tip').isVisible(), 'no walking tip at the start')
  // Cindrift looks at the spring it is talking about, whichever side of it that is on the screen.
  await run(1)
  const looks = await ev(() => {
    const d = window.afieldDev,
      k = d.game.kin[0]
    return {
      facing: d.facing('ember'),
      side: Math.sign(d.spot(d.spring.x, d.spring.y, d.spring.z).x - d.spot(k.x, k.y, k.z).x),
    }
  })
  assert.equal(looks.facing, looks.side, 'Cindrift has its back to the spring')
  assert.equal(
    await page.locator('.sound').textContent(),
    'Tap to hear the valley',
    'nothing says how to hear it',
  )
  // Touching "Tap to hear the valley" starts the sound; it must not switch it off.
  await page.evaluate(() => document.querySelector('.sound').click())
  assert.equal(
    await page.locator('.sound').getAttribute('aria-pressed'),
    'true',
    'the tap silenced the valley',
  )
  assert.equal((await heard()).made, 0, 'sound was made before the player touched anything')
  assert.ok(start.ember.joined && !start.dew.joined, 'the day should begin with Cindrift only')
  assert.equal(await page.locator('.chip').count(), 1)
  if (mobile) {
    // A thumb on the left of the screen, pushed up.
    await touch('touchStart', [{ x: 80, y: 600 }])
    await touch('touchMove', [{ x: 80, y: 540 }])
    await page.waitForTimeout(1500)
    // The stick is drawn under the thumb. A thumb that went further than its ring has towed the ring along, so that
    // coming back one ring's width stands the hero still, and a little more turns them round.
    const ring = page.locator('.stick'),
      ringAt = async () => {
        const b = await ring.boundingBox()
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
      }
    assert.ok(await ring.isVisible(), 'no stick is drawn under the thumb')
    assert.ok(!(await ring.getAttribute('class')).includes('hint'))
    await touch('touchMove', [{ x: 80, y: 400 }])
    await page.waitForFunction(() => parseFloat(document.querySelector('.stick').style.top) < 460)
    const towed = await ringAt()
    assert.ok(Math.abs(towed.y - 446) < 3 && Math.abs(towed.x - 80) < 3, JSON.stringify(towed))
    await touch('touchEnd', [])
    await ring.waitFor({ state: 'hidden' })
  } else {
    await page.keyboard.down('w')
    await page.waitForTimeout(1500)
    await page.keyboard.up('w')
  }
  const walked = await state()
  assert.ok(
    Math.hypot(walked.hero.x - start.hero.x, walked.hero.z - start.hero.z) > 8,
    'the hero did not walk when asked',
  )
  // That first touch is what lets the music begin, and it does.
  await page.waitForFunction(() => window.__heard.made >= 1 && window.__heard.started > 0)
  await ev(() => window.afieldDev.pause(true))
  // The tip goes once the hero has walked a little.
  await run(2, ['KeyW'])
  assert.ok(await page.locator('.tip.gone').count(), 'the walking tip stayed after the hero walked')

  // ---- 2b. A first hug on a stone that is no warmer than the air is answered honestly ----
  const plain = await ev(() => {
    const d = window.afieldDev,
      r = d.game.rocks.find((x) => x.id !== 'spring' && !x.body.shaded) ?? d.game.rocks[0]
    r.body.temp = d.air().air
    return { x: r.x, z: r.z }
  })
  await face(plain.x + 26, plain.z + 6, plain.x, plain.z)
  await run(4, ['KeyE'])
  assert.match(await page.locator('.say').textContent(), /Barely warm\. This one is cold too\./)

  // ---- 3. A hug at the spring's stones ----
  const H = start.spring
  await face(H.x + 28, H.z + 14, H.x, H.z)
  // (The hero was set down from another hillside: a moment to land.)
  await run(2.5)
  assert.equal(await page.locator('.prompt').textContent(), 'Spring stones')
  const cold = await state(),
    places = async () => {
      const at = {}
      for (const name of ['big', 'jump', 'look']) at[name] = await page.locator('.pad .' + name).boundingBox()
      return at
    },
    buttons = await places()
  if (mobile) {
    // The big button, held with a thumb.
    const b = await page.locator('.pad .big').boundingBox()
    await touch('touchStart', [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }])
    await ev(() => {
      for (let t = 0; t < 6; t += 1 / 30) window.afieldDev.step(1 / 30)
    })
    await touch('touchEnd', [])
  } else await run(6, ['KeyE'])
  const warm = await state()
  assert.ok(
    warm.ember.temp > cold.ember.temp + 10,
    `Cindrift only went from ${cold.ember.temp} to ${warm.ember.temp}`,
  )
  assert.ok(warm.spring.temp < cold.spring.temp - 1, 'the stones gave warmth and did not cool')
  // Both halves of the exchange are shown: what the stones were and what they are now.
  const both = await page.locator('.prompt').textContent()
  assert.match(both, /^Spring stones \d+° to \d+°$/, both)
  const [from, to] = both.match(/\d+/g).map(Number)
  assert.ok(from > to, 'the stones should show cooling')
  assert.equal(warm.wonders['warmth-moves'], 'open')
  assert.match(await page.locator('.say').textContent(), /Why\?/)
  assert.equal(await page.locator('.chip em').count(), 1, 'the kin with a question is not marked')
  // Talk has come, and nothing under the thumb has moved to make room for it.
  assert.ok(await page.locator('.pad .talk').isVisible())
  assert.deepEqual(await places(), buttons, 'the buttons moved when Talk appeared')
  // In the hug Cindrift faces the stones.
  await run(0.5, ['KeyE'])
  const hugs = await ev(() => {
    const d = window.afieldDev,
      k = d.game.kin[0]
    return {
      facing: d.facing('ember'),
      side: d.spot(d.spring.x, d.spring.y, d.spring.z).x - d.spot(k.x, k.y, k.z).x,
    }
  })
  assert.ok(Math.abs(hugs.side) < 6 || hugs.facing === Math.sign(hugs.side), 'it hugs with its back')

  // ---- 4. The talk ----
  const tell = page.locator('.tell')
  // A finger or the mouse on Cindrift itself, with its "?" over it, opens the talk. (T and the Talk button do too.)
  const kinSpot = (i) =>
    ev((i) => {
      const d = window.afieldDev,
        k = d.game.kin[i]
      d.step(1 / 30)
      return d.spot(k.x, k.y + 12, k.z)
    }, i)
  const tapAt = (s) => (mobile ? page.touchscreen.tap(s.x, s.y) : page.mouse.click(s.x, s.y))
  await tapAt(await kinSpot(0))
  await tell.waitFor()
  await tell.locator('.leave').click()
  await tell.waitFor({ state: 'hidden' })
  if (mobile) await page.locator('.pad .talk').tap()
  else await page.keyboard.press('t')
  await tell.waitFor()
  // The two who are talking stay in sight above the words.
  await run(1.5)
  const seen = await ev(() => {
      const d = window.afieldDev,
        k = d.game.kin[0]
      return [d.spot(k.x, k.y, k.z), d.spot(d.hero.x, d.hero.y, d.hero.z)]
    }),
    words = await tell.boundingBox()
  for (const s of seen)
    assert.ok(s && s.x > 0 && s.x < size.width && s.y < words.y, `hidden by the talk: ${JSON.stringify(s)}`)
  const choices = tell.locator('.choices button')
  assert.equal(await choices.count(), 3)
  // Find an answer that does not fit, by what the kin says back: it is offered another go, and the answer is
  // struck through but stays.
  let wrongs = 0
  for (let guard = 0; guard < 40 && (await tell.isVisible()); guard++) {
    const next = tell.locator('button.next')
    if (await next.count()) {
      const label = await next.textContent()
      assert.ok((await next.boundingBox()).height >= 43.9, `"${label}" is too small to press`)
      if (label === 'Think again') wrongs++
      // In the first talk every reply has a moving picture beside it.
      if (label === 'Think again' || label === 'Go on')
        assert.ok(await tell.locator('.show canvas').isVisible(), 'the reply shows nothing')
      await next.click()
      // (A panel fades for a moment before it is gone.)
      if (label === 'Off we go') await tell.waitFor({ state: 'hidden' })
      if (label === 'Think again') assert.ok((await tell.locator('.choices button.tried').count()) >= 1)
      continue
    }
    // Take the last untried answer first, so that some wrong ones are met on the way.
    await tell.locator('.choices button:not(.tried)').last().click()
  }
  assert.ok(await tell.isHidden(), 'the talk never ended')
  assert.ok(wrongs >= 1, 'no wrong answer was met, so the gentle path was not checked')
  const told = await state()
  assert.equal(told.wonders['warmth-moves'], 'told')
  assert.deepEqual(told.knacks, ['belly-hug'])
  await run(0.3)
  assert.equal(await page.locator('.chip em').count(), 0)
  // Still by the spring, the next thing to wonder about: where its warmth comes from, and what to do at a real one.
  await run(2)
  assert.match(await page.locator('.say').textContent(), /^Cindrift.*deep underground.*ask a grown-up/)
  // Said over by something else, it has not been heard, and comes again once that is gone.
  await ev(() => window.afieldDev.speak('ember', 'Look, over there!', 0.5))
  await run(1)
  await page.locator('.say').waitFor({ state: 'hidden', timeout: 15000 })
  await run(1.5)
  assert.match(await page.locator('.say').textContent(), /deep underground/, 'what is worth knowing about springs was lost')
  // On a slow machine the words go before the valley has counted them as heard. What was heard adds up, so that they
  // come once more and not for ever.
  await run(5)
  await page.locator('.say').waitFor({ state: 'hidden', timeout: 15000 })
  await run(5)
  assert.match(await page.locator('.say').textContent(), /deep underground/)
  // The notebook keeps the kin's own telling, and the knack that came of it.
  const notes = page.locator('.notes')
  assert.ok(await notes.isHidden())
  await page.locator('.book').click()
  assert.equal(await notes.locator('section').count(), 1)
  assert.match(await notes.locator('section').textContent(), /jiggling/)
  assert.match(await notes.locator('.knack').textContent(), /Belly hug/)
  await notes.locator('.leave').click()
  await notes.waitFor({ state: 'hidden' })

  // ---- 4b. What next: a few seconds after the talk Cindrift trots toward something and wonders about it ----
  await face(H.x + 60, H.z + 60, H.x, H.z)
  // One thing at a time: it waits until its last words are gone.
  await page.locator('.say').waitFor({ state: 'hidden', timeout: 15000 })
  // The words stay for seconds on the wall, so each second of the valley is looked at as it passes.
  let next = ''
  for (let i = 0; i < 14 && !next; i++) {
    await run(1)
    next = await ev(() => { const s = document.querySelector('.say'); return s && !s.hidden ? s.textContent : '' })
  }
  assert.doesNotMatch(next, /deep underground/, 'it has said that already')
  assert.match(next, /^Cindrift.*(spring|river|rocks|stone)/, `nothing was said after the talk: ${next}`)
  // Touched with nothing to ask, it hops and calls, and nothing opens.
  await tapAt(await kinSpot(0))
  assert.ok((await ev(() => window.afieldDev.lives.ember.leap)) > 0, 'a touched kin did not answer')
  assert.ok(await tell.isHidden())
  // The big button with nothing in reach is pale, and a press of it is answered.
  await ev(() => {
    const d = window.afieldDev
    d.game.rocks.away = d.game.rocks.splice(0)
  })
  await run(0.3)
  assert.ok((await page.locator('.pad .big').getAttribute('class')).includes('idle'))
  await run(0.2, ['KeyE'])
  assert.match(await page.locator('.say').textContent(), /Nothing here to hug/)
  await ev(() => {
    const d = window.afieldDev
    d.game.rocks.push(...d.game.rocks.away)
  })

  // ---- 5. The cold kin by the river ----
  await face(H.x + 28, H.z + 14, H.x, H.z)
  await run(6, ['KeyE'])
  await face(start.dew.x - 26, start.dew.z + 8, start.dew.x, start.dew.z)
  await run(0.3)
  assert.equal(await page.locator('.prompt').textContent(), 'Someone small and cold')
  await run(8, ['KeyE'])
  const joined = await state()
  assert.ok(joined.dew.joined, `Rillip did not join (it is at ${joined.dew.temp})`)
  assert.equal(joined.wonders['cold-slow'], 'open')
  assert.equal(await page.locator('.chip').count(), 2)
  // Pass the lead to Rillip with a real press.
  await ev(() => window.afieldDev.pause(false))
  if (mobile) {
    // Its chip wears a "?", so the first tap hears Rillip's own question. Left for later, Rillip still leads.
    await page.locator('.chip').nth(1).tap()
    await tell.waitFor()
    assert.match(await tell.textContent(), /^RillipWhy was I so slow/)
    await tell.locator('.leave').tap()
    await tell.waitFor({ state: 'hidden' })
  } else await page.keyboard.press('q')
  await page.waitForFunction(() => window.afieldDev.game.kin[window.afieldDev.game.lead].id === 'dew')
  await ev(() => window.afieldDev.pause(true))
  await face(start.dew.x - 4, start.dew.z + 20, start.dew.x + 30, start.dew.z + 20)
  await run(0.3)
  assert.equal(await page.locator('.pad .big span').textContent(), 'Fill')
  await run(5, ['KeyE'])
  assert.ok((await state()).dew.cups > 5.9, 'Rillip did not fill at the river')
  await face(H.x + 28, H.z + 14, H.x, H.z)
  await run(0.3)
  assert.equal(await page.locator('.pad .big span').textContent(), 'Pour')
  const dry = await state()
  await run(4, ['KeyE'])
  const wet = await state()
  // What the water is doing is said at the stones: how hot they were, how warm they are, and that they are drying.
  assert.match(await page.locator('.prompt').textContent(), /^Spring stones \d+° to \d+° · drying$/)
  assert.ok(wet.spring.wet > 0 && wet.spring.temp < dry.spring.temp - 3 && wet.dew.cups < dry.dew.cups - 3)
  await run(20)
  assert.equal((await state()).wonders['wet-cools'], 'open', 'the wet stones drying cold went unnoticed')

  // ---- 6. The kite over the spring ----
  await ev(() => window.afieldDev.swap('ember'))
  await ev(() => {
    const d = window.afieldDev,
      h = d.game.rocks.at(-1)
    Object.assign(d.hero, { x: h.x + 12, z: h.z + 8 })
  })
  await run(0.2)
  // A real press to jump, held on to open the kite: the key, or a thumb on the round button.
  const jump = await page.locator('.pad .round:not(.big)').boundingBox()
  if (mobile) await touch('touchStart', [{ x: jump.x + jump.width / 2, y: jump.y + jump.height / 2 }])
  else await page.keyboard.down('Space')
  await run(1.5)
  const up1 = await state()
  assert.ok(up1.hero.gliding, 'the kite is not open')
  assert.equal(await page.locator('.pad .round:not(.big) span').textContent(), 'Kite')
  await run(8)
  const up2 = await state()
  assert.ok(up2.hero.gliding, 'the kite closed while the air was carrying it up')
  assert.ok(
    up2.hero.y > up1.hero.y + 30,
    `the warm air did not lift the kite (${up1.hero.y} to ${up2.hero.y})`,
  )
  assert.equal(up2.wonders['warm-air-rises'], 'open')
  if (mobile) await touch('touchEnd', [])
  else await page.keyboard.up('Space')
  await run(6)
  assert.ok(!(await state()).hero.gliding, 'the hero never came down')

  // ---- 7. The close look ----
  await ev(() => window.afieldDev.pause(false))
  const lens = page.locator('.lens')
  assert.ok(await lens.isHidden())
  if (mobile) await page.locator('.pad button', { hasText: 'Look close' }).tap()
  else await page.keyboard.press('l')
  await lens.waitFor()
  await page.waitForFunction(() => document.querySelector('.lens p').textContent.length > 20)
  assert.ok(
    await lens.locator('p').evaluate((e) => parseFloat(getComputedStyle(e).fontSize) >= 14),
    'the words of the close look are too small',
  )
  assert.match(await lens.locator('p').textContent(), /bits/)
  // On the smallest screens, with two kin along, it opens under their chips and the buttons.
  for (const [width, height] of [[320, 568], [667, 320], [844, 390], [size.width, size.height]]) {
    await page.setViewportSize({ width, height })
    const over = () =>
      ev(() => {
        const r = document.querySelector('.lens').getBoundingClientRect(),
          hit = [...document.querySelectorAll('.chip, .tools > *')].filter((e) => {
            const b = e.getBoundingClientRect()
            return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top
          })
        return hit.map((e) => e.textContent).concat(r.bottom > innerHeight ? 'the lower edge' : [])
      })
    await page.waitForTimeout(400)
    assert.deepEqual(await over(), [], `the close look at ${width}x${height} covers something`)
  }
  if (mobile) await page.locator('.pad button', { hasText: 'Look close' }).tap()
  else await page.keyboard.press('l')
  await lens.waitFor({ state: 'hidden' })
  // The name of a thing fades where it was read when the hero turns away; it does not jump to the foot of the screen.
  await ev(() => window.afieldDev.pause(true))
  await face(H.x + 28, H.z + 14, H.x, H.z)
  await run(0.3)
  const named = () => ev(() => [...document.querySelector('.prompt').classList].sort().join(' '))
  assert.equal(await named(), 'on prompt there')
  await ev(() => (window.afieldDev.game.rocks.away = window.afieldDev.game.rocks.splice(0)))
  await run(0.1)
  assert.equal(await named(), 'prompt there')
  await ev(() => window.afieldDev.game.rocks.push(...window.afieldDev.game.rocks.away))
  await ev(() => window.afieldDev.pause(false))

  // ---- 8. Sound off and on, and the save ----
  const sound = page.locator('.sound')
  await page.waitForFunction(() => document.querySelector('.sound').textContent === 'Sound on')
  assert.ok((await heard()).started > 20, 'a whole visit played hardly a note')
  await sound.click()
  assert.equal(await sound.textContent(), 'Sound off')
  // Off means off: once what was already on its way has sounded, nothing more starts.
  await page.waitForTimeout(1200)
  const quiet = (await heard()).started
  await page.waitForTimeout(2500)
  assert.equal((await heard()).started, quiet, 'notes went on starting with the sound off')
  const before = await state()
  await ev(() => window.afieldDev.save())
  await page.goto(base)
  await ready()
  const after = await state()
  assert.deepEqual(after.knacks, before.knacks)
  assert.deepEqual(after.wonders, before.wonders)
  assert.ok(after.dew.joined)
  assert.ok(
    Math.hypot(after.hero.x - before.hero.x, after.hero.z - before.hero.z) < 30,
    'the hero was not where they were left',
  )
  assert.equal(await page.locator('.sound').textContent(), 'Sound off')
  assert.equal(await page.locator('.chip').count(), 2)
  // The time is only a label, fully on the screen. The way back is its own Home button.
  assert.match(await page.locator('.clock').textContent(), /^\d+:\d\d · air -?\d+°$/)
  assert.equal(await page.locator('a.clock').count(), 0, 'the clock is still a link')
  const box = await page.locator('.clock').boundingBox()
  assert.ok(
    box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height,
    `the clock is not fully on the screen: ${JSON.stringify(box)} in ${size.width}x${size.height}`,
  )
  for (const b of await page.locator('.top button, .top a').all()) {
    const r = await b.boundingBox(),
      font = await b.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    assert.ok(r.height >= 43.5 && font >= 14, `a chip is too small: ${r.height}px tall, ${font}px text`)
    assert.ok(r.x >= 0 && r.x + r.width <= size.width, 'a chip runs off the screen')
  }
  assert.match(await page.locator('a.home').getAttribute('href'), /\.\.\/index\.html$/)
  assert.equal(await page.locator('a.home').textContent(), 'Home')
  await page.locator('a.home').click()
  await page.waitForSelector('a.card')
  // The cards are in the page itself. The script that marks one comes a moment later.
  await page.locator('a.card .last:visible').first().waitFor({ timeout: 10_000 })
  assert.deepEqual(
    await page.locator('a.card:has(.last:visible)').evaluateAll((cards) => cards.map((c) => c.dataset.version)),
    ['afield'],
    'the card of what was played last',
  )

  assert.deepEqual(errors, [])
  console.log(`afield: ok (${mobile ? 'touch' : 'keys'})`)
} finally {
  await browser.close()
}
