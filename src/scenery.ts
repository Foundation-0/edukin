import { STAKE_GAP } from './living/reach'
import { home, type Block, type Point } from './land'
import { painter, sheet, type Ctx } from './art/pixel'
import { groundPainter, type Ground } from './art/terrain'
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

/**
 * A picture leaning in the wind: its foot stays put and its top moves `sway` pixels sideways, drawn in level
 * bands so every pixel stays whole. `rooted` is how much of the height (from the foot) does not move at all: a
 * flower bends from the ground, a tree only in its crown.
 */
export function stampSway(ctx: Ctx, { x, y, art, scale, flip, alpha }: Sprite, sway: number, rooted = 0) {
  const w = Math.round(art.width * scale),
    h = Math.round(art.height * scale),
    bands = Math.min(12, Math.max(2, Math.floor(h / 3))),
    left = Math.round(x) - Math.floor(w / 2),
    top = Math.round(y) - h
  ctx.save()
  if (alpha) ctx.globalAlpha = alpha
  for (let i = 0; i < bands; i++) {
    const y0 = Math.floor((i * h) / bands),
      y1 = Math.floor(((i + 1) * h) / bands),
      // 1 at the very top, 0 at the foot.
      up = 1 - (y0 + y1) / 2 / h,
      k = rooted >= 1 ? 0 : Math.max(0, (up - rooted) / (1 - rooted)),
      dx = Math.round(sway * k * k)
    const sy = y0 / scale,
      sh = (y1 - y0) / scale
    if (flip) {
      ctx.save()
      ctx.translate(left + w + dx, top + y0)
      ctx.scale(-1, 1)
      ctx.drawImage(art, 0, sy, art.width, sh, 0, 0, w, y1 - y0)
      ctx.restore()
    } else ctx.drawImage(art, 0, sy, art.width, sh, left + dx, top + y0, w, y1 - y0)
  }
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

/**
 * What changes a specimen's picture from moment to moment rather than day to day: the frame of running
 * water, how far the waterwheel has turned, whether the stepping stones are under the river, and the owl.
 */
export interface Motion {
  /** Seconds on the world clock (the waterfall and the mill race run at 8 frames a second). */
  clock?: number
  /** The waterwheel's angle in radians, which the world keeps turning at the speed the river sets. */
  wheel?: number
  /** True when the river is low and the stepping stones stand dry. */
  stonesDry?: boolean
}
/** Frames a second for running water. */
const WATER_FPS = 8

/** How a specimen looks today: the season, its blossom and fruit, and whether a fungus is showing. */
export function lookOf(s: Specimen, sky: Sky, moisture: number, living?: Living, motion?: Motion): Look {
  const look: Look = { season: sky.season }
  if (motion) {
    if (s.taxon === 'waterfall' || s.taxon === 'millrace') look.frame = Math.floor((motion.clock ?? 0) * WATER_FPS)
    if (s.taxon === 'waterwheel') look.angle = motion.wheel ?? 0
    if (s.taxon === 'steppingstones') look.submerged = !motion.stonesDry
  }
  // A tawny owl sits in the hollow oak's hole from dusk, when it wakes to hunt, through the night.
  // Source: RSPB, "Tawny owl" (https://www.rspb.org.uk/birds-and-wildlife/tawny-owl): active at dusk and at night.
  if (s.feature === 'hollow') look.owl = sky.sun.elevation < 0
  // Leaves fill in and turn gradually through the year, a little differently for each tree.
  if (s.kind === 'tree' || s.kind === 'shrub') {
    const { leaf, colour } = leafState(s.taxon, sky.dayOfYear, s.seed)
    look.leaf = leaf
    look.colour = colour
  }
  if (s.kind === 'shrub' || s.taxon === 'apple') {
    look.fruit = fruitState(s, sky.dayOfYear, living?.picked[s.id], sky.day)
    // Once the fruit is forming (unripe or later) the bush draws no blossom, so the map agrees with the close-up.
    look.flowering = inFlower(s, sky.dayOfYear) && (look.fruit === 'flower' || look.fruit === 'bare')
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
export function dress(living: Living, sky = skyAt(Math.floor(living.t), living.seed), motion?: Motion): Placed[] {
  const moisture = soilMoisture(sky.t, living.seed)
  const sprites: Placed[] = []
  for (const s of specimensOf('valley')) {
    if (s.taxon === 'bridge') continue
    if (s.taxon === 'river') {
      for (const dy of [-STAKE_GAP, STAKE_GAP])
        sprites.push({ x: s.x, y: s.y + dy, art: stake(), scale: 1, specimen: s, cast: 'round' })
      continue
    }
    const look = lookOf(s, sky, moisture, living, motion)
    // The picture is painted the first time something looks at it: a world of 1,660 specimens only needs
    // the ones in view for its first frame, and the rest are painted between frames.
    let art: HTMLCanvasElement | undefined
    sprites.push({
      x: s.x,
      // The fence picture ends at the foot of its posts, three pixels above where the old one was painted.
      y: s.taxon === 'fence' ? s.y + 3 : s.y,
      get art() {
        return (art ??= specimenSprite(s, look))
      },
      scale: s.scale,
      specimen: s,
      cast: castOf(s),
    })
  }
  return sprites.sort((a, b) => a.y - b.y)
}

/**
 * The valley's ground (painted a tile at a time, see `Ground`) and the collision box of every specimen.
 * `dress` gives the sprites for a moment.
 */
export function scenery(): { ground: Ground; blocks: Block[] } {
  const { x, y } = home
  // The last few steps to the cottage door.
  const steps = {
    x0: x - 26,
    y0: y - 2,
    x1: x + 3,
    y1: y + 22,
    draw(ctx: Ctx) {
      const { box } = painter(ctx)
      for (let i = 0; i < 4; i++) {
        box(x - 25 + i * 3, y - 1 + i * 5, 18, 4, '#998554')
        box(x - 24 + i * 3, y - 1 + i * 5, 16, 3, '#e9d69d')
      }
    },
  }
  const ground = groundPainter([steps]),
    blocks: Block[] = specimenBlocks('valley')
  return { ground, blocks }
}
