// The landing page's one toy: a dandelion clock. Tap it and its seeds go, up past the title and away on a breeze, and
// one or two come to rest on top of the Play card. Nothing says so. Now and then a gust takes two by itself, so a child
// who only looks gets the idea. The drawings are copied from the valley's (src/art/play.ts), so this page stays free
// of the game's code.
import { airFor, fly, letGo, type Seed } from './breeze'

/** Screen pixels to one pixel of the drawing. */
const FAT = 3
const HEAD = 22
/** Milliseconds until a bare stalk has a new head, and between the gusts that help themselves to two seeds. */
const REGROWS = 6000,
  GUST = 12000
/** Seeds that may sit on the card. When one more comes, the first one there goes. */
const RESTING = 6

type Ctx = CanvasRenderingContext2D
const box = (c: Ctx, x: number, y: number, w: number, h: number, colour: string) => {
  c.fillStyle = colour
  c.fillRect(x, y, w, h)
}
/** A round of pixels, `r` across from the middle. */
const ball = (c: Ctx, x: number, y: number, r: number, colour: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt((r + 0.35) ** 2 - dy * dy))
    box(c, x - half, y + dy, half * 2 + 1, 1, colour)
  }
}

/** The plant, 17 by 28, with `left` of its seeds still on. */
function plant(c: Ctx, left: number) {
  c.clearRect(0, 0, 17, 28)
  // The flat rosette of toothed leaves.
  box(c, 3, 26, 11, 1, '#256a44')
  box(c, 4, 25, 3, 1, '#4a9a48')
  box(c, 10, 25, 3, 1, '#4a9a48')
  box(c, 2, 25, 1, 1, '#4a9a48')
  box(c, 14, 25, 1, 1, '#4a9a48')
  box(c, 5, 27, 7, 1, '#4a9a48')
  box(c, 7, 24, 3, 3, '#256a44')
  box(c, 8, 7, 1, 18, '#a8cc7c')
  // The head: a ball of parachutes, thinner as they go, down to the pale knob they sat on.
  const k = left / HEAD
  if (k > 0.55) {
    ball(c, 8, 6, 5, '#9db4c4')
    ball(c, 8, 6, 4, '#f4fbff')
    box(c, 6, 3, 2, 2, '#ffffff')
    box(c, 10, 7, 2, 1, '#cfe0ea')
    box(c, 7, 9, 1, 1, '#cfe0ea')
    box(c, 8, 6, 1, 1, '#b9a58a')
  } else {
    box(c, 7, 6, 3, 2, '#d8d2b8')
    box(c, 8, 5, 1, 1, '#efe9d2')
    if (k > 0) for (const [x, y] of [[5, 3], [8, 2], [11, 4], [4, 6]]) box(c, x, y, 2, 1, '#f4fbff')
  }
}

function seed(c: Ctx, s: Seed) {
  const x = Math.round(s.x),
    y = Math.round(s.y),
    lean = s.rests ? (s.sway < 1.3 ? -1 : 1) : Math.sin(s.age * 2.4 + s.sway) > 0.3 ? 1 : 0
  box(c, x - 2 + lean, y - 6, 5, 1, '#ffffff')
  box(c, x - 1 + lean, y - 7, 1, 1, '#ffffff')
  box(c, x + 1 + lean, y - 7, 1, 1, '#ffffff')
  box(c, x - 1 + lean, y - 5, 3, 1, '#dbe9f1')
  box(c, x, y - 4, 1, 2, '#dbe9f1')
  box(c, x - lean, y - 2, 1, 2, '#c09a6b')
}

export function dandelion(button: HTMLButtonElement, sky: HTMLCanvasElement, card: HTMLElement) {
  const stalk = button.querySelector('canvas')!.getContext('2d')!,
    pen = sky.getContext('2d')!,
    still = matchMedia('(prefers-reduced-motion: reduce)')
  let left = HEAD,
    seeds: Seed[] = [],
    running = false,
    last = 0,
    air = airFor(1, 1)

  /** The sky covers the whole page, title to foot, and scrolls with it. */
  function fit() {
    const w = document.documentElement.clientWidth,
      h = document.body.offsetHeight
    sky.width = Math.floor(w / FAT)
    sky.height = Math.floor(h / FAT)
    sky.style.width = sky.width * FAT + 'px'
    sky.style.height = sky.height * FAT + 'px'
    air = airFor(sky.width, sky.height)
    // The card has moved from under them.
    seeds = seeds.filter((s) => !s.rests)
    draw()
  }
  const place = (el: Element) => {
    const r = el.getBoundingClientRect()
    return { left: (r.left + scrollX) / FAT, right: (r.right + scrollX) / FAT, top: (r.top + scrollY) / FAT }
  }
  function draw() {
    pen.clearRect(0, 0, sky.width, sky.height)
    for (const s of seeds) if (s.age >= 0) seed(pen, s)
  }
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000),
      ledge = place(card)
    last = now
    seeds = seeds.filter((s) => fly(s, air, dt, { w: sky.width, h: sky.height }, ledge))
    const resting = seeds.filter((s) => s.rests)
    if (resting.length > RESTING) seeds.splice(seeds.indexOf(resting[0]), 1)
    draw()
    running = seeds.some((s) => !s.rests)
    if (running) requestAnimationFrame(frame)
  }
  function release(n: number) {
    n = Math.min(n, left)
    if (!n) return
    left -= n
    plant(stalk, left)
    if (!left)
      setTimeout(() => {
        left = HEAD
        plant(stalk, left)
        if (!still.matches) button.firstElementChild!.animate([{ transform: 'scale(1, 0.86)' }, { transform: 'scale(1, 1.05)' }, { transform: 'none' }], 320)
      }, REGROWS)
    if (still.matches) return
    const at = place(button)
    seeds.push(...letGo((at.left + at.right) / 2, at.top + 8, n))
    if (running) return
    running = true
    last = performance.now()
    requestAnimationFrame(frame)
  }
  button.addEventListener('click', () => {
    if (!left && !still.matches) button.animate([{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], 360)
    release(HEAD)
  })
  setInterval(() => {
    if (!document.hidden && !still.matches) release(2)
  }, GUST)
  addEventListener('resize', fit)
  plant(stalk, left)
  fit()
}
