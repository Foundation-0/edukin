// The third-person version of the valley. See docs/afield.md.
//
// This file joins the parts: the land and sky (render.ts), how the hero moves (play.ts), what the kin can do
// and what the valley does in answer (game.ts, rules.ts), what is said about it (content.ts, hud.ts), the close
// look (lens.ts) and the music. It owns the input devices, the particles and the save.
import './afield.css'
import { airTemperature, skyAt, waterTemperature } from '../living/almanac'
import { freshLiving, NEW_GAME_START } from '../living/state'
import { onTrail, specimenBlocks, specimensOf } from '../living/specimens'
import { bridges, halfH, halfW, home, river, riverWidth } from '../land'
import { RIVER_HEAD } from '../curiosity/geography'
import { LORE } from '../curiosity/lore'
import { dress, scenery } from '../scenery'
import { creature } from '../art/creatures'
import { painter, sheet as blank } from '../art/pixel'
import { explorer } from '../art/village'
import { audioUnlocked, chime, playSound, setSoundOn, sharedAudio } from '../audio'
import { createMusic, type Scene, type Setting, type Walk } from '../music'
import { stir } from '../stir'
import {
  KNACKS,
  NAMES,
  REMARKS,
  WONDER_ORDER,
  WONDERS,
  type KinId,
  type KnackId,
  type RemarkId,
  type WonderId,
} from './content'
import { figures, motes, sheetOf } from './cutouts'
import {
  aimOf,
  bowOf,
  CUPS,
  has,
  leadOf,
  liftAt,
  newGame,
  newHearth,
  newKin,
  newRock,
  nextLead,
  settle,
  stepGame,
  waiting,
  type Aim,
  type Air,
  type Kin,
  type Mist,
} from './game'
import { basis, clamp, dot, lookAt, multiply, perspective, project, type Vec3 } from './gl/math'
import { createHud } from './hud'
import { deck, footing, poolSurface, UP, waterOver } from './land'
import { createLens, type Matter } from './lens'
import {
  facing,
  follow,
  followHero,
  holdFrame,
  kinSlot,
  newCamera,
  newHero,
  SINK,
  stepHero,
  viewOf,
  type Terrain,
} from './play'
import { createRenderer } from './render'
import { drying, lively, rising } from './rules'
import { stand } from './scenery'
import { heavens } from './sky'

const SEED = 902022322,
  /** Game minutes to one real second: a day in the valley is 48 minutes long. */
  RATE = 0.5,
  SAVE = 'afield.save.v1',
  /** The kin are drawn a little smaller than their pictures, so they stand below the hero's shoulder. */
  KIN_SIZE = 0.68

interface Save {
  v: 1
  t: number
  hero: [number, number]
  yaw: number
  lead: number
  kin: { id: KinId; temp: number; cups: number; joined: boolean; x: number; z: number }[]
  wonders: Partial<Record<WonderId, 'open' | 'told'>>
  knacks: KnackId[]
  said: string[]
  sound: boolean
}
function saved(): Save | undefined {
  try {
    if (new URLSearchParams(location.search).has('fresh')) localStorage.removeItem(SAVE)
    const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Save | null
    return s && s.v === 1 && Array.isArray(s.kin) ? s : undefined
  } catch {
    return undefined
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#view')!,
  ui = document.querySelector<HTMLDivElement>('#ui')!
const veil = document.createElement('div')
veil.className = 'veil'
veil.innerHTML = '<div>Edukin · Afield<small>Painting the valley…</small></div>'
ui.append(veil)

const old = saved(),
  living = freshLiving(SEED)
living.t = old?.t ?? NEW_GAME_START + 90

function fit() {
  const w = innerWidth,
    h = innerHeight,
    k = Math.max(1, Math.round(Math.min(w, h) / 380))
  canvas.width = Math.ceil(w / k)
  canvas.height = Math.ceil(h / k)
}
addEventListener('resize', fit)
fit()

// ---- Pictures that are not in the classic game ---------------------------------------------------
/** A picture from rows of letters: each letter names a colour, a dot is clear. */
function bitmap(rows: string[], ink: Record<string, string>) {
  const ctx = blank(rows[0].length, rows.length)
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (!ink[c]) return
      ctx.fillStyle = ink[c]
      ctx.fillRect(x, y, 1, 1)
    }),
  )
  return ctx.canvas
}
/** The kite, seen from behind: two panels on a spine, and the lines down to the hands. */
function kitePicture() {
  const ctx = blank(40, 22),
    p = painter(ctx)
  p.shape('#1d2941', 20, 0, 39, 15, 20, 12, 0, 15)
  p.shape('#ffd86c', 21, 2, 36, 14, 21, 10)
  p.shape('#ff8a5c', 19, 2, 3, 14, 19, 10)
  p.box(20, 1, 1, 11, '#1d2941')
  p.line(11, 14, 19, 21, '#1d2941')
  p.line(29, 14, 21, 21, '#1d2941')
  return ctx.canvas
}
const askPicture = () =>
  bitmap(
    ['.ooooo.', 'ooyyyoo', 'oyyoyyo', 'ooooyyo', '..oyyoo', '..oyyo.', '..oooo.', '..oyyo.', '..oooo.'],
    { o: '#1d2941', y: '#ffd86c' },
  )
/** A ring of stones with the fire laid in it. The flames are drawn as light, not as part of the picture. */
function hearthPicture() {
  const ctx = blank(30, 15),
    p = painter(ctx)
  p.oval(15, 9, 12, 4, '#2b2f3a')
  for (const [x, y, c] of [
    [9, 5, '#6c707a'],
    [15, 4, '#7c8089'],
    [21, 5, '#6c707a'],
    [4, 9, '#8c8f98'],
    [26, 9, '#8c8f98'],
    [8, 12, '#a3a6ad'],
    [15, 13, '#b3b6bc'],
    [22, 12, '#a3a6ad'],
  ] as const)
    p.oval(x, y, 3, 2, c)
  p.line(9, 10, 20, 7, '#5a3a22', 2)
  p.line(10, 7, 20, 10, '#6e4a2c', 2)
  p.box(13, 7, 4, 3, '#ff9b3d')
  p.box(14, 6, 2, 2, '#ffd86c')
  return ctx.canvas
}

async function begin() {
  const { ground } = scenery(),
    season = skyAt(Math.floor(living.t), living.seed).season
  // The ground is painted a little at a time so the page stays alive while it waits.
  while (!ground.idle(season, home, 14)) await new Promise(requestAnimationFrame)
  const placed = dress(living),
    dirs = ['up', 'down', 'left', 'right'] as const,
    heroArt = dirs.flatMap((d) => [0, 1, 2].map((f) => explorer(d, f))),
    kinArt: Record<KinId, HTMLCanvasElement> = { ember: creature('ember'), dew: creature('dew') },
    kiteArt = kitePicture(),
    askArt = askPicture(),
    hearthArt = hearthPicture(),
    arts = [
      ...new Set([
        ...placed.map((p) => p.art),
        ...heroArt,
        kinArt.ember,
        kinArt.dew,
        kiteArt,
        askArt,
        hearthArt,
      ]),
    ],
    { canvas: sheet, cells } = sheetOf(arts),
    standing = figures(2048)
  stand(placed, cells, standing)

  // ---- The valley as the game knows it ---------------------------------------------------------
  const trees = placed
      .filter((p) => p.specimen.kind === 'tree')
      .map((p) => ({ x: p.x, z: p.y, r: p.art.width * p.scale * 0.42 })),
    underTree = (x: number, z: number) =>
      trees.some((t) => Math.abs(t.x - x) < t.r && Math.hypot(t.x - x, t.z - z) < t.r)
  const sky0 = skyAt(Math.floor(living.t), living.seed)
  // The fire is kept in the yard in front of the cottage door, a few steps from where the day begins.
  const hearthAt = { x: home.x - 34, z: home.y + 62 },
    hearth = newHearth(hearthAt.x, footing(hearthAt.x, hearthAt.z), hearthAt.z)
  {
    const c = cells.get(hearthArt)!
    standing.stand(c, hearth.x, hearth.y - 0.5, hearth.z, c.w * 1.3, c.h * 1.3)
  }
  const renderer = createRenderer(canvas, ground.canvas(season), sheet, standing)
  if (!renderer) {
    veil.innerHTML = '<div>Afield needs WebGL<small>This browser could not start it.</small></div>'
    return
  }

  const hero = newHero(old?.hero[0] ?? home.x + 36, old?.hero[1] ?? home.y + 64, 0)
  hero.y = footing(hero.x, hero.z)
  const cam = newCamera()
  if (old) cam.yaw = old.yaw
  else {
    // A new visit opens turned towards the fire, a little off to one side so the hero does not stand in front of
    // it, with the hero facing it too: the first frame shows where the warmth is.
    const toFire = Math.atan2(hearthAt.x - hero.x, -(hearthAt.z - hero.z))
    cam.yaw = toFire + 0.6
    hero.heading = toFire
  }
  let sky = sky0,
    hv = heavens(sky)
  const airNow = (): Air => {
    const t = Math.floor(living.t),
      w = sky.weather,
      from = (w.windFrom * Math.PI) / 180
    return {
      air: airTemperature(t, living.seed, { altitude: hero.y / UP }),
      sun: Math.max(0, Math.sin((sky.sun.elevation * Math.PI) / 180)),
      clear: w.fog ? Math.min(0.3, 1 - w.cover) : 1 - w.cover,
      wind: w.windSpeed,
      water: waterTemperature(t, living.seed),
      blow: [-Math.sin(from), Math.cos(from)],
    }
  }
  let air = airNow()

  const rocks = specimensOf('valley')
    .filter((s) => (s.kind === 'rock' || s.taxon === 'standingstone') && s.taxon !== 'flowstone')
    .map((s) =>
      newRock(
        { id: s.id, taxon: s.taxon, x: s.x, z: s.y, half: s.block?.rx ?? 8 },
        footing(s.x, s.y),
        underTree(s.x, s.y),
        air,
      ),
    )
  rocks.push(hearth)
  // Rillip waits on the west bank just above the middle bridge, too cold to do more than shiver.
  const bankZ = bridges[1] - 30,
    kinAt: Record<KinId, [number, number]> = {
      ember: [kinSlot(hero, 0).x, kinSlot(hero, 0).z],
      dew: [river(bankZ) - riverWidth(bankZ) - 12, bankZ],
    }
  const kin = (['ember', 'dew'] as const).map((id) => {
    const was = old?.kin.find((k) => k.id === id),
      k = newKin(id, was?.x ?? kinAt[id][0], was?.z ?? kinAt[id][1], was?.joined ?? id === 'ember')
    if (was) {
      k.body.temp = was.temp
      k.cups = was.cups
    } else k.body.temp = id === 'ember' ? air.air - 3 : air.water
    k.y = footing(k.x, k.z)
    return k
  })
  const game = newGame(kin, rocks)
  if (old) {
    game.lead = old.lead
    game.wonders = old.wonders
    game.knacks = old.knacks
    if (has(game, 'soot-coat')) kin[0].body.dark = 0.95
  }
  const said = new Set<string>(old?.said ?? [])
  // The ring on the fire is only for someone who has not yet hugged it.
  if (old && game.wonders['warmth-moves']) said.add('ringed')
  let soundOn = old?.sound ?? true

  const blocks = [...specimenBlocks('valley'), { x: hearth.x, y: hearth.z, rx: 13, ry: 8 }],
    slopeAt = (x: number, z: number): [number, number] => [
      (footing(x + 6, z) - footing(x - 6, z)) / 12,
      (footing(x, z + 6) - footing(x, z - 6)) / 12,
    ],
    land: Terrain = {
      footing,
      waterOver,
      blocked: (x, z) =>
        blocks.some((b) => Math.abs(x - b.x) <= b.rx * 0.7 && Math.abs(z - b.y) <= b.ry * 0.7),
      lift: (x, y, z) => liftAt(game, air, x, y, z, footing(x, z), slopeAt(x, z)),
      edge: { x: halfW - 24, z: halfH - 24 },
    }
  /** The mist that always hangs where the waterfall lands. */
  const FALLS: Mist = { x: RIVER_HEAD.x, y: poolSurface + 30, z: RIVER_HEAD.y + 22, r: 46, life: 9 }

  // ---- Music and sound -------------------------------------------------------------------------
  const music = createMusic({
    seed: () => living.seed,
    calls: { ember: LORE.ember.sound, dew: LORE.dew.sound },
  })
  /** True only once the browser has let the sound start: before the first touch nothing can play. */
  const audioRunning = () => audioUnlocked() && sharedAudio()?.state === 'running'
  // Whether the button is saying "Tap to hear the valley": a tap then starts the sound, it must not switch it off.
  let soundWaiting = false
  const showSound = () => {
    soundWaiting = soundOn && !audioRunning()
    hud.sound(soundOn, !soundWaiting)
  }
  const hear = () => {
    setSoundOn(soundOn)
    music.enable(soundOn, soundOn)
    showSound()
  }
  let treesNear = 0,
    shade = false
  const settingNow = (): Setting =>
    hero.gliding && hero.y - footing(hero.x, hero.z) > 50
      ? 'sky'
      : hero.y / UP > 70
        ? 'high'
        : Math.abs(hero.x - river(hero.z)) < riverWidth(hero.z) + 70
          ? 'water'
          : treesNear >= 5
            ? 'wood'
            : 'open'
  const sceneNow = (): Scene => {
    const w = sky.weather
    return {
      day: sky.day,
      hour: sky.hour,
      sunrise: sky.sunrise,
      sunset: sky.sunset,
      season: sky.season,
      cover: w.cover,
      rain: w.rain,
      fog: w.fog,
      thunder: w.thunder,
      wind: w.windSpeed,
      moon: sky.moon.elevation > 0 ? sky.moon.lit : 0,
      setting: settingNow(),
      height: clamp((hero.y - footing(hero.x, hero.z)) / 300),
      seed: living.seed,
    }
  }
  /** At most one of each small sound in a while, however many frames ask for it. */
  const lastPlayed: Record<string, number> = {}
  const sound = (name: Parameters<typeof playSound>[0], every = 0.5) => {
    if (clock - (lastPlayed[name] ?? -9) < every) return
    lastPlayed[name] = clock
    playSound(name)
  }

  // ---- Hands -----------------------------------------------------------------------------------
  const keys = new Set<string>()
  let jumpNow = false,
    padAct = false,
    padUp = false,
    lensOn = false
  const hud = createHud(
    ui,
    { ember: kinArt.ember, dew: kinArt.dew },
    {
      act: (down) => (padAct = down),
      up: (down) => {
        padUp = down
        if (down) jumpNow = true
      },
      look: () => (lensOn = !lensOn),
      talk,
      swap,
      sound: () => {
        if (!soundWaiting) soundOn = !soundOn
        hear()
        save()
      },
      notes,
    },
  )
  const lens = createLens(hud.lensView)
  hear()
  function swap(id?: KinId) {
    const before = leadOf(game)
    if (id) {
      const i = game.kin.findIndex((k) => k.id === id && k.joined)
      if (i >= 0) game.lead = i
    } else nextLead(game)
    const now = leadOf(game)
    if (now && now !== before) {
      music.event('call', now.id)
      burst(now.x, now.y + 10, now.z, 8, [1, 0.9, 0.5])
    }
    team()
  }
  function team() {
    const lead = leadOf(game)
    music.team(lead ? [lead.id, ...game.kin.filter((k) => k.joined && k !== lead).map((k) => k.id)] : [])
  }
  team()
  /** Opens the notebook, or shuts it if it is open. */
  function notes() {
    if (hud.reading) return hud.notes(undefined)
    if (hud.talking) return
    const seen = WONDER_ORDER.filter((id) => game.wonders[id])
    hud.notes(
      seen.map((id) => {
        const w = WONDERS[id],
          told = game.wonders[id] === 'told'
        return {
          title: w.title,
          who: NAMES[w.kin],
          told: told ? w.retold : undefined,
          knack: told ? KNACKS[w.knack] : undefined,
        }
      }),
      seen.length < WONDER_ORDER.length,
    )
  }
  function talk() {
    if (hud.talking) return
    const id = waiting(game)[0]
    if (!id) return
    hud.notes(undefined)
    const w = WONDERS[id],
      parts = w.steps.length + 1
    let fits = 0
    hud.hush()
    keys.clear()
    padAct = padUp = false
    music.reading(true)
    music.activity(0, parts)
    hud.tell(
      w,
      NAMES[w.kin],
      KNACKS[w.knack],
      (finished) => {
        music.reading(false)
        music.activity()
        if (finished) {
          settle(game, id, w.knack)
          if (music.playing()) music.event('answer')
          else chime('learn')
          const k = game.kin.find((x) => x.id === w.kin)
          if (k) burst(k.x, k.y + 12, k.z, 26, [1, 0.85, 0.4])
          if (WONDER_ORDER.every((x) => game.wonders[x] === 'told')) later(4, () => remark('told'))
          save()
        }
        canvas.focus()
      },
      (ok) => {
        music.went(ok)
        if (ok) music.activity(++fits, parts)
      },
    )
  }
  addEventListener('keydown', (e) => {
    if (hud.talking || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Space' && !keys.has('Space')) jumpNow = true
    if (!e.repeat) {
      if (e.code === 'KeyL') lensOn = !lensOn
      else if (e.code === 'KeyT') talk()
      else if (e.code === 'KeyQ') swap()
      else if (e.code === 'KeyN') notes()
      else if (e.code === 'Escape' && hud.reading) notes()
    }
    keys.add(e.code)
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
  const stick = { id: -1, x0: 0, y0: 0, across: 0, along: 0 },
    look = { id: -1, x: 0, y: 0 }
  canvas.addEventListener('pointerdown', (e) => {
    // Keep the finger or the mouse even if it slides off the picture. (A made-up pointer cannot be kept.)
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && stick.id < 0)
      Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, across: 0, along: 0 })
    else if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY })
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      stick.across = clamp((e.clientX - stick.x0) / 46, -1, 1)
      stick.along = clamp((stick.y0 - e.clientY) / 46, -1, 1)
    } else if (e.pointerId === look.id) {
      cam.yaw += (e.clientX - look.x) * 0.006
      cam.pitch = clamp(cam.pitch + (e.clientY - look.y) * 0.004, -0.35, 1.15)
      cam.idle = 0
      look.x = e.clientX
      look.y = e.clientY
    }
  })
  const lift = (e: PointerEvent) => {
    if (e.pointerId === stick.id) Object.assign(stick, { id: -1, across: 0, along: 0 })
    if (e.pointerId === look.id) look.id = -1
  }
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  const held = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0)

  // ---- Things said once, and things to do a little later ----------------------------------------
  const todo: { at: number; fn: () => void }[] = []
  const later = (seconds: number, fn: () => void) => todo.push({ at: clock + seconds, fn })
  function remark(id: RemarkId) {
    if (said.has(id) || hud.talking) return false
    const r = REMARKS[id]
    if (!game.kin.find((k) => k.id === r.kin)?.joined) return false
    said.add(id)
    hud.say(NAMES[r.kin], r.say, 7)
    return true
  }

  // ---- Specks: warmth, water, steam, mist, light ------------------------------------------------
  interface Bit {
    x: number
    y: number
    z: number
    vx: number
    vy: number
    vz: number
    life: number
    span: number
    size: number
    grow: number
    fall: number
    r: number
    g: number
    b: number
    a: number
    light: boolean
    /** Seconds of its own path it is drawn along, for rain: 0 for a round speck. */
    streak: number
  }
  const bits: Bit[] = []
  let seed = 12345
  const rnd = (k = 1) => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff
    return (seed / 0x7fffffff) * k
  }
  const around = (k: number) => rnd(2 * k) - k
  const bit = (x: number, y: number, z: number, more: Partial<Bit>) => {
    if (bits.length >= 1400) return
    bits.push({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      span: 1,
      size: 3,
      grow: 0,
      fall: 0,
      r: 1,
      g: 1,
      b: 1,
      a: 1,
      light: false,
      streak: 0,
      ...more,
    })
  }
  /** How many to make this frame for a thing that makes `rate` a second. */
  const some = (rate: number, dt: number) => {
    const n = rate * dt
    return Math.floor(n) + (rnd() < n % 1 ? 1 : 0)
  }
  /** A speck that travels from one place to another in `span` seconds. */
  const send = (from: Vec3, to: Vec3, span: number, spread: number, more: Partial<Bit>) => {
    const x = from[0] + around(spread),
      y = from[1] + around(spread),
      z = from[2] + around(spread)
    bit(x, y, z, {
      vx: (to[0] - x) / span,
      vy: (to[1] - y) / span + (more.fall ?? 0) * span * 0.5,
      vz: (to[2] - z) / span,
      span,
      ...more,
    })
  }
  function burst(x: number, y: number, z: number, n: number, c: readonly [number, number, number]) {
    for (let i = 0; i < n; i++) {
      const a = rnd(6.283),
        up = rnd(1)
      bit(x, y, z, {
        vx: Math.cos(a) * (14 + rnd(22)),
        vz: Math.sin(a) * (14 + rnd(22)),
        vy: 12 + up * 40,
        fall: 60,
        span: 0.7 + rnd(0.6),
        size: 2.4 + rnd(1.6),
        r: c[0],
        g: c[1],
        b: c[2],
        light: true,
      })
    }
  }
  const WARM = { r: 1, g: 0.66, b: 0.26 },
    WET = { r: 0.55, g: 0.85, b: 1 },
    PALE = { r: 0.95, g: 0.97, b: 1 }

  const moving = figures(),
    soft = motes(),
    bright = motes()
  const chest = (k: Kin): Vec3 => [k.x, k.y + 9, k.z]

  // ---- The loop ---------------------------------------------------------------------------------
  let last = performance.now(),
    clock = 0,
    paused = false,
    slow = 0,
    tick = 0,
    saveDue = 4,
    aim: Aim | undefined,
    wasGliding = false,
    liftNow = 0,
    hugging = false,
    lastView: { eye: Vec3; target: Vec3 } | undefined,
    hugTrack: { body: object; from: number; until: number } | undefined,
    tipOn = false,
    tipMoved = 0
  const drift: [number, number] = [0, 0]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  /**
   * How wide the camera sees, top to bottom. On a screen held upright the same angle would show only a narrow
   * strip of the valley, so it opens up until about as much is seen from side to side as on a wide screen.
   */
  const fovNow = () => clamp(2 * Math.atan(Math.tan(0.475) / (canvas.width / canvas.height)), 0.9, 1.5)
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!paused) step(dt)
    requestAnimationFrame(frame)
  }

  function step(dt: number) {
    clock += dt
    stir.frame(reduced.matches)
    const talking = hud.talking
    if (!talking) living.t += dt * RATE
    sky = skyAt(Math.floor(living.t), living.seed)
    hv = heavens(sky)
    const w = sky.weather
    for (let i = todo.length - 1; i >= 0; i--)
      if (todo[i].at <= clock) {
        const [job] = todo.splice(i, 1)
        job.fn()
      }

    // A few times a second: the air, the shade, and what the screen says.
    slow -= dt
    if (slow <= 0) {
      slow = 0.25
      air = airNow()
      shade = underTree(hero.x, hero.z)
      showSound()
      treesNear = trees.reduce((n, t) => n + (Math.hypot(t.x - hero.x, t.z - hero.z) < 130 ? 1 : 0), 0)
      const lit =
        hv.sunShow > 0.08 ? hv.sunShow : hv.night > 0.5 && sky.moon.elevation > 4 ? sky.moon.lit * 0.7 : -1
      music.light(lit < 0 ? undefined : shade ? 0.12 : lit)
      if (++tick % 4 === 0) music.scene(sceneNow())
    }

    // ---- The hero, the camera, the kin ----
    const steer = talking
      ? { across: 0, along: 0, up: false }
      : {
          across: clamp(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + stick.across, -1, 1),
          along: clamp(held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') + stick.along, -1, 1),
          up: keys.has('Space') || padUp,
        }
    const { depth } = stepHero(hero, steer, cam.yaw, dt, land, jumpNow && !talking)
    jumpNow = false
    followHero(cam, hero, dt)
    const acting = !talking && (keys.has('KeyE') || padAct) && hero.grounded,
      lead = leadOf(game)
    aim = hero.grounded ? aimOf(game, hero, waterOver) : undefined
    // A held hug or pour is seen from the side, with the kin and what it touches both in the picture.
    holdFrame(
      cam,
      acting && aim && lead ? { a: lead, b: { x: aim.at[0], z: aim.at[2] }, from: hero } : undefined,
      hero.pace > 0.3,
      dt,
    )
    const { eye, target } = viewOf(cam, hero, footing),
      right: Vec3 = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)],
      forward = basis(eye, target).forward,
      under = footing(hero.x, hero.z)
    lastView = { eye, target }
    const joined = game.kin.filter((k) => k.joined),
      order = lead ? [lead, ...joined.filter((k) => k !== lead)] : joined
    let leadMoved = false
    order.forEach((k, i) => {
      const quick = dt * (0.4 + 0.6 * lively(k.body.temp)),
        hop = k.hop
      if (i === 0 && acting && aim) {
        // Asked to do something: it goes right up to the thing.
        const gap =
          aim.kind === 'rock' ? Math.min(16, aim.rock.tall * 0.5 + 5) : aim.kind === 'water' ? 3 : 11
        follow(k, { x: aim.at[0], z: aim.at[2] }, gap, quick * 1.7, footing, right)
      } else follow(k, kinSlot(hero, i), 6, quick, footing, right)
      if (i === 0) leadMoved = k.hop - hop > 6 * dt
      // At the start, with the fire not yet touched, the cold kin stands looking at it.
      if (i === 0 && k.id === 'ember' && !said.has('ringed') && !leadMoved && !(acting && aim))
        k.flip = (hearth.x - k.x) * right[0] + (hearth.z - k.z) * right[2] < 0
    })
    for (const k of game.kin) {
      if (!k.joined) k.y = footing(k.x, k.z)
      const top = waterOver(k.x, k.z)
      if (top !== undefined) k.y = Math.max(k.y, top - 4)
    }

    // ---- What the kin do, and what the valley does in answer ----
    liftNow = hero.gliding ? land.lift(hero.x, hero.y, hero.z) : 0
    const thermal = hero.gliding
      ? liftAt(game, { ...air, wind: 0 }, hero.x, hero.y, hero.z, under, [0, 0])
      : 0
    const near = Math.hypot(hero.x - FALLS.x, hero.z - FALLS.z) < 900,
      bow = bowOf(near ? [...game.mists, FALLS] : game.mists, eye, hv.sun, hv.sunShow),
      seen = dot(bow.toward, forward) > 0.6 ? bow.strength : 0
    const unjoined = game.kin.find((k) => !k.joined),
      wasCold = unjoined?.body.temp ?? 0
    const happened = talking
      ? []
      : stepGame(
          game,
          hero,
          aim,
          { act: acting, soaring: thermal > SINK * 0.8 && hero.vy > -2, bow: seen },
          air,
          dt,
          footing,
        )
    hugging = false
    for (const h of happened) {
      if (h.kind === 'flow') {
        hugging = true
        if (aim && aim.kind !== 'water') {
          // The target's own temperature at the start of the hug, to show beside what it is now.
          if (hugTrack?.body !== aim.body || hugTrack.until < clock)
            hugTrack = { body: aim.body, from: aim.body.temp, until: 0 }
          hugTrack.until = clock + 2.5
          if (aim.kind === 'rock' && aim.rock === hearth) said.add('ringed')
        }
        // A stream of warm specks from the warmer thing to the cooler one. How many, and how big, follows the
        // warmth the rules moved this frame, so a bigger gap shows as a thicker stream.
        const rate = h.pots / Math.max(dt, 0.001)
        for (let i = some(clamp(rate * 1.1, 8, 70), dt); i > 0; i--)
          send(h.from, h.to, 0.7, 5, { ...WARM, size: clamp(3.4 + rate * 0.12, 3.4, 6), light: true })
        sound('purr', 1.4)
      } else if (h.kind === 'pour') {
        if (lead)
          for (let i = some(34, dt); i > 0; i--)
            send(chest(lead), h.at, 0.42, 2, { ...WET, size: 2.6, fall: -160, a: 0.9 })
        if (h.steam) {
          for (let i = some(16, dt); i > 0; i--)
            bit(h.at[0] + around(8), h.at[1] + rnd(4), h.at[2] + around(8), {
              ...PALE,
              vy: 20 + rnd(14),
              vx: air.blow[0] * air.wind,
              vz: air.blow[1] * air.wind,
              span: 1.5,
              size: 5,
              grow: 9,
              a: 0.42,
            })
          sound('puff', 0.7)
          if (clock - (lastPlayed.hiss ?? -9) > 5) {
            lastPlayed.hiss = clock
            music.event('puff')
          }
        } else sound('plop', 0.45)
      } else if (h.kind === 'fill') {
        if (lead)
          for (let i = some(18, dt); i > 0; i--)
            send([h.at[0], h.at[1], h.at[2]], chest(lead), 0.4, 5, { ...WET, size: 2.4, a: 0.9 })
        sound('plop', 0.4)
      } else if (h.kind === 'spray') {
        if (lead)
          for (let i = some(46, dt); i > 0; i--)
            send(chest(lead), [h.at[0] + around(22), h.at[1] + around(26), h.at[2] + around(22)], 0.7, 2, {
              ...PALE,
              size: 2.2,
              a: 0.6,
            })
        sound('rustle', 0.8)
      } else if (h.kind === 'vent') {
        if (lead)
          for (let i = some(20, dt); i > 0; i--)
            send(chest(lead), [h.at[0] + around(10), h.at[1], h.at[2] + around(10)], 0.5, 2, {
              ...WARM,
              size: 3,
              light: true,
            })
        sound('purr', 1.4)
      } else if (h.kind === 'wisp')
        bit(h.at[0] + around(8), h.at[1], h.at[2] + around(8), {
          ...PALE,
          vy: 12 + rnd(8),
          vx: air.blow[0] * air.wind * 0.8,
          vz: air.blow[1] * air.wind * 0.8,
          span: 1.8,
          size: 4,
          grow: 5,
          a: 0.3,
        })
      else if (h.kind === 'wonder') {
        const won = WONDERS[h.id],
          k = game.kin.find((x) => x.id === won.kin)
        if (k) burst(k.x, k.y + 14, k.z, 18, [1, 0.88, 0.45])
        hud.say(NAMES[won.kin], won.noticed, 9)
        music.event('question', won.kin)
        save()
      } else if (h.kind === 'join') {
        const k = game.kin.find((x) => x.id === h.id)
        if (k) burst(k.x, k.y + 12, k.z, 30, [1, 0.7, 0.8])
        music.event('friend', h.id)
        playSound('friend')
        team()
        save()
      }
    }

    // The walking tip goes once the player has walked a little, or after a while.
    if (tipOn) {
      if (hero.pace > 0.3) tipMoved += dt
      if (tipMoved > 1.2 || clock > 25) {
        tipOn = false
        hud.tip(undefined)
      }
    }

    // ---- Things noticed once ----
    // Said only if the morning chill is still on it: a player who went straight to the fire needs no telling.
    if (clock > 2.5 && !said.has('start')) {
      if (lead?.id === 'ember' && lead.body.temp < air.air + 2 && !game.wonders['warmth-moves'])
        remark('start')
      else said.add('start')
    }
    if (unjoined) {
      if (Math.hypot(hero.x - unjoined.x, hero.z - unjoined.z) < 150) remark('someone')
      // A hug that leaves the cold one no warmer: there was nothing to give.
      if (
        acting &&
        aim?.kind === 'kin' &&
        aim.kin === unjoined &&
        lead &&
        lead.body.temp - unjoined.body.temp < 1.5 &&
        unjoined.body.temp <= wasCold
      )
        remark('spent')
    }
    if (
      hugging &&
      aim?.kind === 'rock' &&
      aim.body.dark >= 0.75 &&
      !aim.body.shaded &&
      aim.body.temp - air.air > 7
    )
      remark('dark')
    // A first hug on a stone that is no warmer than the air: a small honest answer, so a wrong try teaches.
    if (
      hugging &&
      aim?.kind === 'rock' &&
      aim.rock !== hearth &&
      aim.body.temp - air.air < 3 &&
      // "Too" is only true while Cindrift is cold as well.
      lead?.id === 'ember' &&
      lead.body.temp < air.air + 2 &&
      said.has('start')
    )
      remark('coldrock')
    if (hero.gliding && !wasGliding) later(1.2, () => remark('kite'))
    wasGliding = hero.gliding
    if (hv.night > 0.85) remark('night')
    if (w.rain > 0.05 && hv.night < 0.3) remark('rain')
    const rill = game.kin[1]
    if (rill.joined && rill.cups >= CUPS - 0.01) remark('full')
    if (rill.joined && Math.hypot(hero.x - FALLS.x, hero.z - FALLS.z) < 120) remark('falls')

    // ---- The music hears what the feet and the kin are doing ----
    const walking = hero.grounded && hero.pace > 0.3,
      bridge = deck(hero.x, hero.z) !== undefined,
      walk: Walk = {
        ground: depth > 1 ? 'water' : bridge ? 'wood' : onTrail(hero.x, hero.z) ? 'path' : 'grass',
        height: hero.y / UP,
        ...(bridge ? { along: clamp((hero.x - river(hero.z) + 65) / 130) } : {}),
      }
    music.walking(walking || hero.gliding, dt, walking ? walk : undefined)
    music.hopping(leadMoved && lead ? lead.id : undefined)
    music.rise(hero.gliding ? clamp((liftNow - SINK) / 18, -1, 1) : 0)

    // ---- Specks that are always about ----
    if (near)
      for (let i = some(26, dt); i > 0; i--)
        bit(FALLS.x + around(FALLS.r), poolSurface + rnd(50), FALLS.z + around(FALLS.r * 0.7), {
          ...PALE,
          vy: 4 + rnd(8),
          span: 2,
          size: 7,
          grow: 6,
          a: 0.16,
        })
    for (const m of game.mists)
      for (let i = some(m.r * 0.9, dt); i > 0; i--)
        bit(m.x + around(m.r), m.y + around(m.r * 0.7), m.z + around(m.r), {
          ...PALE,
          span: 1.8,
          size: 9,
          grow: 6,
          a: 0.16 * Math.min(1, m.life),
        })
    // Over anything clearly warmer than the air, the air goes up, and carries fluff with it.
    for (const r of game.rocks) {
      const spare = r.body.temp - air.air - 4
      if (spare <= 0 || Math.abs(r.x - hero.x) > 520 || Math.abs(r.z - hero.z) > 520) continue
      const up = rising(r.body, air.air, 0, 1)
      for (let i = some(Math.min(9, spare * 0.3), dt); i > 0; i--)
        bit(r.x + around(r.tall), r.y + r.tall + rnd(6), r.z + around(r.tall), {
          r: 1,
          g: 0.97,
          b: 0.82,
          vy: up * 0.9,
          vx: around(3),
          vz: around(3),
          span: 3.2,
          size: 1.8,
          a: 0.55,
        })
      if (r.fed !== undefined)
        for (let i = some(26, dt); i > 0; i--)
          bit(r.x + around(6), r.y + 5 + rnd(4), r.z + around(3), {
            ...WARM,
            g: 0.45 + rnd(0.45),
            vy: 18 + rnd(22),
            vx: air.blow[0] * air.wind * 0.6,
            vz: air.blow[1] * air.wind * 0.6,
            span: 0.5 + rnd(0.4),
            size: 6.5,
            grow: -6,
            light: true,
            a: 0.85,
          })
    }
    for (const p of game.patches) {
      const up = rising(p.body, air.air, 0, 1)
      if (up > 0)
        for (let i = some(7, dt); i > 0; i--)
          bit(p.x + around(16), p.y + 2, p.z + around(16), {
            r: 1,
            g: 0.95,
            b: 0.8,
            vy: up * 0.9,
            span: 3,
            size: 1.8,
            a: 0.55,
          })
    }
    // Rain falls where the camera is looking, slanted by the wind. Each drop is drawn as a short streak.
    if (w.rain > 0.05)
      for (let i = some(Math.min(620, 320 + w.rain * 300), dt); i > 0; i--)
        bit(
          target[0] + forward[0] * 40 + around(170),
          target[1] + 90 + rnd(50),
          target[2] + forward[2] * 40 + around(170),
          {
            r: 0.8,
            g: 0.88,
            b: 1,
            a: 0.6,
            vy: -280,
            vx: air.blow[0] * air.wind * 5,
            vz: air.blow[1] * air.wind * 5,
            span: 0.5,
            size: 1.3,
            streak: 0.022,
          },
        )

    soft.reset()
    bright.reset()
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]
      b.life += dt
      if (b.life >= b.span) {
        bits[i] = bits[bits.length - 1]
        bits.pop()
        continue
      }
      b.vy += b.fall * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      const k = b.life / b.span,
        size = Math.max(0.6, b.size + b.grow * k)
      const into = b.light ? bright : soft,
        alpha = b.a * (1 - k * k)
      into.add(b.x, b.y, b.z, size, b.r, b.g, b.b, alpha)
      if (b.streak)
        for (let j = 1; j <= 3; j++) {
          const back = (b.streak * j) / 3
          into.add(
            b.x - b.vx * back,
            b.y - b.vy * back,
            b.z - b.vz * back,
            size,
            b.r,
            b.g,
            b.b,
            alpha * (1 - j / 4),
          )
        }
    }
    // Lights that hang in the air round the hero and answer the music, a different few to each note:
    // glow-flies after dark, and floating seeds catching the Sun by day.
    const dark = hv.night > 0.55,
      cell = 96,
      cx = Math.floor(hero.x / cell),
      cz = Math.floor(hero.z / cell)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const n = (cx + i) * 73856093 + (cz + j) * 19349663,
          u = ((n >>> 3) % 97) / 97,
          v = ((n >>> 9) % 89) / 89,
          x = (cx + i + u) * cell + Math.sin(clock * 0.5 + n) * 9,
          z = (cz + j + v) * cell + Math.cos(clock * 0.4 + n * 1.7) * 9,
          y = footing(x, z) + 12 + u * 22 + Math.sin(clock * 0.9 + n) * 4,
          glow = stir.glow(dark ? 'flame' : 'dew', n & 0xffff, u)
        if (dark) bright.add(x, y, z, 2.4 + glow * 2.4, 0.75, 1, 0.45, 0.16 + 0.84 * glow)
        else if (glow > 0.05 && hv.sunShow > 0.2)
          bright.add(x, y, z, 1.6 + glow * 1.6, 1, 0.97, 0.8, glow * 0.7)
      }

    // ---- The figures that move ----
    moving.reset()
    const stride = hero.pace > 0.2 && hero.grounded ? [1, 0, 2, 0][Math.floor(hero.stride / 11) % 4] : 0,
      hc = cells.get(explorer(hero.gliding ? 'up' : facing(hero.heading, cam.yaw), stride))!,
      slope = slopeAt(hero.x, hero.z)
    moving.stand(hc, hero.x, hero.y, hero.z, hc.w, hc.h, 0, 0, false, undefined, [
      slope[0],
      slope[1],
      hero.y - under,
    ])
    if (hero.gliding) {
      const kc = cells.get(kiteArt)!
      moving.stand(kc, hero.x, hero.y + hc.h - 5, hero.z, kc.w * 1.5, kc.h * 1.5, 0, 0, false, undefined, [
        slope[0],
        slope[1],
        hero.y + hc.h - 5 - under,
      ])
    }
    const asking = new Set(waiting(game).map((id) => WONDERS[id].kin))
    for (const k of game.kin) {
      const c = cells.get(kinArt[k.id])!,
        warm = clamp((k.body.temp - 8) / 30),
        spry = lively(k.body.temp),
        // A kin too cold to move only shivers.
        // A joined one shivers too while it is colder than the air it stands in.
        shiver = k.joined
          ? clamp((air.air - 0.5 - k.body.temp) / 3) * Math.sin(clock * 31) * 0.5
          : Math.sin(clock * 31) * 0.5,
        y = k.y + Math.abs(Math.sin(k.hop * 0.16)) * (1.5 + 3 * spry),
        s = slopeAt(k.x, k.z)
      moving.stand(
        c,
        k.x + shiver,
        y,
        k.z,
        c.w * KIN_SIZE,
        c.h * KIN_SIZE,
        0,
        0,
        k.flip,
        [0.8 + 0.3 * warm, 0.9 + 0.06 * warm, 1.12 - 0.3 * warm],
        [s[0], s[1], Math.max(0, y - footing(k.x, k.z))],
      )
      if (asking.has(k.id)) {
        const q = cells.get(askArt)!
        moving.stand(
          q,
          k.x,
          y + c.h * KIN_SIZE + 4 + Math.sin(clock * 3) * 1.5,
          k.z,
          q.w,
          q.h,
          0,
          0,
          false,
          undefined,
          [0, 0, -1],
        )
      }
    }
    // Until the first hug, a soft ring pulses on the fire. It is the one place that is warm, and says so.
    if (!said.has('ringed') && lead?.id === 'ember' && !talking) {
      const beat = 0.5 + 0.5 * Math.sin(clock * 2.6)
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + clock * 0.4,
          r = 17 + beat * 5
        bright.add(
          hearth.x + Math.cos(a) * r,
          hearth.y + 3,
          hearth.z + Math.sin(a) * r * 0.8,
          2.6 + beat * 1.2,
          1,
          0.8,
          0.4,
          0.5 + beat * 0.4,
        )
      }
    }
    // A small light over whatever the hero is facing.
    if (aim && !talking)
      bright.add(
        aim.at[0],
        aim.at[1] + (aim.kind === 'rock' ? aim.rock.tall * 0.7 + 8 : 14),
        aim.at[2],
        3 + Math.sin(clock * 5),
        1,
        0.95,
        0.6,
        0.85,
      )
    // Bow sense: a line of lights along the hero's own shadow, which points to where the colours will be.
    if (has(game, 'bow-sense') && hv.sunShow > 0.25 && hv.sun[1] > 0.05 && (game.mists.length || near)) {
      const flat = Math.hypot(hv.sun[0], hv.sun[2]) || 1
      for (let i = 1; i <= 4; i++) {
        const x = hero.x - (hv.sun[0] / flat) * i * 16,
          z = hero.z - (hv.sun[2] / flat) * i * 16
        bright.add(x, footing(x, z) + 3, z, 2.2, 0.7, 0.9, 1, 0.5 + 0.3 * Math.sin(clock * 4 - i))
      }
    }

    // ---- What the screen says ----
    if (tick % 2 === 0 || slow === 0.25) {
      hud.kin(
        joined.map((k) => ({
          id: k.id,
          name: NAMES[k.id],
          lead: k === lead,
          gauge: k.id === 'ember' ? k.body.temp / 50 : k.cups / CUPS,
          label:
            k.id === 'ember'
              ? `${Math.round(k.body.temp)}°`
              : `${Math.round(k.cups)} of ${CUPS} cups · ${Math.round(k.body.temp)}°`,
          asks: asking.has(k.id),
        })),
      )
      const h = Math.floor(sky.hour),
        m = Math.floor((sky.hour % 1) * 60)
      hud.clock(`${h}:${String(m).padStart(2, '0')} · air ${Math.round(air.air)}°`)
    }
    const [words, verb] = talking ? ['', 'Hug'] : promptOf(lead)
    hud.prompt(words, verb)
    hud.up(hero.grounded ? 'Jump' : 'Kite')
    if (lensOn && !talking) {
      const [matter, said] = closeLook(lead, depth)
      lens.draw(matter, dt)
      hud.lens(said)
    } else hud.lens(undefined)

    const from = (w.windFrom * Math.PI) / 180
    drift[0] -= Math.sin(from) * w.windSpeed * dt * 0.002
    drift[1] += Math.cos(from) * w.windSpeed * dt * 0.002
    renderer!.draw({
      eye,
      target,
      fov: fovNow(),
      heavens: hv,
      clock,
      wind: clamp(w.windSpeed / 7, 0.08, 1.5),
      drift,
      bow,
      hero: [hero.x, hero.y, hero.z],
      moving,
      soft,
      bright,
    })

    saveDue -= dt
    if (saveDue <= 0) save()
  }

  const title = (s: string) => s[0].toUpperCase() + s.slice(1)
  /** What the act button would do here: a few words about what is faced, and the word on the button. */
  function promptOf(lead: Kin | undefined): [string, string] {
    if (!lead) return ['', 'Hug']
    if (lead.id === 'ember') {
      if (aim && aim.kind !== 'water') {
        let words =
          aim.kind === 'kin'
            ? aim.kin.joined
              ? NAMES[aim.kin.id]
              : 'Someone small and cold'
            : title(aim.name)
        if (has(game, 'feel-first')) {
          const gap = aim.body.temp - lead.body.temp
          words +=
            Math.abs(gap) < 1
              ? ' · as warm as Cindrift'
              : gap > 0
                ? ' · warmer than Cindrift'
                : ' · cooler than Cindrift'
        }
        // While warmth is passing, both halves are shown: what the thing hugged was, and what it is now.
        if (hugTrack && hugTrack.body === aim.body && hugTrack.until >= clock) {
          const a = Math.round(hugTrack.from),
            b = Math.round(aim.body.temp)
          words = aim.kind === 'kin' ? NAMES[aim.kin.id] : title(aim.name)
          words += a === b ? ` ${a}°` : ` ${a}° to ${b}°`
        }
        return [words, 'Hug']
      }
      if (has(game, 'updraft'))
        return [
          lead.body.temp > air.air + 2 ? 'Open ground' : 'Open ground · Cindrift has no warmth to spare',
          'Breathe',
        ]
      return ['', 'Hug']
    }
    if (aim?.kind === 'water') return [lead.cups < CUPS - 0.05 ? 'Water' : 'Water · Rillip is full', 'Fill']
    const verb = !aim && has(game, 'fine-mist') ? 'Spray' : 'Pour'
    if (lead.cups < 0.05)
      return [
        aim ? title(aim.kind === 'kin' ? NAMES[aim.kin.id] : aim.name) + ' · Rillip is empty' : '',
        verb,
      ]
    return [
      aim
        ? title(aim.kind === 'kin' ? NAMES[aim.kin.id] : aim.name)
        : verb === 'Spray'
          ? 'Open air'
          : 'Open ground',
      verb,
    ]
  }

  const stone = (dark: number) => (dark > 0.75 ? '#6a6f80' : dark > 0.45 ? '#a59a8c' : '#e2dccd'),
    coat: Record<KinId, string> = { ember: '#f08a4b', dew: '#5ab8e8' },
    deg = (t: number) => `${Math.round(t)}°`
  /** The close look: what the bits of the thing in front of the hero are doing, and a line about it. */
  function closeLook(lead: Kin | undefined, depth: number): [Matter, string] {
    if (hugging && lead && aim && aim.kind !== 'water') {
      const gap = aim.body.temp - lead.body.temp,
        other = aim.kind === 'kin' ? NAMES[aim.kin.id] : 'the ' + aim.name,
        tint = aim.kind === 'kin' ? coat[aim.kin.id] : stone(aim.body.dark)
      return [
        {
          kind: 'touch',
          left: { temp: aim.body.temp, tint },
          right: { temp: lead.body.temp, tint: coat[lead.id] },
        },
        Math.abs(gap) < 1
          ? `${title(other)} and ${NAMES[lead.id]} are both ${deg(lead.body.temp)}. Their bits shake alike, so nothing passes.`
          : gap > 0
            ? `${title(other)}, ${deg(aim.body.temp)}, on the left. Its bits shake harder and knock ${NAMES[lead.id]}'s bits faster.`
            : `${NAMES[lead.id]}, ${deg(lead.body.temp)}, on the right. Its bits shake harder and knock the bits of ${other} faster.`,
      ]
    }
    if (bowNear())
      return [
        { kind: 'drop' },
        'One drop of mist. Sunlight goes in, bounces off the back, and comes out spread into its colours.',
      ]
    if (aim?.kind === 'water' || depth > 1)
      return [
        { kind: 'liquid', temp: air.water },
        `River water, ${deg(air.water)}. Its bits stay close but slide past one another.`,
      ]
    if (aim) {
      const b = aim.body,
        what = aim.kind === 'kin' ? NAMES[aim.kin.id] : title(aim.name),
        tint = aim.kind === 'kin' ? coat[aim.kin.id] : stone(b.dark)
      if (b.wet > 0.02)
        return [
          { kind: 'solid', temp: b.temp, tint, wet: true, drying: clamp(drying(b, air) / 0.3) },
          `${what}, wet, ${deg(b.temp)}. The fastest water bits fly off into the air, and each takes some of the shaking with it.`,
        ]
      return [
        { kind: 'solid', temp: b.temp, tint },
        `${what}, ${deg(b.temp)}. Its bits are held in rows and can only shake. Warmer means shaking harder.`,
      ]
    }
    const thin = clamp(liftNow / 30)
    return [
      { kind: 'gas', temp: air.air + thin * 14, thin },
      thin > 0.2
        ? 'Rising air. Warmed from below, its bits fly faster and push further apart, so it is lighter and floats up.'
        : `Air, ${deg(air.air)}. Its bits fly free with space between them, and bump into everything.`,
    ]
  }
  /** True when the hero stands in or beside mist. */
  const bowNear = () =>
    [...game.mists, FALLS].some(
      (m) => Math.hypot(m.x - hero.x, m.z - hero.z) < m.r + 60 && Math.abs(m.y - hero.y) < 120,
    )

  function save() {
    saveDue = 4
    const s: Save = {
      v: 1,
      t: living.t,
      hero: [hero.x, hero.z],
      yaw: cam.yaw,
      lead: game.lead,
      kin: game.kin.map((k) => ({
        id: k.id,
        temp: k.body.temp,
        cups: k.cups,
        joined: k.joined,
        x: k.x,
        z: k.z,
      })),
      wonders: game.wonders,
      knacks: game.knacks,
      said: [...said],
      sound: soundOn,
    }
    try {
      localStorage.setItem(SAVE, JSON.stringify(s))
    } catch {
      // A browser that will not keep it: the game goes on without.
    }
  }
  addEventListener('pagehide', save)

  if (import.meta.env.DEV)
    Object.assign(window, {
      afieldDev: {
        hero,
        cam,
        living,
        game,
        keys,
        bits,
        step,
        save,
        talk,
        swap,
        pause: (yes: boolean) => (paused = yes),
        sky: () => sky,
        air: () => air,
        aim: () => aim,
        /** Where a point of the valley lands on the screen last drawn: x and y from -1 to 1, w positive in front. */
        project: (x: number, y: number, z: number) =>
          project(
            multiply(
              perspective(fovNow(), canvas.width / canvas.height, 1, 6000),
              lookAt(lastView!.eye, lastView!.target),
            ),
            [x, y, z],
          ),
        hearth,
        lens: (on: boolean) => (lensOn = on),
      },
    })
  step(0)
  veil.classList.add('gone')
  veil.addEventListener('transitionend', () => veil.remove())
  if (!old) {
    tipOn = true
    hud.tip(
      matchMedia('(pointer: coarse)').matches
        ? 'Drag on the left of the screen to walk.'
        : 'Walk with the arrow keys or WASD. Drag to look around.',
    )
  }
  requestAnimationFrame(frame)
}
void begin()
