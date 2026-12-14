// The field book's map page, and the Wonderings and Wonders pages. Pure functions that return HTML:
// the field book owns clicks and focus. Data that lives in other modules (wonder definitions,
// questions) is passed in, so these pages can be tested on their own.
import type { Game } from '../game'
import { LANDMARKS, BOUNDS, PLACES, PLACE_ORDER, RIVER_HEAD } from './geography'
import { river, riverWidth, trails } from '../land'
import { dateText } from '../living/almanac'
import { investigations } from '../living/investigations'
import { specimen } from '../living/specimens'
import { METRES_PER_UNIT, type InvestigationId, type PatternId, type TaxonId } from '../living/types'
import { CELL_SIZE, EXPLORE_COLS, EXPLORE_ROWS, exploredFraction, isExplored } from './explore'
import type { Curiosity, PlaceId, WonderId } from './types'

const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** What the map needs to know about a wonder: its name and where it shows. */
export interface WonderLook {
  name: string
  where: string
}
export interface WonderText extends WonderLook {
  explain: string
  look: string[]
}
export type QuestionTable = Partial<Record<InvestigationId | PatternId, { ask: string; near: unknown }>>
/** Returns the image source for a taxon's picture. Passed in so this module stays free of the canvas. */
export type TaxonPicture = (taxon: TaxonId) => string

const emptyCuriosity = (): Curiosity => ({
  emerged: {},
  signs: {},
  wonders: {},
  explored: '',
  places: [],
  wonderings: [],
})
const curiosityOf = (g: Game): Curiosity => g.curiosity ?? emptyCuriosity()

/** The wonders the player has seen at least once, in the order they were first seen. */
export function seenWonders(c: Curiosity): WonderId[] {
  return (Object.keys(c.wonders) as WonderId[])
    .filter((id) => (c.wonders[id]?.length ?? 0) > 0)
    .sort((a, b) => (c.wonders[a]![0] ?? 0) - (c.wonders[b]![0] ?? 0))
}

// ---------- the map ----------

const PAD = 40
const f = (n: number) => String(Math.round(n * 10) / 10)

/** Fog over every cell not yet explored, as one path of row runs. */
function fogPath(c: Curiosity): string {
  const { w, h } = CELL_SIZE
  let d = ''
  for (let row = 0; row < EXPLORE_ROWS; row++) {
    let start = -1
    for (let col = 0; col <= EXPLORE_COLS; col++) {
      const fog = col < EXPLORE_COLS && !isExplored(c, col, row)
      if (fog && start < 0) start = col
      if (!fog && start >= 0) {
        d += `M${f(-BOUNDS.halfW + start * w)} ${f(-BOUNDS.halfH + row * h)}h${f((col - start) * w)}v${f(h)}h${f(-(col - start) * w)}z`
        start = -1
      }
    }
  }
  return d
}
/** The river from its head to the south edge, as a polyline. */
function riverPath(): string {
  const pts: string[] = []
  for (let y = RIVER_HEAD.y; y <= BOUNDS.halfH; y += 24) pts.push(`${f(river(y))} ${f(y)}`)
  return 'M' + pts.join('L')
}
function millRacePath(): string {
  const { from, to, offset } = LANDMARKS.millRace
  const pts: string[] = []
  for (let y = from; y <= to; y += 15) {
    const bulge = Math.sin(((y - from) / (to - from)) * Math.PI)
    pts.push(`${f(river(y) + offset * bulge)} ${f(y)}`)
  }
  return 'M' + pts.join('L')
}

/**
 * The hand-drawn map page: an inline SVG in world units (1 unit = 0.5 m) with fog over what you have
 * not walked through, the river, trails and pond, names only for places you have visited, a pin for
 * each thing you have examined and each wonder you have seen, you, a north arrow and a scale bar.
 * `wonders` supplies names and places for the wonder pins.
 */
export function renderMapPage(g: Game, wonders: Partial<Record<WonderId, WonderLook>> = {}): string {
  const c = curiosityOf(g)
  const { halfW, halfH } = BOUNDS
  const visited = c.places.filter((id) => PLACES[id])
  const fraction = exploredFraction(c)

  // Pins for examined specimens: one path of round dots, however many there are.
  const dots: string[] = []
  for (const id of g.living?.seen ?? []) {
    const s = specimen(id)
    if (s && Math.abs(s.x) < halfW && Math.abs(s.y) < halfH) dots.push(`M${f(s.x)} ${f(s.y)}h0`)
  }
  // Pins for seen wonders that belong to a named place: a small diamond with a title.
  const seen = seenWonders(c)
  const diamonds = seen
    .map((id, i) => {
      const look = wonders[id],
        place = look && PLACES[look.where as PlaceId]
      if (!look || !place) return ''
      const x = place.x + (i % 3) * 36 - 36,
        y = place.y - 30 - Math.floor(i / 3) * 36
      return `<path class="mb-wonder" d="M${f(x)} ${f(y - 20)}l16 20l-16 20l-16 -20z"><title>${esc(look.name)}</title></path>`
    })
    .join('')

  const names = visited
    .map((id) => `<text class="mb-name" x="${PLACES[id].x}" y="${PLACES[id].y}">${esc(PLACES[id].name)}</text>`)
    .join('')
  const pond = LANDMARKS.pond
  const hero = g.position
  const barLen = 100 / METRES_PER_UNIT // 100 m in units
  const bx = -halfW + 70,
    by = halfH - 70
  const label = `Map of the valley. You have explored ${Math.round(fraction * 100)} percent. ${
    visited.length ? `Places visited: ${visited.map((id) => PLACES[id].name).join(', ')}.` : 'No places named yet.'
  } North is at the top.`

  const svg = `<svg class="mb-map" viewBox="${-halfW - PAD} ${-halfH - PAD} ${halfW * 2 + PAD * 2} ${halfH * 2 + PAD * 2}"
      role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">
    <rect class="mb-paper" x="${-halfW}" y="${-halfH}" width="${halfW * 2}" height="${halfH * 2}"/>
    <path class="mb-river" d="${riverPath()}" stroke-width="${Math.round(riverWidth(0) * 2)}"/>
    <path class="mb-race" d="${millRacePath()}"/>
    <ellipse class="mb-pond" cx="${pond.x}" cy="${pond.y}" rx="${pond.rx}" ry="${pond.ry}"/>
    <path class="mb-trail" d="${trails.join(' ')}"/>
    <path class="mb-fog" d="${fogPath(c)}"/>
    <rect class="mb-frame" x="${-halfW}" y="${-halfH}" width="${halfW * 2}" height="${halfH * 2}"/>
    ${names}
    ${dots.length ? `<path class="mb-pin" d="${dots.join('')}"/>` : ''}
    ${diamonds}
    <circle class="mb-hero" cx="${f(hero.x)}" cy="${f(hero.y)}" r="22"/>
    <circle class="mb-hero-dot" cx="${f(hero.x)}" cy="${f(hero.y)}" r="9"/>
    <g class="mb-north" transform="translate(${halfW - 90} ${-halfH + 150})">
      <path d="M0 -90L24 0L0 -18L-24 0Z"/><text y="48" text-anchor="middle">N</text>
    </g>
    <g class="mb-scale" transform="translate(${bx} ${by})">
      <path d="M0 -14V14M${barLen} -14V14M0 0H${barLen}"/>
      <text x="${barLen / 2}" y="-26" text-anchor="middle">100 m</text>
    </g>
  </svg>`

  const places = visited.length
    ? `<p class="fb-small">Places you have been: ${esc(visited.map((id) => PLACES[id].name).join(', '))}.</p>`
    : '<p class="fb-small">The map has no names yet. Walk somewhere new and the place gets its name.</p>'
  const unseenPlaces = PLACE_ORDER.length - visited.length
  return `<div class="fb-lead"><b>${Math.round(fraction * 100)} percent of the map explored</b>
      <span>${unseenPlaces ? `${plural(unseenPlaces, 'place')} still unnamed` : 'Every place named'}</span></div>
    <div class="fb-meter" role="img" aria-label="${Math.round(fraction * 100)} percent explored"><i style="width:${fraction * 100}%"></i></div>
    <figure class="mb-figure">${svg}
      <figcaption>North is at the top. This bar is 100 m. How long would it take you to walk to the summit?</figcaption></figure>
    ${places}
    <p class="fb-small">Dots are things you have examined. Diamonds are wonders you have seen. The fog lifts where you walk.</p>`
}

// ---------- Wonderings ----------

/**
 * Questions the companions have wondered aloud. Each one points at the investigation or pattern that
 * answers it, and is ticked once the player has a reading or has found the pattern.
 */
export function renderWonderingsPage(g: Game, questions: QuestionTable, picture?: TaxonPicture): string {
  const c = curiosityOf(g),
    living = g.living
  const heard = c.wonderings.filter((id) => questions[id])
  if (!heard.length)
    return `<p class="fb-empty">No wonderings yet. Walk near trees, rocks and water, and a companion may ask a question out loud. It will be kept here until you can answer it.</p>`
  const answered = (id: InvestigationId | PatternId) =>
    !!living &&
    (living.patterns.includes(id as PatternId) || living.readings.some((r) => r.investigation === id))
  const done = heard.filter(answered).length
  const isPattern = (id: string) => !(id in investigations)
  // The picture is of the thing the companion was looking at: the first one near that the child has named,
  // else the first near. A question about no particular thing falls back to a plain mark.
  const known = living?.known ?? []
  const subject = (id: InvestigationId | PatternId): TaxonId | undefined => {
    const near = (questions[id]?.near ?? []) as TaxonId[]
    return Array.isArray(near) ? (near.find((t) => known.includes(t)) ?? near[0]) : undefined
  }
  const card = (id: InvestigationId | PatternId) => {
    const ok = answered(id),
      q = questions[id]!
    const target = isPattern(id) ? 'patterns' : 'readings'
    const what = picture ? subject(id) : undefined
    const lead = what
      ? `<span class="mb-tick mb-pic" aria-hidden="true"><img class="pixel" alt="" src="${esc(picture!(what))}">${ok ? '<i>&#10003;</i>' : ''}</span>`
      : `<span class="mb-tick" aria-hidden="true">${ok ? '&#10003;' : '?'}</span>`
    return `<li class="mb-wondering${ok ? ' done' : ''}">
      ${lead}
      <div><p>${esc(q.ask)}</p>
        <small>${ok ? 'You found the answer.' : isPattern(id) ? 'A pattern answers this one.' : 'A reading answers this one.'}</small>
        ${ok ? '' : `<button class="action ghost" data-act="wondering" data-id="${esc(id)}" data-tab="${target}">Where to look</button>`}</div></li>`
  }
  return `<div class="fb-lead"><b>${done} of ${heard.length} wonderings answered</b>
      <span>${heard.length - done ? 'Each one has an answer you can measure' : 'You answered every one'}</span></div>
    <ul class="mb-wonderings">${heard.map(card).join('')}</ul>`
}

// ---------- Wonders ----------

/** Wonders the player has seen, with the explanation and what to look for. Unseen ones only get a count. */
export function renderWondersPage(g: Game, defs: Partial<Record<WonderId, WonderText>>): string {
  const c = curiosityOf(g)
  const total = Object.keys(defs).length
  const seen = seenWonders(c).filter((id) => defs[id])
  const more = total - seen.length
  const card = (id: WonderId) => {
    const d = defs[id]!,
      times = c.wonders[id] ?? []
    return `<article class="fb-card found mb-wonder-card" id="fb-wonder-${id}" tabindex="-1">
      <header><div><h2>${esc(d.name)}</h2><small>Seen ${plural(times.length, 'time')}, first on ${esc(dateText(times[0] ?? 0))}</small></div></header>
      <p>${esc(d.explain)}</p>
      <div class="fb-explain"><b>How to look for it</b><ul>${d.look.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div></article>`
  }
  const tail = more > 0 ? `<p class="mb-more">There are more out there.</p>` : '<p class="mb-more">You have seen them all.</p>'
  if (!seen.length)
    return `<p class="fb-empty">You have not seen a wonder yet. Some things happen only when the weather, the season and the time of day all line up. Keep your eyes open.</p>${tail}`
  return `<div class="fb-lead"><b>${seen.length} ${seen.length === 1 ? 'wonder' : 'wonders'} seen</b>
      <span>${more > 0 ? `${more} more to find` : 'All found'}</span></div>
    ${seen.map(card).join('')}${tail}`
}
