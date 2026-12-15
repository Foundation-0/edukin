// The wider valley: height of the ground, water, cliffs, trails, places and the two gates
// (Echo Cave, the stepping stones). Geography is imported first on purpose: it and land.ts import each other.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BOUNDS,
  LANDMARKS,
  PLACES,
  PLACE_ORDER,
  RIVER_HEAD,
  heightAt,
  placeAt,
} from '../src/curiosity/geography'
import {
  STONES_OPEN_BELOW,
  STONE_RADIUS,
  Trails,
  bridges,
  halfH,
  halfW,
  home,
  raceCentre,
  region,
  river,
  riverWidth,
  steppingStones,
  steppingStonesOpen,
  trailLines,
  water,
  wild,
  type Point,
} from '../src/land'
import { buildHeightGrid, sampleHeight } from '../src/art/terrain'
import { riverFactor } from '../src/living/almanac'

const tan30 = Math.tan((30 * Math.PI) / 180)
const slopeAt = (x: number, y: number) => {
  // metres up per metre along: 1 unit = 0.5 m, so 8 units across are 4 m
  const gx = (heightAt(x + 4, y) - heightAt(x - 4, y)) / 4,
    gy = (heightAt(x, y + 4) - heightAt(x, y - 4)) / 4
  return Math.hypot(gx, gy)
}

test('the land is as big as BOUNDS says', () => {
  assert.equal(halfW, BOUNDS.halfW)
  assert.equal(halfH, BOUNDS.halfH)
  const t = new Trails([])
  assert.equal(t.cols * Trails.step, halfW * 2)
  assert.equal(t.rows * Trails.step, halfH * 2)
})

test('height: summit, waterfall drop, stone ring, old valley', () => {
  // Summit: 170 to 190 m near the landmark.
  const s = LANDMARKS.summit
  let top = -Infinity
  for (let dx = -40; dx <= 40; dx += 8) for (let dy = -40; dy <= 40; dy += 8) top = Math.max(top, heightAt(s.x + dx, s.y + dy))
  assert.ok(top >= 170 && top <= 190, `summit ${top}`)
  assert.ok(heightAt(s.x, s.y) >= 170, 'the landmark itself is on the top')
  // Nothing on the map is higher than the summit by more than a crag.
  let max = -Infinity
  for (let y = -BOUNDS.halfH; y <= BOUNDS.halfH; y += 24)
    for (let x = -BOUNDS.halfW; x <= BOUNDS.halfW; x += 24) max = Math.max(max, heightAt(x, y))
  assert.ok(max <= 190, `highest ground ${max}`)
  // The falls: the river surface drops 15 to 20 m between just above and just below the head.
  const drop = heightAt(RIVER_HEAD.x, RIVER_HEAD.y - 6) - heightAt(RIVER_HEAD.x, RIVER_HEAD.y + 6)
  assert.ok(drop >= 15 && drop <= 20, `drop ${drop}`)
  // The stone ring spans under 12 m of height.
  let lo = Infinity,
    hi = -Infinity
  for (let a = 0; a < 360; a += 5)
    for (let r = 0; r <= 60; r += 4) {
      const h = heightAt(-77 + r * Math.cos((a * Math.PI) / 180), -328 + r * Math.sin((a * Math.PI) / 180))
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
    }
  assert.ok(hi - lo < 12, `ring spans ${hi - lo} m`)
  // The old valley south of y = -204 is within 3 m of the meadow.
  for (let y = -204; y <= 468; y += 6)
    for (let x = -620; x <= 620; x += 6) assert.ok(Math.abs(heightAt(x, y)) <= 3, `valley (${x}, ${y}) = ${heightAt(x, y)}`)
  assert.equal(heightAt(5, 5), heightAt(5, 5), 'deterministic')
})

test('slopes: few cliffs, and every trail can be walked up', () => {
  // The old ridge was steeper than 30 degrees on 10.6 % of the map (measured 8 units apart).
  let steep = 0,
    total = 0
  for (let y = -BOUNDS.halfH; y < BOUNDS.halfH; y += 8)
    for (let x = -BOUNDS.halfW; x < BOUNDS.halfW; x += 8) {
      total++
      if (slopeAt(x, y) > tan30) steep++
    }
  assert.ok(steep / total < 0.06, `${((100 * steep) / total).toFixed(1)} % of the map is steeper than 30 degrees`)
  assert.ok(steep > 0, 'there are still real crags')
  // Along every trail the ground climbs less than 30 degrees over any 60 units (30 m) of path.
  trailLines().forEach((line, k) => {
    for (let i = 0; i < line.length; i++)
      for (let j = i + 1; j < line.length; j++) {
        const d = Math.hypot(line[j].x - line[i].x, line[j].y - line[i].y)
        if (d < 60) continue
        const grade = Math.abs(heightAt(line[j].x, line[j].y) - heightAt(line[i].x, line[i].y)) / (d * 0.5)
        assert.ok(grade <= tan30, `trail ${k} climbs ${((Math.atan(grade) * 180) / Math.PI).toFixed(0)} degrees near (${Math.round(line[i].x)}, ${Math.round(line[i].y)})`)
        break
      }
  })
})

test('water: the river begins at the falls, plus a pool, a pond and a mill race', () => {
  const oldRule = (x: number, y: number) => Math.abs(x - river(y)) < riverWidth(y)
  // No river north of the head, in any column.
  for (let y = -BOUNDS.halfH; y < RIVER_HEAD.y; y += 6)
    for (let x = -BOUNDS.halfW; x <= BOUNDS.halfW; x += 6) assert.ok(!water(x, y), `water at (${x}, ${y}) above the falls`)
  assert.ok(water(river(-700), -700), 'the river runs below the head')
  // The old valley's river is the old rule exactly.
  for (let y = -468; y <= 468; y += 4) for (let x = -620; x <= 620; x += 4) assert.equal(water(x, y), oldRule(x, y), `(${x}, ${y})`)
  // The plunge pool is wider than the river and lies south of the head.
  const pool = LANDMARKS.plungePool
  assert.ok(water(pool.x, pool.y))
  assert.ok(water(pool.x + 55, pool.y) && !oldRule(pool.x + 55, pool.y), 'the pool bulges past the river')
  // The pond.
  const pd = LANDMARKS.pond
  assert.ok(water(pd.x, pd.y) && water(pd.x + pd.rx * 0.9, pd.y) && !water(pd.x + pd.rx * 1.1, pd.y))
  assert.ok(!water(pd.x, pd.y + pd.ry * 1.1))
  // The mill race: a channel `offset` east of the river, joined to it at both ends.
  const { from, to, offset } = LANDMARKS.millRace
  const mid = (from + to) / 2
  assert.ok(water(raceCentre(mid), mid) && !oldRule(raceCentre(mid), mid))
  assert.ok(Math.abs(raceCentre(mid) - river(mid) - offset) < 0.001, 'offset east of the river centre in the middle')
  assert.ok(!water(raceCentre(mid) + 20, mid) && !water(raceCentre(mid) - 20, mid), 'it is narrow')
  assert.ok(Math.abs(raceCentre(from) - river(from)) < 0.001 && Math.abs(raceCentre(to) - river(to)) < 0.001, 'joined at both ends')
  assert.ok(!water(river(from - 10) + offset, from - 10) && !water(river(to + 10) + offset, to + 10), 'no race outside from..to')
  // Every cell of the race between its two ends is joined to water to the next by water cells.
  for (let y = from; y < to; y += 2) {
    const a = raceCentre(y),
      b = raceCentre(y + 2)
    assert.ok(water(a, y) && water(b, y + 2) && Math.abs(a - b) < 10, `race broken at y = ${y}`)
  }
})

test('region names: the new places, and the old rules inside the old valley', () => {
  for (const id of PLACE_ORDER) assert.equal(region({ x: PLACES[id].x, y: PLACES[id].y }), PLACES[id].name)
  const old = ({ x, y }: Point) =>
    y < -204 ? 'Starfall Ridge' : x < -257 ? 'Crystal Grove' : x > river(y) + 30 ? 'Willow Banks' : y > 182 ? 'Amber Orchard' : 'Sunleaf Meadow'
  let checked = 0
  for (let y = -460; y <= 460; y += 10)
    for (let x = -610; x <= 610; x += 10) {
      assert.equal(region({ x, y }), old({ x, y }), `(${x}, ${y})`)
      assert.equal(PLACES[placeAt({ x, y })].name, old({ x, y }))
      checked++
    }
  assert.ok(checked > 4000)
})

// A flood fill that shares no code with Trails.route: which cells can be reached from a start.
function flood(t: Trails, from: Point) {
  const seen = new Uint8Array(t.walls.length),
    { cols } = t,
    q = [t.index(from.x, from.y)]
  seen[q[0]] = 1
  for (let i = 0; i < q.length; i++) {
    const id = q[i]
    for (const d of [-1, 1, -cols, cols, cols + 1, cols - 1, 1 - cols, -cols - 1]) {
      const k = id + d
      if (k < 0 || k >= t.walls.length || seen[k] || t.walls[k]) continue
      if (Math.abs(d) > 1 && Math.abs(d) !== cols) {
        const v = Math.sign(d) * cols
        if (t.walls[id + v] || t.walls[k - v]) continue
      }
      seen[k] = 1
      q.push(k)
    }
  }
  return { reached: (p: Point) => seen[t.index(p.x, p.y)] === 1, count: q.length }
}

/**
 * The point to walk to for each place: its centre, except where the centre is water. The waterfall's
 * centre is in the plunge pool (use the trail on its east bank), the stepping stones' centre is in the
 * river (the west landing), and Reed Pond's centre is the pond itself (the path's end on its east bank).
 */
const TARGET: Partial<Record<keyof typeof PLACES, Point>> = {
  waterfall: { x: 184, y: -770 },
  'stepping-stones': { x: 70, y: -562 },
  'reed-pond': { x: -420, y: 650 },
}
const target = (id: keyof typeof PLACES) => TARGET[id] ?? { x: PLACES[id].x, y: PLACES[id].y }

test('every place can be walked to from home, with the cave and the stones closed', () => {
  const t = new Trails([]),
    reach = flood(t, home)
  assert.ok(t.walkable(home.x, home.y))
  for (const id of PLACE_ORDER) {
    if (id === 'echo-cave') continue
    const p = target(id)
    assert.ok(t.walkable(p.x, p.y), `${id} target (${p.x}, ${p.y}) is not walkable`)
    assert.ok(reach.reached(p), `${id} is not reachable from home`)
  }
  // The route finder gets there too.
  for (const id of ['ridge-summit', 'waterfall', 'old-wood', 'old-mill', 'coast-path', 'heath', 'reed-pond'] as const) {
    const p = target(id),
      path = t.route(home, p),
      end = path[path.length - 1]
    assert.ok(end && Math.hypot(end.x - p.x, end.y - p.y) <= 6, `route to ${id} ends at ${end && Math.round(end.x)},${end && Math.round(end.y)}`)
  }
  for (const w of wild) {
    assert.ok(t.walkable(w.x, w.y), `wild ${w.id} (${w.x}, ${w.y}) is walkable`)
    assert.ok(reach.reached(w))
  }
  // The old trails' points are all walkable.
  for (const line of trailLines()) for (const p of line) assert.ok(t.walkable(p.x, p.y), `trail point (${p.x}, ${p.y})`)
})

test('the cave opens with the lantern', () => {
  const c = PLACES['echo-cave'],
    t = new Trails([])
  assert.ok(!t.isOpen('echo-cave'))
  assert.ok(!t.walkable(c.x, c.y), 'the cave is shut')
  assert.ok(!flood(t, home).reached(c))
  t.setOpen('echo-cave', true)
  assert.ok(t.walkable(c.x, c.y), 'the cave is open')
  assert.ok(flood(t, home).reached(c), 'and it can be reached from home')
  assert.ok(t.walkable(LANDMARKS.caveMouth.x, LANDMARKS.caveMouth.y))
  const path = t.route(home, c)
  assert.ok(Math.hypot(path[path.length - 1].x - c.x, path[path.length - 1].y - c.y) <= 6)
  t.setOpen('echo-cave', false)
  assert.ok(!t.walkable(c.x, c.y), 'shut again')
  // Opening one gate never opens the other.
  const stones = steppingStones()
  assert.ok(!t.walkable(stones[3].x, stones[3].y))
})

test('the stepping stones are a short way across, only when open', () => {
  const stones = steppingStones(),
    y = LANDMARKS.steppingStones.y
  assert.ok(stones.length >= 6)
  for (const s of stones.slice(1, -1)) assert.ok(water(s.x, s.y), 'the middle stones stand in the river')
  const t = new Trails([]),
    west = { x: 70, y: y - 2 },
    east = { x: river(y) + riverWidth(y) + 18, y: y - 2 }
  const length = (p: Point[]) => p.length * Trails.step
  const reach = (p: Point[], to: Point) => p.length > 0 && Math.hypot(p[p.length - 1].x - to.x, p[p.length - 1].y - to.y) <= 6
  assert.ok(t.walkable(west.x, west.y) && t.walkable(east.x, east.y))
  for (const s of stones.slice(1, -1)) assert.ok(!t.walkable(s.x, s.y), 'a stone is under water while the gate is shut')
  const closed = t.route(west, east)
  assert.ok(reach(closed, east), 'the far bank can be reached the long way (by a bridge)')
  t.setOpen('stepping-stones', true)
  for (const s of stones) assert.ok(t.walkable(s.x, s.y), 'every stone can be stood on when open')
  const open = t.route(west, east)
  assert.ok(reach(open, east))
  assert.ok(length(open) < 260, `the crossing on the stones is ${length(open)} units`)
  assert.ok(length(closed) > 4 * length(open), `the long way (${length(closed)}) is much longer than the stones (${length(open)})`)
  // Between the stones, off them, is still water.
  assert.ok(!t.walkable(stones[3].x + 6, stones[3].y + STONE_RADIUS + 12))
  t.setOpen('stepping-stones', false)
  for (const s of stones.slice(1, -1)) assert.ok(!t.walkable(s.x, s.y))
})

test('the stones open when the river is low (riverFactor under 1.02)', () => {
  assert.equal(STONES_OPEN_BELOW, 1.02)
  assert.ok(steppingStonesOpen(1) && steppingStonesOpen(1.019))
  assert.ok(!steppingStonesOpen(1.02) && !steppingStonesOpen(1.1) && !steppingStonesOpen(1.8))
  // Through a year of the real almanac: every month has days with the stones open and days without.
  const DAY = 1440
  for (const seed of [1, 42]) {
    const open = Array(12).fill(0),
      shut = Array(12).fill(0)
    for (let d = 0; d < 365; d++) {
      const m = Math.min(11, Math.floor(d / 30.4))
      steppingStonesOpen(riverFactor(d * DAY + 12 * 60, seed)) ? open[m]++ : shut[m]++
    }
    for (let m = 0; m < 12; m++) assert.ok(open[m] >= 8 && shut[m] >= 8, `seed ${seed} month ${m}: ${open[m]} open, ${shut[m]} shut`)
  }
})

test('cliffs block the ground but not the trails', () => {
  const t = new Trails([])
  let blockedByRock = 0
  for (let y = -900; y < -200; y += 8)
    for (let x = -1200; x < 1200; x += 8) {
      if (water(x, y)) continue
      if (!t.walkable(x, y) && slopeAt(x, y) > tan30 * 1.4) blockedByRock++
    }
  assert.ok(blockedByRock > 50, 'steep ground is a wall')
  // The summit path climbs all the way (it ends on the top).
  const summit = trailLines()[8]
  const last = summit[summit.length - 1]
  assert.ok(heightAt(last.x, last.y) > 165 && t.walkable(last.x, last.y))
})

test('height grid: fast to build, and close to heightAt', () => {
  const t0 = Date.now(),
    grid = buildHeightGrid(8),
    ms = Date.now() - t0
  assert.ok(ms < 1000, `grid built in ${ms} ms`)
  assert.equal(grid.data.length, (grid.cols + 1) * (grid.rows + 1))
  assert.ok(Math.abs(grid.data[0] - heightAt(-halfW, -halfH)) < 1e-3)
  // Interpolated heights follow the real ones: most within 1.5 m, and none far off except at the falls' face.
  let near = 0,
    n = 0,
    worst = 0
  for (let y = -900; y < 900; y += 37)
    for (let x = -1200; x < 1200; x += 41) {
      const e = Math.abs(sampleHeight(grid, x, y) - heightAt(x, y))
      n++
      if (e < 1.5) near++
      worst = Math.max(worst, e)
    }
  assert.ok(near / n > 0.97, `${near}/${n} within 1.5 m`)
  assert.ok(worst < 12, `worst error ${worst} m`)
  console.log(`height grid (step 8, ${grid.cols + 1} x ${grid.rows + 1} nodes): ${ms} ms; ${((100 * near) / n).toFixed(1)} % within 1.5 m`)
})

test('bridges are where they were', () => {
  assert.deepEqual(bridges, [-260, 4, 264])
  const t = new Trails([])
  for (const b of bridges) assert.ok(t.walkable(river(b), b), 'a bridge deck is walkable')
})
