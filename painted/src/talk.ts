/**
 * One voice for all who speak: a bubble over the head of the one who says it.
 *
 *   talk(body, 'MINE.')                       // a new line waits until the one before it has been read
 *   talk(body, 'Shh.', { low: true })         // whispered; { soft: true }: said to itself, a smaller bubble
 *   quiet(body)   quiet()                     // whoever has walked off is not talked after; or nobody says anything more
 *   talking()                                 // somebody is just speaking, or is about to
 *
 * talk() tells how many seconds it is until this line has been read. It is the same with the words switched off, so that a
 * story takes as long without them. True plain sentences that nobody says, and the stone's, stay in the band (band.ts).
 * The two never speak at once: `other` is the band.
 */
import { clamp } from './lib'
import { recall } from './memory'
import { long } from './band'
export interface Speaker { x: number; y: number; here: number }
export interface How { low?: boolean; soft?: boolean }
/** A face on the screen: its middle and half of its width, in CSS px. */
export interface Face { x: number; y: number; r: number; /** One who is just being looked at counts for more. */ k?: number; /** So far the body goes on below the middle of the face: it is not covered either. */ body?: number }
/** What the page knows and the bubble must. */
export interface Eyes {
  /** Where the head of this one is now; none when it is in another place. */
  face(b: Speaker): Face | null
  /** The child's face, which is never covered; and all the others. */
  child(): Face | null; others(b: Speaker): Face[]
  /** So much of the screen is covered from below; a round view is open; the band is speaking. */
  low(): number; shut(): boolean; other(): boolean
}
interface Line { who: Speaker; text: string; how: How; secs: number }
/** Between two lines, so that one sees it is another. */
const GAP = 0.18
/** Until a slow reader has seen that somebody says something, s. After that it needs 1.2 s and 0.35 s for every word. */
const FINDS = 0.6
/** For how many seconds each line has really stood there, since it was last said. With the words switched off it is as long as it would have. */
const stands = new Map<string, number>()
export const stood = (text: string) => stands.get(text) ?? 0
let eyes: Eyes | null = null, queue: Line[] = [], now: Line | null = null, left = 0, gap = 0, W = 0, H = 0, at: [number, number] | null = null, choice = -1
let box: HTMLElement, told: HTMLElement, tail: HTMLElement
export const voice = (e: Eyes) => { eyes = e; addEventListener('resize', () => { if (now) { const l = now, t = left; start(l); left = t } }); const $ = (s: string) => document.querySelector(s) as HTMLElement; box = $('#say'); told = $('#told'); tail = $('#tail') }
/** A line stands there now. */
export const speaking = () => !!now
export const speaker = (): Speaker | null => now?.who ?? null
export const talking = () => !!now || queue.length > 0
export const talk = (who: Speaker, text: string, how: How = {}): number => {
  const secs = Math.max(long(text) / 1000, 1.2 + 0.35 * text.trim().split(/\s+/).length) + FINDS
  if (now && now.who === who && now.text === text) { left = secs; return left } if (!queue.some((l) => l.text === text)) stands.set(text, 0)
  // What has waited so long that three others stand before it is not true any more.
  if (eyes) { queue.push({ who, text, how, secs }); if (queue.length > 3) queue.shift() }
  return secs + (now ? left + GAP : 0) + queue.slice(0, -1).reduce((s, l) => s + l.secs + GAP, 0)
}
export const quiet = (who?: Speaker) => { queue = who ? queue.filter((l) => l.who !== who) : []; if (now && (!who || now.who === who)) stop() }
const stop = () => { now = null; gap = GAP; box.classList.remove('on') }
const start = (l: Line) => {
  now = l; left = l.secs; at = null; choice = -1; told.textContent = l.text; box.classList.toggle('low', !!l.how.low); box.classList.toggle('soft', !!l.how.soft); box.style.width = ''
  // Only as wide as its longest line.
  const R = document.createRange(); R.selectNodeContents(told); const w = Math.max(...[...R.getClientRects()].map((q) => q.width)), pad = box.offsetWidth - told.getBoundingClientRect().width
  if (w > 0) box.style.width = Math.ceil(w) + Math.max(27, Math.min(pad, 33)) + 'px'; W = box.offsetWidth; H = box.offsetHeight; put(1); if (recall().words) box.classList.add('on')
}
/** From far away all of them are small, and a bubble is as large as ever. It would rather be anywhere than over the child, from the hair to the boots. 0 only for the check. */
export const CLEAR = { child: 1 }
/** Where a bubble of W x H stands on a glass of w x h: `f` speaks, `kid` is the child, `faces` all the others, `low` is covered from below, `was` the place of the picture before. Nothing of a page is needed for that, and so it can be checked by the thousand (t-plain.ts). */
export const spot = (f: Face, kid: Face | null, faces: Face[], [W, H, w, h, low]: number[], was: number): { x: number; y: number; i: number; over: number } => {
  /** How much of a face lies under the bubble at (x, y). */
  const over = (f: Face, x: number, y: number) => Math.max(0, Math.min(f.x + f.r, x + W) - Math.max(f.x - f.r, x)) * Math.max(0, Math.min(f.y + Math.max(f.r, f.body ?? 0), y + H) - Math.max(f.y - f.r, y))
  // Places it may stand in: over the head, to one side of that, over both heads, or below the feet.
  const up = f.y - f.r - H - 13, both = kid ? Math.min(up, kid.y - kid.r - H - 13) : up, C = [[f.x - W / 2, up], [f.x - W + 34, up], [f.x - 34, up], [f.x - W / 2, both], [f.x - W + 34, both], [f.x - 34, both], [f.x - W / 2, f.y + f.r * 4.2]]
  // Or above the one who is just being looked at: beside it there may be no room, where the picture is low or narrow.
  const top = Math.min(up, ...faces.filter((q) => (q.k ?? 1) > 1).map((q) => q.y - q.r - H - 8)); if (top < up) C.push([f.x - W / 2, top], [f.x - W + 34, top], [f.x - 34, top])
  // Beside the child, if it stands behind the one who speaks or before him: the bubble still hangs over the one it comes from.
  if (kid) C.push([kid.x - kid.r - W - 4, up], [kid.x + kid.r + 4, up])
  // Or just beside whoever else would be under it, where the glass is small.
  for (const q of faces) C.push([q.x - q.r - W - 5, up], [q.x + q.r + 5, up], [q.x - q.r - W - 5, f.y + f.r * 3], [q.x + q.r + 5, f.y + f.r * 3])
  // Or right round the child, wherever that stands: over it, below its boots, and to both sides of it.
  const own = kid && CLEAR.child ? { x: kid.x, y: kid.y, r: kid.r + 3, body: Math.max(kid.r, kid.body ?? 0) + 4 } : null
  if (own) { const lo = Math.max(own.y + own.body, f.y + (f.body ?? f.r)) + 9; for (const x of [f.x - W / 2, own.x - W / 2, f.x - W + 34, f.x - 34]) C.push([x, Math.min(up, own.y - own.r - H - 9)], [x, lo], [x, own.y + own.body + 5], [x, own.y - own.r - H - 5]); for (const y of [up, f.y + f.r * 3, own.y - H / 2, f.y - H / 2]) C.push([own.x - own.r - W - 4, y], [own.x + own.r + 4, y], [f.x - f.r - W - 6, y], [f.x + f.r + 6, y]) }
  // Or at his boots, where the child stands just behind him and the one he speaks of beside him.
  if (f.body) C.push([f.x - W / 2, f.y + f.body + 16])
  const S = C.map(([x, y]) => { const Y = clamp(y, 12, h - H - low - 12); return [clamp(x, 6, Math.max(6, w - W - (Y < 200 ? 88 : 6))), Y] })
  const cost = S.map(([x, y], i) => (over(f, x, y) + (kid ? over(kid, x, y) : 0)) * 6 + (own && over(own, x, y) > 0 ? 4000 : 0) + faces.reduce((s, q) => s + over(q, x, y) * (q.k ?? 1), 0) + (y + H > h - 106 && !low && x + W > w - 104 ? 900 : 0) + Math.hypot(x + W / 2 - f.x, (y - up) * 1.3) * 1.2 + i * 6 - (i === was ? 160 : 0)
    // It hangs over the one who speaks: whoever else is nearer to its middle would seem to say it.
    + (faces.concat(kid ?? []).some((q) => q.y > y && q.y < f.y + 90 && Math.abs(x + W / 2 - q.x) + 12 < Math.abs(x + W / 2 - f.x)) ? 130 : 0)
    // And it does not float high over a head that is nearer to it than the one that speaks.
    + (kid && kid.y > y + H && f.y - kid.y > 30 && kid.x > x - 30 && kid.x < x + W + 30 ? (f.y - kid.y) * 2 : 0)
    // Least of all when that head is just where the tail points: then the child would seem to say it.
    + (kid && kid.y > y + H && f.y - kid.y > 60 && Math.abs(kid.x - f.x) < kid.r * 1.6 ? 320 : 0))
  const i = cost.indexOf(Math.min(...cost)), [x, y] = S[i]; return { x, y, i, over: kid ? over({ ...kid, body: Math.max(kid.r, kid.body ?? 0) }, x, y) : 0 } }
const put = (dt: number) => {
  const l = now!, f = eyes!.face(l.who); if (!f) return; const w = innerWidth, h = innerHeight, kid = eyes!.child(), far = f.x < -20 || f.x > w + 20 || f.y < -20 || f.y > h + 20, q = spot(f, kid, eyes!.others(l.who), [W, H, w, h, eyes!.low()], choice), jump = q.i !== choice, { x, y } = q; choice = q.i
  if (!at || dt >= 1) at = [x, y]; else { const k = /* It lies over the child: it goes at once. */ (CLEAR.child && kid && at[0] < kid.x + kid.r && at[0] + W > kid.x - kid.r && at[1] < kid.y + (kid.body ?? kid.r) && at[1] + H > kid.y - kid.r) || (!jump && Math.hypot(x - at[0], y - at[1]) <= 30) ? 1 : Math.min(1, dt * 9); at = [at[0] + (x - at[0]) * k, at[1] + (y - at[1]) * k] }
  box.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; const under = f.y < at[1] - 6; tail.style.transform = `translateX(${clamp(f.x - at[0], 24, W - 24).toFixed(1)}px)` + (under ? ` translateY(${-7 - H}px) scaleY(-1)` : '')
  // No tail to somebody who is not in the picture, nor from beside. From below it points up.
  tail.style.opacity = far || (!under && f.y < at[1] + H - 4) || Math.abs(clamp(f.x - at[0], 24, W - 24) - (f.x - at[0])) > 40 ? '0' : '1'
}
/** The menu is open, and nobody speaks. When it is shut the same line stands there again, and one has all of its time to read it. */
export const again = () => { if (now) left = now.secs }
/** Once for each picture; dt in seconds. While a round view is open it says nothing, and nothing is lost. */
export const step = (dt: number) => {
  if (!eyes || (!now && !queue.length)) { gap = Math.max(0, gap - dt); return }
  // The words may be switched off: then all takes as long as ever, and nothing is seen.
  const words = recall().words
  const shut = eyes.shut(); box.style.visibility = shut || !words ? 'hidden' : ''; if (shut) return
  // Whoever is somewhere else is not heard here.
  queue = queue.filter((l) => eyes!.face(l.who)); if (now && (!eyes.face(now.who) || (left -= dt) <= 0)) stop()
  if (now) { box.classList.toggle('on', words); if (words) put(dt); stands.set(now.text, (stands.get(now.text) ?? 0) + dt) } else if ((gap -= dt) <= 0 && queue.length && !eyes.other()) start(queue.shift()!)
}
