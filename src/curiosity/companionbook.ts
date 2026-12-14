// What the Companions page tells the child about a companion who has not come out yet. Pure: returns HTML.
// Each one gets its own sign line, whether and where its sign was seen, and its learning progress, so five
// hidden companions never look alike.
import type { Game, Id } from '../game'
import { species } from '../game'
import { clockText, dateText } from '../living/almanac'
import { DAY, YEAR_DAYS, type Minutes } from '../living/types'
import { PLACES, placeAt } from './geography'
import { RULES, progressOf } from './emergence'
import { LORE } from './lore'

const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function when(t: Minutes, now: Minutes): string {
  const [date, year] = dateText(t).split(', ')
  const sameYear = Math.floor(t / DAY / YEAR_DAYS) === Math.floor(now / DAY / YEAR_DAYS)
  return `${date}${sameYear ? '' : `, ${year}`}, ${clockText(t)}`
}

/** The sign line (seen or not, and where) followed by the learning needs with their counts. */
export function unmetCompanionClues(g: Game, id: Id, now: Minutes): string {
  const lore = LORE[id],
    sp = species[id]
  const seenAt = g.curiosity?.signs[id]
  const where = PLACES[g.curiosity?.signPlaces?.[id] ?? placeAt(RULES[id].spots[0])].name
  const sign =
    seenAt === undefined
      ? `<p class="fb-fair"><b>Look for</b> ${esc(lore.sign)}</p>
         <p class="fb-small">You have not seen it yet. Learn something about ${esc(sp.domain.toLowerCase())} and it may show itself.</p>`
      : `<p class="fb-fair"><b>You saw</b> ${esc(lore.sign)}</p>
         <p class="fb-small">${esc(when(seenAt, now))}, near ${esc(where)}. ${esc(lore.signHint)}</p>`
  const lines = progressOf(g, id)
    .map(
      (n) =>
        `<li class="${n.done ? '' : 'empty'}"><b>${esc(n.label)}</b><span>${n.done ? 'Done' : `${n.have} of ${n.need}`}</span></li>`,
    )
    .join('')
  return `${sign}<ol class="fb-slots">${lines}</ol>`
}
