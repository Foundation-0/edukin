// The alpha hides the older parts of the game; #full in the page address brings them back (src/flags.ts).
// A deep link such as #skills is consumed once it opens, so a reload must put #full back first.
export async function reloadFull(page) {
  await page.evaluate(() => {
    if (!/[#&]full(&|$)/.test(location.hash)) location.hash = location.hash ? location.hash + '&full' : 'full'
  })
  await page.reload()
}
