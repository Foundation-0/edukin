/**
 * The sketches page of the field book: the player's own first times, drawn as they happened. Nothing here is a
 * list to complete. There are no empty slots and no count of how many are left to find; a page holds only what
 * the player has done or seen, the newest first, with the question it left them. Wonders they have seen are pinned
 * here as postcards that turn over, and what they explained to a kin is written in their own words.
 *
 * Above them are the things they wondered: every question a kin asked aloud is kept, with the way to go and try it,
 * and once the child has readings or a pattern of their own that answer it, those are written under it. Until then what
 * they have stands there as "So far", with one more thing to look at.
 */
import { sketchArt } from '../art/play'
import { portrait } from '../art/icons'
import { species, type Game, type Id } from '../game'
import { clockText, dateText } from '../living/almanac'
import { WONDERS } from '../curiosity/wonders'
import { answerTo, placeToTry, type AskKey } from '../curiosity/asks'
import { QUESTIONS } from '../curiosity/questions'
import { foundText, placeText } from '../living/readingwords'
import { wonderChances } from '../living/skyview'
import { sightingPicture } from '../patterns/pictures'
import { FIRST_TAGS, PATTERNS, WONDER_TAGS } from '../patterns/tags'
import type { ShowId } from '../physics/shows'
import { FIRSTS, isFirst, type FirstId } from './firsts'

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

/** How the page lies now: the postcards turned over, and whether the older questions are shown. */
export interface SketchView {
  turned: ReadonlySet<string>
  older: boolean
}
/** Questions shown before "Older questions". */
const ASKS = 2

/** One thing a kin wondered: who asked, the question, and either the way to try it or what the child found out. */
function askCard(g: Game, key: AskKey): string {
  const asked = g.curiosity?.asked?.[key],
    who = asked?.who ?? g.lead,
    living = g.living!
  const answer = answerTo(living, key, asked?.at)
  const found = answer.readings
    .slice(0, 2)
    .map((r) => `<p class="sk-found"><b>${esc(foundText(r, living))}</b> <small>${esc(placeText(r, living))}</small></p>`)
    .join('')
  let end: string
  if (answer.done)
    end = `<p class="sk-yes">You found out.</p>${answer.why ? `<p class="sk-found">${esc(answer.why)}</p>` : found}`
  else if (answer.resting) end = `<p class="sk-yes">So far:</p>${found}<p>You have looked at a few now. What do you think?</p>`
  else {
    const plan = placeToTry(g, key)
    end = `${found ? `<p class="sk-yes">So far:</p>${found}` : ''}${answer.next ? `<p>${esc(answer.next)}</p>` : ''}${
      'at' in plan
        ? `<button type="button" class="sk-go" data-act="go" data-id="${plan.at.id}">Go and look</button>`
        : `<small class="sk-wait">${esc(plan.why)}</small>${
            'tool' in plan
              ? `<button type="button" class="sk-go" data-act="find" data-x="${plan.spot.x}" data-y="${plan.spot.y}">Go and find it</button>`
              : ''
          }`
    }`
  }
  return `<article class="sk-ask${answer.done ? ' is-done' : ''}" id="fb-ask-${key}" tabindex="-1">${portrait({ id: who })}
    <div><small>${esc(species[who].name)} wondered</small><h3>${esc(QUESTIONS[key]!.ask)}</h3>${end}</div></article>`
}
/** The questions kept so far: the open ones first, the newest at the top. */
function wondered(g: Game, view: SketchView): string {
  if (!g.living) return ''
  const heard = [...(g.curiosity?.wonderings ?? [])].reverse().filter((k) => QUESTIONS[k])
  if (!heard.length) return ''
  const done = (k: AskKey) => {
    const a = answerTo(g.living!, k, g.curiosity?.asked?.[k]?.at)
    return a.done || !!a.resting
  }
  const all = [...heard.filter((k) => !done(k)), ...heard.filter(done)],
    shown = view.older ? all : all.slice(0, ASKS)
  return `<section class="sk-asks"><h2>Things we wondered</h2>${shown.map((k) => askCard(g, k)).join('')}
    ${shown.length < all.length ? '<button type="button" class="sk-older" data-act="older">Older questions</button>' : ''}</section>`
}

/** The back of a wonder's postcard: why it happened, and how to see it again. */
export function postcardBack(g: Game, id: keyof typeof WONDERS): string {
  const w = WONDERS[id]
  const soon = wonderChances(g).find((c) => c.id === id && (c.now || c.next !== undefined))
  return `<p>${esc(w.explain)}</p>
    <h3>See it again</h3><p>${esc(w.when)}</p>
    <ul>${w.look.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    ${soon ? `<p class="sk-soon">${esc(soon.now ? 'It is happening now. Go and look!' : `${soon.line}.`)}</p>` : ''}`
}

/**
 * The show of a kin that answers the question a first time left open (src/physics/shows.ts). Seeds shaken from a
 * clock, and leaves from a tree, both go where the wind goes unless something stands in its way.
 */
const ANSWERS: Partial<Record<FirstId, ShowId>> = {
  'first-far': 'show-downwind',
  'first-shake': 'show-lee',
  'first-puff': 'show-lee',
  'first-lift': 'show-rise',
  'first-water': 'show-outside',
}
/** The sketches whose question a pattern really answers. */
const SETTLED = new Set<FirstId>(['first-puff', 'first-shake', 'first-lift'])
/**
 * A question a sketch left open that the child has since answered for themselves. It stands there in the sentence they
 * picked for their kin, and with a way to the page of the pattern behind it once they have worked that out too.
 */
function workedOut(g: Game, id: FirstId): string {
  // The shelter of a tree belongs with the shaken tree. A child who never shook one finds it by their first clock.
  const elsewhere = id === 'first-puff' && g.play?.firsts['first-shake'] !== undefined,
    line = elsewhere ? undefined : toldOf(g).find((e) => e.id === ANSWERS[id])?.line,
    // One about the kin itself has no pattern behind it.
    p = id in FIRST_TAGS ? FIRST_TAGS[id as keyof typeof FIRST_TAGS].pattern : undefined,
    page = SETTLED.has(id) && !!p && (g.linked ?? []).includes(p)
  return `${line ? `<p class="sk-know">I worked it out: ${esc(line)}</p>` : ''}${
    page && p
      ? `<button type="button" class="sk-link" data-act="page" data-id="fb-pg-${p}">${line ? 'See it in other places' : 'You worked it out'}: ${esc(PATTERNS[p].name)}</button>`
      : ''
  }`
}

export function sketchesPage(g: Game, view: SketchView = { turned: new Set(), older: false }): string {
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
      html: `<article class="sk-card sk-wondercard${view.turned.has(id) ? ' is-turned' : ''}" id="fb-postcard-${id}" tabindex="-1" data-act="turn" data-id="${id}" style="--tilt:${((i++ * 37) % 5) - 2}deg">
        <img class="pixel" alt="" src="${sightingPicture('wonder:' + id, WONDER_TAGS[id as keyof typeof WONDER_TAGS].field)}">
        <div><h2>${esc(w.name)}</h2>
          <div class="sk-face"${view.turned.has(id) ? ' hidden' : ''}><p>${esc(w.saw)}</p>
          <p class="sk-wonder">${esc(w.ask)}</p>
          <small>${esc(dateText(t))}, ${esc(clockText(t))}</small></div>
          <div class="sk-reverse"${view.turned.has(id) ? '' : ' hidden'}>${view.turned.has(id) ? postcardBack(g, id as keyof typeof WONDERS) : ''}</div>
          <button type="button" class="sk-turn" data-act="turn" data-id="${id}" aria-expanded="${view.turned.has(id)}" aria-label="${esc(w.name)}, the back of the postcard">${view.turned.has(id) ? 'Turn it back' : 'Turn it over'}</button></div>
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
  const asks = wondered(g, view)
  if (!items.length && !asks)
    return `<p class="sk-empty">Nothing here yet. This page fills itself in while you poke about outside.</p>`
  items.sort((a, b) => b.t - a.t)
  const sown = g.play?.sown.length ?? 0,
    caught = g.play?.tally.caught ?? 0
  return `${asks}<div class="sk-pages">${items.map((x) => x.html).join('')}</div>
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
