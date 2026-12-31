import { painter, rng, sheet } from '../art/pixel'
import { animateIsland, cloudBank, farSpires, skyIsland, skyship, valleyFromAbove } from '../art/sky-world'

import type { Works } from './state'
import {
  LANDING_LIMIT,
  RING_RADIUS,
  approachAirspeed,
  ceiling,
  cloudDepth,
  cloudMist,
  draftBoost,
  draftPocket,
  facingWind,
  flock,
  floor,
  inUpperBand,
  puffs,
  rainbow,
  ridgeLift,
  ridges,
  showers,
  spots,
  thermalLift,
  thermals,
  touchdown,
  windAt,
  type LogId,
} from './air'
import {
  crewLook,
  drawBeam,
  drawBow,
  drawCrew,
  drawGeese,
  drawJetty,
  drawMist,
  drawPuff,
  drawRidge,
  drawRing,
  drawShower,
  drawStick,
  drawThermal,
  drawTufts,
  drawWake,
  drawWindsock,
  lampGlow,
  stepBeads,
  type Bead,
  type CrewLook,
} from './airfx'
import { HEAD, releaseTufts, risen, stepTufts, type Tuft } from './tufts'
import {
  PARTED,
  bloomTimeline,
  landingTimeline,
  relightTimeline,
  takeoffTimeline,
  wayTimeline,
  type BloomState,
  type Mark,
  type RelightState,
  type WayState,
} from './cine'
import { drawBloom, drawFerry, drawOrchard, drawRunnel, drawSignal, drawThread, during, dusk, lights } from './bloom'
import { drawEyes, drawGuardian, drawWant } from './greet'
import { islands as people } from './encounter'
import { stir } from '../stir'

type Point = { x: number; y: number }
/** `unlock` is the way opening to Stormcrown, `relight` its lighthouse, `bloom` a repaired island coming to life. */
export type Scene = 'takeoff' | 'landing' | 'unlock' | 'relight' | 'bloom'
export type Cue =
  | { kind: 'approach'; i: number }
  | { kind: 'bump'; i: number }
  | { kind: 'landing'; i: number; ground: number; wind: number; full: boolean; auto: boolean; into: boolean }
  | { kind: 'mark'; scene: Scene; name: string; i?: number }
  | { kind: 'end'; scene: Scene; i?: number }
export interface Sample {
  air: number
  wind: number
  ground: number
  lift: number
  draft: number
}
type Events = {
  /** Voyage hooks, all optional so the lens and tests can run a bare flight. */
  cue?: (cue: Cue) => void
  firstArrival?: (i: number) => boolean
  air?: (id: LogId) => void
  /** Once: the child has steered for long enough to know how. Until then the sky keeps its other news back. */
  steered?: () => void
  /** Whether that had happened before this flight. */
  knows?: () => boolean
  unlocked?: () => boolean
  open?: (i: number) => boolean
  land: (i: number) => void
  near: (i: number | null) => void
  paused: () => boolean
  reduced: () => boolean
  progress: () => number[]
  /** Islands that are repaired, whether or not their guardian has joined. */
  solved?: () => number[]
  wind?: () => number
  repairs?: () => Works | null
  telemetry?: (sample: Sample) => void
  inspected: (i: number | null) => void
  /** The lead kin's picture. A small figure in its colours rides at the bow with a dandelion clock. */
  crew?: () => HTMLCanvasElement | null
  /** A whole head of seeds was blown from the bow. */
  puffed?: () => void
  /** The ship was tapped while the head was still growing back. */
  teased?: () => void
  /** Seeds from the bow were seen to be carried up by rising air. */
  seedsRose?: () => void
  /**
   * Every frame the ship flies, for the music: how high it is (0 low to 1 at the top of the sky), its speed and
   * the wind where it is in m/s, and the lift under it in m/s (rising air and the geese's draft together).
   */
  heard?: (now: { height: number; speed: number; wind: number; lift: number }) => void
}

const names = ['Windmill Reach', 'Bellwater', 'Lantern Peak', 'Stormcrown']
const islands = spots.map((p, i) => ({ name: names[i], ...p }))
const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(x, h))
const dock = ({ x, y }: Point) => ({ x: x - Math.sign(x) * 93, y: y - 42 })

// Resolve the wind triangle in m/s. The pilot cancels the crosswind, using
// the remaining airspeed along the requested track. Zero input holds station.
export function courseVelocity(dx: number, dy: number, airspeed: number, wind: number): Point {
  const length = Math.hypot(dx, dy)
  if (!length) return { x: 0, y: 0 }
  const x = dx / length,
    y = dy / length
  // When the crosswind is stronger than the airspeed the ship cannot hold the track: all its airspeed goes into
  // leaning against the wind (radicand 0), and what is left of the crosswind drifts it sideways. Never a square
  // root of a negative number.
  const speed = Math.sqrt(Math.max(0, airspeed ** 2 - (wind * y) ** 2)) + wind * x
  const cross = -wind * y
  const drift = Math.abs(cross) > airspeed ? cross - Math.sign(cross) * airspeed : 0
  return { x: x * speed - y * drift, y: y * speed + x * drift }
}

const pxPerMetre = 10
const wrap = (v: number, size: number) => ((v % size) + size) % size

type Active = {
  scene: Scene
  u: number
  /** A line with a `hold` waits there until something lets it go on. */
  line: { duration: number; marks: Mark[]; at: (u: number) => any; hold?: number }
  fired: number
  island?: number
  from?: Point
  skippable: number
  held?: boolean
}
type Stick = { id: number; ax: number; ay: number; x: number; y: number; moved: boolean; at: number }
const rings = islands.map((p) => dock(p))
const sideOf = (i: number) => -Math.sign(islands[i].x) || 1

export function flight(canvas: HTMLCanvasElement, events: Events, start?: number) {
  const screen = canvas.getContext('2d')!
  const ctx = sheet(1, 1)
  const { box, oval, shape, line } = painter(ctx)
  const art = islands.map((_, i) => skyIsland(i, false))
  const lush = skyIsland(0, true)
  const restored = skyIsland(3, true)
  const clouds = cloudBank(85, true),
    mist = cloudBank(721, false),
    spires = farSpires()
  const keys = new Set<string>()
  const ship = start != null && islands[start] ? { ...rings[start] } : { x: 0, y: 0 }
  let facing = ship.x < 0 ? -1 : 1
  let rays = sheet(1, 1)
  let t = 0,
    last = performance.now(),
    frame = 0
  let initial = true,
    w = 0,
    h = 0,
    scale = 1,
    originX = 0,
    originY = 0,
    cameraX = 0,
    cameraY = 0
  let near: number | null = null,
    hover: number | null = null
  let target: (Point & { island?: number }) | null = null
  // The ship's own way through the air eases toward the course it is asked for, so it gathers speed and glides to a
  // stop. What the air does to it (lift, the geese's draft, a bump) goes on top.
  const own = { x: 0, y: 0 }
  /** The dock the ship is tied to. It stays there, whatever the air does, until the child steers. */
  let moored: number | null = start != null && islands[start] ? start : null
  /** Seconds the child has steered in all, and whether that is enough to know how. */
  let helm = 0,
    steered = events.knows?.() ?? true
  /** How much too fast the ship is closing on a ring, 0 to 1, and which ring. */
  let hot = 0,
    hotRing: number | null = null
  /** The air's pictures come in one by one after a takeoff. */
  let airFade = 1,
    gooseOffset = 0,
    cloudTime = 0,
    teaseRest = 0
  let vx = 0,
    vy = 0,
    wind = 4,
    windDistance = 0,
    /** Extra drift of the far clouds, which surge once a bar of the music (src/stir). */
    surge = 0,
    /** The birds' wingbeat, in radians. */
    wings = 0
  let focus: number | null = null,
    /** A repaired island's scene has no board under it, so the island is drawn larger. */
    closeUp = false
  let lastSample = ''
  // Voyage state
  let cine: Active | null = null
  let stick: Stick | null = null
  let zoom = 1,
    lead = { x: 0, y: 0 },
    bank = 0,
    flex = 0
  let mistLevel = 0
  const beads: Bead[] = []
  const beadRand = rng(9031)
  const wake: { x: number; y: number; life: number }[] = []
  let wakeClock = 0
  // The kin at the bow with its dandelion clock, and the seeds it has let go (tufts.ts). The seeds go where the
  // air goes, so they show the wind and the rising air without a word.
  const tufts: Tuft[] = []
  const tuftRand = rng(4417)
  let head = 1, // how full the clock is: 0 just blown, 1 ready
    shed = 1.5, // seconds until a loose seed slips off by itself
    hop = 0, // the kin's jump, fading from 1
    hopRest = 0,
    heads = 0,
    roseTold = false
  let look: { from: HTMLCanvasElement | null; colours: CrewLook } | null = null
  let lift = 0,
    draft = 0,
    liftFrom = ''
  let bow = 0
  let push = { x: 0, y: 0, left: 0 }
  let ringState: ('idle' | 'ok' | 'bump')[] = islands.map(() => 'idle')
  let ringFlash = 0
  const armed = islands.map((_, i) => !(start === i))
  const approached = islands.map((_, i) => start === i)
  /** The guardian looking out: how far it has come (0 to 1) and how long it has been there. */
  const peek = islands.map(() => ({ out: 0, since: 0 }))
  /** An island's sign pops when the ship first comes near. */
  const pop = islands.map(() => 0)
  const seconds: Partial<Record<LogId, number>> = {}
  let dockLamps = islands.map((_, i) => (events.firstArrival?.(i) === false ? 1 : 0))
  let landed: { i: number; state: ReturnType<ReturnType<typeof landingTimeline>['at']> } | null = null
  let takeoffState: ReturnType<ReturnType<typeof takeoffTimeline>['at']> | null = null
  let wayState: WayState | null = null
  let lightState: RelightState | null = null
  let bloom: { i: number; state: BloomState } | null = null
  const localWind = () => windAt(wind, ship.y)
  const calm = () => events.reduced()

  function report(sample: Sample) {
    const key = [sample.air, sample.wind, sample.ground, Math.round(sample.lift), Math.round(sample.draft)].join()
    if (key === lastSample) return
    lastSample = key
    events.telemetry?.(sample)
  }
  // Two different things. The storm draws apart when three guardians are aboard and the way in has been seen. It goes
  // for good only when Stormcrown itself is won and its lighthouse lit.
  const wayOpen = () => [0, 1, 2].every((i) => events.progress().includes(i)) && events.unlocked?.() !== false
  const stormGone = () => events.progress().includes(3)
  const geese = () => flock(t, gooseOffset)

  function watch(i: number) {
    stop()
    const next = islands[i] ? i : null
    bloom = null
    if (next !== focus || closeUp) {
      closeUp = false
      focus = next
      resize()
    }
  }

  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    canvas.width = w
    canvas.height = h
    screen.imageSmoothingEnabled = false
    scale = clamp(Math.min(w / (w < h ? 230 : 525), (h - 170) / 334), 1.12, 3.5)
    if (focus !== null) scale = clamp(Math.min(w / 200, (h * (closeUp ? 0.88 : 0.74) - 80) / 168), 1, 5)
    ctx.canvas.width = Math.ceil(w / scale)
    ctx.canvas.height = Math.ceil(h / scale)
    ctx.imageSmoothingEnabled = false
    // Pre-rasterize the shafts once. Scrolling them is a single image draw.
    const H = ctx.canvas.height
    rays = sheet(Math.ceil(H * 0.44) + 200, H)
    const shafts = painter(rays)
    for (const a of [-61, -42, -29, 17, 47]) {
      const u = rays.canvas.width - 100 + a,
        r = a % 2 ? 18 : 6
      shafts.shape('#fffacc14', u, 0, u + r, 0, u - H * 0.44 + r * 3, H, u - H * 0.44, H)
    }
    if (initial && start == null) ship.x = -56 * clamp((460 - ctx.canvas.width) / 200, 0, 1)
    initial = false
    positionCamera()
  }
  function positionCamera() {
    const narrow = clamp((475 - ctx.canvas.width) / 230, 0, 1)
    // Keep the first two ports in sight on a phone. Pull back towards the
    // ship as soon as it leaves the opening vista.
    const shift = 52 * narrow * clamp(ship.x / 29, -1, 1) * clamp((196 - Math.abs(ship.x)) / 104, 0, 1)
    cameraX = ship.x + shift + lead.x
    cameraY = ship.y + lead.y
    const away = wayState ?? lightState
    if (away && away.pan > 0) {
      const p = away.pan
      cameraX += (islands[3].x - cameraX) * p
      cameraY += (islands[3].y - 20 - cameraY) * p
    }
    if (focus !== null) {
      cameraX = islands[focus].x
      cameraY = islands[focus].y - 14
    }
    originX = Math.round(ctx.canvas.width / 2 - cameraX)
    originY = Math.round((focus === null ? h / 2 - 8 : h * (closeUp ? 0.43 : 0.37) + 40) / scale - cameraY)
  }

  function updateNear() {
    let closest: number | null = null,
      best = 1
    islands.forEach(({ x, y }, i) => {
      const d = Math.hypot((x - ship.x) / 106, (y - 16 - ship.y) / 76)
      if (d < best) {
        closest = i
        best = d
      }
    })
    if (near !== closest) {
      near = closest
      events.near(near)
    }
  }
  /** Lets go of the controls. The ship keeps the way it has and glides. */
  function release() {
    keys.clear()
    target = null
    hover = null
    stick = null
    events.inspected(null)
    canvas.style.cursor = 'crosshair'
  }
  /** Lets go and stands still, for when a panel or a scene takes over. */
  function stop() {
    release()
    vx = vy = own.x = own.y = 0
  }
  const ringDistance = (i: number) => Math.hypot(ship.x - rings[i].x, ship.y - rings[i].y)
  function land(i: number) {
    stop()
    armed[i] = false
    moored = i
    events.land(i)
  }
  function flyTo(i: number) {
    if (focus !== null || !islands[i] || cine) return
    release()
    if (ringDistance(i) <= RING_RADIUS + 8) return land(i)
    target = { ...rings[i], island: i }
    events.inspected(i)
  }
  function interact() {
    if (focus === null && near != null && !events.paused() && !cine) flyTo(near)
  }
  /** Where the clock is held, just ahead of the bow. */
  const prow = () => ({ x: ship.x + facing * 24, y: ship.y + 5 })
  /**
   * The kin blows the whole head. The seeds leave with some of the ship's speed and then belong to the air. While the
   * head is still growing back the kin hops at the asking, and lets one seed go when it has one to give.
   */
  function blow() {
    if (focus !== null || cine || events.paused()) return false
    if (head < 1) {
      if (teaseRest > 0) return false
      teaseRest = 0.3
      hop = 0.6
      if (head > 0.3) tufts.push(...releaseTufts(prow(), { x: vx, y: vy }, 1, tuftRand))
      events.teased?.()
      return false
    }
    head = 0
    heads++
    hop = 1
    hopRest = 1.4
    tufts.push(...releaseTufts(prow(), { x: vx, y: vy }, HEAD, tuftRand))
    events.puffed?.()
    return true
  }

  // ---- Scenes: takeoff, landing, an island coming to life, the way in, the lighthouse ---------------------------------------------------------------------
  function begin(scene: Scene, line: Active['line'], extra: Partial<Active> = {}) {
    stop()
    tufts.length = 0
    cine = { scene, u: 0, line, fired: 0, skippable: 2, held: line.hold != null, ...extra }
    update()
  }
  function takeoff(full: boolean) {
    if (focus !== null) return
    begin('takeoff', takeoffTimeline(full, calm()), { skippable: full ? 2 : 1 })
  }
  function unlock() {
    if (focus !== null) return
    begin('unlock', wayTimeline(calm()), { island: 3 })
  }
  /** The last scene. It waits at the dark lamp until `strike` is called: the child lights it. */
  function relight() {
    if (focus !== null) return
    begin('relight', relightTimeline(calm()), { island: 3, skippable: 4 })
  }
  function strike() {
    if (cine?.scene === 'relight') cine.held = false
  }
  /** One island, close up, answering the repair the child has just made. The last picture stays until `watch`. */
  function celebrate(i: number) {
    watch(i)
    closeUp = true
    resize()
    begin('bloom', bloomTimeline(i, calm()), { island: i, skippable: 1.5 })
  }
  function startLanding(i: number, ground: number, auto: boolean, into: boolean) {
    const full = events.firstArrival?.(i) ?? false
    const lw = localWind()
    events.cue?.({ kind: 'landing', i, ground, wind: lw, full, auto, into })
    begin('landing', landingTimeline(full, calm()), { island: i, from: { x: ship.x, y: ship.y }, skippable: full ? 2 : 1 })
    ringState[i] = 'ok'
    // Coming in against the wind, the kin's seeds blow back past the ship.
    if (into) tufts.push(...releaseTufts(prow(), { x: vx, y: vy }, HEAD, tuftRand))
  }
  function bump(i: number) {
    const dx = ship.x - rings[i].x,
      dy = ship.y - rings[i].y,
      d = Math.hypot(dx, dy) || 1
    // A soft rebound off the bumper, away from the ring along the way the ship came in.
    push = { x: (dx / d) * 9, y: (dy / d) * 4, left: 0.7 }
    own.x = own.y = 0
    moored = null
    armed[i] = false
    ringState[i] = 'bump'
    ringFlash = 1
    target = null
    keys.clear()
    stick = null
    // The knock empties the clock at the bow, and the seeds go off the way the air is pushing.
    head = 1
    blow()
    events.cue?.({ kind: 'bump', i })
  }
  function skip() {
    if (cine && !cine.held && cine.u >= cine.skippable) {
      for (; cine.fired < cine.line.marks.length; cine.fired++) {
        const mark = cine.line.marks[cine.fired]
        if (mark.keep) events.cue?.({ kind: 'mark', scene: cine.scene, name: mark.name, i: cine.island })
      }
      cine.u = Math.max(cine.u, cine.line.duration - 0.45)
    }
  }
  function finish() {
    if (!cine) return
    const done = cine
    cine = null
    if (done.scene === 'takeoff') gooseOffset = -t * 120 // the flock starts behind the left edge
    takeoffState = wayState = lightState = null
    if (done.scene === 'landing' && done.island != null) {
      dockLamps[done.island] = 1
      const at = rings[done.island]
      ship.x = at.x
      ship.y = at.y
    }
    events.cue?.({ kind: 'end', scene: done.scene, i: done.island })
    if (done.scene === 'landing' && done.island != null) {
      landed = null
      land(done.island)
    }
  }
  function advance(dt: number) {
    if (!cine) return
    cine.u = Math.min(cine.u + dt, cine.held ? cine.line.hold! : cine.line.duration)
    for (; cine.fired < cine.line.marks.length && cine.line.marks[cine.fired].at <= cine.u; cine.fired++) {
      const m = cine.line.marks[cine.fired]
      events.cue?.({ kind: 'mark', scene: cine.scene, name: m.name, i: cine.island })
    }
    if (cine.scene === 'takeoff') takeoffState = cine.line.at(cine.u)
    if (cine.scene === 'unlock') wayState = cine.line.at(cine.u)
    if (cine.scene === 'relight') lightState = cine.line.at(cine.u)
    if (cine.scene === 'bloom') bloom = { i: cine.island!, state: cine.line.at(cine.u) }
    if (cine.scene === 'landing') {
      const st = cine.line.at(cine.u)
      landed = { i: cine.island!, state: st }
      const a = cine.from!,
        b = rings[cine.island!]
      ship.x = a.x + (b.x - a.x) * st.settle
      ship.y = a.y + (b.y - a.y) * st.settle + st.bump * 3
    }
    if (cine.u >= cine.line.duration) finish()
  }
  function update() {
    if (cine) advance(0)
  }

  // ---- Steering ------------------------------------------------------------------------------------------------
  function steer() {
    const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let dx = axis('arrowright', 'd') - axis('arrowleft', 'a')
    let dy = axis('arrowdown', 's') - axis('arrowup', 'w')
    let mag = 1
    if (stick?.moved) {
      const sx = stick.x - stick.ax,
        sy = stick.y - stick.ay,
        d = Math.hypot(sx, sy)
      if (d > 10) {
        dx = sx
        dy = sy
        mag = clamp((d - 10) / 48, 0.3, 1)
      }
    }
    return { dx, dy, mag }
  }

  function move(dt: number) {
    const { dx: ix, dy: iy, mag } = steer()
    let dx = ix,
      dy = iy
    if (target) {
      dx = target.x - ship.x
      dy = target.y - ship.y
    }
    const steering = !!(dx || dy)
    if (steering) {
      moored = null
      helm += dt
      if (!steered && helm >= 1.5) {
        steered = true
        events.steered?.()
      }
    } else if (moored != null) return ride(moored, dt)
    const lw = localWind()
    const ringIndex = target?.island ?? nearestRing()
    const rd = ringIndex == null ? Infinity : ringDistance(ringIndex)
    let airspeed = target ? 20 : 15 * mag
    if (ringIndex != null) airspeed = approachAirspeed(airspeed, rd)
    if (target?.island != null && rd < 70) airspeed = Math.min(airspeed, 8)
    let v = courseVelocity(dx, dy, airspeed, lw)
    const away = Math.hypot(dx, dy)
    if (target && target.island == null) {
      // Slow down on the way to a tapped spot, so the ship settles on it.
      const most = away / (pxPerMetre * 0.5),
        fast = Math.hypot(v.x, v.y)
      if (fast > most) v = { x: (v.x * most) / fast, y: (v.y * most) / fast }
    }
    if (v.x || v.y) {
      const heading = v.x - lw
      if (Math.abs(heading) > 0.01) facing = Math.sign(heading)
    }
    // About a third of a second to gather way, and a soft half second to lose it.
    const take = calm() ? 1 : 1 - Math.exp(-dt * (steering ? 5 : 3.2))
    own.x += (v.x - own.x) * take
    own.y += (v.y - own.y) * take
    const air = own.x - lw
    // Air that lifts or carries the ship, each from the same numbers the picture is drawn from.
    let up = 0,
      along = 0,
      source = ''
    if (focus === null) {
      for (const th of thermals(stormGone())) {
        const l = thermalLift(th, ship.x, ship.y, wind)
        if (l > up) {
          up = l
          source = 'thermal'
        }
      }
      for (const r of ridges(wind)) {
        // Under the storm nothing rises at Stormcrown, for the ship as for the seeds (tufts.ts).
        if (r.island === 3 && !stormGone()) continue
        const l = ridgeLift(r, ship.x, ship.y, wind)
        if (l > up) {
          up = l
          source = 'ridge'
        }
      }
      if (draftPocket(geese(), ship.x, ship.y)) along = draftBoost
    }
    // Close to a tapped spot the pilot trims the ship against the air, so it can stop there.
    const trim = target && target.island == null ? clamp(away / 40, 0, 1) : 1
    lift = up * trim
    draft += (along * trim - draft) * Math.min(1, dt * 6)
    if (draft < 0.05 && !along) draft = 0
    liftFrom = source
    v = { x: own.x + draft, y: own.y - lift }
    if (push.left > 0) {
      push.left -= dt
      v = { x: push.x * (push.left / 0.7) + v.x * 0.1, y: push.y * (push.left / 0.7) + v.y * 0.1 }
    }
    const step = pxPerMetre * dt
    // Arrival at an ordinary point.
    if (target && target.island == null && away < 2.5) release()
    if (step > 0) {
      const x = clamp(ship.x + v.x * step, -355, 355)
      const y = clamp(ship.y + v.y * step, -230, 230)
      vx = x === ship.x ? 0 : v.x
      vy = y === ship.y ? 0 : v.y
      ship.x = x
      ship.y = y
      updateNear()
    }
    report({ air, wind: lw, ground: vx, lift, draft })
    events.heard?.({ height: clamp((floor - ship.y) / (floor - ceiling), 0, 1), speed: Math.hypot(vx, vy), wind: Math.abs(lw), lift: lift + draft })
    checkRings(lw)
  }
  /** Tied up at a dock: the ropes hold the ship and nothing in the air moves it. */
  function ride(i: number, dt: number) {
    const k = Math.min(1, dt * 4)
    ship.x += (rings[i].x - ship.x) * k
    ship.y += (rings[i].y - ship.y) * k
    vx = vy = own.x = own.y = lift = draft = 0
    liftFrom = ''
    updateNear()
    report({ air: -localWind(), wind: localWind(), ground: 0, lift: 0, draft: 0 })
  }
  function nearestRing() {
    let best: number | null = null,
      bd = 140
    rings.forEach((_, i) => {
      const d = ringDistance(i)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  function checkRings(lw: number) {
    if (cine || focus !== null) return
    rings.forEach((r, i) => {
      const d = ringDistance(i)
      if (!armed[i] && d > RING_RADIUS + 16 && push.left <= 0) armed[i] = true
      if (!armed[i] || d >= RING_RADIUS) return
      if (target && target.island !== i) return
      // A storm-bound island has no cheering crew yet. The old panel explains what is missing.
      if (events.open?.(i) === false) return land(i)
      const ground = Math.hypot(vx, vy)
      const auto = target?.island === i
      const td = touchdown(ground, vx - lw, lw)
      if (td.soft || auto) startLanding(i, ground, auto, facingWind(facing, lw))
      else bump(i)
    })
    // The island's sign pops as the ship comes near, once the child knows how to steer there.
    if (!steered) return
    islands.forEach((p, i) => {
      if (approached[i]) return
      const d = Math.hypot((p.x - ship.x) / 106, (p.y - 16 - ship.y) / 76)
      if (d < 1.45) {
        approached[i] = true
        pop[i] = 1
        events.cue?.({ kind: 'approach', i })
      }
    })
  }

  // ---- Pointer ---------------------------------------------------------------------------------------------------
  function hit(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect()
    const W = ctx.canvas.width,
      H = ctx.canvas.height
    const sx = (clientX - rect.left) / scale,
      sy = (clientY - rect.top) / scale
    const x = (sx - W / 2) / zoom + W / 2 - originX,
      y = (sy - H / 2) / zoom + H / 2 - originY
    const island = islands.findIndex(
      (p) =>
        Math.hypot((p.x - x) / 81, (p.y - 6 - y) / 68) < 1 ||
        (Math.abs(p.x - x) < 60 && y > p.y - 90 && y < p.y - 42) ||
        (Math.abs(p.x - x) < 61 && Math.abs(p.y + 54 - y) < 15),
    )
    return { x, y, island }
  }
  function tap(e: { clientX: number; clientY: number }) {
    const { x, y, island } = hit(e.clientX, e.clientY)
    // A tap on the ship itself is for the kin at the bow.
    if (Math.abs(x - ship.x) < 30 && Math.abs(y - ship.y) < 24) return void blow()
    if (island >= 0) return flyTo(island)
    release()
    target = { x: clamp(x, -355, 355), y: clamp(y, -230, 230) }
  }
  function down(e: PointerEvent) {
    if (focus !== null || events.paused() || cine || e.button !== 0) return
    const rect = canvas.getBoundingClientRect()
    stick = { id: e.pointerId, ax: e.clientX - rect.left, ay: e.clientY - rect.top, x: e.clientX - rect.left, y: e.clientY - rect.top, moved: false, at: performance.now() }
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {
      /* A synthetic pointer has nothing to capture. */
    }
  }
  function drag(e: PointerEvent) {
    if (stick && e.pointerId === stick.id) {
      const rect = canvas.getBoundingClientRect()
      stick.x = e.clientX - rect.left
      stick.y = e.clientY - rect.top
      if (!stick.moved && Math.hypot(stick.x - stick.ax, stick.y - stick.ay) > 14) {
        stick.moved = true
        target = null
        hover = null
        keys.clear()
        events.inspected(null)
      }
      return
    }
    if (focus !== null || events.paused() || cine || target || e.pointerType === 'touch') return
    const i = e.type === 'pointerleave' ? -1 : hit(e.clientX, e.clientY).island
    const next = i < 0 ? null : i
    if (hover !== next) {
      hover = next
      events.inspected(hover)
      canvas.style.cursor = hover == null ? 'crosshair' : 'pointer'
    }
  }
  function up(e: PointerEvent) {
    if (!stick || e.pointerId !== stick.id) return
    const was = stick
    stick = null
    try {
      canvas.releasePointerCapture(e.pointerId)
    } catch {
      /* Nothing to release. */
    }
    if (!was.moved && e.type === 'pointerup' && !events.paused() && !cine && focus === null) tap(e)
  }
  function key(e: KeyboardEvent) {
    const k = e.key.toLowerCase()
    if (!['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) return
    if (e.type === 'keyup') {
      keys.delete(k)
      return
    }
    if (focus !== null || events.paused() || cine || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    if (target || hover != null) {
      target = null
      hover = null
      events.inspected(null)
    }
    keys.add(k)
  }

  // ---- Drawing ----------------------------------------------------------------------------------------------------
  const sunAt = () => ({
    x: ctx.canvas.width * 0.39 - cameraX * 0.09,
    y: ctx.canvas.height * 0.24 - cameraY * 0.06,
  })
  function backdrop() {
    const W = ctx.canvas.width,
      H = ctx.canvas.height
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#357aca')
    sky.addColorStop(0.44, '#6cd1f0')
    sky.addColorStop(0.68, '#fff1c9')
    sky.addColorStop(1, '#b6d6fd')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    const { x: sx, y: sy } = sunAt()
    // The Sun's glow swells a little with the held chord (src/stir).
    const swell = 2.5 * stir.level('pad')
    for (let i = 5; i >= 0; i--) oval(sx, sy, 23 + i * (8 + swell * 0.4), 23 + i * (8 + swell * 0.4), i ? '#fffbc21a' : '#ffffd2')
    ctx.drawImage(rays.canvas, Math.round(sx - rays.canvas.width + 100), 0)
    const rand = rng(6526)
    for (let i = 0; i < 32; i++) {
      const x = wrap(rand(1600) + (windDistance + surge) * 0.075 - cameraX * 0.18, 1600) - 100,
        y = rand(H * 0.69) - cameraY * 0.09
      const r = rand(40) + 8
      oval(x, y, r, 1 + r * 0.08, '#e6ffff5e')
      oval(x - r * 0.12, y - r * 0.09, r * 0.42, r * 0.17, '#e6ffff5e')
      box(x + r * 0.3, y + 5, r, 1, '#eeffffaa')
      // The rim of a wisp catches the Sun on a note (src/stir).
      const lit = stir.glow('star', 9000 + i, 0.7)
      if (lit > 0.25) {
        ctx.globalAlpha = Math.min(0.9, lit)
        box(x - r * 0.5, y - 1 - r * 0.06, r * 0.9, 1, '#ffffff')
        ctx.globalAlpha = 1
      }
    }
    function layer(image: HTMLCanvasElement, x: number, y: number) {
      for (let u = Math.round(x % image.width) - image.width; u < W; u += image.width)
        ctx.drawImage(image, u, Math.round(y))
    }
    layer(clouds, (windDistance + surge) * 0.05 - cameraX * 0.15, H * 0.45 - cameraY * 0.09)
    ctx.globalAlpha = 0.48
    layer(spires, -cameraX * 0.33, H * 0.52 - 91 - cameraY * 0.18)
    ctx.globalAlpha = 1
    layer(mist, (windDistance + surge) * 0.15 - cameraX * 0.45, H * 0.68 - 62 - cameraY * 0.26)
    layer(clouds, (windDistance + surge) * 0.22 - cameraX * 0.59 - 134, H * 0.91 - 44 - cameraY * 0.18)
    for (let i = 0; i < 7; i++) {
      const x = (W * 0.66 + i * 16 - t * 9 - cameraX * 0.37 + W * 2) % W,
        y = H * 0.32 + Math.sin(i) * 13 - cameraY * 0.3
      const flap = Math.sin(wings + i) * 2
      line(x - 4, y - flap, x, y + 1, '#4377a3')
      line(x + 4, y - flap, x, y + 1, '#4377a3')
    }
    return { layer }
  }

  /** How far one kind of air has faded in. The kinds follow each other, so a child notices them one at a time. */
  const fade = (from: number) => clamp((airFade - from) / 0.4, 0, 1)
  /** Streaks of moving air, in world space. Higher streaks run faster, because the wind does. */
  function streaks() {
    if (!wind) return
    const rand = rng(5521)
    const W = ctx.canvas.width
    for (let i = 0; i < 70; i++) {
      const y = -250 + rand(500)
      const speed = windAt(wind, y)
      const span = 1500
      const x = wrap(rand(span) + speed * pxPerMetre * t * 1.0 - cameraX + span / 2, span) - span / 2 + cameraX
      if (x < cameraX - W / 2 - 40 || x > cameraX + W / 2 + 40) continue
      const length = 3 + Math.abs(speed) * 1.7
      const high = inUpperBand(y)
      // A streak brightens on a note of the wind's figure (src/stir).
      ctx.globalAlpha = fade(0) * Math.min(1, (high ? 0.75 : 0.5) + 0.4 * stir.glow('blade', 7000 + i, 0.6, 2))
      box(x, y, -Math.sign(wind) * length, 1, high ? '#ffffff' : '#ffffff99')
      if (high) box(x - Math.sign(wind) * length * 0.5, y + 2, -Math.sign(wind) * length * 0.6, 1, '#ffffffaa')
      ctx.globalAlpha = 1
    }
  }

  function label(i: number, done: boolean, alpha = 1) {
    const p = islands[i],
      W = ctx.canvas.width,
      H = ctx.canvas.height
    const x = Math.round(((p.x + originX - W / 2) * zoom + W / 2) * scale),
      y = Math.round(((p.y + 53 + originY - H / 2) * zoom + H / 2) * scale)
    const active = i === near || i === hover || i === target?.island
    const k = calm() ? 0 : pop[i]
    const size = Math.round(clamp(scale * 13, 20, 32) * (1 + 0.35 * k * k * (3 - 2 * k)))
    screen.font = size + 'px "Jersey 10", monospace'
    const half = Math.ceil(screen.measureText(p.name).width / 2) + 13
    const a = Math.round(size * 0.64)
    const edge = active ? '#ffe076' : done ? '#9efcaf' : '#ffefbd'
    screen.save()
    screen.globalAlpha = alpha
    screen.translate(x, y)
    for (const [j, color] of ['#172241', edge, active ? '#805031' : done ? '#15554c' : '#223155'].entries()) {
      const w = half - j * 2,
        h = a - j * 2
      screen.fillStyle = color
      screen.fillRect(-w + 4, -h, 2 * w - 8, h * 2)
      screen.fillRect(-w, -h + 4, 2 * w, h * 2 - 8)
      screen.fillRect(-w + 2, -h + 2, 2 * w - 4, h * 2 - 4)
    }
    screen.fillStyle = '#fff8d5'
    screen.textAlign = 'center'
    screen.textBaseline = 'middle'
    screen.fillText(p.name, 0, 1)
    screen.restore()
  }

  function takeoffScene(layer: ReturnType<typeof backdrop>['layer'], st: NonNullable<typeof takeoffState>) {
    const W = ctx.canvas.width,
      H = ctx.canvas.height
    const shipY = originY + ship.y,
      shipX = originX + ship.x
    // The valley: it sits under the ship and drops away as the ship climbs.
    if (st.climb < 1 && st.valley > 0.01) {
      const v = valleyFromAbove()
      const top = Math.round(shipY + 28 + st.climb * (H * 0.55 + 70))
      ctx.save()
      ctx.globalAlpha = st.valley
      for (let u = Math.round(shipX - 360) - 720 * 2; u < W; u += 720) if (u + 720 > 0) ctx.drawImage(v, u, top - 34)
      ctx.fillStyle = '#37793f'
      ctx.fillRect(0, top - 34 + v.height, W, H)
      ctx.restore()
    }
    // The cloud layer sinks past and ends up beneath, joining the clouds that are always there.
    if (st.deck < 1) {
      const finalY = H * 0.91 - 44 - cameraY * 0.18
      const y = -300 + (finalY + 300) * st.deck
      layer(clouds, -cameraX * 0.2, y)
    }
  }

  function paint() {
    const done = events.progress(),
      solved = events.solved?.() ?? done,
      cleared = [0, 1, 2].every((i) => done.includes(i)),
      stormFree = stormGone()
    const works = events.repairs?.() ?? {
      sails: done.includes(0) ? 4 : 0,
      turns: done.includes(0) ? 3 : 0,
      tanks: done.includes(1) ? [4, 4, 4] : [7, 4, 1],
      lights: done.includes(2) ? [true, true, false, true, true] : [true, false, false, true, false],
    }
    const W = ctx.canvas.width,
      H = ctx.canvas.height
    const { layer } = backdrop()
    if (focus === null) drawBow(ctx, W, H, sunAt(), bow * fade(0.6))
    const tk = takeoffState,
      un = lightState
    const bm = bloom && bloom.i === focus ? bloom : null
    const repairs = bm ? during(bm.i, works, bm.state.flow) : works
    if (bm) dusk(ctx, W, H, bm.state.night, 0.66)
    // How far the storm has drawn apart: a little once there is a way in, all the way when the lamp is lit.
    const roll = un ? un.roll : wayState ? wayState.roll : wayOpen() ? PARTED : 0
    if (tk && focus === null) takeoffScene(layer, tk)
    ctx.imageSmoothingEnabled = zoom !== 1
    ctx.save()
    ctx.translate(W / 2, H / 2)
    ctx.scale(zoom, zoom)
    ctx.translate(-W / 2, -H / 2)
    ctx.translate(originX, originY)
    if (focus === null) {
      // A cold dark patch of storm hangs around Stormcrown until its lighthouse is lit.
      const reveal3 = tk ? tk.reveal[3] : 1
      if ((!stormFree || (un && un.clear < 1)) && reveal3 > 0.01) {
        const dark = (un ? 1 - un.clear : 1) * (1 - 0.5 * roll) * reveal3
        const g = ctx.createRadialGradient(islands[3].x, islands[3].y - 10, 20, islands[3].x, islands[3].y - 10, 170)
        g.addColorStop(0, `rgba(36,28,84,${(0.5 * dark).toFixed(3)})`)
        g.addColorStop(1, 'rgba(36,28,84,0)')
        ctx.fillStyle = g
        ctx.fillRect(islands[3].x - 180, islands[3].y - 180, 360, 360)
      }
      if (!tk) {
        streaks()
        ctx.globalAlpha = fade(0)
        for (const sh of showers) drawShower(ctx, sh, t)
        for (const p of puffs) drawPuff(ctx, p, false)
        ctx.globalAlpha = fade(0.3)
        for (const th of thermals(stormFree)) if (th.island !== 3 || !un) drawThermal(ctx, th, wind, t)
        for (const r of ridges(wind)) if (r.island !== 3 || (stormFree && !un)) drawRidge(ctx, r, Math.abs(wind), t)
        drawGeese(ctx, geese(), t, draft > 0)
        ctx.globalAlpha = 1
      }
      // The three islands' own lights run to Stormcrown and hold the way open until its lighthouse is lit.
      if (!stormFree || un) {
        const open = [0, 1, 2].map((i) => (wayState ? wayState.threads[i] : wayOpen() || un ? 1 : 0))
        open.forEach((k, i) => {
          const from = { x: islands[i].x + lights[i].x, y: islands[i].y + lights[i].y }
          const to = { x: islands[3].x + 13, y: islands[3].y - 88 }
          drawThread(ctx, from, to, people[i].color, k, (wayState ? 0.9 : 0.4) * (un ? 1 - un.clear : 1), t)
        })
      }
    }
    const rand = rng(7895)
    islands.forEach(({ x, y }, i) => {
      if (focus !== null && focus !== i) return
      const reveal = tk ? tk.reveal[i] : 1
      if (reveal <= 0.01) return
      const drop = (1 - reveal) * (calm() ? 0 : 34)
      ctx.save()
      ctx.globalAlpha = reveal
      ctx.translate(x, y + Math.round(Math.sin(t * 1.3 + i) * 2 + drop))
      const side = sideOf(i)
      const lamps = landed?.i === i ? landed.state.lamps : dockLamps[i]
      if (focus === null) {
        const cheer = landed?.i === i ? landed.state.cheer : 0
        const beckon = !cine && moored !== i ? clamp(1 - ringDistance(i) / 170, 0, 1) : 0
        drawJetty(ctx, { x: 0, y: 0 }, side, lamps, cheer, t, { beckon, stop: hotRing === i ? hot : 0 }, i !== 3 || cleared)
      }
      if (bm && i === 2) drawFerry(ctx, bm.state.flow, t, calm())
      if (i === 3 && un) {
        ctx.globalAlpha = reveal * (1 - un.clear)
        ctx.drawImage(art[3], -100, -92)
        ctx.globalAlpha = reveal * un.clear
        ctx.drawImage(restored, -100, -92)
        ctx.globalAlpha = reveal
      } else {
        const whole = (i === 0 && solved.includes(0) && !bm) || (i === 3 && stormFree)
        ctx.drawImage(whole ? (i === 0 ? lush : restored) : art[i], -100, -92)
        if (bm && i === 0) {
          ctx.globalAlpha = bm.state.fade
          drawOrchard(ctx, lush, bm.state.flow)
          ctx.globalAlpha = 1
        }
      }
      if (bm) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        dusk(ctx, W, H, bm.state.night, 0.32)
        ctx.restore()
      }
      // Stormcrown's row of lamps shows only once its own has been lit.
      const mended = done.includes(i) && !(i === 3 && un && un.clear < 0.5)
      const swing = bm && !calm() ? Math.sin(Math.PI * clamp(bm.state.flow * 1.05 - 0.1, 0, 1)) : 0
      animateIsland(ctx, i, t, i === 3 ? stormFree && !un : cleared, mended, repairs, wind, windDistance, i === 3 ? roll : 0, swing)
      if (i === 0 && (solved.includes(0) || bm)) drawRunnel(ctx, bm ? bm.state.flow * bm.state.fade : 1, t)
      if (bm) drawBloom(ctx, i, bm.state, works, t, calm())
      else if (solved.includes(i) && i < 3) drawSignal(ctx, i, 1, t)
      if (focus === null) lookOut(i, side, solved.includes(i))
      for (let k = 0; k < 12; k++) {
        const u = rand(172) - 86,
          v = rand(92) - 61
        // An island glitters at its own pace, and a few of its lights on a note of the music (src/stir).
        if (Math.sin(t * 3 + k * 5 + i) > 0.72 || stir.glow('star', 500 + i * 40 + k, 0.8) > 0.45) {
          box(u - 2, v, 5, 1, '#ffffda')
          box(u, v - 3, 1, 7, '#ffffda')
        }
      }
      if (i === hover || i === target?.island) {
        const y = (i === 3 ? -104 : -75) + Math.sin(t * 4) * 3
        shape('#282346', -9, y, 9, y, 0, y + 11)
        shape('#ffe269', -6, y + 1, 6, y + 1, 0, y + 8)
      }
      ctx.restore()
    })
    if (focus === null) {
      // The mooring rings and wind socks. A ring brightens as the ship comes near.
      rings.forEach((r, i) => {
        const reveal = tk ? tk.reveal[i] : 1
        if (reveal <= 0.3) return
        ctx.globalAlpha = reveal
        const lit = clamp(1 - ringDistance(i) / 170, 0, 1)
        const state = ringFlash > 0 && ringState[i] === 'bump' ? 'bump' : ringState[i] === 'ok' ? 'ok' : 'idle'
        drawRing(ctx, r.x, r.y, lit, t, state, hotRing === i ? hot : 0, calm())
        const pole = sideOf(i)
        drawWindsock(ctx, islands[i].x + pole * 74, islands[i].y - 20, localWindAt(r.y), t)
        ctx.globalAlpha = 1
      })
      // The lighthouse lamp and its beam, once the child lights it.
      if (un) {
        const lamp = { x: islands[3].x + 13, y: islands[3].y - 88 }
        if (un.beam != null) drawBeam(ctx, lamp, un.beam, 1)
        else lampGlow(ctx, lamp, un.lamp)
      }
    }
    if (target && target.island == null) {
      oval(target.x, target.y, 6, 3, '#fffeb3')
      oval(target.x, target.y, 4, 2, '#3a5270')
    }
    if (focus === null) drawWake(ctx, wake)
    if (focus === null) drawTufts(ctx, tufts)
    ctx.save()
    ctx.translate(Math.round(ship.x), Math.round(ship.y + Math.sin(t * 2.6) * 2))
    const pitch = clamp((tk ? -0.0 : 0) + bank, -0.24, 0.24)
    ctx.rotate(pitch * facing)
    ctx.scale(facing, 1)
    ctx.transform(1, 0, flex, 1, 0, 0)
    if (tk && tk.rope < 1 && tk.climb < 0.6) {
      // Ropes let go of the posts and dangle.
      for (const s of [-16, 16]) {
        const drop = 8 + tk.rope * 26 + tk.climb * 40
        for (let j = 0; j < drop; j += 2) box(s + Math.sin(j * 0.3 + t * 3) * 1.5, 10 + j, 1, 2, '#c7955a')
      }
    }
    if (Math.abs(vx) + Math.abs(vy) > 1 && !calm())
      for (let j = 0; j < 6; j++) box(-24 - ((t * 45 + j * 7) % 30), 10 + Math.sin(j * 5) * 7, 4, 1, '#fff9da')
    if (focus === null) {
      ctx.drawImage(skyship(t * 14), -36, -24)
      const sprite = events.crew?.() ?? null
      if (!look || look.from !== sprite) look = { from: sprite, colours: crewLook(sprite) }
      drawCrew(ctx, look.colours, {
        hop,
        lean: cine ? 0 : clamp(Math.hypot(vx, vy) / 15, 0, 1),
        head,
        t,
        brace: hot > 0.6 ? hot : 0,
      })
    }
    ctx.restore()
    // The ropes thrown when docking.
    if (landed && landed.state.rope > 0) {
      const i = landed.i,
        side = sideOf(i),
        k = landed.state.rope
      ctx.save()
      for (const [from, to] of [
        [ship.x + side * 24, ship.y + 14, islands[i].x + side * 108, islands[i].y - 22],
        [ship.x - side * 24, ship.y + 14, islands[i].x + side * 66, islands[i].y - 22],
      ].map(([a, b, c, d]) => [
        { x: a, y: b },
        { x: c, y: d },
      ])) {
        const end = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }
        for (let s = 0; s <= 1; s += 0.04) {
          const x = from.x + (end.x - from.x) * s,
            y = from.y + (end.y - from.y) * s + Math.sin(s * Math.PI) * 5 * (1 - k * 0.6)
          box(x, y, 2, 2, '#e6c28a')
        }
      }
      ctx.restore()
    }
    if (focus === null && !tk) {
      ctx.globalAlpha = fade(0)
      for (const p of puffs) {
        const inside = 1 - Math.hypot((ship.x - p.x) / (p.rx + 26), (ship.y - p.y) / (p.ry + 20))
        drawPuff(ctx, p, true, clamp(inside * 3, 0, 1))
      }
      ctx.globalAlpha = 1
    }
    ctx.restore()
    ctx.imageSmoothingEnabled = false
    screen.drawImage(ctx.canvas, 0, 0, ctx.canvas.width * scale, ctx.canvas.height * scale)
    if (focus === null) {
      const alpha = (i: number) => (tk ? tk.reveal[i] : 1)
      islands.forEach((_, i) => {
        if (alpha(i) > 0.5) label(i, done.includes(i), clamp((alpha(i) - 0.5) * 2, 0, 1) * (landed || un || wayState ? 0.0 : 1))
      })
    }
    const level = Math.max(mistLevel, tk?.mist ?? 0)
    if (level > 0.01 || beads.length) drawMist(screen, w, h, level, beads)
    if (stick?.moved) drawStick(screen, { x: stick.ax, y: stick.ay }, { x: stick.x, y: stick.y }, true)
  }
  const localWindAt = (y: number) => windAt(wind, y)

  /** The guardian on the grass by the jetty. It looks at the ship and shows what it wants. No words. */
  function lookOut(i: number, side: number, solved: boolean) {
    const p = peek[i]
    if (p.out <= 0.02 || events.progress().includes(i)) return
    const toward = Math.sign(ship.x - islands[i].x) || side
    if (i === 3 && !wayOpen()) {
      ctx.globalAlpha = p.out
      drawEyes(ctx, side * 48, -20, t, toward)
      ctx.globalAlpha = 1
      return
    }
    // Two hops as it comes out, and now and then another.
    const hop = calm() ? 0 : p.since < 0.9 ? Math.abs(Math.sin((p.since / 0.9) * Math.PI * 2)) * 8 : Math.max(0, Math.sin(p.since * 1.9)) ** 10 * 5
    const at = { x: side * 50, y: i === 2 ? 2 : 6 }
    ctx.globalAlpha = p.out
    drawGuardian(ctx, i, at.x, at.y, 26, hop, toward)
    if (!solved && i < 3 && !landed) drawWant(ctx, i, at.x - side * 4, at.y - 28 - hop, t)
    ctx.globalAlpha = 1
  }
  /** Reads how fast the ship is closing on a ring it has not touched. The dock shows it (airfx.ts): no text does. */
  function readDock(dt: number) {
    let want = 0
    const i = nearestRing()
    if (i != null && armed[i] && !cine && focus === null && !events.paused() && target?.island !== i) {
      const speed = Math.hypot(vx, vy)
      const closing = vx * (rings[i].x - ship.x) + vy * (rings[i].y - ship.y) > 0
      if (closing && speed > 2 && ringDistance(i) < 120) {
        want = clamp((speed - 9) / 5, 0, 1)
        hotRing = i
      }
    }
    hot += (want - hot) * Math.min(1, dt * 9)
    if (hot < 0.01) hot = 0
  }
  /** Guardians come out as the ship comes near and go in again when it leaves. */
  function lookOuts(dt: number) {
    islands.forEach((p, i) => {
      const d = Math.hypot((p.x - ship.x) / 106, (p.y - 16 - ship.y) / 76)
      const want = approached[i] && d < 1.55 && !takeoffState && !wayState && !lightState ? 1 : 0
      const k = peek[i]
      if (!want && k.out < 0.05) k.since = 0
      if (want) k.since += dt
      k.out += (want - k.out) * Math.min(1, dt * 6)
      pop[i] = Math.max(0, pop[i] - dt / 0.6)
    })
  }

  function noticeAir(dt: number) {
    const tally = (id: LogId, on: boolean, need = 0.35) => {
      seconds[id] = on ? (seconds[id] ?? 0) + dt : 0
      if ((seconds[id] ?? 0) > need) events.air?.(id)
    }
    const depth = cloudDepth(ship.x, ship.y)
    tally('thermal', liftFrom === 'thermal' && lift > 0.8, 0.15)
    tally('ridge', liftFrom === 'ridge' && lift > 0.6, 0.25)
    tally('geese', draft > 0)
    tally('cloud', depth > 0.5, 0.2)
    tally('upper', inUpperBand(ship.y) && wind !== 0, 0.8)
    tally('rainbow', bow > 0.6, 0.4)
  }

  function loop(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    frame = requestAnimationFrame(loop)
    if (!w || !h) return
    wind = clamp(events.wind?.() ?? 4, -12, 12)
    // The sky stirs with the music (src/stir). The far clouds drift on in a surge that comes once a bar: they are
    // scenery, and the streaks and the seeds, which show the real wind, are left alone.
    stir.frame(events.reduced())
    if (!events.reduced()) {
      t += dt
      windDistance += wind * dt * pxPerMetre
      const beat = stir.beat()
      surge += Math.sign(wind || 1) * dt * 16 * (beat.bar < 0 ? 0 : 1 - Math.cos(2 * Math.PI * beat.phase))
      // The birds beat their wings once every two beats of the music, or at their own pace when there is none.
      wings = beat.bar < 0 ? wings + dt * 4 : (beat.bar + beat.phase) * 4 * Math.PI
    }
    ringFlash = Math.max(0, ringFlash - dt)
    if (ringFlash <= 0) ringState = ringState.map((s) => (s === 'bump' ? 'idle' : s))
    if (cine) advance(dt)
    const frozen = events.paused() || focus !== null || !!cine
    if (frozen) {
      if (keys.size) keys.clear()
      if (!cine) vx = vy = 0
      lift = draft = 0
      liftFrom = ''
    } else move(dt)
    if (cine?.scene === 'landing') vx = vy = 0
    // Mist from a real cloud builds fast and clears slowly.
    const depth = focus === null && !cine ? cloudDepth(ship.x, ship.y) : 0
    cloudTime = depth > 0.1 ? cloudTime + dt : Math.max(0, cloudTime - dt)
    const wantMist = cloudMist(depth, cloudTime)
    mistLevel += (wantMist - mistLevel) * Math.min(1, dt * (wantMist > mistLevel ? 4 : 1.4))
    airFade = takeoffState ? 0 : Math.min(1, airFade + dt / 1.4)
    stepBeads(beads, Math.max(mistLevel, takeoffState?.mist ?? 0), w, h, dt, calm(), beadRand)
    // The weather the ship is flying into.
    bow = focus === null && !cine ? rainbow(ship.x, ship.y, facing) : 0
    // Feel of the ship: it banks into climbs and turns, its sails lean back with speed, and the camera looks ahead.
    const speed = Math.hypot(vx, vy)
    const airs = cine ? 0 : clamp(speed / 20, 0, 1)
    const wantBank = calm() ? 0 : clamp(vy * 0.012 * (facing > 0 ? 1 : 1), -0.22, 0.22)
    bank += (wantBank - bank) * Math.min(1, dt * 4)
    flex += ((calm() ? 0 : 0.03 + airs * 0.13) - flex) * Math.min(1, dt * 3)
    const wantLead = calm() || cine ? { x: 0, y: 0 } : { x: clamp(vx * 2.2, -34, 34), y: clamp(vy * 2, -18, 18) }
    lead.x += (wantLead.x - lead.x) * Math.min(1, dt * 2.4)
    lead.y += (wantLead.y - lead.y) * Math.min(1, dt * 2.4)
    // Islands grow as the ship closes on them. Not in reduced motion, and never while a panel is up.
    let wantZoom = 1
    if (!calm() && focus === null) {
      let best = 9
      islands.forEach((p, i) => {
        if (cine?.scene === 'landing' && i === cine.island) best = 0.6
        else best = Math.min(best, Math.hypot((p.x - ship.x) / 106, (p.y - 16 - ship.y) / 76))
      })
      wantZoom = 1 + 0.26 * smooth01(1 - (best - 0.55) / 1.0)
      const far = wayState ?? lightState
      if (far) wantZoom = 1 + 0.18 * far.pan
      if (takeoffState) wantZoom = 1
    }
    zoom += (wantZoom - zoom) * Math.min(1, dt * 3)
    if (Math.abs(zoom - 1) < 0.002) zoom = 1
    // Wake: puffs of air stream away behind, carried along by the wind they are in.
    if (!calm() && !cine && focus === null) {
      wakeClock += dt
      if (wakeClock > 0.045 && speed > 1) {
        wakeClock = 0
        wake.push({ x: ship.x - facing * 30, y: ship.y + 8 + Math.sin(t * 9) * 3, life: 1 })
      }
    }
    for (const p of wake) {
      p.life -= dt * 1.1
      p.x += localWindAt(p.y) * pxPerMetre * dt * 0.6
    }
    while (wake.length && wake[0].life <= 0) wake.shift()
    if (wake.length > 40) wake.splice(0, wake.length - 40)
    // The clock at the bow. A loose seed slips off now and then while the ship is under way, the head grows back
    // after it is blown, and the kin jumps when the ship is lifted. Every seed in the air goes where the air goes.
    hop = Math.max(0, hop - dt * 1.7)
    hopRest = Math.max(0, hopRest - dt)
    teaseRest = Math.max(0, teaseRest - dt)
    // Seeds blown while tying up against the wind go back past the ship.
    if (cine?.scene === 'landing') stepTufts(tufts, dt, wind, stormGone())
    if (focus === null && !cine && !frozen) {
      head = Math.min(1, head + dt / 2.2)
      if (!calm()) {
        if (head >= 1 && speed > 2 && (shed -= dt) <= 0) {
          shed = 1 + tuftRand() * 1.2
          tufts.push(...releaseTufts(prow(), { x: vx, y: vy }, 1, tuftRand))
        }
        if ((lift > 0.8 || draft > 0) && hopRest <= 0) {
          hop = 1
          hopRest = 1.6
        }
      }
      stepTufts(tufts, dt, wind, stormGone())
      if (!roseTold && heads > 0 && risen(tufts, 45)) {
        roseTold = true
        events.seedsRose?.()
      }
    }
    if (focus === null && !cine && !frozen && steered && moored == null) noticeAir(dt)
    readDock(dt)
    lookOuts(dt)
    positionCamera()
    paint()
  }
  const smooth01 = (x: number) => {
    const u = clamp(x, 0, 1)
    return u * u * (3 - 2 * u)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', key)
  window.addEventListener('blur', stop)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', drag)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointerleave', drag)
  frame = requestAnimationFrame(loop)
  function destroy() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    window.removeEventListener('keydown', key)
    window.removeEventListener('keyup', key)
    window.removeEventListener('blur', stop)
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('pointermove', drag)
    canvas.removeEventListener('pointerup', up)
    canvas.removeEventListener('pointercancel', up)
    canvas.removeEventListener('pointerleave', drag)
    canvas.style.cursor = ''
  }
  /** For tests and dev hooks: where the ship is and what the air is doing to it. */
  function state() {
    const rect = canvas.getBoundingClientRect()
    const W = ctx.canvas.width,
      H = ctx.canvas.height
    return {
      x: ship.x,
      y: ship.y,
      /** Where the ship is on the page, for a check that taps it. */
      at: {
        x: rect.left + ((ship.x + originX - W / 2) * zoom + W / 2) * scale,
        y: rect.top + ((ship.y + originY - H / 2) * zoom + H / 2) * scale,
      },
      vx,
      vy,
      lift,
      draft,
      mist: mistLevel,
      bow,
      facing,
      zoom,
      wind: localWind(),
      tufts: tufts.length,
      head,
      heads,
      highest: tufts.reduce((most, s) => Math.max(most, s.y0 - s.y), 0),
      scene: cine?.scene ?? null,
      u: cine?.u ?? 0,
      armed: [...armed],
      thermals: thermals(stormGone()),
      /** The ring being flown at too fast, what each ring shows, and the dock the ship is tied to. */
      hot: { ring: hotRing, much: hot },
      rings: [...ringState],
      moored,
      steered,
      bloom: bloom ? { i: bloom.i, ...bloom.state } : null,
      storm: { open: wayOpen(), gone: stormGone() },
    }
  }
  /** Dev hook: put the ship in or beside a feature of the air. */
  function place(kind: string, i = 0, out = 50) {
    if (cine) return
    stop()
    moored = null
    if (kind === 'thermal') {
      const th = thermals(true)[Math.min(i, 2)]
      ship.x = th.x
      ship.y = th.base - 12
    } else if (kind === 'ridge') {
      const r = ridges(wind || 4)[i]
      ship.x = r.face + r.side * 12
      ship.y = r.bottom - 30
    } else if (kind === 'geese') {
      const f = geese()
      ship.x = f.x - 40
      ship.y = f.y
      facing = 1
    } else if (kind === 'cloud') {
      ship.x = puffs[i].x
      ship.y = puffs[i].y
    } else if (kind === 'rainbow') {
      ship.x = 110
      ship.y = 0
      facing = 1
    } else if (kind === 'upper') {
      ship.x = 0
      ship.y = -205
    } else if (kind === 'ring') {
      const a = rings[i]
      ship.x = a.x + sideOf(i) * out
      ship.y = a.y
    }
    armed.forEach((_, k) => (armed[k] = ringDistance(k) > RING_RADIUS + 16))
    updateNear()
  }
  return { flyTo, destroy, interact, blow, stop, watch, takeoff, unlock, relight, strike, celebrate, skip, finish, state, place, busy: () => !!cine }
}
