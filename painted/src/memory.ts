/**
 * What the valley remembers from one visit to the next. If the browser will not keep it, everything simply begins afresh.
 *
 *   recall().arch                     // what is known now; read it as often as you like
 *   keep({ arch: true })              // something has happened
 *
 * A step never goes back: `lit` only grows, and `fernip` and `cobblet` only rise.
 */
export interface Kept {
  /** Which of the hanging crystals sing and shine (their numbers), and whether the arch below them stands open. */
  lit: number[]; arch: boolean
  /** Cobblet: 0 never met, 1 woken in the arch, 2 has let the child near, 3 a friend. Whether the stone in the sand has been found, how it went at the three beds, and whether it was with the child by the fall. */
  cobblet: number; stone: boolean; wrongs: number; found: boolean; asked: boolean; loud: boolean
  /** Fernip: 0 hidden, 1 has come out, 2 has its acorn back, 3 a friend. Its oak, and how many visits old that is. */
  fernip: number; /** It has dared the child to find it; how often its own tip has pulled it out of the shade (0 to 2); which of its lines have been read (a bit for each, fernip.ts); the seed that brought it out was the child's own. */ dared: boolean; pulls: number; told: number; yours: boolean; oak: { x: number; y: number; age: number } | null
  /** What was said once and need not be said again: of equal lengths, of real caves, of the depth of the water, of real squirrels. */
  same: boolean; real: boolean; deep: boolean; hollow: boolean
  /** Professor A has told his name, or the child has walked past him: he does not begin again. */
  met: boolean
  /** So far his first morning has come: 1 the gust, 2 what a kin is, 3 his name. Whoever shuts the page in between goes on from there. */
  part: number
  /** How near this one likes to stand (sim/look.ts): so many times nearer than the eye does by itself. */ taste: number
  /** The words in the band are wanted; the sound is; the light of the evening was chosen. */
  words: boolean; sound: boolean; evening: boolean
  /** The frog has been greeted, and so it comes along. Where the child was at last: 0 the valley, 1 the cave, 2 below; and there. */
  dew: boolean; at: [number, number, number] | null
  /** The story of the meadow (sim/wish.ts): how far it is, where the child was (in the picture), and whether Professor A has said who he is. */
  tale: { row: string; x: number; y: number; named: boolean; /** how often Fernip has been found, and where the young oak stands and how many visits old it is */ pulls: number; tree: { x: number; y: number; age: number } | null; /** where the second acorn lies in the earth, and since how many visits */ nut: { x: number; y: number; age: number } | null; /** Wheelie has got up out of the grass */ met?: boolean; /** which hanging crystals shine */ lit?: number[] } | null
}
import { LOOK } from './sim/look'
const KEY = 'valley', fresh = (): Kept => ({ lit: [], arch: false, cobblet: 0, stone: false, wrongs: 0, found: false, asked: false, loud: false, fernip: 0, dared: false, pulls: 0, told: 0, yours: false, oak: null, same: false, real: false, deep: false, hollow: false, met: false, part: 0, taste: 1, words: true, sound: true, evening: false, dew: false, at: null, tale: null })
let now: Kept | null = null
const num = (v: unknown, most: number) => (typeof v === 'number' && v >= 0 ? Math.min(most, Math.floor(v)) : 0)
/** Only what has the right shape is believed. */
export const read = (): Kept => {
  const k = fresh(); let o: any = null; try { o = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { /* nothing is kept here */ } if (!o || typeof o !== 'object') return k
  if (Array.isArray(o.lit)) k.lit = [...new Set((o.lit as unknown[]).filter((v): v is number => Number.isInteger(v)))]
  for (const n of ['arch', 'stone', 'found', 'asked', 'loud', 'same', 'real', 'deep', 'hollow', 'met', 'dew', 'dared', 'yours'] as const) k[n] = o[n] === true
  if (Number.isFinite(o.taste)) k.taste = Math.min(LOOK.high, Math.max(LOOK.low, o.taste))
  k.words = o.words !== false; k.sound = o.sound !== false; k.evening = o.evening === true; k.wrongs = num(o.wrongs, 99); k.cobblet = num(o.cobblet, 3); k.fernip = num(o.fernip, 3); k.pulls = num(o.pulls, 2); k.told = num(o.told, 1023); k.part = num(o.part, 3)
  if (Array.isArray(o.at) && o.at.length === 3 && o.at.every((v: unknown) => Number.isFinite(v)) && [0, 1, 2].includes(o.at[0])) k.at = [o.at[0], o.at[1], o.at[2]]
  const a = o.tale; if (a && typeof a.row === 'string' && Number.isFinite(a.x) && Number.isFinite(a.y)) { const g = Number.isFinite, plant = (n: { x: number; y: number; age: number } | null) => (n && g(n.x) && g(n.y) ? { x: n.x, y: n.y, age: many(n.age, 6) } : null), many = (v: unknown, top: number) => (g(v) ? Math.min(top, Math.max(0, Math.round(v as number))) : 0); k.tale = { row: a.row, x: a.x, y: a.y, named: a.named === true, pulls: many(a.pulls, 3), met: a.met === true, lit: Array.isArray(a.lit) ? [...new Set((a.lit as unknown[]).filter((v): v is number => v === 0 || v === 1 || v === 2))] : [], tree: plant(a.tree), nut: plant(a.nut) } }
  const t = o.oak; if (t && Number.isFinite(t.x) && Number.isFinite(t.y)) k.oak = { x: t.x, y: t.y, age: num(t.age, 9) }
  return k
}
export const recall = (): Readonly<Kept> => (now ??= read())
/** Everything from the first morning again; whether words and sound are wanted stays as it is. Nothing is kept any more until the page has begun anew. */
let over = false
export const forget = () => { const { words, sound } = recall(); over = true; try { localStorage.setItem(KEY, JSON.stringify({ words, sound })); sessionStorage.removeItem('here') } catch { /* nothing is kept here */ } }
export const keep = (o: Partial<Kept>) => {
  if (over) return
  const k = { ...recall(), ...o } as Kept, was = recall(); k.lit = [...new Set([...was.lit, ...k.lit])]; k.fernip = Math.max(was.fernip, k.fernip); k.pulls = Math.max(was.pulls, k.pulls); k.told = was.told | k.told; k.part = Math.max(was.part, k.part); k.dared = was.dared || k.dared; k.cobblet = Math.max(was.cobblet, k.cobblet); now = k
  try { localStorage.setItem(KEY, JSON.stringify(k)) } catch { /* then it is known until the page is closed */ }
}
