// The ONE place the browser suites go through a wild encounter. Wild kin now start a calm kin moment (no ring) when the
// weather has them in trouble, and just wander off when it does not, so the helper waits for the moment and, when the
// day gave none, starts the matching calm moment with the dev hook. Suites call battleOn / winBattle and never touch
// the moment or battle UI, so a change to either only has to change this file. Needs the dev build (window.edumonDev).
// The legacy ring battle (edumonDev.encounter) is still played to a win if a suite starts one.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
/** The calm moment that suits each wild kin when the weather gave none (a hot Cindrift, a Rillip in the mud...). */
const CALM = { ember: 'calm-hot', dew: 'calm-mud', volt: 'calm-fog', pip: 'calm-hot', stone: 'calm-hot', luna: 'calm-fog' }

/**
 * Waits for a wild encounter to be on: a kin moment or a legacy ring battle. If the valley starts none within
 * `settle` ms (the wild kin looked and wandered off), starts the calm moment for `wild` with the dev hook.
 */
export async function battleOn(page, ms = 20000, { wild = 'ember', settle = 2500 } = {}) {
  const on = () => page.evaluate(() => !!window.edumonDev?.g.battle || !!window.edumonDev?.moments.active)
  // The walk to the wild kin takes a while, and the moment starts on arrival: wait until the hero has stood still
  // for `settle` ms before deciding the day gave none.
  const here = () => page.evaluate(() => JSON.stringify(window.edumonWorld.stage.hero))
  const t0 = Date.now()
  let at = await here(),
    since = Date.now()
  while (Date.now() - since < settle && Date.now() - t0 < ms) {
    if (await on()) return
    await wait(200)
    const now = await here()
    if (now !== at) (at = now), (since = Date.now())
  }
  if (await on()) return
  const said = await page.evaluate(({ kind, wild }) => window.edumonDev.moment(kind, wild), { kind: CALM[wild] ?? 'calm-hot', wild })
  if (said === 'none') throw new Error('no calm moment could start for ' + wild)
  await page.waitForFunction(() => !!window.edumonDev.g.battle || window.edumonDev.moments.active, null, { timeout: ms })
}

/**
 * Plays the current battle to a win with the dev hooks, closing any card on the way (a found move, the Victory card
 * is left open when `keepVictory` is set). Returns the text of the last card that closed or stayed.
 */
export async function winBattle(page, { keepVictory = false, tries = 300, wild = 'ember' } = {}) {
  await battleOn(page, 20000, { wild })
  if (await page.evaluate(() => !window.edumonDev.g.battle && window.edumonDev.moments.active)) return finishMoment(page)
  let last = ''
  for (let i = 0; i < tries; i++) {
    const card = page.locator('[role="dialog"]')
    if (await card.count()) {
      last = (await card.first().innerText()).replace(/\s+/g, ' ')
      if (/Victory/.test(last) && keepVictory) return last
      await card.locator('[data-do="close"]').last().click({ force: true }).catch(() => {})
      await wait(200)
      continue
    }
    const st = await page.evaluate(() => ({ ...window.edumonDev.battle.state(), on: !!window.edumonDev.g.battle }))
    if (!st.active && st.on) {
      await wait(150) // the fight is set up and the ring is about to come up
      continue
    }
    if (!st.active) {
      // Over: let the ring clear and the world take the controls back before the suite goes on.
      await wait(2600)
      if (await card.count()) continue
      return last
    }
    if (st.busy || !st.on) {
      await wait(150)
      continue
    }
    await page.evaluate(() => window.edumonDev.battle.move(0))
    await wait(300)
  }
  throw new Error('the battle was not won in time')
}

/** Runs the kin moment to its end with the dev hook, reads the end card and closes it. Returns the end card's text. */
export async function finishMoment(page) {
  // The kin decide for themselves, so one may be out at the end and the lead handed on. A suite that went on with
  // its own team expects the lead it had and a rested team, so both are put back before the end card closes.
  const lead = await page.evaluate(() => window.edumonDev.g.lead)
  await page.evaluate(() => window.edumonDev.finishMoment())
  // After a won moment the kin may first ask why it worked (tests/moments.mjs answers it): here it is put off.
  await page.locator('.km-end:not([hidden]), .km-ask.explain:not([hidden])').first().waitFor({ state: 'visible', timeout: 8000 })
  if (await page.locator('.km-ask.explain:not([hidden])').count()) await page.locator('.km-ask.explain [data-close]').click({ force: true })
  await page.locator('.km-end').waitFor({ state: 'visible', timeout: 8000 })
  const text = (await page.locator('.km-end').innerText()).replace(/\s+/g, ' ')
  await page.evaluate(async (lead) => {
    const game = await import('/src/game.ts')
    const g = window.edumonDev.g
    for (const m of g.team) m.hp = game.maxHp(m)
    g.lead = lead
  }, lead)
  // (the end card's close redraws the toolbar and saves)
  await page.locator('.km-done').click({ force: true })
  // A touch screen sometimes eats the first click on a card that has just come up: the key closes it too.
  const closed = await page.waitForFunction(() => !window.edumonDev.moments.active, null, { timeout: 1500 }).catch(() => null)
  if (!closed) {
    await page.keyboard.press('e')
    await page.waitForFunction(() => !window.edumonDev.moments.active, null, { timeout: 5000 })
  }
  await wait(300)
  // Any card the end brought (a found move, a ready companion) is closed before the suite goes on.
  for (let i = 0; i < 6; i++) {
    const card = page.locator('[role="dialog"]')
    if (!(await card.count())) break
    await card.locator('[data-do="close"]').last().click({ force: true }).catch(() => {})
    await wait(250)
  }
  return text
}
