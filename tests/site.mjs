// Run against the built site: `npm run build`, then `npm run preview`, then this. BASE_URL is the site's root
// (the default is the preview server's). MOBILE=1 uses a phone-sized screen.
//
// The site has one front door: a big Play card into the valley, and a smaller card into Afield. This checks that
// each of them opens and runs from the built files, with nothing asked of any other site:
//   1. the front page shows both cards with their pictures, plain words and no jargon, both on the screen at once
//      (also on a phone, with no scrolling), and marks the one played last,
//      and its dandelion clock lets go of its seeds;
//   2. the big card opens the classic game, which draws its world;
//   3. the small card opens Afield, which draws the valley, shows who is with you, and opens the close look;
//   4. Afield's Home button leads back to the front page, and the roadmap link opens the roadmap.
// Every page goes by the one name, Edukin, in what it shows and what it says to a screen reader.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = (process.env.BASE_URL || 'http://127.0.0.1:4173/').replace(/[?#].*$/, '')
const mobile = process.env.MOBILE === '1'
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = [],
    elsewhere = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on(
    'console',
    (m) => m.type() === 'error' && !/GPU stall/.test(m.text()) && errors.push('console: ' + m.text()),
  )
  page.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(new URL(base).origin) && !u.startsWith('data:') && !u.startsWith('blob:'))
      elsewhere.push(u)
  })
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`))
  /** One name on every page: the storage keys and addresses keep the old one, but nobody sees or hears those. */
  const oneName = async () => {
    const said = await page.evaluate(() =>
      [document.title, document.body.innerText, document.querySelector('meta[name="description"]')?.content]
        .concat([...document.querySelectorAll('[aria-label], [title], [alt]')].flatMap((e) => ['aria-label', 'title', 'alt'].map((a) => e.getAttribute(a))))
        .join(' | '),
    )
    assert.doesNotMatch(said, /edumon/i, 'the old name is still on ' + page.url())
  }
  /** How many different colours a picture of the page holds: a blank or broken canvas has a handful. */
  const colours = async (selector) => {
    const png = await page.locator(selector).screenshot()
    return page.evaluate(async (b64) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()),
        c = new OffscreenCanvas(img.width, img.height),
        ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const px = ctx.getImageData(0, 0, img.width, img.height).data,
        seen = new Set()
      for (let i = 0; i < px.length; i += 4 * 11) seen.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2])
      return seen.size
    }, png.toString('base64'))
  }

  // ---- 1. The front page ----
  await page.goto(base)
  await oneName()
  const cards = page.locator('a.card')
  assert.equal(await cards.count(), 2)
  for (const img of await page.locator('a.card img').all())
    assert.ok(await img.evaluate((i) => i.decode().then(() => i.naturalWidth > 0)), 'a picture did not load')
  assert.equal(await page.locator('.last:visible').count(), 0, 'nothing has been played yet')
  // The big card leads to the valley, the small one to Afield, and both are on the screen without scrolling.
  const big = page.locator('a.card.big'),
    small = page.locator('a.card.small')
  assert.match(await big.getAttribute('href'), /valley\/index\.html$/)
  assert.match(await small.getAttribute('href'), /afield\/index\.html$/)
  assert.equal(await big.locator('h2').textContent(), 'Play')
  assert.equal(await small.locator('.label').textContent(), 'Early version')
  const bb = await big.boundingBox(),
    sb = await small.boundingBox()
  assert.ok(bb.width * bb.height > sb.width * sb.height * 1.8, 'the Play card is not clearly the bigger one')
  for (const [name, b] of [
    ['Play', bb],
    ['small', sb],
  ])
    assert.ok(b.y >= 0 && b.y + b.height <= size.height, `the ${name} card is not fully on the screen`)
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1),
    'the page scrolls',
  )
  // The dandelion clock: a tap lets every seed go, and nothing opens or scrolls for it.
  const flying = () =>
    page.evaluate(() => {
      const c = document.querySelector('#sky')
      return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)
    })
  const clock = page.getByRole('button', { name: 'A dandelion clock' })
  assert.equal(await flying(), false, 'the air is empty at first')
  const clockBox = await clock.boundingBox()
  assert.ok(clockBox.width >= 44 && clockBox.height >= 44, 'the clock is big enough for a finger')
  assert.ok(clockBox.y + 1 >= sb.y + sb.height, 'the clock stands clear of the cards')
  if (mobile) await clock.tap()
  else await clock.click()
  await page.waitForTimeout(1500)
  assert.equal(await flying(), true, 'its seeds fly')
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'and the page still fits')
  const front = await page.locator('main').textContent()
  assert.ok(!/field journal|afield/i.test(front), 'the front page still uses jargon')
  assert.match(await page.locator('footer a').getAttribute('href'), /roadmap\/index\.html$/)

  // ---- 2. The classic game ----
  await cards.nth(0).click()
  await page.waitForURL(/valley\/index\.html/)
  await page.waitForSelector('#world')
  await oneName()
  await page.waitForTimeout(4000)
  assert.ok((await colours('#world')) > 100, 'the classic world was not drawn')
  await page.goBack()
  await page.waitForSelector('a.card')
  assert.equal(
    await page.locator('a.card[data-version="valley"] .last:visible').count(),
    1,
    'the card played last is not marked',
  )

  // ---- 3. Afield ----
  await cards.nth(1).click()
  await page.waitForURL(/afield\/index\.html/)
  await page.waitForSelector('.chip', { timeout: 90000 })
  await page.waitForFunction(() => !document.querySelector('.veil:not(.gone)'))
  assert.ok((await colours('#view')) > 200, 'the valley was not drawn')
  assert.match(await page.locator('.chip').first().textContent(), /Cindrift/)
  assert.match(await page.locator('.clock').textContent(), /^\d+:\d\d · air -?\d+°$/)
  const lens = page.locator('.lens')
  if (mobile) await page.locator('.pad button', { hasText: 'Look close' }).tap()
  else await page.keyboard.press('l')
  await lens.waitFor()
  await page.waitForFunction(() => document.querySelector('.lens p').textContent.length > 20)

  // ---- 4. The ways back ----
  await page.locator('a.home').click()
  await page.waitForSelector('a.card')
  assert.equal(await page.locator('a.card[data-version="afield"] .last:visible').count(), 1)
  await page.locator('footer a').click()
  await page.waitForURL(/roadmap\/index\.html/)
  await page.waitForLoadState('load')
  await oneName()

  assert.deepEqual(errors, [])
  assert.deepEqual(elsewhere, [], 'the site asked another site for something')
  console.log(`site: ok (${mobile ? 'phone' : 'desktop'})`)
} finally {
  await browser.close()
}
