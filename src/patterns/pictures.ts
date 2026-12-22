/** Small page-corner pictures for the places a pattern was seen: one per field, in the sketchbook's pencil style. */
import { painter, sheet } from '../art/pixel'
import { sketchArt } from '../art/play'
import { showSketch } from '../art/shows'
import { isShowId } from '../physics/shows'
import { isFirst, FIRSTS } from '../play/firsts'
import { wonderArt } from '../art/wonderart'
import { WONDERS } from '../curiosity/wonders'
import type { WonderId } from '../curiosity/types'
import type { Field } from './tags'

const SIZE = 24
const made = new Map<string, string>()

function fieldArt(field: Field): string {
  const hit = made.get(field)
  if (hit) return hit
  const ctx = sheet(SIZE, SIZE),
    { box, oval, line, shape } = painter(ctx)
  const ink = '#6a4b2f',
    soft = '#a88b63',
    green = '#5f9a4a',
    blue = '#5d9bc4',
    pale = '#bfe0f2'
  box(0, 0, SIZE, SIZE, '#d9c79c')
  box(1, 1, SIZE - 2, SIZE - 2, '#f7edd3')
  if (field === 'water') {
    for (const [y, x] of [[8, 3], [13, 6], [18, 3]] as const) {
      line(x, y, x + 4, y - 2, blue)
      line(x + 4, y - 2, x + 8, y, blue)
      line(x + 8, y, x + 12, y - 2, blue)
      line(x + 12, y - 2, x + 16, y, blue)
    }
    oval(18, 5, 2, 2, pale)
  } else if (field === 'fire') {
    shape('#e2483d', 12, 3, 18, 13, 16, 20, 8, 20, 6, 13)
    shape('#ffb33a', 12, 8, 15, 14, 14, 19, 10, 19, 9, 14)
    shape('#ffe9a6', 12, 13, 13, 17, 11, 17)
    line(5, 21, 19, 21, ink)
  } else if (field === 'air') {
    for (const [y, x] of [[7, 3], [12, 5], [17, 3]] as const) {
      line(x, y, x + 12, y, soft)
      oval(x + 14, y - 1, 2, 2, soft)
      box(x + 14, y - 1, 1, 1, '#f7edd3')
    }
    box(18, 14, 3, 1, '#ffffff')
    box(19, 13, 1, 1, ink)
  } else if (field === 'plants') {
    line(12, 20, 12, 9, green, 2)
    shape(green, 12, 12, 19, 7, 20, 11, 14, 13)
    shape(green, 12, 14, 5, 9, 4, 13, 10, 16)
    box(5, 21, 14, 1, soft)
  } else if (field === 'rock') {
    oval(9, 15, 6, 5, ink)
    oval(9, 15, 5, 4, '#a9a9b8')
    oval(17, 17, 4, 3, ink)
    oval(17, 17, 3, 2, '#8f8fa0')
    box(7, 12, 3, 1, '#d4d4e0')
  } else if (field === 'sky') {
    oval(8, 8, 4, 4, '#e0a020')
    oval(8, 8, 3, 3, '#ffd24a')
    oval(15, 16, 6, 3, ink)
    oval(15, 16, 5, 2, '#ffffff')
    oval(10, 17, 4, 2, ink)
    oval(10, 17, 3, 1, '#ffffff')
  } else if (field === 'animals') {
    // A paw print: a pad and four toes.
    oval(12, 15, 5, 4, ink)
    oval(12, 15, 4, 3, soft)
    for (const [x, y] of [[5, 9], [9, 5], [15, 5], [19, 9]] as const) {
      oval(x, y, 2, 2, ink)
      oval(x, y, 1, 1, soft)
    }
  } else {
    // sparks
    line(14, 3, 8, 11, '#e0a020', 2)
    line(8, 11, 15, 12, '#e0a020', 2)
    line(15, 12, 9, 21, '#e0a020', 2)
    line(14, 3, 8, 11, '#ffd24a')
    line(8, 11, 15, 12, '#ffd24a')
    line(15, 12, 9, 21, '#ffd24a')
  }
  const url = ctx.canvas.toDataURL()
  made.set(field, url)
  return url
}

/** The picture for one sighting: the player's own sketch of a first time or a wonder, else the field's small drawing. */
export function sightingPicture(source: string, field: Field): string {
  const [kind, id, what] = source.split(':')
  if (kind === 'first' && isFirst(id)) return sketchArt(FIRSTS[id].icon).toDataURL()
  if (kind === 'wonder' && Object.hasOwn(WONDERS, id)) return wonderArt(id as WonderId).toDataURL()
  // Something explained to a kin after a show of its own: the sketch of that show.
  const show = kind === 'told' ? what : kind === 'show' ? id : undefined
  if (isShowId(show)) return showSketch(show)
  return fieldArt(field)
}
