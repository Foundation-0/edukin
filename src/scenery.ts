import { STAKE_GAP } from './living/reach'
import { home, type Block, type Point } from './land'
import { painter, sheet, type Ctx } from './art/pixel'
import { paintField } from './art/terrain'
import { specimenSprite, type Look } from './art/specimens'
import { leafState, skyAt, soilMoisture } from './living/almanac'
import { fruitState, fruiting, inFlower, specimenBlocks, specimensOf } from './living/specimens'
import type { Living, Sky, Specimen, TaxonId } from './living/types'

export interface Sprite extends Point {
  art: HTMLCanvasElement
  scale: number
  flip?: boolean
  priority?: number
  alpha?: number
}
export function stamp(ctx: Ctx, { x, y, art, scale, flip, alpha }: Sprite) {
  const w = Math.round(art.width * scale),
    h = Math.round(art.height * scale)
  ctx.save()
  if (alpha) ctx.globalAlpha = alpha
  ctx.translate(Math.round(x), Math.round(y))
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(art, -Math.floor(w / 2), -h, w, h)
  ctx.restore()
}

/** A specimen's picture standing in the world. A river reach has two (its stakes); most have one. */
export interface Placed extends Sprite {
  specimen: Specimen
  /**
   * The shape that casts its shadow. A tree, bush or rock is round: as deep as it is wide. A patch of
   * flowers or a signboard is a card that shows the Sun its broad side. A wall keeps its length and thins
   * when the Sun is end on, a house is a box, and lily pads, flower patches and fungi lie flat on the
   * ground (their picture is a top view, a few centimetres tall) and cast no upright shadow.
   */
  cast: 'round' | 'card' | 'wall' | 'box' | 'flat'
}

/** How a specimen looks today: the season, its blossom and fruit, and whether a fungus is showing. */
export function lookOf(s: Specimen, sky: Sky, moisture: number, living?: Living): Look {
  const look: Look = { season: sky.season }
  // Leaves fill in and turn gradually through the year, a little differently for each tree.
  if (s.kind === 'tree' || s.kind === 'shrub') {
    const { leaf, colour } = leafState(s.taxon, sky.dayOfYear, s.seed)
    look.leaf = leaf
    look.colour = colour
  }
  if (s.kind === 'shrub' || s.taxon === 'apple') {
    look.fruit = fruitState(s, sky.dayOfYear, living?.picked[s.id], sky.day)
    // Blossom is drawn only while the bush is still in its flower stage (the first ten days or so).
    // Once fruit sets, the single-stage close-up grades unripe, so the map must not promise blossom.
    // Remarks and insect visits still follow the season.
    look.flowering = look.fruit === 'flower'
  } else if (s.kind === 'flower') look.flowering = inFlower(s, sky.dayOfYear)
  else if (s.kind === 'fungus') look.fruiting = fruiting(s, moisture, sky.dayOfYear)
  return look
}

const casts: Partial<Record<TaxonId, Placed['cast']>> = {
  cottage: 'box',
  fence: 'wall',
  waterlily: 'flat',
  signpost: 'card',
}
const castOf = (s: Specimen): Placed['cast'] =>
  casts[s.taxon] ?? (s.kind === 'flower' || s.kind === 'fungus' ? 'flat' : 'round')

let stakeArt: HTMLCanvasElement | undefined
// The two stakes of a measured reach, ten metres apart, that the float is timed between.
function stake() {
  if (stakeArt) return stakeArt
  const ctx = sheet(5, 10),
    { box } = painter(ctx)
  box(0, 0, 5, 10, '#4d3136')
  box(1, 1, 3, 8, '#b86f3f')
  box(1, 1, 2, 7, '#e09a55')
  box(1, 1, 3, 2, '#fff1c4')
  box(1, 4, 3, 2, '#d8493c')
  return (stakeArt = ctx.canvas)
}
export { STAKE_GAP }

/**
 * The picture of every specimen as it stands at the moment in `living`, back to front. Bridges are part of
 * the ground painting. A fungus that is not fruiting stays in the valley in a quiet form (leaf litter, or
 * last year's dried bracket) so it can still be walked up to and examined; its caps show only while it fruits.
 */
export function dress(living: Living, sky = skyAt(Math.floor(living.t), living.seed)): Placed[] {
  const moisture = soilMoisture(sky.t, living.seed)
  const sprites: Placed[] = []
  for (const s of specimensOf('valley')) {
    if (s.taxon === 'bridge') continue
    if (s.taxon === 'river') {
      for (const dy of [-STAKE_GAP, STAKE_GAP])
        sprites.push({ x: s.x, y: s.y + dy, art: stake(), scale: 1, specimen: s, cast: 'round' })
      continue
    }
    const look = lookOf(s, sky, moisture, living)
    sprites.push({
      x: s.x,
      // The fence picture ends at the foot of its posts, three pixels above where the old one was painted.
      y: s.taxon === 'fence' ? s.y + 3 : s.y,
      art: specimenSprite(s, look),
      scale: s.scale,
      specimen: s,
      cast: castOf(s),
    })
  }
  return sprites.sort((a, b) => a.y - b.y)
}

/** The valley's ground and the collision box of every specimen. `dress` gives the sprites for a moment. */
export function scenery() {
  const ground = paintField(),
    { box } = painter(ground.getContext('2d')!)
  // The last few steps to the cottage door.
  const { x, y } = home
  for (let i = 0; i < 4; i++) {
    box(x - 25 + i * 3, y - 1 + i * 5, 18, 4, '#998554')
    box(x - 24 + i * 3, y - 1 + i * 5, 16, 3, '#e9d69d')
  }
  const blocks: Block[] = specimenBlocks('valley')
  return { ground, blocks }
}
