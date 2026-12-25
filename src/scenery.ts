import { STAKE_GAP } from './living/reach'
import { home, type Block, type Point } from './land'
import { painter, sheet, type Ctx } from './art/pixel'
import { kept, tabled } from './engine/table'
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
  /**
   * An empty margin round the picture to the left, to the right and above, in painted pixels: room for an ear that
   * blows out. The picture is as large, and stands where it would, as if it had none.
   */
  pad?: number
}
export function stamp(ctx: Ctx, { x, y, art, scale, flip, alpha, pad = 0 }: Sprite) {
  const w = Math.round((art.width - 2 * pad) * scale),
    h = Math.round((art.height - pad) * scale)
  ctx.save()
  if (alpha) ctx.globalAlpha = alpha
  ctx.translate(Math.round(x), Math.round(y))
  if (flip) ctx.scale(-1, 1)
  if (pad) {
    // The margin is drawn at the exact scale of the picture in it, so each pixel of that is chosen as it was without.
    const kx = w / (art.width - 2 * pad),
      ky = h / (art.height - pad)
    ctx.drawImage(art, -Math.floor(w / 2) - pad * kx, -h - pad * ky, art.width * kx, art.height * ky)
  } else ctx.drawImage(art, -Math.floor(w / 2), -h, w, h)
  ctx.restore()
}

/**
 * A picture leaning in the wind: its foot stays put and its top moves `sway` pixels sideways, drawn in level
 * bands so every pixel stays whole. `rooted` is how much of the height (from the foot) does not move at all: a
 * flower bends from the ground, a tree only in its crown.
 *
 * A plant leaning a given number of pixels is the same picture every time, so it is painted once by `lean`
 * below and stamped whole from the table after that (src/engine/table.ts): one image call, not a dozen.
 *
 * A plant drawn see-through (the player is standing behind it) is still drawn the long way. The browser blends a
 * whole picture and a strip cut from one by slightly different arithmetic, a colour level apart, and the two ways
 * of drawing are kept the same to the pixel (tests/engine.mjs). There are never more than a few such plants.
 */
export function stampSway(ctx: Ctx, sprite: Sprite, sway: number, rooted = 0) {
  const { x, y, art, scale, flip, alpha } = sprite
  if (alpha || !tabled()) return lean(ctx, sprite, sway, rooted)
  const w = Math.round(art.width * scale),
    h = Math.round(art.height * scale),
    // No band moves further than the top does.
    reach = Math.abs(sway),
    half = Math.floor(w / 2)
  const done = kept().get(art, `${scale}|${flip ? 1 : 0}|${sway}|${rooted}`, w + 2 * reach, h, (pen) =>
    lean(pen, { x: reach + half, y: h, art, scale, flip }, sway, rooted),
  )
  if (!done) return lean(ctx, sprite, sway, rooted)
  ctx.drawImage(done.canvas, Math.round(x) - half - reach, Math.round(y) - h)
}
/**
 * The same picture held another way: squashed or drawn up, leaning about its feet, shifted a little (see `Pose` in
 * src/play/kinlife.ts), and lower as it swims. With `sway` its top streams in the wind besides.
 */
export function stampPosed(ctx: Ctx, sprite: Sprite, pose: { sy: number; rot: number; dx: number; dip?: number }, sway = 0, rooted = 0) {
  const at = { ...sprite, x: 0, y: 0 },
    h = Math.max(1, Math.round((sprite.art.height - (sprite.pad ?? 0)) * sprite.scale))
  ctx.save()
  const x = Math.round(sprite.x + pose.dx),
    y = Math.round(sprite.y),
    dip = Math.round(pose.dip ?? 0)
  if (dip > 0) {
    // As it swims it is lower by that much, and what is under the water is not seen.
    ctx.beginPath()
    ctx.rect(x - h * 2, y - h * 3, h * 4, h * 3)
    ctx.clip()
  }
  ctx.translate(x, y + dip)
  if (pose.rot) ctx.rotate(pose.rot)
  // Whole pixels tall, so that a squashed picture keeps clean rows.
  ctx.scale(1, Math.round(h * pose.sy) / h)
  if (sway) stampSway(ctx, at, sway, rooted)
  else stamp(ctx, at)
  ctx.restore()
}
/** Where the level bands of a picture `h` tall begin: band `i` runs from `cut(i)` to `cut(i + 1)`. */
const bandsOf = (h: number) => Math.min(12, Math.max(2, Math.floor(h / 3)))
/**
 * The picture at the size it is drawn. A tree stands larger or smaller than it was painted, so each pixel drawn
 * has to choose a painted one to show. That choice is made here once, at one fixed place, and kept: made afresh
 * wherever the tree happens to stand on the screen, a pixel falling exactly between two painted ones could come
 * out either way as the view moved. A picture drawn at its painted size is itself, and one too large to keep
 * gives nothing (it is sized where it stands, as before).
 */
function sized(art: HTMLCanvasElement, scale: number, w: number, h: number): HTMLCanvasElement | undefined {
  if (scale === 1) return art
  return kept().get(art, `size|${scale}`, w, h, (pen) => {
    const bands = bandsOf(h)
    for (let i = 0; i < bands; i++) {
      const y0 = Math.floor((i * h) / bands),
        y1 = Math.floor(((i + 1) * h) / bands)
      pen.drawImage(art, 0, y0 / scale, art.width, (y1 - y0) / scale, 0, y0, w, y1 - y0)
    }
  })?.canvas
}
/** The leaning picture drawn the long way, a band at a time. What the table keeps is painted by this. */
export function lean(ctx: Ctx, { x, y, art, scale, flip, alpha }: Sprite, sway: number, rooted = 0) {
  const w = Math.round(art.width * scale),
    h = Math.round(art.height * scale),
    bands = bandsOf(h),
    left = Math.round(x) - Math.floor(w / 2),
    top = Math.round(y) - h
  // Bands are cut from the picture at its drawn size, a whole number of rows each: nothing is left to choose.
  const whole = sized(art, scale, w, h),
    from = whole ?? art,
    rows = whole ? 1 : 1 / scale
  ctx.save()
  if (alpha) ctx.globalAlpha = alpha
  for (let i = 0; i < bands; i++) {
    const y0 = Math.floor((i * h) / bands),
      y1 = Math.floor(((i + 1) * h) / bands),
      // 1 at the very top, 0 at the foot.
      up = 1 - (y0 + y1) / 2 / h,
      k = rooted >= 1 ? 0 : Math.max(0, (up - rooted) / (1 - rooted)),
      dx = Math.round(sway * k * k)
    const sy = y0 * rows,
      sh = (y1 - y0) * rows
    if (flip) {
      ctx.save()
      ctx.translate(left + w + dx, top + y0)
      ctx.scale(-1, 1)
      ctx.drawImage(from, 0, sy, from.width, sh, 0, 0, w, y1 - y0)
      ctx.restore()
    } else ctx.drawImage(from, 0, sy, from.width, sh, left + dx, top + y0, w, y1 - y0)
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
