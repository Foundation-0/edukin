// A new game opens the character creator first. It opens while the page loads, so right after a load the check is
// exact: tests that start a fresh game take the look as it comes. A touch screen taps, so the game keeps touch input,
// and a mouse moves off the game afterwards, as if the creator had never been there.
export async function skipCreator(page) {
  const start = page.getByRole('button', { name: 'Start exploring' })
  if (!(await start.isVisible())) return
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await start.tap()
  else {
    await start.click()
    await page.mouse.move(0, 0)
  }
}

// For checks that start on a quiet game ("no audio until a touch"): take the creator on a throwaway page of the same
// context, so the save is made there and the page under test loads it without a tap on it.
export async function primeSave(context, url, random) {
  const page = await context.newPage()
  if (random !== undefined)
    await page.addInitScript((r) => {
      Math.random = () => r
    }, random)
  await page.goto(url)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  await page.waitForTimeout(600)
  await page.close()
}
