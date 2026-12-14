// The ONE place the browser suites go through a battle. They call winBattle(page) and never touch battle UI details,
// so a change to the battle screen only has to change this file. Needs the dev build (window.edumonDev).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Waits for a battle to be on (the ring up), up to `ms`. */
export async function battleOn(page, ms = 20000) {
  await page.waitForFunction(() => !!window.edumonDev?.g.battle, null, { timeout: ms })
}

/**
 * Plays the current battle to a win with the dev hooks, closing any card on the way (a found move, the Victory card
 * is left open when `keepVictory` is set). Returns the text of the last card that closed or stayed.
 */
export async function winBattle(page, { keepVictory = false, tries = 300 } = {}) {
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
