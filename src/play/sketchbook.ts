/**
 * The sketches page of the field book: the player's own first times, drawn as they happened. Nothing here is a
 * list to complete. There are no empty slots and no count of how many are left to find; a page holds only what
 * the player has done or seen, in the order it happened, with the question it left them. Wonders they have seen
 * are pinned here as postcards, and what they explained to a kin is written in their own words.
 */
import { sketchArt } from '../art/play'
import { portrait } from '../art/icons'
import { species, type Game, type Id } from '../game'
import { clockText, dateText } from '../living/almanac'
import { WONDERS } from '../curiosity/wonders'
import { sightingPicture } from '../patterns/pictures'
import { WONDER_TAGS } from '../patterns/tags'
import type { ShowId } from '../physics/shows'
import { FIRSTS, isFirst, type FirstId } from './firsts'

/**
 * The show that answers the question a first time left open (src/physics/shows.ts). Seeds shaken from a clock, and
 * leaves from a tree, both go where the wind goes unless something stands in its way.
 */
const ANSWERS: Partial<Record<FirstId, ShowId[]>> = {
  'first-far': ['show-downwind'],
  'first-shake': ['show-lee'],
  'first-puff': ['show-lee'],
  'first-lift': ['show-rise'],
  'first-water': ['show-outside'],
}
/** What the child worked out about a first time, in the sentence they picked. */
function workedOut(g: Game, id: FirstId): string {
  const told = toldOf(g)
  // The shelter of a tree belongs with the shaken tree. A child who never shook one finds it by their first clock.
  if (id === 'first-puff' && g.play?.firsts['first-shake'] !== undefined) return ''
  const line = ANSWERS[id]?.map((show) => told.find((e) => e.id === show)?.line).find(Boolean)
  return line ? `<p class="sk-know">I worked it out: ${esc(line)}</p>` : ''
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

interface Told {
  kin: string
  id: string
  line: string
  t: number
}
/** What the child explained to a kin (saved by the explain step as `g.explained`), read structurally. */
function toldOf(g: Game): Told[] {
  const raw = (g as { explained?: unknown }).explained
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (x): x is Told =>
      !!x &&
      typeof x.kin === 'string' &&
      x.kin.length > 0 &&
      typeof x.id === 'string' &&
      typeof x.line === 'string' &&
      typeof x.t === 'number' &&
      Number.isFinite(x.t),
  )
}
const wondersSeen = (g: Game) =>
  Object.entries(g.curiosity?.wonders ?? {}).filter(([id, times]) => Object.hasOwn(WONDERS, id) && times?.length)

/**
 * Pages with something on them, counted the way the child sees them: each card on the Sketches page (first times,
 * wonders seen, things explained) and each pattern page the child has linked across two places.
 */
export function pagesFilled(g: Game): number {
  const firsts = Object.keys(g.play?.firsts ?? {}).filter(isFirst).length
  const linked = ((g as { linked?: unknown }).linked as unknown[] | undefined)?.length ?? 0
  return firsts + wondersSeen(g).length + toldOf(g).length + linked
}

type Item = { t: number; html: string }

export function sketchesPage(g: Game): string {
  const items: Item[] = []
  let i = 0
  for (const [id, t] of Object.entries(g.play?.firsts ?? {})) {
    if (!isFirst(id)) continue
    const f = FIRSTS[id]
    items.push({
      t,
      html: `<article class="sk-card" style="--tilt:${((i++ * 37) % 5) - 2}deg">
        <img class="pixel" alt="" src="${sketchArt(f.icon).toDataURL()}">
        <div><h2>${esc(f.title)}</h2>
          <p>${esc(f.saw)}</p>
          <p class="sk-wonder">${esc(f.wonder)}</p>
          ${workedOut(g, id)}
          <small>${esc(dateText(t))}, ${esc(clockText(t))}</small></div>
      </article>`,
    })
  }
  for (const [id, times] of wondersSeen(g)) {
    const w = WONDERS[id as keyof typeof WONDERS],
      t = times![0]
    items.push({
      t,
      html: `<article class="sk-card sk-postcard" style="--tilt:${((i++ * 37) % 5) - 2}deg">
        <img class="pixel" alt="" src="${sightingPicture('wonder:' + id, WONDER_TAGS[id as keyof typeof WONDER_TAGS].field)}">
        <div><h2>${esc(w.name)}</h2>
          <p>I saw it.</p>
          <small>${esc(dateText(t))}, ${esc(clockText(t))}</small></div>
      </article>`,
    })
  }
  for (const e of toldOf(g)) {
    const known = Object.hasOwn(species, e.kin)
    const name = known ? species[e.kin as Id].name : e.kin[0].toUpperCase() + e.kin.slice(1)
    items.push({
      t: e.t,
      html: `<article class="sk-card sk-told" style="--tilt:${((i++ * 37) % 5) - 2}deg">
        ${known ? portrait({ id: e.kin as Id }) : ''}
        <div><h2>I told ${esc(name)}:</h2>
          <p>${esc(e.line)}</p>
          <small>${esc(dateText(e.t))}, ${esc(clockText(e.t))}</small></div>
      </article>`,
    })
  }
  if (!items.length)
    return `<p class="sk-empty">Nothing here yet. This page fills itself in while you poke about outside.</p>`
  items.sort((a, b) => a.t - b.t)
  const sown = g.play?.sown.length ?? 0,
    caught = g.play?.tally.caught ?? 0
  return `<div class="sk-pages">${items.map((x) => x.html).join('')}</div>
    ${
      sown || caught
        ? `<p class="sk-foot">${[
            sown ? `${sown} of your seeds ${sown === 1 ? 'has' : 'have'} taken root in the valley.` : '',
            caught ? `Seeds caught in the air by a Spriglet: ${caught}.` : '',
          ]
            .filter(Boolean)
            .join(' ')}</p>`
        : ''
    }`
}
