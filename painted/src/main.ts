/** The page: it looks after the finger, the ways, the wind and the picture; the helpers beside it paint what lives. */
import { A, G, Pic, TAU, canvas, cell, clamp, fade, glow, layer, lerp, lin, mem, mix, put, ramp, rng, sm, vn } from './lib'
import { H, POOL, TOP, W, floor, free, frogStone, ledge, rim, shades, stones, stonesAll, tall, tone, wayD, wet } from './place'
import { plants, type Kind } from './growth'
import { PX, TILE, GRASS, highRamp, makeBrush, makeStamps, tileHands, tilePixels } from './tile'
import { DEN, GH, GL, GT, GV, GW, SW, WH, WV, WW, clocks, crests, design, grassSheet, has, seeds as seedPics, type Design } from './flora'
import { beam, current, glint, grain, fall, foam, makeWater, mist, rainbow, rings, ripple, spark, spray } from './water'
import { air, gust } from './wind'
import { listen, paintChild, paintMan, paintOne, wearChild, type Shot, type Wish } from './helper'
import { DEEP, newChild, pace, palmAt, stepChild, type Act, type Grip } from './child-acts'
import type { Look } from './child'
import { EXIT, GATE, GROWN, IH, IW, floorIn, gatePic, gems, inGate, insideHands, insidePixels, PICTURE, makeInside, picture, shaftPic, sillPic, stands, wakes } from './inside'
import { FLOOR as GEMS, HUE } from './gems'
import { ARCH } from './arch'
import { can, here, route, swims, type Step } from './go'
import { makeCellar } from './below'
import { SHELL, far as farRoom } from './belowpaint'
import { afar } from './afar'
import { bark, nest } from './nest'
import { DT as AIR, LINES, hollow } from './hollow'
import * as closeup from './closeup'
import { makeCrystals } from './crystals'
import { boat, cloth, cup } from './things'
import { makeGlade } from './glade'
import { AT_BOOTS, BEHIND, GLADE } from './fernip'
import { after, child, dodge, hush as noBand, inside, pause, say, speaking, waits, words } from './band'
import * as talks from './talk'
import { makeAlong } from './along'
import * as sound from './sound'
import { forget, keep, recall } from './memory'
import { damp } from './frog'
import { TALL } from './sun'
import { SLICES, dye, layDark, reach } from './shadow'
import { shade, sunAt } from './sun'
import { newMan, stepMan } from './acts'
import { BENCH_AT, DOZE, LIE, RING, makeStage } from './stage'
import { pass as past } from './wheelie/valley'
import { makeDesk } from './desk'
import { HAT, LINE } from './match'
import { makeTitle } from './ui/title'
import { makeMenu } from './ui/menu'
import { makeWardrobe } from './ui/wardrobe'
import { readLook } from './ui/look'

if (typeof document === 'undefined') listen()
else start()

function start() {
  const src = document.currentScript?.textContent ?? '', now = () => performance.now(), D = document
  const view = D.getElementById('view') as HTMLCanvasElement, disc = D.getElementById('disc')!, meter = D.getElementById('meter')!
  const g = view.getContext('2d', { alpha: false })! as G
  // ---------- the window on the place
  let scene = 0, zoom = 1.33, VW = 292, VH = 633, fine = A, cw = 0, ch = 0, base = 1.33, push = 1
  const fit = () => {
    const w = innerWidth, h = innerHeight; base = scene === 2 ? cellar.zoom(w, h) : Math.max(w / W, h / 640, Math.sqrt((w * h) / (w < h ? 184836 : 236000))) * (scene ? (w < h ? 1.2 : 1.1) : 1)
    // In the cave the crystals, the arch and the floor are always in the picture, also on a phone that lies on its side: then the rock at both ends goes over into the dark.
    if (scene === 1 && w > h) base = Math.min(base, h / 330); if (scene === 2) push = 1
    cw = Math.ceil((w / base) * fine) + 2; ch = Math.ceil((h / base) * fine) + 2; view.width = cw; view.height = ch; view.style.width = (cw / fine) * base + 'px'; view.style.height = (ch / fine) * base + 'px'; nearer(push)
  }
  /** The eye goes nearer to a great moment: the same picture, only larger. */
  const nearer = (p: number) => { push = p; zoom = base * p; VW = innerWidth / zoom; VH = innerHeight / zoom }
  addEventListener('resize', () => { letGo(); fit(); seen = null; still = dawns = []; snap = true })
  /** Some children get ill from things that move: then all of it is there, but it rests. */
  const calmly = matchMedia('(prefers-reduced-motion: reduce)'); let rest = calmly.matches; calmly.addEventListener?.('change', () => { rest = calmly.matches })
  // The browser may throw all pictures away. Then the page begins anew, in the same place.
  view.addEventListener('contextlost', (e) => e.preventDefault()); view.addEventListener('contextrestored', () => { try { sessionStorage.setItem('here', JSON.stringify([scene, hero.x, hero.y, eveTo])) } catch { /* then from the start */ } location.reload() })
  // ---------- helpers beside the page: one for what lives, one for the ground
  const rank = { kin: 12, plants: 1, tiles: 44, soft: 1 }
  let live: Worker | null = null, soil: Worker | null = null, url = '', liveAt = 0, soilAt = 0
  const tileIn = new Map<string, Uint32Array>(), asked = new Set<string>(), falls = { live: 0, soil: 0 }
  type Who = 'live' | 'soil'
  const heard: Record<Who, (m: any) => void> = { live: (m) => gotShot(m), soil: (m) => { if (m.k === 'strip') { asked.delete(m.key); farRoom.got.set(m.key, new Uint32Array(m.px)); return } tileIn.set(m.s + '/' + m.x + '/' + m.y, new Uint32Array(m.px)) } }
  const engage = (who: Who) => {
    let w: Worker | null = null
    try { url ||= URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(url); let ok = false; const me = w
      w.onmessage = (e) => { if (me !== (who === 'live' ? live : soil)) return; ok = true; if (who === 'live') liveAt = now(); else soilAt = now(); if (e.data.k !== 'ready') heard[who](e.data) }
      w.onerror = w.onmessageerror = () => { if (me === (who === 'live' ? live : soil)) lost(who, !ok) } } catch { w = null }
    if (who === 'live') { live = w; liveAt = now() } else { soil = w; soilAt = now() }
  }
  /** A helper has fallen, or says nothing any more: what was asked of it is asked again, of a new one, or in the end the page does it. */
  const lost = (who: Who, never = false) => {
    (who === 'live' ? live : soil)?.terminate(); if (who === 'live') { busy = 0; for (const b of all) b.asked = 0 } else asked.clear()
    if (never || ++falls[who] > 2) { if (who === 'live') live = null; else soil = null } else engage(who)
  }
  const askStrip = (key: string, s: unknown) => { if (asked.has(key)) return; asked.add(key); soil!.postMessage({ k: 'strip', key, s }) }
  const watch = () => { farRoom.ask = soil ? askStrip : null; const t = now(); if (!live || !busy) liveAt = Math.max(liveAt, t - 500); else if (t - liveAt > 3000) lost('live'); if (!soil || !asked.size) soilAt = Math.max(soilAt, t - 500); else if (t - soilAt > 7000) lost('soil') }
  const alone = /[?&]alone\b/.test(location.search)
  // ---------- before the picture (src/ui): the first page, the menu, and the place where the child is chosen. While that is open the valley waits.
  const wardrobe = makeWardrobe({ helper: () => (src && !alone ? new Worker((url ||= URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))) : null), rest: () => rest, done: (l) => { wear(l); kid.actT = 0; hero.last = T; const c = D.querySelector('#t-who canvas') as HTMLCanvasElement | null; if (c) wardrobe.face(c) } })
  const title = makeTitle({ skip: !!sessionStorage.getItem('here') || /[?&]room=/.test(location.search), rest: () => rest, face: wardrobe.face, who: wardrobe.open, hand: () => { const [x, y, z] = spot(hero), p = palmAt(kid), q = seenAt(x + p[0], y - z + p[1]); return [q.x, q.y] }, answer: (a, s) => { wonder = a; wondered = T + s } })
  const menu = makeMenu({ who: wardrobe.open, over: () => { forget(); location.reload() } })
  /** What the child does when the seed of the title comes down to it, and until when. */
  let wonder: Act = 'gaze', wondered = -9
  /** The menu, its question or the place of the child lies over the valley: nobody speaks, nothing goes on, and what one was reading is there again afterwards, with all of its time. Wind and water go on behind the menu. */
  let halted = false
  const halt = (v: boolean) => { if (v === halted) return; halted = v; D.documentElement.classList.toggle('paused', v); if (v) { letGo(); keys.clear() } else talks.again(); pause(v) }

  // ---------- the ground
  interface Tile { c: HTMLCanvasElement; job: Generator<void> | null; done: boolean; hold: boolean; used: number; s: number; x: number; y: number }
  const tiles = new Map<string, Tile>(), spare: HTMLCanvasElement[] = []
  let frame = 0, under: HTMLCanvasElement | null = null
  const size = [[W / TILE, Math.ceil(H / TILE)], [Math.ceil(IW / TILE), Math.ceil(IH / TILE)]]
  function* paintTile(t: Tile): Generator<void> {
    const key = t.s + '/' + t.x + '/' + t.y; let px = tileIn.get(key)
    if (!px && soil) { t.hold = true; while (soil && !(px = tileIn.get(key))) { if (!asked.has(key)) { asked.add(key); soil.postMessage({ k: 'tile', s: t.s, x: t.x, y: t.y }) } yield } t.hold = false }
    if (!px) { if (!brushed) { yield* makeBrush(); brushed = true } px = new Uint32Array(PX * PX); yield* (t.s ? insidePixels : tilePixels)(t.x, t.y, px) }
    tileIn.delete(key); asked.delete(key); t.hold = true; while (!stamped) yield; t.hold = false; yield* (t.s ? insideHands : tileHands)(t.x, t.y, t.c, px); t.done = true
  }
  let brushed = false, stamped = false
  const wantTile = (s: number, x: number, y: number) => { const key = s + '/' + x + '/' + y; let t = tiles.get(key); if (!t) { t = { c: spare.pop() ?? canvas(PX, PX), job: null, done: false, hold: false, used: frame, s, x, y }; t.c.getContext('2d')!.setTransform(1, 0, 0, 1, 0, 0); t.job = paintTile(t); tiles.set(key, t) } t.used = frame; return t }
  /** Asks for what is near, nearest first; paints for a few ms; forgets what is far. */
  const ground = (cx: number, cy: number, ms: number) => {
    if (scene === 2) { cellar.work(cellar.painted ? ms : 14); return shown || cellar.painted ? 0 : 1 }
    const [tw, th] = size[scene], L: [number, number, number][] = [], m = 40
    for (let y = Math.max(0, Math.floor((cy - VH / 2 - m) / TILE)); y <= Math.min(th - 1, Math.floor((cy + VH / 2 + m) / TILE)); y++) for (let x = Math.max(0, Math.floor((cx - VW / 2 - m) / TILE)); x <= Math.min(tw - 1, Math.floor((cx + VW / 2 + m) / TILE)); x++) L.push([Math.hypot((x + 0.5) * TILE - cx, (y + 0.5) * TILE - cy), x, y])
    if (!scene && hero.y < 560 && hero.y > 400) for (const [x, y] of [[2, 2], [1, 2], [3, 2], [2, 3], [2, 1]]) preload(1, x, y)
    // And in the cave: what will be seen when one steps out again.
    if (scene === 1) for (let y = Math.max(0, Math.floor((290 - VH / 2) / TILE)); y <= Math.min(size[0][1] - 1, Math.floor((290 + VH / 2) / TILE)); y++) for (let x = Math.max(0, Math.floor((410 - VW / 2) / TILE)); x <= Math.min(size[0][0] - 1, Math.floor((410 + VW / 2) / TILE)); x++) preload(0, x, y)
    L.sort((a, b) => a[0] - b[0]); const end = now() + ms; let open = 0
    for (const [, x, y] of L) { const t = wantTile(scene, x, y); if (t.done) continue; open++; while (!t.done && now() < end) { t.job!.next(); if (t.hold) break } }
    if (!open) for (const t of tiles.values()) if (!t.done) { while (!t.done && now() < end) { t.job!.next(); if (t.hold) break } }
    // The room below is painted while the child plays by the crystals; and when the arch is open, already on the way in.
    if (!open && (scene === 1 || (recall().arch && hero.y < 520 && !hero.path.length && ready > 1))) cellar.work(hero.path.length ? 2 : 4)
    if (tiles.size > rank.tiles + 8) { const old = [...tiles.entries()].filter(([, t]) => t.done && t.used < frame - 60).sort((a, b) => a[1].used - b[1].used)[0]; if (old) { tiles.delete(old[0]); spare.push(old[1].c) } }
    return open
  }
  const preload = (s: number, x: number, y: number) => { wantTile(s, x, y) }
  function* makeUnder(): Generator<void> {
    const c = canvas(W / 4, H / 4), q = c.getContext('2d')!
    for (let j = 0; j < H / 4; j++) { for (let i = 0; i < W / 4; i++) { const x = i * 4 + 2, y = j * 4 + 2, w = wet(x, y), up = y < rim(x); q.fillStyle = w > 0 ? mix('#86cfc4', '#247fa8', sm(0, 22, w)) : !up && y < floor.f(x) && !(ledge(x, y)) ? mix('#4c638a', '#33446e', vn(x / 22, y / 40, 1)) : ramp(up ? highRamp : GRASS, tone(x, y)); q.fillRect(i, j, 1, 1) } if ((j & 7) === 7) yield }
    under = c
  }

  // ---------- what stands: plants, and the high grass
  interface Stand { x: number; y: number; k: Kind; d: Design | null; open: number; w: number; h: number; big: boolean }
  const stand: Stand[] = plants.map(([k, x, y]) => ({ x, y, k, d: null, open: 0, w: 0, h: 0, big: /old|oak|lime|warm|pine|bent|birch|spruce|may/.test(k) })).sort((a, b) => a.y - b.y)
  interface Clump { done?: number; x: number; y: number; t: number; v: number; ph: number; p: number; dx: number; z: number }
  /** Four clumps side by side, drawn as one while nobody is near. */
  interface Row { x: number; y: number; t: number; v: number; ph: number; z: number; four: Clump[] }
  const clumps: Clump[] = [], rows: Row[] = [], sheen: number[][] = []
  const part = (J: number, i0: number, n0: number) => {
    const four: Clump[] = []; for (let j = J * 2; j < J * 2 + 2; j++) for (let i = i0; i < i0 + n0; i++) { const x = (i + (j & 1) * 0.5 + (cell(i, j, 81) - 0.5) * 0.6) * 12, y = (j + (cell(i, j, 82) - 0.5) * 0.7) * 7.5, v = tall(x, y); if (v > 0.18 + 0.2 * cell(i, j, 85)) four.push({ x, y, t: tone(x, y), v: (cell(i, j, 83) * GV) | 0, ph: cell(i, j, 84), p: 0, dx: 1, z: 0.3 + 0.76 * v }) }
    const n = four.length, z = four.map((c) => c.z), to = four.map((c) => c.t), full = n0 === 4; if (!n) return
    if (n >= (full ? 7 : 3) && Math.max(...z) - Math.min(...z) < (full ? 0.5 : 0.7) && Math.max(...to) - Math.min(...to) < (full ? 0.17 : 0.34)) rows.push({ x: i0 * 12 + 21, y: J * 15 + 7.5, t: to.reduce((p, c) => p + c, 0) / n, v: full ? (cell(i0, J, 86) * 2) | 0 : 2, ph: cell(i0, J, 87), z: z.reduce((p, c) => p + c) / n + 0.03, four }); else if (full) { part(J, i0, 2); part(J, i0 + 2, 2) } else clumps.push(...four)
  }
  for (let J = 0; J < H / 15; J++) for (let k = -1; k < W / 48; k++) part(J, k * 4 + [0, 2, 1, 3][J & 3], 4)
  // Where the short grass shows the wind: a pale crest that passes over.
  for (let j = 0; j < 38; j++) for (let i = 0; i < 20; i++) { const x = (i + (j & 1) * 0.5 + cell(i, j, 61) * 0.7) * 33, y = 470 + (j + cell(i, j, 62)) * 14; if (free(x, y) && tall(x, y) < 0.3 && wayD(x, y) > 11 && wet(x, y) < -8) sheen.push([x, y, (cell(i, j, 63) * 3) | 0]) }
  interface Clock { x: number; y: number; full: number; back: number }
  const dand: Clock[] = []; { const r = rng(12); for (let i = 0; i < 900 && dand.length < 34; i++) { const x = r() * W, y = 540 + r() * 440, v = tall(x, y); if (v > 0.2 && Math.hypot(x - 395, (y - 580) * 1.6) > 46 && !(x > 425 && x < 590 && y > 672 && y < 776) && dand.every((d) => Math.hypot(d.x - x, d.y - y) > 15)) dand.push({ x, y, full: 0, back: 0 }) } for (let i = dand.length - 1; i >= 0; i--) if (Math.hypot((dand[i].x - GLADE[0] - 2) / 62, (dand[i].y - GLADE[1] - 2) / 42) < 1) dand.splice(i, 1); dand.sort((a, b) => a.y - b.y) }
  let sheet: ReturnType<typeof grassSheet> | null = null, crest: Pic[] = [], clockPic: Pic[][] = [], seedPic: Pic[] = []
  const shadowPic = layer(-20, -10, 40, 20, (q) => glow(q, 0, 0, 18, 8, '#0c2c3c', 0.62))
  const flyPic = layer(-9, -9, 18, 18, (q) => { glow(q, 0, 0, 9, 9, '#ffe98a', 0.6); glow(q, 0, 0, 3, 3, '#fffbd6', 1) })
  const warmPic = layer(-60, -50, 120, 100, (q) => { glow(q, 0, 0, 58, 48, '#ffb347', 0.7); glow(q, 0, 0, 22, 20, '#ffe59a', 0.7) }, 0.5)
  const rosePic = layer(-150, -140, 300, 290, (q) => { glow(q, 0, 0, 148, 136, '#ff9a62', 0.5); glow(q, 0, -10, 90, 84, '#ffcf8a', 0.42) }, 0.5)
  const cavePic = layer(-90, -70, 180, 140, (q) => { glow(q, 0, 0, 88, 66, '#4fd8d0', 0.6); glow(q, 14, 8, 34, 28, '#d8ffd2', 0.5) }, 0.5)

  // ---------- who lives here
  type Id = 'child' | 'pip' | 'dew' | 'cob' | 'man' | 'wheel'
  interface Body { id: Id; x: number; y: number; z: number; vx: number; vy: number; vz: number; path: Step[]; hop: { x0: number; y0: number; x1: number; y1: number; u: number; d: number; h: number } | null; wait: number; speed: number; yaw: number; act: string; mood: string; look: Body | null; mind: number; to: string; stay: number; kind: number; pic: HTMLCanvasElement | null; shot: Shot | null; asked: number; last: number; at: number; on: boolean; float: number; face: number; here: number; glad: number; rim: Pic | null; rimOf: Shot | null; /** Hidden in the grass. */ sly: boolean; dark: Pic | null; darkOf: Shot | null }
  const make = (id: Id, x: number, y: number): Body => ({ id, x, y, z: 0, vx: 0, vy: 0, vz: 0, path: [], hop: null, wait: 0, speed: 0, yaw: 1.4, act: 'stand', mood: 'open', look: null, mind: 0, to: '', stay: 0, kind: id === 'dew' ? 1 : 0, pic: null, shot: null, asked: 0, last: 0, at: 0, on: false, float: 0, face: 1.4, here: 0, glad: 0, rim: null, rimOf: null, sly: false, dark: null, darkOf: null })
  const hero = make('child', 411, 741), pip = make('pip', 512, 690), dew = make('dew', frogStone[0], frogStone[1] - 2), prof = make('man', 458, 703), wheelB = make('wheel', RING.x, RING.y), kin = [pip, dew], all = [hero, ...kin, prof, wheelB]
  // Professor A: a man with a round of his own, who has time for a child.
  const man = newMan(prof.x, prof.y, 0.2)
  let T = 0, Tw = 7.3, waving = 0, quiet = 0, eve = 0, eveTo = 0, white = 0, whiteTo = 0, going: (() => void) | null = null
  /** How brightly the crystals on the wall and the roof answer a tap. */
  const gemW = GROWN.map(() => 0)
  const grow = { x: 0, y: 0 }, die = rng(99), marks: { x: number; y: number; t: number; w: boolean }[] = [], drops: { x: number; y: number; t: number }[] = [], fluff: { x: number; y: number; h: number; vx: number; vy: number; vh: number; t: number; k: number; ph: number }[] = [], gem = stands.map(() => 0)
  // The child: its body goes on with every picture; the helper paints it as fast as it can.
  const kid = newChild(hero.x, hero.y, 1.4)
  const depth = (b: Body) => (scene || b.kind !== 1 || !swims(b.x, b.y) || (b.id === 'dew' && Math.hypot(b.x - frogStone[0], b.y - frogStone[1]) < 12) ? 0 : clamp(wet(b.x, b.y) * 1.5 + 3, 0, 30))
  const send = (b: Body, x: number, y: number, speed: number) => { if (b.hop) { b.to = 'later'; later.set(b, () => send(b, x, y, speed)); return true } const s = standing(b), p = route(scene ? 2 : b.kind, s.x, s.y, x, y); if (!p) return false; b.path = s.pre.concat(p); b.speed = speed; return true }
  const later = new Map<Body, () => void>()
  /** Someone who stands on a stone in the middle of the water first leaps on, to the bank that is nearer. */
  const standing = (b: Body): { x: number; y: number; pre: Step[] } => { if (scene || can(b.kind, b.x, b.y)) return { x: b.x, y: b.y, pre: [] }; let i = -1; stonesAll.forEach((s, k) => { if (Math.hypot(s[0] - b.x, s[1] - b.y) < 6) i = k }); if (i < 0) return { x: b.x, y: b.y, pre: [] }; const pre: Step[] = [], d = tapSide(i) ? 1 : -1; for (let k = i + d; k >= 0 && k < stonesAll.length; k += d) pre.push({ x: stonesAll[k][0], y: stonesAll[k][1], hop: true }); const l = pre[pre.length - 1] ?? { x: b.x, y: b.y }; return { x: l.x, y: l.y, pre } }
  let goalX = 0; const tapSide = (i: number) => goalX < stonesAll[i][0]
  const leap = (b: Body, x: number, y: number) => { const d = Math.hypot(x - b.x, y - b.y); b.hop = { x0: b.x, y0: b.y, x1: x, y1: y, u: 0, d: 0.24 + d * 0.0062, h: 6 + d * 0.22 }; b.yaw = Math.atan2(y - b.y, x - b.x) }
  /** How fast the child is allowed to be just now: it starts and stops like somebody who weighs something. */
  let gear = 0; const geared = (to: number, dt: number) => (gear += clamp(to - gear, -700 * dt, 460 * dt)), far = (x: number, y: number) => Math.hypot(x - hero.x, (y - hero.y) / 0.55)
  const rising = () => kid.act === 'sit' || kid.act === 'crouch' || kid.act === 'kneel' || (kid.act === 'stand' && kid.rig.hip[2] < 14)
  const move = (b: Body, dt: number) => {
    const ox = b.x, oy = b.y, oz = b.z
    if (b.hop) { const h = b.hop; h.u = Math.min(1, h.u + dt / h.d); b.x = lerp(h.x0, h.x1, h.u); b.y = lerp(h.y0, h.y1, h.u); b.z = Math.max(0, 4 * h.h * h.u * (1 - h.u)); if (h.u >= 1) { b.hop = null; b.z = 0; b.wait = b === hero ? 0.07 : 0.12; if (stones.some((s) => Math.hypot(s[0] - b.x, s[1] - b.y) < 8)) drops.push({ x: b.x, y: b.y + 5, t: 0 }); if (b.kind === 1 && depth(b)) drops.push({ x: b.x, y: b.y, t: 0 }); const l = later.get(b); if (l) { later.delete(b); l() } } }
    else if (b.wait > 0) b.wait -= dt
    else if (b === hero && b.path.length && rising()) { gear = 0; b.yaw = Math.atan2(b.path[0].y - b.y, b.path[0].x - b.x) }
    else if (b.path.length) {
      const p = b.path[0]; if (p.hop) { b.path.shift(); leap(b, p.x, p.y) } else {
        const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), last = b.path.length === 1, v = (b === hero ? pace(geared(b.speed, dt), dx, dy) : b.speed) * (last ? clamp(d / 14, 0.35, 1) : 1) * (depth(b) > 8 ? 0.72 : 1), s = v * dt
        if (d <= s + 0.4) { b.x = p.x; b.y = p.y; b.path.shift() } else { b.x += (dx / d) * s; b.y += (dy / d) * s }
      }
    }
    else if (b === hero && !keys.size) gear = 0
    if (dt > 0) { b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt }
    if (Math.hypot(b.vx, b.vy) > 6) b.yaw = Math.atan2(b.vy, b.vx)
    b.float += (depth(b) - b.float) * Math.min(1, dt * 7)
  }
  const pick = <X,>(l: readonly X[]) => l[(die() * l.length) | 0]
  const front = () => Math.PI / 2 + (die() - 0.5) * 1.5
  const near = (a: Body, b: Body) => Math.hypot(a.x - b.x, a.y - b.y)
  /** Whether a tree stands before this place. */
  const hidden = (x: number, y: number) => !scene && (glade.veil(x, y) || stand.some((s) => s.big && y < s.y - 2 && y > s.y - Math.max(110, s.h * 0.95) && Math.abs(x - s.x) < (s.w || (s.k === 'old' ? 96 : 50)) + 6))
  /** Where one rests with the child, Fernip on the sunny side, for its tail is a fern: at its side and a little farther back, never before it and never behind a tree. */
  const beside = (b: Body, d: number) => {
    const k = scene ? 2 : b.kind, go = Math.abs(hero.vx) > 12 ? Math.sign(hero.vx) : 0; let best: number[] | null = null, bs = 1e9
    const weigh = (x: number, y: number, c: number) => { if (!can(k, x, y) || (b === dew && !scene && !damp(x, y))) return; for (const o of [...kin, ...cobs()]) { const e = o.path[o.path.length - 1] ?? o; if (o !== b && o.here === scene && Math.hypot(e.x - x, (e.y - y) * 1.3) < (o.id === 'cob' ? 42 : 33)) c += 90 } if (hidden(x, y) || (scene === 1 && cave.hides(x, y)) || (!scene && glade.oak && Math.hypot(x - glade.oak.x, (y - glade.oak.y) * 1.6) < 27)) c += 70; if (c < bs) { bs = c; best = [x, y] } }
    for (const s of [1, -1]) for (const q of [28, 35, 45, 60]) for (const dy of [-6, -1, -13, -22]) { const x = hero.x + (s * q * d) / 25, y = hero.y + dy; weigh(x, y, Math.hypot(x - b.x, y - b.y) * 0.4 + (q - 28) * 1.3 + Math.abs(dy + 5) * 0.8 + (s === go ? 16 : 0) + (b === pip && !scene ? 60 * shade(hero, sunNow(), x, y, 4) : 0)) }
    // The child stands on a stone in the water: then on the bank that is nearer.
    if (!best && !scene) for (const e of [stonesAll[0], stonesAll[stonesAll.length - 1]]) for (let i = 0; i < 12; i++) { const x = e[0] + Math.cos(i * 0.524) * 20, y = e[1] + Math.sin(i * 0.524) * 13; weigh(x, y, Math.hypot(x - hero.x, y - hero.y) * 2) }
    return best as number[] | null
  }
  /** Cobblet where it walks along: it is no body like the others, but one makes room for it. */
  const cobs = (): Body[] => (scene === 1 && along.body ? [along.body as unknown as Body] : [])
  /** Nobody stands or walks before the child's face. */
  const aside = (b: Body, dt: number) => { const dx = b.x - hero.x, dy = b.y - hero.y; if (b.hop || hero.hop || dy < -1 || dy > 27 || Math.abs(dx) > 23) return; const k = scene ? 2 : b.kind, s = Math.sign(dx || (hero.vx > 0 ? -1 : 1)), v = Math.hypot(hero.vx, hero.vy) > 8 ? 78 : 46, x = b.x + s * dt * v, y = b.y - (dy < 9 ? dt * 26 : 0); if (can(k, x, y)) { b.x = x; b.y = y } else if (can(k, x, b.y)) b.x = x; else if (can(k, b.x, y)) b.y = y }
  // ---------- the first friend, and how all of them answer (glade.ts, fernip.ts, frog.ts, sun.ts, band.ts)
  /** The day begins low on the left; when Fernip is a friend the Sun climbs, in three minutes; the evening is low on the right. */
  let day = 0, bow = 0, /** Until then the child holds both hands out: something is given to it. */ holds = -9, /** Fernip's own story goes on: Professor A has told his name. */ begun = false, leaving = 0, /** When he had done with the child. */ doneAt = 0; const hour = () => lerp(day, 2, eve), sunNow = () => sunAt(hour())
  /** Where Professor A plays and writes no tree may stand: the lane of the match (and before it, for a crown is tall), and his table. */
  const his2 = (x: number, y: number) => (x > 318 && x < 560 && y > 684 && y < 826) || (x > 392 && x < 560 && y > 640 && y < 700)
  const soilAt2 = (x: number, y: number): [number, number] => { let b: [number, number] = [527, 867], bs = 1e9; for (let r = 0; r < 200 && r < bs; r += 6) for (let i = 0; i < (r ? 14 : 1); i++) { const u = x + Math.cos(i * 0.449) * r, v = y + Math.sin(i * 0.449) * r * 0.8, c = r + (hidden(u, v) ? 60 : 0) + 8 * tall(u, v); if (c >= bs || his2(u, v) || !free(u, v) || glade.full(u, v) || !free(u - 12, v + 2) || !free(u + 10, v - 4) || wayD(u, v) < 28 || wet(u, v) > -12 || ledge(u, v) || v < floor.f(u) + 16 || stand.some((s) => Math.hypot(s.x - u, (s.y - v) * 1.2) < (s.big ? 32 : 18)) || !route(0, hero.x, hero.y, u, v)) continue; b = [u, v]; bs = c } return b }
  /** Just outside the picture, on the side from which Fernip has to come, and where there is a way to (x, y). */
  const outside = (x: number, y: number): [number, number] | null => { const a = Math.atan2(BEHIND[1] - y, BEHIND[0] - x), x0 = camX - 26, x1 = camX + VW + 26, y0 = camY - 8, y1 = camY + VH + 44; for (let i = 0; i < 24; i++) { const b = a + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.26; for (let d = 40; d < 520; d += 9) { const u = x + Math.cos(b) * d, v = y + Math.sin(b) * d; if (u > x0 && u < x1 && v > y0 && v < y1) continue; if (d > 40 && can(0, u, v) && route(0, u, v, x, y)) return [u, v]; break } } return null }
  /** The child answers with its body, for so long. */
  let reply: { act: Act; until: number } | null = null
  const glade = makeGlade({ cave: () => scene !== 0, stood: talks.stood, green: (x, y) => free(x, y) && wayD(x, y) > 15 && !ledge(x, y) && wet(x, y) < -8, edge: outside, child: (a, s) => { if (!hero.path.length && !hero.hop && !keys.size) reply = { act: a, until: T + s } }, creak: () => sound.creak(0.8), oof: () => sound.oof(0.8), agreed: () => stage.nod(), hero, pip, sun: sunNow, away: () => scene !== 0 || Math.abs(pip.y - camY - VH / 2 - 7) > (VH * push) / 2 - 33 || Math.abs(pip.x - camX - VW / 2) > (VW * push) / 2 - 8, finger: () => { if (!down) return null; const p = place({ clientX: down.x, clientY: down.y }); return [p.x, p.y] }, soil: soilAt2, walk: (x, y, v) => { send(pip, x, y, v) }, lead: (x, y) => { stage.lay(); leadTo(x, y, false, false) }, look: (x, y) => { regard = [x, y]; quiet = 1 }, pat: (t) => { stage.lay(); bow = t }, take: (t) => { stage.lay(); holds = T + t }, can: (x, y) => can(0, x, y) && /* and not where Wheelie or he is */ !(!stage.S.away && (Math.hypot((x - wheelB.x) / 17, (y - wheelB.y) / 9) < 1.5 || Math.hypot((x - prof.x) / 15, (y - prof.y) / 9) < 1.1)), breaths: () => stage.S.blows, changed: () => { seen = null; if (glade.oak) lawn(glade.oak.x, glade.oak.y) }, still: () => rest, window: () => [VW * push, VH * push] })
  /** Before the young oak the grass is low, so that one sees it from afar. */
  const lawn = (x: number, y: number) => { const at = (c: Clump) => Math.abs(c.x - x) < 15 && c.y > y - 5 && c.y < y + 20; for (let i = rows.length - 1; i >= 0; i--) if (rows[i].four.some(at)) clumps.push(...rows.splice(i, 1)[0].four); for (const c of clumps) if (at(c)) c.z = Math.min(c.z, 0.3) }; if (glade.oak) lawn(glade.oak.x, glade.oak.y)
  // Fernip's glade: low bright grass, so that a shade and a curl are seen on it.
  { const at = (c: Clump) => Math.hypot((c.x - GLADE[0] + 2) / 70, (c.y - GLADE[1]) / 50) < 1, k = (c: Clump) => sm(1, 0.72, Math.hypot((c.x - GLADE[0] + 2) / 70, (c.y - GLADE[1]) / 50)); for (let i = rows.length - 1; i >= 0; i--) if (rows[i].four.some(at)) clumps.push(...rows.splice(i, 1)[0].four); for (const c of clumps) if (at(c)) { c.z *= 1 - 0.52 * k(c); c.t = Math.min(1, c.t + 0.22 * k(c)) } }
  const mate = (b: Body) => b === pip && begun && !glade.story
  /** A tap makes nobody come along. It looks up, and answers with its body, for two seconds. As long as Fernip has its story the frog only looks: its own meeting comes another day. */
  const hello = (b: Body | undefined) => { if (!b || (b === pip && (!begun || glade.story))) return; if (b === dew && begun && glade.story && !scene) { b.look = hero; b.mind = Math.max(b.mind, 1.2); return } if (!b.hop) b.path = []; const a = pick(b === dew ? ['ask', 'glad', 'listen'] : ['hold', 'ask', 'glad', 'listen']); b.to = ''; b.look = hero; b.face = Math.PI / 2 + clamp((b.x - hero.x) / 46, -0.9, 0.9); b.act = a; b.mood = a === 'glad' ? 'glad' : 'open'; b.glad = a === 'glad' ? 2 : 0; b.mind = 2.3; if (!hero.path.length && !hero.hop) { regard = [b.x, b.y - 8]; quiet = 1 } }
  const MEADOW = [[150, 780], [110, 740], [190, 742], [214, 860], [96, 664], [170, 820], [226, 760], [80, 800]], WATER = [[262, 452], [300, 470], [374, 456], [340, 484], [266, 480]]
  /** What a kin has in mind: a small round of its own days, and the child. */
  const think = (b: Body, dt: number) => {
    b.mind -= dt; b.stay = Math.max(0, b.stay - dt); b.glad = Math.max(0, b.glad - dt)
    const d = near(b, hero), still = !b.path.length && !b.hop
    if (!still) return
    if (b === pip && b.to === 'partner') return; const friend = b === pip || !!scene
    // While the child leaps from stone to stone nobody comes toward it there: two do not fit on one.
    if (friend && !scene && (hero.hop || hero.path.some((p) => p.hop))) { b.mind = Math.max(b.mind, 0.3); b.look = hero; return }
    if (friend) { if ((d > (b === pip ? 50 : 62) || hidden(b.x, b.y)) && b.mind < 1.6) { const p = beside(b, 25 + die() * 3); if (p) { b.act = 'stand'; b.mood = 'open'; send(b, p[0], p[1], d > 90 ? 94 : Math.max(52, Math.hypot(hero.vx, hero.vy) * 1.02)); b.look = hero; b.mind = 1.7 } } }
    if (b.mind > 0) return
    b.mind = 2.4 + die() * 3.4; b.look = die() < 0.6 ? hero : pick(kin); if (b.look === b) b.look = null; b.face = front(); b.mood = 'open'
    if (friend) { if (d < 60) b.face = Math.PI / 2 + (hero.x > b.x ? -1 : 1) * (0.3 + die() * 0.45); b.act = pick(['sit', 'sit', 'stand', 'ask', b === dew ? 'sit' : 'sniff']); return }
    if (b === dew) { const on = Math.hypot(b.x - frogStone[0], b.y - frogStone[1]) < 12
      if (on && die() < 0.55) { b.act = 'sit'; b.mind = 5 } else if (on || die() < 0.6) { const p = pick(WATER); if (on) { b.act = 'stand'; b.path = [{ x: 240, y: 474, hop: true }]; const r = route(1, 240, 474, p[0], p[1]); if (r) b.path.push(...r); b.speed = 40 } else send(b, p[0], p[1], 34); b.act = 'stand'; b.mind = 1.5 + die() * 2 } else { send(b, frogStone[0], frogStone[1], 44); b.mind = 4 } }
    else { const r = die(); if (r < 0.52) { const p = pick(MEADOW); send(b, p[0] + (die() - 0.5) * 20, p[1] + (die() - 0.5) * 12, die() < 0.4 ? 128 : 50); b.act = 'stand' } else b.act = pick(['sit', 'listen', 'stand', 'sniff']) }
  }

  // ---------- pictures of them come from the helper
  let busy = 0, painted = 0
  /** Where the child was, and how, when its picture was ordered: there the picture belongs, or the feet would slide on the ground. */
  interface Order { x: number; y: number; z: number; t: number; feet: number[][]; low: boolean; palm: [number, number]; away: boolean }
  let order: Order | null = null, seenKid: Order | null = null, late = 0.016
  const spot = (b: Body): [number, number, number] => { if (b !== hero || !seenKid) return [b.x, b.y, b.z]; const q = seenKid, k = Math.hypot(b.x - q.x, b.y - q.y) > 40 ? 1 : clamp((late - 0.024) / 0.03); return [lerp(q.x, b.x, k), lerp(q.y, b.y, k), lerp(q.z, b.z, k)] }
  const lay = (c: HTMLCanvasElement | null, s: Shot, shade: number) => { if (!c || c.width < s.w || c.height < s.h || c.width > s.w + 60) c = canvas(s.w + 14, s.h + 14); const q = c.getContext('2d')!; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, c.width, c.height); q.putImageData(new ImageData(new Uint8ClampedArray(s.px), s.w, s.h), 0, 0); if (shade > 0.02) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = fade(scene === 2 ? '#5a2440' : scene ? '#10295c' : '#0d3a52', shade); q.fillRect(0, 0, s.w, s.h) } return c }
  /** The side of a figure that the low sun touches: its own shape, less the same shape pushed away from the light. */
  const rimOf = (c: HTMLCanvasElement, s: Shot, old?: Pic | null): Pic => { const k = old && old.c.width >= s.w && old.c.height >= s.h ? old.c : canvas(s.w + 14, s.h + 14), q = k.getContext('2d')!; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, k.width, k.height); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'destination-out'; q.drawImage(c, scene ? 0 : -2, scene ? 2 : 1.5); q.globalCompositeOperation = 'source-in'; q.fillStyle = lin(q as G, 0, 0, 0, s.h, scene ? [[0, '#ffd9b4'], [1, '#e08a7c']] : [[0, '#f0a24c'], [0.6, '#d8783a'], [1, 'rgba(200,90,50,.2)']]); q.fillRect(0, 0, k.width, k.height); return { c: k, x: 0, y: 0, w: s.w, h: s.h } }
  const shadeAt = (b: Body) => (scene === 2 ? 0.06 + 0.24 * sm(60, 130, Math.abs(b.x - 128)) : scene ? 0.12 + 0.3 * sm(60, 190, Math.hypot(b.x - 326, (b.y - 350) * 1.2)) : ledge(b.x, b.y) ? 0.2 : clamp((0.34 - tone(b.x, b.y)) * 0.9, 0, 0.24))
  function gotShot(m: any) { busy = Math.max(0, busy - 1); painted++; if (m.k === 'man') { prof.asked = 0; prof.shot = m.s; prof.pic = lay(prof.pic, m.s, shadeAt(prof)); return } if (m.k === 'kin') { const b = kin.find((q) => q.id === m.id)!; b.asked = 0; b.shot = m.s; b.pic = lay(b.pic, m.s, shadeAt(b)) } else { hero.asked = 0; hero.shot = m.s; hero.pic = lay(hero.pic, m.s, shadeAt(hero) * 0.6); if (order) { late += (T - order.t - late) * 0.15; seenKid = order } } }

  let lately = '', blew = false, blownTo = 0, tookAt = -9, gave = '', /** The child has been asked to sit down. */ seated = false
  /** At the fall, and before the picture in the cave, the child looks up after a while. */
  const upAt = () => (scene === 2 ? null : scene ? (Math.hypot(hero.x - PICTURE[0], hero.y - PICTURE[1] - 60) < 80 ? [PICTURE[0], PICTURE[1]] : null) : hero.y < 492 && hero.x < 470 && hero.y > 412 ? [322, 330] : null)
  /** What it does to look at a thing that it cannot go to (the third number says it is one): what hangs over it is reached for, what is far off is looked at under a hand; the rest only needs the head. */
  const aloft = (p: number[]): Act => { if (!p[2]) return 'stand'; const d = Math.hypot(p[0] - hero.x, p[1] - hero.y); return scene !== 2 && hero.y - p[1] > 40 && d < 120 ? 'reach' : scene !== 2 && d > 130 ? 'peer' : 'stand' }
  /** What the child does: the way it goes says most of it; standing, it is what goes on around it. */
  const childLives = (dt: number) => {
    const v = Math.hypot(hero.vx, hero.vy), still = v < 6 && !hero.hop, friend = kin.filter((q) => q.here === scene && !q.sly).sort((p, q) => near(p, hero) - near(q, hero))[0], looksUp = quiet > 3.2 && !!upAt()
    const S = stage.S, him = near(hero, prof), low = man.rig.hip[2] < 24, busyHere = S.mode === 'match' || S.mode === 'his turn' || S.mode === 'pins' || begun && glade.scene, blowing = stage.puffing()
    if (reply && (T > reply.until || !still || blowing || busyHere && S.mode !== 'free' || scene)) reply = null; if (blowing && !blew) { blownTo = T + 1.75; kid.act = 'stand'; seated = false } if (hero.path.length || hero.hop || !still || S.gift === 'his') seated = false; blew = blowing
    if (S.gift === 'child' && gave === 'his') tookAt = T; gave = S.gift
    // Whatever happens to it, it does not sit down in the middle of that.
    { const e = S.mode + S.gift + stage.hat.on + S.blows + (begun ? glade.tale.step_() : ''); if (e !== lately) { lately = e; quiet = Math.min(quiet, 1) } }
    const act: Act = !still ? 'stand' : T < wondered ? wonder : T < blownTo ? 'blow' : scene === 2 && cellar.dip > 0 && cellar.dip < 1 ? 'dip' : scene === 2 && cellar.teeter ? 'wide' : S.gift === 'his' && T > S.held + 0.2 || T - tookAt < 0.7 ? 'take' : waving > 0 ? 'wave' : reply ? reply.act : seated ? 'sit' : bow > 0 ? 'crouch' : T < holds && near(hero, pip) < 44 ? 'take' : regard && kid.act === 'sit' ? 'sit' : regard && aloft(regard) !== 'stand' ? aloft(regard) : (pip.glad > 1 || man.act === 'laugh') && S.mode !== 'opening' && him < 220 ? 'laugh'
      : !scene && him < 44 && low && quiet > 0.7 && !busyHere ? 'kneel' : looksUp ? 'gaze' : quiet > 15 && !busyHere && S.mode !== 'ask' && S.mode !== 'opening' && S.mode !== 'give' ? 'sit' : 'stand'
    const grip: Grip = act === 'blow' || scene ? null : stage.hat.on === 'child' ? 'hat' : S.gift === 'child' && T - tookAt > 0.45 ? 'stick' : null
    const to = regard ? { x: regard[0], y: Math.max(regard[1], hero.y - 30) } : him < 90 && prof.here === scene && man.act !== 'stand' || him < 60 && !scene ? prof : friend
    const calm = rest && still && kid.act === act && kid.actT > 1.2 && kid.has === (grip ? 1 : 0); if (calm) return
    stepChild(kid, dt, { x: hero.x, y: hero.y, ...(hero.hop ? { air: Math.min(0.999, hero.hop.u) } : {}), act, yaw: hero.yaw, look: still && to && near(to as Body, hero) < 130 && !['gaze', 'blow', 'peer', 'reach', 'dip', 'wide', 'down'].includes(act) ? to : null, wind: scene ? 0.18 : 0.35 + gust(hero.x, hero.y - 24, Tw) * 1.2, grip })
    hero.last = T
  }
  /** The next picture is ordered as soon as the last one is there; when the page is slow, or the child only stands, less often. */
  const askChild = () => {
    if (hero.asked && T < hero.asked + 0.5) return; if (order && hero.last <= order.t && hero.shot) return
    const quick = Math.hypot(hero.vx, hero.vy) > 6 || !!hero.hop || kid.blend < 1 || !seenKid, every = !live ? 1 / 20 : quick ? (rank.kin < 10 ? 1 / 26 : rank.kin < 12 ? 1 / 32 : 0) : rank.kin < 12 ? 1 / 12 : 1 / 22; if (order && T - order.t < every - 0.004) return
    const c = Math.cos(kid.yaw), s = Math.sin(kid.yaw), F = kid.rig.feet
    order = { x: hero.x, y: hero.y, z: hero.z, t: T, feet: F.map((f) => [f.at[0] * c - f.at[1] * s, (f.at[0] * s + f.at[1] * c) * 0.45, f.at[2]]), low: kid.rig.hip[2] < 12, palm: palmAt(kid), away: s < -0.25 || (stage.S.gift === 'child' && palmAt(kid)[0] < 1) }
    if (kid.has && kid.grip === 'hat') { const q = palmAt(kid, 0); order.palm = [(order.palm[0] + q[0]) / 2, (order.palm[1] + q[1]) / 2] }
    hero.asked = T; busy++; const fine3 = finely(); if (live) live.postMessage({ k: 'child', pose: kid.pose, fine: fine3 }); else gotShot({ k: 'child', s: paintChild(kid.pose, fine3) })
  }
  /** When the eye is near, these two are painted in the size in which they are seen. */
  const finely = () => push > 1.3 && !scene && begun && glade.story && rank.kin > 8
  const wear = (look: any) => { if (live) live.postMessage({ k: 'wear', look }); wearChild(look) }
  const askKin = () => {
    let due: Body[] = kin.filter((b) => b.here === scene && b.on && !b.asked && T - b.last >= 1 / (rank.kin * (Math.hypot(b.vx, b.vy) > 60 || (b === pip && glade.story) ? 1.4 : 1)) - 0.004).sort((a, b) => near(a, hero) - (T - a.last) * 90 - (near(b, hero) - (T - b.last) * 90))
    if (!live) due = due.slice(0, 1)
    for (const b of due) {
      if (busy > 2) break; const at = b.look, q: Wish = { x: b.x, y: b.y, z: b.z, vz: b.vz, facing: Math.hypot(b.vx, b.vy) > 6 || b.hop ? 'free' : b.face, act: b.glad > 0 && !b.path.length ? 'glad' : b.path.length || b.hop ? 'stand' : b.act, mood: b.mood, deep: b.float / 60, dt: b.last ? T - b.last : 0.4, child: [hero.x, hero.y], air: scene ? 0.25 : 1, wt: Tw, even: air.even, puff: air.puff, ...(at ? { gx: at.x, gy: at.y, gh: (at as any).h ?? (at === hero ? 22 : 9) } : {}), ...(b === pip && begun ? glade.wish() : b === pip && !scene && !b.hop && !b.path.length && Math.hypot(b.x - BEHIND[0], b.y - BEHIND[1]) < 8 ? { docked: true, bare: true } : {}), ...(b === pip && finely() ? { fine: true } : {}) }
      b.asked = T; b.last = T; busy++; if (live) live.postMessage({ k: 'kin', id: b.id, q, t: T }); else gotShot({ k: 'kin', id: b.id, s: paintOne(b.id, q, T) })
    }
  }

  const askMan = () => { if (prof.here !== scene || !prof.on || (prof.asked > T - 0.5 && prof.asked) || T - prof.last < 1 / (Math.hypot(prof.vx, prof.vy) > 5 ? (rank.kin < 12 ? 16 : 24) : near(hero, prof) > 190 ? 7 : rank.kin < 12 ? 9 : 15)) return; prof.asked = prof.last = T; busy++; if (live) live.postMessage({ k: 'man', pose: man.pose }); else gotShot({ k: 'man', s: paintMan(man.pose) }) }
  let step = 1 / 60
  const manLives = (dt: number) => {
    step = dt
    const w = stage.tick(dt); stepMan(man, dt, w)
    prof.vx = dt ? (man.x - prof.x) / dt : 0; prof.vy = dt ? (man.y - prof.y) / dt : 0; prof.x = man.x; prof.y = man.y; prof.here = stage.S.away ? 9 : 0
  }

  // ---------- in and out of the cave
  /** The still room under the cave. Its `down` is asked first; what it does not want is a way to walk. */
  const cellar = makeCellar<Body>({ hero, kin, send, say: (t, who, ...o) => { if (who === 'pip' && !closeup.isOpen()) for (const l of [t].flat()) talks.talk(pip, l); else say(t, who, ...o) }, regard: (x, y) => { regard = [x, y]; quiet = Math.max(0.8, Math.min(quiet, 2)) } })
  const swap = (to: number) => { if (going) return; whiteTo = 1; dark = to === 2 || scene === 2; closeup.close(); desk.show(false); talks.quiet(); letGo(); going = () => {
    const took = kin.filter((b) => b.here === scene && (mate(b) || scene === 1) && near(b, hero) < 150); came = scene; push = 1; keep({ at: to ? [to, 0, 0] : null }); if (!to && !(begun && glade.story)) cave.leave(); if (scene === 2) cellar.leave(); const by = along.body, withCob = !!by && near(by as unknown as Body, hero) < 130; along.gone(); const from = scene; scene = to; fit(); still = dawns = []; seen = null; hero.path = []; hero.hop = null; marks.length = 0
    if (to === 2) { cellar.enter(took, false, withCob); hero.here = 2; for (const b of took) { b.here = 2; b.hop = null; b.z = b.float = 0 } kid.yaw = hero.yaw = 0.9; seenKid = order = null; whiteTo = 0; hold = now() + 15000; return }
    if (from === 2) { hero.x = 494; hero.y = 402; hero.path = [{ x: 462, y: 428 }]; hero.speed = 40; hero.here = 1; kid.yaw = hero.yaw = 2.2; seenKid = order = null; took.forEach((b, i) => { b.here = 1; b.path = [{ x: 440 - i * 26, y: 420 + (i & 1) * 16 }]; b.hop = null; b.z = 0; b.to = ''; b.mind = 0; b.stay = Math.max(b.stay, 20); b.x = hero.x - 8; b.y = hero.y + 3; b.speed = 46 }); snap = true; whiteTo = 0; hold = now() + 2600; along.come('below'); return }
    if (to) along.come('arch')
    if (to) { hero.x = EXIT[0] + 6; hero.y = EXIT[1] + 14; hero.path = [{ x: 262, y: 392 }, { x: 352, y: 426 }]; hero.speed = 46 } else { hero.x = 364; hero.y = 406; hero.path = [{ x: 408, y: 409 }]; hero.speed = 40 }
    hero.here = to; kid.yaw = hero.yaw = to ? 1.2 : 0.2; seenKid = order = null
    took.forEach((b, i) => { b.here = to; b.path = []; b.hop = null; b.z = 0; b.to = ''; b.mind = 0; b.stay = Math.max(b.stay, 20); b.x = hero.x + (to ? -4 : -10 - i * 14); b.y = hero.y + (to ? -6 : -3); b.float = 0; b.path = to ? [{ x: 296 + i * 30, y: 384 + (i & 1) * 26 }] : [{ x: 377 - i * 26, y: 403 }]; b.speed = 46 })
    snap = true; whiteTo = 0; hold = now() + (to ? 2600 : 900) } }

  // ---------- the finger and the keys
  let down: { id: number; x: number; y: number; t: number; moved: boolean; hit: boolean; /** It was for Fernip: it leads nobody any more. */ story?: boolean } | null = null, tapT = -9, corner = 0, cornerT = -9
  const keys = new Set<string>(), place = (e: { clientX: number; clientY: number }) => ({ x: camX + (innerWidth / 2 + (e.clientX - innerWidth / 2) / close) / zoom, y: camY + (innerHeight / 2 + (e.clientY - innerHeight / 2) / close) / zoom })
  /** Until the eye is down and he has said his first line nobody walks: a finger makes the eye hurry, and the child look. So nobody loses the morning with one tap. */
  const early = () => !scene && stage.S.mode === 'opening' && !stage.S.led && Math.hypot(hero.x - LIE.x, (hero.y - LIE.y) * 1.2) < 145
  const leadTo = (x: number, y: number, run: boolean, mark = true) => {
    const wx = x, wy = y; hurry = Math.max(hurry, 2); stage.S.hatWanted = false; if (early()) { hero.path = []; regard = [x, y, 1]; quiet = 0.8; if (mark) marks.push({ x, y, t: 0, w: true }); return true }
    // Whoever has just come through a door is not sent back by the next tap; it has a look at it.
    if (fresh() && ((scene === 0 && x > 246 && x < 412 && y > 130 && y < 414) || (scene === 1 && ((y < 352 && inGate(x, y)) || Math.hypot(x - ARCH[0], y - ARCH[1] + 20) < 34)))) { regard = [x, y, 1]; quiet = 0.8; return true }
    goalX = x; quiet = 0; regard = null; toNest = toBook = seated = false
    if (!scene) { // One may point at the dark mouth itself.
      if (x > 246 && x < 412 && y > 296 && y < 414) { x = Math.min(x, 346); y = 404 }
      if (Math.abs(x - 320) < 60 && y > 130 && y < 420) { x = 330; y = 404 }
    } else if (scene === 2) [x, y] = cellar.aim(x, y)
    // Only the falling water itself leads out. Whoever points at rock goes to the floor below it, and looks up.
    else if (y < 352 && inGate(x, y)) { x = EXIT[0]; y = EXIT[1] - 2 }
    else { [x, y] = toFloor(x, y); for (const [a, b, , s] of stands) if (Math.abs(x - a) < 32 * s + 6 && y < b + 2 && y > b - 58 * s) { if (y > b - 26 * s) y = b + 13; else x = a + (x < a ? -1 : 1) * (32 * s + 12) } if (Math.hypot(x - EXIT[0], y - EXIT[1]) < 34) y = EXIT[1] + 36 }
    here.sand = true; const ok = send(hero, x, y, run ? 96 : 52); here.sand = false; if (ok && mark) { const p = hero.path[hero.path.length - 1]; if (p) { marks.push({ x: p.x, y: p.y, t: 0, w: false }); if (Math.hypot(p.x - wx, p.y - wy) > 42) regard = [wx, wy, 1] } }
    // There is no way there; but the child has seen it, and points.
    if (!ok) { regard = [wx, wy, 1]; if (mark) marks.push({ x: wx, y: wy, t: 0, w: true }) } return ok
  }
  const toFloor = (x: number, y: number): [number, number] => { if (floorIn(x, y) > 14) return [x, y]; if (y < 446 && x > 116 && x < 528) for (let v = y; v < 480; v += 4) if (floorIn(x, v) > 16) return [x, v]; for (let u = 0; u < 1; u += 0.02) { const a = lerp(x, 322, u), b = lerp(y, 446, u); if (floorIn(a, b) > 16) return [a, b] } return [322, 446] }
  const fresh = () => T - since < 2.5 && came >= 0
  let regard: number[] | null = null, toNest = false, came = -1
  // The squirrel's hollow: while it is open the finger is only air.
  DEN.lit = true; let den = hollow(), denT = 0, inDen = false
  const openDen = () => { den = hollow({ tree: recall().fernip > 2 }); denT = 0; inDen = true; talks.quiet(); closeup.open((q, _t, calm) => nest(q, T, calm, den), (x, y, how) => { if (how === 'down') den.puff(x, y); else if (how === 'up') den.lift(); else den.air(x, y) }, undefined, { from: [521, 606], rim: bark(), shut: () => { inDen = false; /* While Fernip has its story nobody else has the last word; it is said another time. */ if (closeup.amount() > 0.6 && !recall().hollow && !(begun && glade.story)) { keep({ hollow: true }); say(LINES.bye) } } }) }
  const denTick = (dt: number) => { if (!inDen) return; for (denT += Math.min(dt, 0.1); denT >= AIR; denT -= AIR) den.step(); const l = den.news(); if (l.length) say(l, undefined, true) }
  /** The crystals, the arch, and the drawing in the cave. */
  const cave = makeCrystals({ tell: (l) => { if (mate(pip) && pip.here === scene && near(pip, hero) < 150) l.forEach((t) => talks.talk(pip, t)); else say(l) }, fresh, hero, kin, pip, send, can: (x, y) => can(2, x, y), lookAt: (x, y) => { regard = [x, y]; quiet = Math.max(1, Math.min(quiet, 2)) }, stair: (q) => along.inArch(q), walkers: (q) => { q.translate(6, 78); q.scale(1.5, 1.5); q.translate(-PICTURE[0], -PICTURE[1]); q.globalAlpha = 0.6; picture(q) } })
  /** Cobblet, when it is a friend and comes along up here. */
  const along = makeAlong({ hero, kin, hides: (x, y) => cave.hides(x, y) })
  /** The finger belongs to a thing that it holds; nobody is led by it. */
  let mine = false, rawX = 0, rawY = 0
  /** What the finger has met; true when it was somebody or something. */
  const tap = (e: PointerEvent): boolean => {
    const { x, y } = place(e); sound.wake(); child(); rawX = e.clientX; rawY = e.clientY; if ((mine = closeup.finger('down', x, y) || (scene === 1 && cave.down(x, y, zoom)))) return true
    if (early()) { if (!myself(x, y)) leadTo(x, y, false); return true } if (!scene && things(x, y)) return true; if (!scene && begun && glade.tap(x, y)) { if (down) down.story = true; return true } if (scene === 2) { if (cellar.down(x, y)) return true; if (myself(x, y)) return true; leadTo(x, y, T - tapT < 0.36); tapT = T; return false }
    if (scene === 1 && along.tap(x, y)) { regard = [x, y]; quiet = 1; return true }
    let best: Body | null = null, bd = 25
    for (const b of kin) { if (b.here !== scene || (b === pip && !scene && !freePip())) continue; const d = Math.hypot(b.x - x, b.y - 13 - b.z - y); if (d < bd) { bd = d; best = b } }
    if (best) { hello(best); marks.push({ x: best.x, y: best.y, t: 0, w: true }); return true }
    if (scene) for (let i = 0; i < stands.length; i++) { const [a, b, , s] = stands[i]; if (Math.abs(x - a) < 34 * s && y < b + 8 && y > b - 96 * s) { gem[i] = 1; for (let k = 0; k < 6; k++) fluff.push({ x: a + (die() - 0.5) * 50 * s, y: b, h: 10 + die() * 70 * s, vx: 0, vy: 0, vh: 6 + die() * 8, t: 0, k: 9, ph: die() * 9 }); sound.plink(0.3, [990, 660, 1240, 830][stands[i][2]]); return true } }
    // Those that grow from the wall and from the roof answer as well.
    if (scene) for (let i = 0; i < GROWN.length; i++) { const [a, b, r, k, s] = GROWN[i], L = 66 * s, X = Math.sin(r), Y = -Math.cos(r), u = clamp(((x - a) * X + (y - b) * Y) / L) * L; if (Math.hypot(x - a - X * u, y - b - Y * u) < 24) { gemW[i] = 1; regard = [a, b, 1]; quiet = 1; for (let n = 0; n < 6; n++) { const v = die() * L; fluff.push({ x: a + X * v + (die() - 0.5) * 26 * s, y: b + 40, h: 40 - Y * v + (die() - 0.5) * 20 * s, vx: 0, vy: 0, vh: (die() - 0.6) * 9, t: 0, k: 9, ph: die() * 9 }) } sound.plink(0.3, [990, 660, 1240, 830][k]); return true } }
    if (!scene && Math.abs(x - 521) < 17 && y > 584 && y < Math.min(632, hero.y > 634 && Math.abs(hero.x - x) < 13 ? hero.y - 18 : 632)) { leadTo(518, 640, near(hero, { x: 518, y: 640 } as Body) > 150); toNest = true; return true }
    if (myself(x, y)) return true
    leadTo(x, y, T - tapT < 0.36 || far(x, y) > 190); tapT = T; return false
  }
  /** Whoever touches the child itself bids it sit down; touched again it gets up and waves. */
  const myself = (x: number, y: number): boolean => { if (hero.hop || Math.abs(hero.x - x) > 13 || y > hero.y + 5 || y < hero.y - (kid.rig.hip[2] < 12 ? 29 : 40)) return false; /* In the game with the shadow it is about a few steps: there the grass right behind it is meant, not a rest. */ if (!scene && begun && glade.story && glade.tale.step_() === 'hide' && Math.hypot(hero.x - x, hero.y - y) > 6) return false; sitOrStand(); return true }
  /** With the keys it is q. */
  const sitOrStand = () => { if (hero.hop) return; hero.path = []; hurry = Math.max(hurry, 2); regard = null; if (seated || kid.act === 'sit') { seated = false; quiet = 0; waving = 1.6 } else { seated = true; waving = 0 } }
  /** Fernip can be greeted: it is a friend, and not just somebody's partner in the match. */
  const freePip = () => begun && !glade.story && pip.to !== 'partner' && !(/ask|match|turn/.test(stage.S.mode) && !scene)
  /** The new things in the meadow: Wheelie, he, the ribbon, the book under the short leg. */
  let w0 = false
  const things = (x: number, y: number) => {
    const S = stage.S, w = stage.wheel; if (S.away) w0 = false; else w0 = Math.abs(x - w.x) < 25 && w.hit(x, y) && !(y < 632 && Math.abs(x - 521) < 17 && y > 584)
    if (stage.hat.on === 'ground' && S.mode === 'free' && Math.hypot(x - stage.hat.x, y - stage.hat.y + 4) < 12) { leadTo(stage.hat.x, stage.hat.y, false); S.hatWanted = true; return true }
    if (S.gift === 'his' && Math.hypot(x - prof.x, y - prof.y + 24) < 34) { stage.take(); return true }
    const him = S.mode === 'free' && !S.away && Math.abs(prof.x - x) < 13 && y < prof.y + 4 && y > prof.y - (man.rig.hip[2] > 24 ? 60 : 42)
    if (w0 && !(him && Math.abs(x - prof.x) < Math.abs(x - w.x))) { marks.push({ x: w.x, y: w.y, t: 0, w: true }); const what = stage.touch(); if (what === 'sheet') desk.show(true); else regard = [w.x, w.y - 30]; if (what !== 'busy' && near(hero, wheelB) > 90) leadTo(w.x - 34, w.y + 14, false, false); return true }
    if (Math.abs(x - BENCH_AT[0] + 23) < 13 && Math.abs(y - BENCH_AT[1] - 8) < 9) { if (near(hero, { x: BENCH_AT[0] - 26, y: BENCH_AT[1] + 14 } as Body) < 40) readBook(); else { leadTo(BENCH_AT[0] - 30, BENCH_AT[1] + 14, false); toBook = true } return true }
    if (S.gift === 'planted' && Math.abs(x - S.flag.x) < 12 && y < S.flag.y + 5 && y > S.flag.y - 28) { if (near(hero, S.flag as any) < 34) { stage.take(); return true } leadTo(S.flag.x - 12, S.flag.y, false); return true }
    if (him) { marks.push({ x: prof.x, y: prof.y, t: 0, w: true }); { const k = hero.x < prof.x ? -1 : 1, q = [[30 * k, 7], [25 * k, 19], [-30 * k, 7], [-25 * k, 19], [6, 24]].find(([a, b]) => can(0, prof.x + a, prof.y + b) && Math.hypot(prof.x + a - wheelB.x, (prof.y + b - wheelB.y) * 1.6) > 22) ?? [30 * k, 7]; leadTo(prof.x + q[0], prof.y + q[1], false, false) } stage.call(); return true }
    return false
  }
  let toBook = false; const readBook = () => { toBook = false; hero.path = []; stage.S.book = true; desk.book(() => { stage.S.book = false }) }
  view.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!shown || desk.reading() || (down && !e.isPrimary && (mine || cellar.held))) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now(), moved: false, hit: false }; try { view.setPointerCapture(e.pointerId) } catch { /* not every pointer can be held */ } if (e.clientX < 64 && e.clientY < 64) { corner = T - cornerT < 0.7 ? corner + 1 : 1; cornerT = T; if (corner === 3) { meter.hidden = !meter.hidden; corner = 0 } } down.hit = tap(e) })
  view.addEventListener('pointermove', (e) => { if (!down && e.pointerType === 'mouse') { const q = place(e); closeup.finger('over', q.x, q.y); return } if (down && e.pointerId === down.id) { const q = place(e); closeup.finger('move', q.x, q.y); if (cellar.held) cellar.move(q.x, q.y); rawX = e.clientX; rawY = e.clientY; if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) down.moved = true; down.x = down.moved ? e.clientX : down.x; down.y = down.moved ? e.clientY : down.y } })
  const up = (e: PointerEvent) => { sound.wake(); if (!down) { if (mine || cellar.held) letGo() } else if (e.pointerId === down.id) { const q = place(e); closeup.finger('up', q.x, q.y); cave.up(); cellar.up(); down = null; mine = false } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('touchend', sound.wake, { passive: true }); addEventListener('click', sound.wake)
  /** Whatever a finger holds is free again: the phone was turned, or something came before the page. */
  /** The small ring that the keys lead. */
  const pointer = () => { if (!ring || !closeup.isOpen()) return; const [x, y] = closeup.at(...ring), r = hand ? 7 : 9.5; g.lineWidth = 3.4; g.strokeStyle = 'rgba(40,24,48,.55)'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = 1.7; g.strokeStyle = '#fff3c4'; g.stroke() }
  const letGo = () => { unpress(); const q = place({ clientX: rawX, clientY: rawY }); closeup.finger('up', q.x, q.y); cave.up(); cellar.up(); down = null; mine = false; keys.clear() }; addEventListener('blur', letGo); addEventListener('pagehide', () => remember())
  const remember = () => { if (shown) keep({ at: scene ? [scene, Math.round(hero.x), Math.round(hero.y)] : null }) }; D.addEventListener('visibilitychange', () => { if (D.hidden) { letGo(); remember() } else liveAt = soilAt = now() }); view.addEventListener('contextmenu', (e) => e.preventDefault())
  const rising0 = () => disc.classList.toggle('dawn', day < 0.35)
  disc.addEventListener('click', () => { eveTo = eveTo ? 0 : 1; disc.classList.toggle('low', eveTo > 0); waving = 0 })
  const DIR: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }
  const keyOf = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key)
  // A button that a finger has touched does not keep the keys for itself.
  addEventListener('click', (e) => { if (e.detail > 0 && !desk.reading()) (e.target as HTMLElement).closest?.('button')?.blur() })
  addEventListener('keydown', (e) => { if (halted) return; const k = keyOf(e); if (e.metaKey || e.ctrlKey || e.altKey) { keys.clear(); return } if (desk.reading()) { if (k === 'Escape') desk.shut(); return }
    const button = (D.activeElement as HTMLElement | null)?.tagName === 'BUTTON'; if (k === 'e' && !e.repeat) disc.click(); if (k === 'q' && !e.repeat && shown && !closeup.isOpen()) sitOrStand(); if (k === 'Escape') { closeup.close(); desk.show(false) } if (DIR[k] && !(button && k.startsWith('Arrow') && desk.on())) { e.preventDefault(); (D.activeElement as HTMLElement | null)?.blur?.() }
    if (button && (k === ' ' || k === 'Enter')) return; if (k === ' ') e.preventDefault(); if (!e.repeat && shown && (k === ' ' || k === 'Enter' || k === 'b')) { sound.wake(); child(); if (k === ' ') press(); else if (k === 'b') { if (!scene) desk.press() } else if (!act()) press() } keys.add(k) }); addEventListener('keyup', (e) => { if (e.key === ' ') unpress(); if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') keys.clear(); else keys.delete(keyOf(e)) })
  /** Enter: whatever is nearest and can be touched. */
  const act = (): boolean => { if (scene) return false; const S = stage.S, L: [number, () => void][] = [[S.away ? 1e9 : near(hero, wheelB), () => things(wheelB.x, wheelB.y - 20)], [S.away ? 1e9 : near(hero, prof), () => things(prof.x, prof.y - 20)], [near(hero, { x: BENCH_AT[0] - 26, y: BENCH_AT[1] + 12 } as Body), () => things(BENCH_AT[0] - 23, BENCH_AT[1] + 8)]]; if (S.gift === 'planted') L.push([near(hero, S.flag as any), () => things(S.flag.x, S.flag.y - 10)]); if (S.gift === 'his') { stage.take(); return true } const q = L.sort((a, b) => a[0] - b[0])[0]; if (q[0] < 60) q[1](); return q[0] < 60 }
  /** Space is a finger, for whoever has none: it touches what is nearest, and holds it as long as it is held. In a round view the arrows lead a small ring, and Space takes and lets go. */
  let hand: { x: number; y: number; t: number; what: 'gem' | 'view' | 'water' } | null = null, ring: [number, number] | null = null
  const press = () => {
    if (early()) { hurry = Math.max(hurry, 2); waving = 1.2; return }
    if (!scene && (desk.on() || stage.S.mode === 'opening' || stage.S.mode === 'match' && stage.inLane())) { desk.press(); return }
    if (closeup.isOpen()) { if (closeup.amount() < 0.65) return; ring ??= start(); hand = { x: ring[0], y: ring[1], t: 0, what: 'view' }; closeup.finger('down', ...closeup.at(...ring)); return }
    const b = kin.filter((q) => q.here === scene).sort((p, q) => near(p, hero) - near(q, hero))[0], d = b ? near(b, hero) : 1e9
    if (scene === 1) {
      const m = GEMS.slice().sort((p, q) => Math.hypot(p.x - hero.x, p.y - hero.y) - Math.hypot(q.x - hero.x, q.y - hero.y))[0], g = Math.hypot(m.x - hero.x, m.y - hero.y)
      if (g < 62 && !cave.scene()) { cave.down(m.x, m.y - 10, zoom); hand = { x: m.x, y: m.y - 10, t: 0, what: 'gem' }; return } if (Math.hypot(ARCH[0] - hero.x, ARCH[1] - hero.y) < 64) { cave.down(ARCH[0], ARCH[1] - 20, zoom); return }
    }
    if (scene === 2) { const c = cellar.cob.cob, e = cellar.cob.story; if (e.stone === 'sand' && e.phase !== 'quiet' && Math.hypot(SHELL[0] - hero.x, SHELL[1] - hero.y) < 36) { cellar.down(SHELL[0], SHELL[1] - 4); cellar.up(); return } if (Math.hypot(c.x - hero.x, c.y - hero.y) < 62) { cellar.down(c.x, c.y - 12); cellar.up(); return } if (cellar.brim(hero.x) - hero.y < 18) { cellar.down(hero.x + 2, cellar.brim(hero.x) + 14); hand = { x: 0, y: 0, t: 0, what: 'water' }; return } }
    if (!scene && Math.hypot(hero.x - 518, hero.y - 640) < 46 && d > 24) { leadTo(518, 640, false); toNest = true; return }
    // Fernip's story is meant from farther off than a hello. Where nobody is near, the child blows.
    if (b === pip && !scene && !freePip()) { if (begun && (glade.tale.step_() === 'choose' ? glade.tap(hero.x + (hero.x < b.x ? -26 : 26), hero.y + 14) : glade.tap(b.x, b.y - 15))) return } else if (b && (scene || d < 60)) { hello(b); return }
    if (!scene) desk.press()
  }
  const start = (): [number, number] => { const s = scene === 2 && cellar.cob.probe.stone; return s ? [s.x, s.y] : [0, 0] }
  const unpress = () => { if (!hand) return; if (hand.what === 'view') closeup.finger('up', ...closeup.at(hand.x, hand.y)); else if (hand.what === 'gem') cave.up(); else cellar.up(); hand = null }
  const steer = (dt: number) => {
    let x = 0, y = 0; for (const k of keys) if (DIR[k]) { x += DIR[k][0]; y += DIR[k][1] }
    if (hand) hand.t += dt; if (!closeup.isOpen()) { ring = null; if (hand?.what === 'view') hand = null } else { if (x || y) { ring ??= start(); ring[0] += x * 62 * dt; ring[1] += y * 62 * dt; const l = Math.hypot(...ring); if (hand) { if (l > 92) { ring[0] *= 92 / l; ring[1] *= 92 / l } hand.x = ring[0]; hand.y = ring[1]; closeup.finger('move', ...closeup.at(...ring)) } else if (l > 108) closeup.close() } return }
    // A hand on a crystal climbs slowly, as long as Space is held.
    if (hand?.what === 'gem') { if (hand.t > 0.45) { hand.y -= 11 * dt; cave.move(hand.x, hand.y) } return }
    if (!x && !y) return; if (early()) { hurry = Math.max(hurry, 2); regard = [hero.x + x * 90, hero.y + y * 60 - 10, 1]; quiet = 0.8; return } hero.path = []; quiet = 0; hurry = Math.max(hurry, 2); toNest = toBook = seated = false; regard = null; closeup.close(); if (hero.hop || hero.wait > 0) return; if (rising()) { hero.yaw = Math.atan2(y, x); return }
    const l = Math.hypot(x, y), v = pace(geared(keys.has('Shift') ? 96 : 56, dt), x, y), k = scene ? 2 : 0; x /= l; y /= l; const nx = hero.x + x * v * dt, ny = hero.y + y * v * dt, dry = can(k, hero.x, hero.y)
    if (dry && can(k, nx, ny)) { hero.x = nx; hero.y = ny } else if (dry && x && can(k, nx, hero.y)) hero.x = nx; else if (dry && y && can(k, hero.x, ny)) hero.y = ny
    else if (!scene) { let b: number[] | null = null, bd = 34; for (const s of stonesAll) { const dx = s[0] - hero.x, dy = s[1] - hero.y, d = Math.hypot(dx, dy); if (d > 7 && d < bd && (dx * x + dy * y) / d > 0.45) { bd = d; b = s } } if (b) { leap(hero, b[0], b[1]); return } }
    hero.vx = x * v; hero.vy = y * v; hero.yaw = Math.atan2(y, x)
  }

  // ---------- the eye that follows
  /** In the meadow one goes a little nearer: the picture is only laid larger, it is not painted again. */
  let close = 1; const seenAt = (x: number, y: number) => ({ x: innerWidth / 2 + ((x - camX) * zoom - innerWidth / 2) * close, y: innerHeight / 2 + ((y - camY) * zoom - innerHeight / 2) * close })
  let camX = 0, camY = 0, snap = true, intro = 0, /** Who touches something in the first seconds has the eye with it sooner; it glides there all the same. */ hurry = 0, haste = 1
  // The eye glides: it has weight, and it looks ahead by the way one has been going for a while, not by this instant. So a leap from stone to stone, which stops and starts, does not shake the picture.
  let calls = 0, /** How much of the picture the sheet of light covers, as the eye takes it. */ cover = 0, /** How much Professor A's place draws the eye: not while Fernip is still to be found. */ his = 1, goX = 0, goY = 0, wayX = 0, wayY = 0, aimX = 0, aimY = 0
  const camera = (dt: number) => {
    if (scene === 2) { [camX, camY] = cellar.eye(VW, VH); grow.x = camX; grow.y = camY; goX = goY = 0; snap = true; return }
    { const k = 1 - Math.exp(-dt * 1.7); wayX += (hero.vx - wayX) * k; wayY += (hero.vy - wayY) * k }
    // For a great moment it goes nearer, and back when that is over.
    const focus = scene ? cave.focus() : begun ? glade.focus() : null, most = focus ? clamp(VH * push / (scene ? 235 : 165), 1, focus[2]) : 1
    if (Math.abs(push - most) > 0.002) { const a = VW, b = VH; if (Math.abs(push - most) > 0.02) seen = null; nearer(rest || snap ? most : push + (most - push) * (1 - Math.exp(-dt * 1.7 * (most > push ? sm(0, 0.7, calls) : 1)))); grow.x += (a - VW) / 2; grow.y += (b - VH) / 2 }
    const w = scene ? IW : W, h = scene ? IH : H, wide = VW > VH, up = scene ? 0 : sm(5, 11, quiet) * sm(490, 440, hero.y) * 0.16
    // Near the fall the child stands low in the picture, so that one sees what it sees; down in the meadow nearer to the middle.
    const ahead = VH * ((scene ? (wide ? 0.2 : 0.24) : lerp(wide ? 0.27 : 0.2, 0.11, sm(600, 760, hero.y))) + up)
    // While Fernip has something to show, the eye rests between the two.
    calls += ((focus ? 1 : 0) - calls) * (snap || rest ? 1 : Math.min(1, dt * 2)); if (focus) { /* On a phone that lies on its side the buttons stand on the right: what matters stays left of them. */ if (VW > VH && innerHeight < 560) focus[0] += 40 / zoom; const k = snap || rest || calls < 0.12 ? 1 : 1 - Math.exp(-dt * 5); aimX += (focus[0] - aimX) * k; aimY += (focus[1] - aimY) * k } const hx = hero.x, hy = hero.y
    // While something goes on round Professor A the eye takes it in, as far as the child stays in the picture too. And what the board covers does not count.
    { const to = begun && glade.story && stage.S.mode === 'free' ? 0 : 1; his += (to - his) * (snap || rest ? 1 : Math.min(1, dt * 1.6)) } const f = scene ? 0 : stage.S.focus * (1 - calls) * his, m0 = 1 + (wide ? 0.16 : 0.3) * f * f * (3 - 2 * f); close = m0; const m = Math.max(0, VW / 2 / close - 26), fx = clamp(stage.S.focusX, hx - m, hx + m), my = Math.max(0, VH / 2 / close - 60), fy = clamp(stage.S.focusY + VH * 0.02, hy - my, hy + my), low = (cover += ((desk.on() ? (desk.high() / zoom) * 0.5 : 0) - cover) * (snap || rest ? 1 : 1 - Math.exp(-dt * 5))) / close
    // By the crystals the picture stands still: all six, the arch and the drawing are in it.
    const by = scene === 1 ? sm(372, 436, hero.x) : 0, span = (x: number) => (VW > w ? (w - VW) / 2 : clamp(x - VW / 2, 0, Math.max(0, w - VW - 1.5))); let tx = span(lerp(lerp(lerp(hx + wayX * 0.35, fx, f), 493, by), aimX, calls)), ty = clamp(lerp(lerp(hy + wayY * 0.3 - ahead - 12, fy - VH * 0.06, f) + low, aimY, calls) - VH / 2, scene ? 0 : TOP, Math.max(0, h - VH - 1.5) + low)
    // By the crystals a wide window shows them from their roots in the roof to the floor before them.
    if (scene && wide) ty = lerp(ty, clamp(340 - VH / 2, 0, h - VH - 1.5), by * (1 - calls))
    // As long as a finger holds a crystal the picture does not slide away under it.
    if (scene && mine && !closeup.isOpen()) { tx = grow.x + goX * 0.12; ty = grow.y + goY * 0.12 }
    // While the eye draws back it may lag behind: but it never looks out over the edge of the valley, and comes to rest there softly.
    const edge = (v: number, low: number, most: number) => Math.max(low, most - v > 90 ? v : most - 8 * Math.log1p(Math.exp((most - v) / 8)))
    const ends = () => { camX = VW < w - 1.5 ? edge(grow.x, 0, w - VW - 1.5) : grow.x; camY = edge(grow.y, scene ? 0 : TOP, Math.max(0, h - VH - 1.5) + low) }
    // At first the eye rests on the whole fall; then it sinks to the child. Professor A begins when the child has come to him.
    if (shown && !scene && intro > 2.7 && Math.hypot(hero.x - LIE.x, (hero.y - LIE.y) * 1.2) < 140) stage.start()
    if (shown && !scene && intro < 9) { haste += (1 + 1.3 * clamp((hurry - intro) / 0.7) - haste) * Math.min(1, dt * 6); intro += dt * haste; const u = clamp((intro - 1) / 2.6), k = 1 - u * u * (3 - 2 * u), over = clamp(274 - VH * 0.5, TOP, 40); if (!rest) { ty = lerp(ty, over, k); if (u < 1) { grow.x += (lerp(tx, clamp(340 - VW / 2, 0, w - VW - 1.5), k) - grow.x) * Math.min(1, dt * 3); grow.y = ty; goX = goY = 0; ends(); return } } } else if (!shown && !scene && !rest && intro < 9) { tx = clamp(340 - VW / 2, 0, w - VW - 1.5); ty = clamp(274 - VH * 0.5, TOP, 40); snap = true }
    if (snap || rest) { grow.x = tx; grow.y = ty; goX = goY = wayX = wayY = 0; snap = false } else { const k = up ? 0.9 : 4.2, ax = (tx - grow.x) * k * k - 2 * k * goX, ay = (ty - grow.y) * k * k - 2 * k * goY; goX += ax * dt; goY += ay * dt; grow.x += goX * dt; grow.y += goY * dt }
    ends()
  }

  // ---------- one picture
  type Item = { y: number; o?: (g: G, still: boolean) => void; s?: Stand; c?: Clump; r?: Row; d?: Clock; b?: Body; f?: number }
  let seen: Item[] | null = null, seenX = 0, seenY = 0
  const look = () => { if (seen && Math.abs(seenX - camX) < 12 && Math.abs(seenY - camY) < 12) return seen; seenX = camX; seenY = camY; const L: Item[] = [], x0 = camX - 14, x1 = camX + VW + 14, y0 = camY - 14, y1 = camY + VH + 14
    if (!scene) { for (const s of stand) if (s.x + (s.w || 90) > x0 && s.x - (s.w || 90) < x1 && s.y + 10 > y0 && s.y - (s.h || 150) < y1) L.push({ y: s.y, s }); for (const c of clumps) if (c.x > x0 - 14 && c.x < x1 && c.y > y0 && c.y < y1 + 20) L.push({ y: c.y, c }); for (const c of rows) if (c.x > x0 - 36 && c.x < x1 + 26 && c.y > y0 && c.y < y1 + 20) L.push({ y: c.y, r: c }); for (const d of dand) if (d.x > x0 && d.x < x1 && d.y > y0 && d.y < y1 + 26) L.push({ y: d.y + 1, d }); if (camY < 432 && camX < 420 && camX + VW > 230) L.push({ y: 412.5, f: 0 }); L.push(...glade.items()) } else if (scene === 1) { stands.forEach((s, i) => L.push({ y: s[1], f: i + 1 })); for (const c of cave.things) L.push({ y: c.y, o: c.draw }) }
    return (seen = L.sort((a, b) => a.y - b.y)) }
  const drawBody = (b: Body, q: G = g) => {
    if (b === pip && stage.S.hid) return
    if (b === wheelB) { stage.wheel.body(q, { eve, calm: rest }, seedPic[2], b.x, b.y); return }
    const pic = b.pic, s = b.shot; if (!pic || !s) return; const [bx, by, bz] = spot(b), z = b === hero ? bz : Math.max(b.z, s.lift - 0.01), x = Math.round(bx * A) / A, y = Math.round((by - z + (s.sink > 1 ? s.sink * 0.86 : 0)) * A) / A
    q.drawImage(pic, 0, 0, s.w, s.h, x - s.ox / s.a, y - s.oy / s.a, s.w / s.a, s.h / s.a)
  }
  /** Fernip in the grass; everybody else as they are. */
  const drawOne = (b: Body) => { if (b === cobs()[0]) along.draw(g); else if (b === pip && !scene && !begun && !b.hop && !b.path.length && Math.hypot(b.x - BEHIND[0], b.y - BEHIND[1]) < 8) glade.ears(g, () => drawBody(b), hero.x < b.x && T % 5.4 > 4.3); else if (b === pip && !scene && begun && glade.story) glade.paint(g, () => drawBody(b)); else drawBody(b) }
  /** The long shadow of one of them, as the helper has reckoned it. */
  const SLICED = Array.from({ length: SLICES }, (_, i) => i)
  const darkOf = (b: Body): Pic | null => { if (b === wheelB) return stage.wheel.dark(); const s = b.shot; if (!s?.sh || b.sly) return null; if (b.darkOf !== s) { b.dark = dye(s.sh, b.dark); b.darkOf = s } return b.dark }
  const grass = (c: Clump, wind: number, dt: number) => {
    // Before Wheelie the blades lie so low that its feet and its rim are seen; as long as it is an old ring they stand.
    const most = scene || wheelB.here ? 99 : Math.min(stage.wheel.press(c.x, c.y), stage.tread(c.x, c.y)) / (GH - 2); let hit = most < c.z ? clamp((1 - most / c.z) / 0.56) : 0, dir = most < c.z ? c.x - wheelB.x : c.dx; for (const b of all) { if (b === wheelB || b.here !== scene || (b.sly && !b.path.length)) continue; const ex = c.x - b.x, ey = c.y - b.y, ax = b.vx * 0.07, ay = b.vy * 0.13, dx = ex - Math.max(Math.min(0, ax), Math.min(Math.max(0, ax), ex)), dy = ey - Math.max(Math.min(0, ay), Math.min(Math.max(0, ay), ey)); if (dx > 19 || dx < -19 || dy > 24 || dy < -9) continue; const d = Math.hypot(dx / 17, (dy > 0 ? dy / 23 : dy / 9)), v = 1.25 - d; if (v > hit) { hit = v; dir = dx || ex } }
    hit = Math.min(1, hit); if (hit > c.p) { c.p += (hit - c.p) * Math.min(1, dt * 20); c.dx = dir } else c.p = Math.max(hit, c.p - dt * 0.55)
    const u = gust(c.x, c.y, Tw + c.ph * 0.35), l = clamp((u + c.ph * 0.12) * (GL - 1), 0, GL - 1) | 0, t = clamp((c.t - 0.2) / 0.135 + u * 0.9 + (c.ph - 0.5) * 1.1, 0, GT - 1) | 0
    if (c.p < 0.1) { const z = c.z; g.drawImage(sheet!.c, l * GW * A, (t * GV + c.v) * GH * A, GW * A, GH * A, c.x - 14 * z, c.y - (GH - 2) * z, GW * z, GH * z); return }
    const k = c.p, hz = c.z * (1 - 0.56 * k); for (let i = 0; i < 2; i++) { const ox = -5 + i * 8.4, side = c.dx + ox > 0 ? 1 : -1, q = clamp(4 + side * k * 4.6 + u * 2.4 * (1 - k), 0, GL - 1) | 0; g.drawImage(sheet!.s, q * SW * A, t * GH * A, SW * A, GH * A, c.x + ox + side * k * 2.6 - SW / 2, c.y + (i & 1) * 1.6 - (GH - 2) * hz, SW, GH * hz) } void wind
  }
  /** A strip is sorted by its middle; its back tufts stand up to 10 px further back and must lie behind whoever stands between. */
  let pass = 0
  const behind = (L: Item[], x: number | undefined, y: number, i: number, dt: number) => { if (x === undefined || !sheet) return; for (; i < L.length && L[i].y <= y + 11; i++) { const r = L[i].r; if (r && Math.abs(r.x - x) < (x === wheelB.x ? 80 : 42)) for (const c of r.four) if (c.y <= y && c.done !== pass) { grass(c, 0, dt); c.done = pass } } }
  const row = (q: Row, dt: number) => {
    let close = !scene && !wheelB.here && !stage.wheel.ring && Math.abs(wheelB.x - q.x) < 92 && wheelB.y > q.y - 44 && wheelB.y < q.y + 16; if (!scene && stage.S.marks && (stage.tread(q.x - 26, q.y) < 99 || stage.tread(q.x + 26, q.y) < 99 || stage.tread(q.x, q.y - 6) < 99 || stage.tread(q.x, q.y + 6) < 99)) close = true; if (!close) for (const b of all) if (b !== wheelB && b.here === scene && !(b.sly && !b.path.length) && b.x > q.x - 42 && b.x < q.x + 42 && b.y > q.y - 27 && b.y < q.y + 12 + Math.max(0, -b.vy * 0.2)) close = true
    if (!close) for (const c of q.four) if (c.p > 0.05) close = true
    if (close) { for (const c of q.four) if (c.done !== pass) grass(c, 0, dt); return }
    const u = gust(q.x, q.y, Tw + q.ph * 0.2), l = clamp((u + q.ph * 0.1) * (GL - 1), 0, GL - 1) | 0, t = clamp((q.t - 0.2) / 0.135 + u * 0.9 + (q.ph - 0.5) * 0.8, 0, GT - 1) | 0, z = q.z
    g.drawImage(sheet!.w, l * WW * A, (t * WV + q.v) * WH * A, WW * A, WH * A, q.x - 33, q.y - (WH - 4.5) * z, WW, WH * z)
  }
  // Before whom the leaves open: a soft round gap; the trunk stays as it is.
  let gap: { c: HTMLCanvasElement; g: G } | null = null, hole: Pic | null = null
  const stem = (s: Stand, dt: number) => {
    const d = (s.d ??= has(s.k) ?? null); if (!d) return; if (!s.w) { s.w = d.pics[0].w / 2; s.h = -d.pics[0].y }
    const n = d.pics.length, i = n > 1 ? clamp((gust(s.x, s.y - s.h * 0.6, Tw) * 1.15 + 0.03 * Math.sin(Tw * 1.7 + s.x)) * n, 0, n - 1) | 0 : 0, p = d.pics[i]
    if (s.big) { let to = 0; for (const b of all) if (b.here === 0 && b.y < s.y - 2 && b.y > s.y - s.h + 8 && Math.abs(b.x - s.x) < s.w * 0.96) to = 1; s.open += (to - s.open) * Math.min(1, dt * 5) }
    if (s.open < 0.02) { put(g, p, s.x, s.y); return }
    gap ??= (() => { const c = canvas(200 * A, 190 * A); return { c, g: c.getContext('2d')! as G } })(); hole ??= layer(-30, -34, 60, 68, (q) => { q.save(); q.scale(1, 1.14); const v = q.createRadialGradient(0, 0, 6, 0, 0, 29); v.addColorStop(0, 'rgba(0,0,0,.94)'); v.addColorStop(0.55, 'rgba(0,0,0,.86)'); v.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = v; q.fillRect(-30, -30, 60, 60); q.restore() })
    const q = gap.g; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, p.c.width, p.c.height); q.drawImage(p.c, 0, 0); q.globalCompositeOperation = 'destination-out'; q.setTransform(A, 0, 0, A, -p.x * A, -p.y * A)
    for (const b of all) if (b.here === 0 && b.y < s.y - 2 && b.y > s.y - s.h - 20 && Math.abs(b.x - s.x) < s.w + 20) { q.globalAlpha = s.open * (b === hero ? 1 : 0.86); const k = b === hero ? 1 : 0.94; q.drawImage(hole.c, b.x - s.x - 30 * k, b.y - b.z - 15 - s.y - 34 * k, 60 * k, 68 * k) }
    if (d.wood) put(g, d.wood, s.x, s.y); g.drawImage(gap.c, 0, 0, p.c.width, p.c.height, s.x + p.x, s.y + p.y, p.w, p.h)
  }
  const blow = (d: Clock) => { if (d.full >= 2) return; const n = d.full ? 7 : 11; d.full++; d.back = T + 30 + die() * 25; for (let i = 0; i < n && fluff.length < 90; i++) { const a = die() * TAU, v = 0.3 + die(); fluff.push({ x: d.x + Math.cos(a) * 3, y: d.y, h: 19 + Math.sin(a) * 3, vx: Math.cos(a) * 46 * v, vy: (die() - 0.5) * 26, vh: 12 + die() * 44, t: -die() * 0.35, k: (die() * 4) | 0, ph: die() * 9 }) } }
  const particles = (dt: number) => { for (let i = fluff.length - 1; i >= 0; i--) { const p = fluff[i]; p.t += dt; if (p.t < 0) continue; const seed = p.k < 9, u = seed ? gust(p.x, p.y, Tw) : 0; if (seed) { p.vx += ((10 + 62 * u) * (0.55 + 0.1 * p.ph) - p.vx) * dt * 1.1; p.vh += (-4.4 + 15 * u * Math.sin(T * 1.6 + p.ph) - p.vh) * dt * 1.1; p.vy *= 1 - dt; if (p.k > 7) { const X = 366 - p.x, Y = 402 - p.y, l = Math.hypot(X, Y) || 1; p.vx = lerp(p.vx, (X / l) * 30 + 8, dt * 2); p.vy = (Y / l) * 34; p.vh = (18 - p.h) * 0.3 + 5 * Math.sin(T * 1.6 + p.ph); if (l < 14) p.t = 14 } } p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; if (p.h < 1 || p.t > (seed ? 13 : 1.6) || p.x > camX + VW + 60) { fluff.splice(i, 1); continue } const a = Math.min(1, p.t * 6, ((seed ? 13 : 1.6) - p.t) * 1.2); if (seed) { g.globalAlpha = a; const s = seedPic[p.k > 7 ? 2 : clamp(1.5 + p.vx * 0.025 + Math.sin(T * 2 + p.ph) * 0.8, 0, 3.9) | 0]; if (s) { const z = 0.5 + 0.035 * p.ph; g.drawImage(s.c, p.x + s.x * z, p.y - p.h + s.y * z, s.w * z, s.h * z) } g.globalAlpha = 1 } else spark(g, p.x, p.y - p.h, 3 + 3 * Math.sin(p.t * 9 + p.ph), a) } }
  let still: CanvasGradient[] = [], dawns: CanvasGradient[] = [], dark = false, /** In Fernip's game the child's own shade is darker, with a clean edge. */ deepShade = 0
  /** The small dark place under somebody who stands. */
  const shadow = (b: Body) => {
    if (b === wheelB) { stage.wheel.shadow(g, eve, b.x, b.y); return }
    if (b === hero && seenKid) { // The child's own: under the middle of its feet, and a dark place under each foot that is down.
      const [bx, by, bz] = spot(b), q = seenKid, F = q.feet, up = clamp(bz / 40), k = (q.low ? 0.74 : 0.62) * (1 - up), mx = bx + (q.low ? 0 : (F[0][0] + F[1][0]) / 2), my = by + (q.low ? 0 : (F[0][1] + F[1][1]) / 2)
      g.globalAlpha = 0.86 - up * 0.5; g.drawImage(shadowPic.c, mx - 20 * k + 1.5, my - 9 * k, 40 * k, 20 * k); if (!q.low && bz < 1) for (const f of F) if (f[2] < 4.4) { g.globalAlpha = 0.85 * (1 - Math.max(0, f[2] - 1.9) / 2.6); g.drawImage(shadowPic.c, bx + f[0] - 4.8, by + f[1] - 2.4, 10.4, 5.2) } g.globalAlpha = 1; return }
    if (b === prof) { // His own: under the middle of his feet, and a dark place under each foot that is down.
      const F = man.rig.feet, c = Math.cos(man.yaw), s = Math.sin(man.yaw), at = F.map((f) => [b.x + f.at[0] * c - f.at[1] * s, b.y + (f.at[0] * s + f.at[1] * c) * 0.72, f.at[2]]), low = man.rig.hip[2] < 8, mx = low ? b.x - c * 3 : (at[0][0] + at[1][0]) / 2, my = low ? b.y : (at[0][1] + at[1][1]) / 2, k = low ? 1.35 : 1.1
      g.globalAlpha = 0.85; g.drawImage(shadowPic.c, mx - 20 * k + 1.5, my - 9 * k, 40 * k, 20 * k); if (!low) for (const q of at) if (q[2] < 5) { g.globalAlpha = 0.9 * (1 - q[2] / 7); g.drawImage(shadowPic.c, q[0] - 6.5, q[1] - 3.2, 14, 7) } g.globalAlpha = 1; return }
    const k = (b === hero ? 0.62 : 0.74) * (1 - clamp(b.z / 40)), a = 0.9 - clamp(b.z / 30) * 0.4; g.globalAlpha = a; g.drawImage(shadowPic.c, b.x - 20 * k + 1.5, b.y - 9 * k, 40 * k, 20 * k); g.globalAlpha = 1
  }
  const footmarks = (dt: number) => {
    for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t += dt * 2; if (m.t >= 1) { marks.splice(i, 1); continue } g.globalAlpha = (1 - m.t) * 0.85; g.strokeStyle = m.w ? '#ffe9a0' : '#fffdf0'; g.lineWidth = 1.6 * (1 - m.t) + 0.4; g.beginPath(); g.ellipse(m.x, m.y, 4 + 13 * m.t, (4 + 13 * m.t) * 0.5, 0, 0, TAU); g.stroke(); g.globalAlpha = 1 }
  }
  const veiled = () => {
    if (white > 0.004) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = white; g.fillStyle = dark ? '#150b28' : still[2] ??= lin(g, 0, 0, 0, ch, [[0, '#7cc4bd'], [0.5, '#98d6c6'], [1, '#5ba6a8']]); g.fillRect(0, 0, cw, ch); g.globalAlpha = 1 }
  }
  const draw = (dt: number) => {
    const f = fine * push, ox = Math.floor(camX * f) / f, oy = Math.floor(camY * f) / f; grain.a = f; grain.o = oy
    { const k = close, a = innerWidth / 2, b = innerHeight / 2; view.style.transform = `translate3d(${a + ((ox - camX) * zoom - a) * k}px,${b + ((oy - camY) * zoom - b) * k}px,0) scale(${k})` }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = true
    const tw = PX * (f / A), full = f === A; if (scene) { g.fillStyle = '#0b1132'; g.fillRect(0, 0, cw, ch) } else if (under) g.drawImage(under, ox / 4, oy / 4, cw / f / 4, ch / f / 4, 0, 0, cw, ch)
    for (const t of tiles.values()) { if (t.s !== scene || !t.done) continue; const x = (t.x * TILE - ox) * f, y = (t.y * TILE - oy) * f; if (x > cw || y > ch || x + tw < 0 || y + tw < 0) continue; if (full) g.drawImage(t.c, Math.round(x), Math.round(y)); else g.drawImage(t.c, Math.round(x), Math.round(y), Math.ceil(tw), Math.ceil(tw)) }
    g.setTransform(f, 0, 0, f, -ox * f, -oy * f)
    const y0 = oy, y1 = oy + VH, live0 = all.filter((b) => b.here === scene), nice = rank.soft > 0.7
    if (scene === 2) { for (const b of all) b.on = b.here === 2; cellar.draw(g, { bodies: live0, body: drawOne, shade: shadow, still: rest, eve, x: ox, y: oy, w: VW, h: VH, soft: rank.soft, frame }); footmarks(dt); g.globalCompositeOperation = 'screen'; lights(0.5); g.globalCompositeOperation = 'source-over'; closeup.draw(g, ox, oy, VW, VH, rest); pointer(); veiled(); return }
    if (!scene && y0 < 40) afar(g, Tw, eve)
    for (const b of all) b.on = b.here === scene && b.x > ox - 40 && b.x < ox + VW + 40 && b.y > oy - 10 && b.y < oy + VH + (b === wheelB ? 100 : 60)
    if (!scene) {
      current(g, Tw, y0, y1, nice)
      if (y0 < 500 && y1 > 390 && ox < 440) { rings(g, Tw); boat(g, Tw); if (rank.soft) for (let i = 0; i < 6; i++) { const u = (Tw * 0.31 + i * 0.37) % 1, k = Math.floor(Tw * 0.31 + i * 0.37), x = POOL.x + (cell(k, i, 5) - 0.5) * 170, y = POOL.y + (cell(k, i, 6) - 0.4) * 56; if (wet(x, y) > 6) glint(g, x, y, Math.sin(Math.PI * u)) } }
      if (sheet && rank.soft) for (const [x, y, k] of sheen) { if (x < ox - 24 || x > ox + VW + 24 || y < y0 - 10 || y > y1 + 14) continue; const u = gust(x, y, Tw); if (u > 0.5) { g.globalAlpha = Math.min(0.9, (u - 0.5) * 2.8) * clamp(tone(x, y) * 1.5 - 0.1, 0.12, 1); put(g, crest[k], x + u * 5, y) } } g.globalAlpha = 1
      if (y0 < 500) cup(g)
    } else { // The fall from behind.
      put(g, gatePic()); g.save(); g.beginPath(); for (const [x, y] of GATE) g.lineTo(x, y); g.closePath(); g.clip(); fall(g, Tw, nice, 334, 96, 352, 158, 180); g.globalAlpha = 1; g.restore(); put(g, sillPic()); wakes(g, sm(96, 60, Math.hypot(hero.x - PICTURE[0], (hero.y - PICTURE[1] - 60) * 0.9)), T, rest); cave.behind(g, sm(150, 80, Math.hypot(hero.x - 530, (hero.y - 420) * 0.8)), rest); foam(g, 338, 353, Tw, 1.16, 0.62)
    }
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt * 1.1; if (d.t >= 1) drops.splice(i, 1); else ripple(g, d.x, d.y, d.t) }
    footmarks(dt)
    // The shadows lie under everything that stands.
    if (!scene) { glade.ground(g); stage.under(g) }
    for (const b of live0) { if (!b.on || b.float > 5 || b.sly || (b === pip && stage.S.hid)) continue; shadow(b) }
    const L = look(), B = [...live0.filter((b) => b.on), ...(scene ? cobs() : [])].sort((a, b) => a.y - b.y), E: { y: number; x?: number; f: () => void }[] = [...B.map((b) => ({ y: b.y, x: b.x, f: () => drawOne(b) })), ...(scene ? [] : stage.items().map((q) => ({ y: q.y, f: () => q.f(g) })))].sort((a, b) => a.y - b.y); let j = 0, n = 0, li = 0; pass++
    deepShade += ((begun ? glade.lit : 0) - deepShade) * Math.min(1, dt * 3)
    // The long ones fall over the grass, and over whoever stands in them; what is nearer stands before them.
    const sun = sunNow(), D2 = scene ? [] : B.filter((b) => b.float < 3 && !b.sly && !(b === pip && stage.S.hid)).flatMap((b) => { const high = b === prof ? (man.rig.hip[2] < 8 ? 26 : 62) : b === wheelB ? (stage.wheel.w.mode === 'wheel' || stage.wheel.w.dozing ? 54 : 84) : TALL, [bx, by, bz] = spot(b); return SLICED.map((i) => {
      // It never lies upon somebody who stands in it.
      let y = b === wheelB && i < 2 ? by - 0.1 : reach(by, sun, i, high); const p = (sun.kx * high) / SLICES, x0 = bx + p * i, x1 = x0 + p; for (const q of B) if (q !== b && !q.sly && q.y > b.y && q.x > Math.min(x0, x1) - 14 && q.x < Math.max(x0, x1) + 14) y = Math.min(y, q.y - 0.1)
      return { b, i, y, bx, by, bz }
    }) }).sort((a, b) => a.y - b.y); let d2 = 0; const darken = (y: number) => { while (d2 < D2.length && D2[d2].y <= y) { const { b, i, bx, by, bz } = D2[d2++], p = darkOf(b); if (p) { layDark(g, p, sun, bx, by, bz, 1 - 0.35 * eve, i); if (b === hero && deepShade > 0.02) layDark(g, p, sun, bx, by, bz, 0.8 * deepShade, i) } } }
    for (const q of L) {
      while (j < E.length && E[j].y <= q.y) { darken(E[j].y); behind(L, E[j].x, E[j].y, li, dt); E[j++].f() } darken(q.y); li++
      if (q.o) q.o(g, rest); else if (q.s) { stem(q.s, dt); if (q.s === tied) cloth(g, q.s.x, q.s.y, gust(q.s.x, q.s.y - 40, Tw), Tw) } else if (q.r) { if (sheet) row(q.r, dt) } else if (q.c) { if (sheet && (rank.plants > 0.6 || (n++ & 1) || q.c.p > 0.05)) grass(q.c, 0, dt) } else if (q.d) { const d = q.d, p = clockPic[d.full]?.[clamp(gust(d.x, d.y, Tw) * 3.4, 0, 2) | 0]; if (p) { const b = B.find((o) => o.y < d.y && d.y - o.y < 26 && Math.abs(o.x - d.x) < 15); if (b) { const s = d.x < b.x ? -1 : 1; g.save(); g.translate(d.x, d.y); g.rotate(s * 0.75); g.drawImage(p.c, p.x, p.y * 0.8, p.w, p.h * 0.8); g.restore() } else put(g, p, d.x, d.y) } if (d.full && T > d.back) d.full = 0 }
      else if (!scene) { fall(g, Tw, nice); foam(g, 320, 413, Tw); if (rank.soft) spray(g, 320, 414, Tw, gust(320, 400, Tw)) }
      else { const i = q.f! - 1, m = gems[i], s = stands[i]; if (m) { put(g, m.pic, s[0], s[1]); const a = 0.2 + 0.08 * Math.sin(Tw * 0.9 + i * 2) + gem[i] * 0.8; g.globalCompositeOperation = 'screen'; g.globalAlpha = Math.min(1, a); put(g, m.halo, s[0], s[1]); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' } gem[i] = Math.max(0, gem[i] - dt * 0.5) }
    }
    while (j < E.length) { darken(E[j].y); E[j++].f() } darken(1e9)
    if (!scene && y0 < 430 && ox < 450 && ox + VW > 210) { if (rank.soft) mist(g, 320, 412, Tw, gust(320, 400, Tw)); rainbow(g, 0.62 * (1 - eve)) }
    particles(dt); if (!scene) { glade.over(g); stage.over(g) }
    if (scene) { GROWN.forEach(([x, y, r, k, s], i) => { const a = gemW[i]; if (a < 0.02) return; gemW[i] = Math.max(0, a - dt * 0.55); const v = sm(0, 1, a), X = x + Math.sin(r) * 26 * s, Y = y - Math.cos(r) * 26 * s; glow(g, X, Y, 74 * s, 74 * s, HUE[k], 0.75 * v, 'screen'); glow(g, X, Y, 30 * s, 34 * s, '#ffffff', 0.4 * v, 'screen') }) }
    if (scene) { g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.7 + 0.12 * Math.sin(Tw * 0.7); put(g, shaftPic()); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
    else { g.globalCompositeOperation = 'screen'; beam(g, 350, 430, (0.5 + 0.12 * Math.sin(Tw * 0.4)) * (1 - eve)); beam(g, 60, 560, (0.5 + 0.14 * Math.sin(Tw * 0.33 + 2)) * (1 - eve)); g.globalCompositeOperation = 'source-over' }
    if (!scene && morning() > 0.004) dawn(ox, oy, morning())
    if (eve > 0.004) dusk(ox, oy)
    // What shines by itself on Wheelie shines through the evening; whoever stands before it stands before that too.
    if (!scene) stage.wheel.way(g)
    if (!scene && wheelB.on) { g.save(); stage.wheel.shine(g, { eve, calm: rest, front: (f) => { for (const q of L) if (q.s && q.s.y > wheelB.y && q.s.big && q.s.d && Math.abs(q.s.x - wheelB.x) < q.s.w + 60 && q.s.open < 0.5) put(f as G, q.s.d.pics[0], q.s.x, q.s.y); for (const b of B) if (b !== wheelB && b.y > wheelB.y && Math.abs(b.x - wheelB.x) < 90 && b.y - wheelB.y < 120) drawBody(b, f as G) } }, wheelB.x, wheelB.y); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
    if (scene === 1) cave.shine(g, rest, eve)
    if (scene === 1 && VW > IW) for (const [x0, x1] of [[ox - 2, 54], [ox + VW + 2, IW - 54]]) { const e = x0 < x1 ? 0 : IW; g.fillStyle = lin(g, e, 0, x1, 0, [[0, '#0b1132'], [0.3, 'rgba(11,17,50,.8)'], [1, 'rgba(11,17,50,0)']]); g.fillRect(Math.min(x0, x1), oy - 2, Math.abs(x1 - x0), VH + 4) }
    closeup.draw(g, ox, oy, VW, VH, rest); pointer()
    veiled()
  }
  /** Who stands in the evening light has a warm edge on the side of the sun; and in the cave the faces stay to be read. */
  const behindIt = new Map<Body, number>()
  const lights = (e: number) => { for (const b of all) { if (b === wheelB || b.here !== scene || !b.on || b.sly || (b === pip && stage.S.hid)) continue;
    // Whoever stands behind another, or behind the big stone, gets no edge that would shine through.
    let before = !scene && b !== hero && Math.abs(b.x - 484) < 34 && b.y < 732 && b.y > 706; for (const o of all) if (o !== b && o.on && o.here === scene && o.y > b.y && o.y - b.y < 30 && Math.abs(o.x - b.x) < 21) before = true
    const veil = lerp(behindIt.get(b) ?? 0, before ? 1 : 0, 0.14); behindIt.set(b, veil); const pic = b.pic, s = b.shot; if (!pic || !s) continue; if (b.rimOf !== s) { b.rim = rimOf(pic, s, b.rim); b.rimOf = s } const rim = b.rim!, [bx, by, bz] = spot(b)
    const z = b === hero ? bz : Math.max(b.z, s.lift - 0.01), x = Math.round(bx * A) / A - s.ox / s.a, y = Math.round((by - z + (s.sink > 1 ? s.sink * 0.86 : 0)) * A) / A - s.oy / s.a, dim = (hidden(b.x, b.y) ? 0.35 : 1) * (1 - 0.92 * veil)
    if (scene) { g.globalAlpha = 0.34 * e; g.drawImage(pic, 0, 0, s.w, s.h, x, y, s.w / s.a, s.h / s.a) } g.globalAlpha = (scene ? 0.4 : 0.8) * e * dim; g.drawImage(rim.c, 0, 0, s.w, s.h, x, y, s.w / s.a, s.h / s.a) } g.globalAlpha = 1 }
  /** The first morning: the Sun comes low from the left and is gold, the shade is cool, mist lies on the water, and there is dew. When Fernip is a friend it clears, slowly. */
  const morning = () => (1 - sm(0.04, 0.6, day)) * (1 - eve), fogPic = layer(-70, -26, 140, 52, (q) => { for (const [x, y, a, b, k] of [[-24, 2, 44, 17, 0.5], [22, -3, 46, 20, 0.5], [2, 5, 62, 14, 0.42]]) glow(q, x, y, a, b, '#f3fbf4', k) }, 0.5)
  const fog: number[][] = [], dew0: number[][] = []
  const dawn = (ox: number, oy: number, e: number) => {
    if (!fog.length) { for (let y = 446; y < H; y += 25) { let b = 0, bx = 0; for (let x = 6; x < W; x += 6) { const v = wet(x, y); if (v > b) { b = v; bx = x } } if (b > 6) fog.push([bx, y, cell(y, 3), Math.min(1.35, 0.7 + b / 60)]) } for (let i = 0; i < 260; i++) { const x = cell(i, 7, 3) * W, y = 470 + cell(i, 8, 3) * (H - 480); if (free(x, y) && wet(x, y) < -8 && wayD(x, y) > 14) dew0.push([x, y, cell(i, 9)]) } }
    const f = fine * push
    g.globalCompositeOperation = 'screen'; for (const [x, y, k, z] of fog) { const u = x + 16 * Math.sin(Tw * 0.09 + k * 9); if (u < ox - 90 || u > ox + VW + 90 || y < oy - 40 || y > oy + VH + 40) continue; put2(fogPic, u, y - 5, e * (0.8 + 0.15 * Math.sin(Tw * 0.21 + k * 20)), z) } g.globalAlpha = 1
    g.setTransform(1, 0, 0, 1, 0, 0); dawns.length || (dawns = still3())
    g.globalAlpha = e; g.globalCompositeOperation = 'multiply'; g.fillStyle = dawns[0]; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'screen'; g.fillStyle = dawns[1]; g.fillRect(0, 0, cw, ch)
    g.setTransform(f, 0, 0, f, -ox * f, -oy * f); if (rank.soft) for (const [x, y, k] of dew0) { if (x < ox || x > ox + VW || y < oy || y > oy + VH) continue; const a = rest ? k * k : Math.max(0, Math.sin(Tw * (0.5 + k) + k * 40)) ** 4; if (a > 0.06) spark(g, x, y - 5 - 5 * k, 2.2 + 2.6 * a, e * a * 0.9) }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  const still3 = () => { const R = Math.hypot(cw, ch), q = g.createLinearGradient(0, ch * 0.12, cw, ch * 0.88), p = g.createRadialGradient(-cw * 0.12, ch * 0.02, 0, -cw * 0.12, ch * 0.02, R * 0.86); for (const [s, c] of [[0, '#fff1d8'], [0.36, '#f7e6d2'], [0.68, '#bfd2dc'], [1, '#88afcd']] as [number, string][]) q.addColorStop(s, c); p.addColorStop(0, 'rgba(255,190,92,.6)'); p.addColorStop(0.45, 'rgba(255,180,104,.24)'); p.addColorStop(1, 'rgba(255,190,130,0)'); return [q, p] }
  /** Evening: all colours go through one coloured glass, gold from the right; then what shines by itself shines. */
  const dusk = (ox: number, oy: number) => {
    const e = eve; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = e
    if (!still[0]) {
      const R = Math.hypot(cw, ch), q = g.createRadialGradient(cw * 1.02, ch * -0.02, 0, cw * 1.02, ch * -0.02, R), p = g.createRadialGradient(cw * 1.02, ch * -0.02, 0, cw * 1.02, ch * -0.02, R * 0.8)
      for (const [s, c] of (scene ? [[0, '#ffcdb4'], [0.45, '#c9a6cc'], [1, '#8489cc']] : [[0, '#ffd49a'], [0.3, '#ffc08e'], [0.55, '#cfa3a8'], [0.8, '#869fcb'], [1, '#6685bf']]) as [number, string][]) q.addColorStop(s, c)
      p.addColorStop(0, 'rgba(255,176,80,.5)'); p.addColorStop(0.5, 'rgba(255,140,80,.14)'); p.addColorStop(1, 'rgba(255,130,90,0)'); still[0] = q; still[1] = p
    }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = still[0]; g.fillRect(0, 0, cw, ch); if (!scene) { g.globalCompositeOperation = 'screen'; g.fillStyle = still[1]; g.fillRect(0, 0, cw, ch) }
    const f = fine * push; g.setTransform(f, 0, 0, f, -ox * f, -oy * f); g.globalCompositeOperation = 'screen'; lights(e)
    if (!scene) { put2(warmPic, 521, 611, 0.55 * e, 0.62); put2(cavePic, 372, 380, e * (0.8 + 0.08 * Math.sin(Tw)), 1); for (let i = 0; i < 18; i++) { const x = 60 + cell(i, 1, 9) * 520 + Math.sin(Tw * 0.4 + i * 2) * 16, y = 500 + cell(i, 2, 9) * 440 + Math.sin(Tw * 0.53 + i) * 9, a = clamp(Math.sin(Tw * (0.8 + cell(i, 3)) + i * 1.7) * 1.4) * e; if (a > 0.03) put2(flyPic, x, y - 12, a, 1) } }
    else { put2(rosePic, 326, 236, e, 1); stands.forEach((s, i) => { const m = gems[i]; if (m) { g.globalAlpha = Math.min(1, 0.62 * e); put(g, m.halo, s[0], s[1]) } }) }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  }
  const put2 = (p: Pic, x: number, y: number, a: number, k: number) => { g.globalAlpha = a; g.drawImage(p.c, x + p.x * k, y + p.y * k, p.w * k, p.h * k) }

  // ---------- making ready, a little in each frame
  function* prepare(): Generator<void> {
    if (!soil) { yield* makeBrush(); brushed = true } yield* makeStamps(); stamped = true; yield* makeWater(); sheet = grassSheet(); crest = crests(); yield; clockPic = clocks(); seedPic = seedPics(); yield; yield* stage.prepare()
    // First what is in the opening picture; the rest while the eye still rests on the fall.
    if (scene === 2) { while (!cellar.painted) { cellar.work(12); yield } ready = 1; yield }
    const early = (s: Stand) => Math.abs(s.x - 340) < VW / 2 + 60 && s.y > camY - 10 && s.y < camY + VH + 60, order = [...new Set(stand.filter(early).map((s) => s.k))]
    for (const k of order) { design(k); yield } ready = 1; for (const k of new Set(stand.map((s) => s.k))) { design(k); yield } yield* makeUnder(); yield* makeInside(); gatePic(); sillPic(); yield; shaftPic(); yield; ready = 2
  }
  let ready = 0, shown = false; const prep = prepare(); let prepDone = false
  // ---------- the ladder: slow pictures make the page take less upon itself
  // First the soft things go: mist, glints, the pale crest; then how often they are painted; sharpness last, and never below what looks whole.
  const LADDER = [{ kin: 12, plants: 1, soft: 1, fine: 2 }, { kin: 10, plants: 1, soft: 0.5, fine: 2 }, { kin: 8, plants: 0.5, soft: 0, fine: 2 }, { kin: 8, plants: 0.5, soft: 0, fine: 1.5 }]
  let rung = 0, slow: number[] = [], bad = 0, good = 0, climbs = 0, tried: { from: number; m: number } | null = null, content = 23; const work: number[] = [], gaps: number[] = []
  const ladder = (gap: number) => {
    if (gap > 900 || !shown || white > 0) { slow.length = 0; return } slow.push(gap)
    // Fifty pictures, or a second and a half when they are slow.
    if (slow.length < 50 && (slow.length < 7 || slow.reduce((p, q) => p + q, 0) < 1500)) return
    const s = slow.slice().sort((a, b) => a - b), m = s[s.length >> 1]; slow = []; if (hush > 0) { hush--; return }
    if (tried) { // Has it helped? If not, the slowness has another cause: a screen that shows thirty pictures and no more. Then all goes back, and stays.
      const t = tried; if (m < t.m * 0.86) { tried = null; if (m > content && rung < LADDER.length - 1) { tried = { from: rung, m }; set(rung + 1) } } else if (rung < LADDER.length - 1) set(rung + 1); else { set(t.from); content = Math.max(content, m * 1.3); tried = null } bad = good = 0; return
    }
    if (m > content) { good = 0; if (++bad >= 2) { bad = 0; tried = { from: rung, m }; if (rung < LADDER.length - 1) set(Math.min(LADDER.length - 1, rung + (m > 45 ? 2 : 1))); else { tried = null; content = m * 1.3 } } } else { bad = 0; good = m < 18 || Math.abs(m - 33.4) < 1.5 ? good + 1 : 0; if (rung && good > 12 && climbs < 2) { climbs++; good = 0; set(rung - 1) } }
  }
  let hush = 0
  const set = (n: number) => { rung = n = Math.min(n, LADDER.length - 1); const l = LADDER[n]; rank.kin = l.kin; rank.plants = l.plants; rank.soft = l.soft; if (l.fine !== fine) { fine = l.fine; fit(); still = dawns = [] } }
  let last = 0, said = 0, acc = 0
  /** All that lives goes in steps of one sixtieth, however fast the pictures come. Between two steps a picture shows what lies between. */
  const STEP = 1 / 60, from: number[] = []
  const between = (k: number, f: () => void) => { const to = [camX, camY, ...all.flatMap((b) => [b.x, b.y, b.z])], lay = (l: number[]) => { [camX, camY] = l; all.forEach((b, i) => { b.x = l[2 + i * 3]; b.y = l[3 + i * 3]; b.z = l[4 + i * 3] }) }; if (from.length === to.length) lay(to.map((v, i) => (Math.abs(v - from[i]) > 12 ? v : lerp(from[i], v, k)))); f(); lay(to) }
  /** Wheelie's pictures lie at the end of the page. They are looked for when the first picture is there, so nobody waits for them. */
  const sheets = () => { const L = [...D.querySelectorAll('script.sheet')]; if (L.length < 2) { if (D.readyState !== 'complete') setTimeout(sheets, 120); return } void stage.wheel.load(L.map((s) => 'data:image/webp;base64,' + s.textContent)).then(() => { for (const s of L) s.remove() }) }
  const turn = (t: number) => {
    requestAnimationFrame(turn); const waits0 = menu.isOpen(); halt(waits0 || wardrobe.isOpen()); if (wardrobe.isOpen()) return; const gap = last ? t - last : 16; last = t; const a = now(), much = Math.min(6, gap * 0.06), even = Math.round(much), loose = !even || Math.abs(much - even) > 0.2; acc += loose ? much : even; const n = Math.floor(acc + 1e-6), dt = n * STEP; acc = Math.max(0, acc - n); if (!loose && acc < 0.2) acc = 0; frame++; if (gap > 1000) liveAt = soilAt = a; watch(); ladder(gap); gaps.push(gap); if (gaps.length > 240) gaps.shift()
    if (!prepDone) { const end = a + (shown || title.seen ? 4 : 26); while (now() < end) if (prep.next().done) { prepDone = true; break } }
    if (waits0) { if (!rest) Tw += dt; draw(0); return }
    for (let i = 0; i < n; i++) { if (i === n - 1) { from.length = 0; from.push(camX, camY, ...all.flatMap((b) => [b.x, b.y, b.z])) } T += STEP; if (rest) Tw = 7.3; else Tw += STEP; tick(STEP); beat++ } askChild(); askMan(); askKin(); desk.tick(); talks.step(Math.min(0.1, gap / 1000)); const open = (opened = ground(camX + VW / 2, camY + VH / 2, shown && white < 1 ? 4 : shown || title.seen ? 10 : 22)); if (!shown && ready > 0 && !open && hero.shot) title.painted(); const now1 = !shown && title.seen && title.open
    // While the paper lies over all of it nobody sees the picture, so it is not painted. Then it is seen below the name, and lives, but nothing begins.
    if (shown || title.seen) { if (loose && acc > 0.02) between(acc, () => draw(dt)); else draw(dt) }
    if (now1) { shown = true; sound.show(true); words(); title.leave(); menu.show(); sheets() }
    work.push(now() - a); if (work.length > 240) work.shift()
    if (!meter.hidden && t - said > 500) { said = t; const m = gaps.slice(-60).reduce((p, q) => p + q, 0) / Math.min(60, gaps.length); meter.textContent = Math.round(1000 / m) + (rung ? ' -' + rung : '') }
  }
  const tick = (dt: number) => {
    if (white !== whiteTo || going) { white = whiteTo > white ? Math.min(1, white + dt * (rest ? 5 : 2.6)) : opened && now() < hold ? 1 : Math.max(0, white - dt * 1.5); if (white === 1 && going) { const f = going; going = null; f() } }

    eve += clamp(eveTo - eve, -dt / 6, dt / 6); closeup.step(dt, rest); if (mine && down) { const q = place({ clientX: rawX, clientY: rawY }); cave.move(q.x, q.y) }
    // While the child looks into something small, the world outside waits for it, and half a second longer.
    held = scene < 2 && (closeup.isOpen() || desk.reading()) ? 0.5 : Math.max(0, held - dt); inside(scene < 2 && closeup.isOpen()); cave.step(dt, scene === 1, held > 0); if (scene === 1) along.step(dt, rest); sound.roar(scene === 1 ? sm(210, 50, Math.hypot(hero.x - 326, hero.y - 350)) : 0)
    if (down && !mine && !cellar.held && !closeup.isOpen() && !down.story && (down.moved || !down.hit) && now() - down.t > 240) { const p = place({ clientX: down.x, clientY: down.y }); if (Math.hypot(p.x - hero.x, p.y - hero.y) > 12 && beat % 9 === 0) leadTo(p.x, p.y, far(p.x, p.y) > 120, false) }
    move(hero, dt); steer(dt); const v = Math.hypot(hero.vx, hero.vy)
    denTick(dt); if (toNest && !hero.path.length && !hero.hop) { toNest = false; if (near(hero, { x: 518, y: 640 } as Body) < 34 && !glade.scene) { openDen(); hero.yaw = -Math.PI / 2 } }
    if (v < 6) { quiet += dt; const taking = stage.S.gift === 'his'; if ((quiet > 0.7 || regard || taking || waving > 0) && !hero.hop && !closeup.isOpen()) { const to = T < blownTo ? 0.5 : taking ? Math.atan2(prof.y - hero.y + 11, prof.x - hero.x) : regard ? Math.atan2((regard[1] - hero.y) * 0.8, regard[0] - hero.x) : quiet > 3 && upAt() ? Math.atan2(upAt()![1] - hero.y, upAt()![0] - hero.x) : Math.PI / 2 + (Math.cos(hero.yaw) > 0 ? -0.55 : 0.55); if (regard && quiet > 3) regard = null; hero.yaw += clamp(Math.atan2(Math.sin(to - hero.yaw), Math.cos(to - hero.yaw)), -dt * 3, dt * 3) } } else quiet = 0
    // He comes with both arms full: the child makes room for him, to the side on which it stands.
    if (!scene && v < 6 && quiet > 0.3 && !hero.hop && !closeup.isOpen() && !hero.path.length && Math.hypot(prof.vx, prof.vy) > 12 && Math.hypot(prof.x - hero.x, (prof.y - hero.y) * 1.6) < 30) {
      const l = Math.hypot(prof.vx, prof.vy), fx = prof.vx / l, fy = prof.vy / l, dx = hero.x - prof.x, dy = hero.y - prof.y; if (dx * fx + dy * fy > 2 && Math.abs(dx * fy - dy * fx) < 13) { const s = dy * fx - dx * fy < 0 ? -1 : 1; for (const k of [s, -s]) { const x = hero.x - fy * k * 24, y = hero.y + fx * k * 17; if (can(0, x, y) && send(hero, x, y, 56)) break } } }
    // Nobody walks through Wheelie. Whoever comes against it goes round it.
    if (!wheelB.here) for (const b of [hero, ...kin]) if (!b.here && !b.hop && !b.sly && !(b === pip && (stage.S.hid || begun && glade.story))) past(b, wheelB, (x, y) => can(b.kind, x, y))
    waving = Math.max(0, waving - dt)
    // Professor A comes first: Fernip leaps out of his gust, and only when he has told his name does it go off to its own place, where its own story begins.
    if (!begun && (stage.S.done || stage.S.loose)) { const [x, y] = glade.tale.body.to; doneAt ||= T; if (!leaving) { /* Wheelie goes to its shade first: its way leads past the stone. */ const w = stage.wheel; if (stage.S.loose || T - doneAt > 9 || (!w.ring && w.home() && Math.hypot(w.x - DOZE.x, w.y - DOZE.y) < 4)) { leaving = T; pip.to = ''; pip.act = 'stand'; pip.look = null; send(pip, x, y, 74) } } else if ((!pip.path.length && !pip.hop) || T - leaving > 14) { begun = true; pip.x = x; pip.y = y; pip.path = []; pip.hop = null; glade.arrive(true); if (stage.S.loose) glade.tale.lonely(9) } }
    if (!held && begun && (shown || beat < 20)) { const s = glade.story; glade.tick(dt); /* What the band still had to say waits for another day: it is Fernip's turn. */ if (s && !scene && !closeup.isOpen() && (speaking() || waits())) noBand(); if (s && !glade.story && glade.yours) stage.S.yours = true } bow = Math.max(0, bow - dt); if (!glade.story && begun) day = Math.min(1, day + dt / 180); if (beat % 60 === 1) rising0(); if (beat % 10 === 0) dodge([...all.filter((b) => b.here === scene && !b.sly), ...cobs()].map((b) => { const p = seenAt(b.x, b.y - b.z - (b === prof ? 44 : b === wheelB ? (stage.wheel.w.dozing ? 26 : 50) : 20)); return [p.x, p.y] }))
    if (scene === 2) cellar.turn(dt, rest)
    for (const b of kin) if (b.here === scene) { if (!scene && b === pip && (glade.story || !begun)) { move(b, dt); continue } if (scene === 2) cellar.mind(b, dt, die); else if (!held) think(b, dt); move(b, dt); aside(b, dt); if (!b.path.length && !b.hop) for (const o of [...all, ...cobs()]) { if (o === b || o.here !== scene || Math.hypot(o.vx, o.vy) > 8) continue; const dx = b.x - o.x, dy = (b.y - o.y) * 1.9, d = Math.hypot(dx, dy) || 1; if (d < (o.id === 'cob' ? 40 : 30)) { const nx = b.x + ((dx || 1) / d) * dt * 30, ny = b.y + (dy / d) * dt * 16; if (can(scene ? 2 : b.kind, nx, ny)) { b.x = nx; b.y = ny } } } if (b.kind === 1 && b.float > 6 && Math.hypot(b.vx, b.vy) > 8 && beat % 24 === 0) drops.push({ x: b.x, y: b.y - 1, t: 0.05 }) }
    // A friend that was left behind comes after the child.
    if (T - since > 1.5 && !going) for (const b of kin) if (b.here !== scene && mate(b) && b.to !== 'partner') { b.here = scene; b.path = []; b.hop = null; b.z = b.float = 0; b.to = ''; b.mind = 0.4; b.speed = 60; b.act = 'stand'; if (scene === 2) cellar.enter([b], true); else if (scene && came === 2) { b.x = ARCH[0]; b.y = ARCH[1] + 6; b.path = [{ x: 466 + die() * 12, y: 408 + die() * 8 }] } else if (scene) { b.x = EXIT[0]; b.y = EXIT[1]; b.path = [{ x: 296 + die() * 16, y: 380 + die() * 8 }] } else { b.x = 352; b.y = 405; b.path = [{ x: 378 + die() * 14, y: 408 }] } }
    if (!scene) for (const b of all) { if (b.here || Math.hypot(b.vx, b.vy) < 62) continue; for (const d of dand) if (d.full < 2 && Math.abs(d.x - b.x) < 15 && Math.abs(d.y - b.y) < 13 && T > d.back - 29) blow(d) }
    // Now and then the wind takes a few seeds over the pool and in behind the water.
    if (!scene && shown && !rest && !been && T > lead) { lead = T + 17 + die() * 9; for (let i = 0; i < 4; i++) fluff.push({ x: 236 + die() * 60 - i * 12, y: 560 + die() * 24, h: 26 + die() * 14, vx: 10, vy: 0, vh: 4, t: -i * 0.5, k: 8 - i * 0.01, ph: die() * 9 }) }
    if (scene) been = true
    if (!going) { if (!scene && ledge(hero.x, hero.y) && hero.x < 352 && hero.y < 412 && hero.vx <= 0 && T - since > 0.8) swap(1); else if (scene === 1 && Math.hypot(hero.x - EXIT[0], hero.y - EXIT[1]) < 7 && hero.vy < 2 && T - since > 1.2) { if (!along.waits) swap(0) } else if (scene === 1 && cave.inArch() && T - since > 1.2) swap(2); else if (scene === 2) { if (cellar.out()) leaves = T; if (T - since > 1.5 && T - leaves < 1.5 && hero.vy <= 0) swap(1) } }
    if (scene !== was) { was = scene; since = T } if (toBook && !hero.path.length && !hero.hop) { if (near(hero, { x: BENCH_AT[0] - 26, y: BENCH_AT[1] + 14 } as Body) < 44) readBook(); else toBook = false } if (held) { prof.vx = prof.vy = 0; if (!scene) { stage.S.turned = true; looked = T } } else manLives(dt); childLives(dt); camera(dt)
  }
  // ---------- he, Wheelie and the match, and the few buttons that belong to them
  const stage = makeStage({ heard: (n) => keep({ part: n, ...(n > 2 ? { met: true } : {}) }), man, hero: hero as any, pip: pip as any, wheel: wheelB as any, sunny: (x, y) => { let s = sm(20, 6, y - floor.f(x)); for (const [a, b, c, d] of shades) s = Math.max(s, sm(1.08, 0.7, Math.hypot((x - a) / c, (y - b) / d))); const noon = 1 - 0.75 * s; return noon + (0.15 - 0.07 * s - noon) * eve }, side: () => (eve > 0.5 ? 1 : -1), more: () => (glade.oak ? [glade.oak] : []), T: () => T, Tw: () => Tw, dt: () => step, rest: () => rest, walk: (b, x, y, v) => send(b as any, x, y, v), say: (s, low) => { if (s) return talks.talk(prof, s, { low }); talks.quiet(prof); return 0 }, friend: () => recall().fernip > 2, busy: () => glade.story || toNest || T - looked < 9, board: (on) => desk.show(on), boardOn: () => desk.on(), near: () => desk.call(), seedPic: () => seedPic, clockPic: () => clockPic, ring: (x, y) => marks.push({ x, y, t: 0, w: true }), palm: () => { const [x, y, z] = spot(hero), p = seenKid?.palm ?? [8, -14]; return { x: x + p[0], y, up: z - p[1], away: !!seenKid?.away } } }, recall().part)
  const desk = makeDesk({ stage, T: () => T, rest: () => rest, inside: () => scene !== 0, hero: () => hero, puff: () => { leaveOff(); return stage.blow() } })
  const leaveOff = () => { down = null; hero.path = []; hurry = Math.max(hurry, 1) }
  // ---------- one voice for all of them (talk.ts)
  const faceOf = (b: Body): talks.Face | null => { if (b.here !== scene) return null; const [x, y, z] = spot(b), hip = b === prof ? man.rig.hip[2] : kid.rig.hip[2], up = b === prof ? (hip < 8 ? 18 : hip < 24 ? 42 : 58) : b === wheelB ? (stage.wheel.ring || stage.wheel.w.dozing ? 27 : 60) : b === hero ? (hip < 12 ? 21 : 34) : b === pip ? (b.act === 'glad' ? 33 : 22) : 17, p = seenAt(x, y - z - up); return { x: p.x, y: p.y, r: (b === hero || b === prof ? 11 : b === wheelB && !stage.wheel.ring ? 13 : 10) * zoom * close, k: (b === wheelB && stage.S.mode === 'opening' && !stage.wheel.ring) || (b === pip && begun && glade.scene) ? 6 : 1 } }
  talks.voice({ face: (b) => faceOf(b as Body), child: () => faceOf(hero), others: (b) => [...all.filter((q) => q !== b && q !== hero && !q.sly && !(q === pip && stage.S.hid)), ...cobs()].map(faceOf).filter((f): f is talks.Face => !!f), low: () => (desk.on() ? desk.high() : 0), shut: () => closeup.isOpen() || !shown || white > 0.5 || desk.reading(), other: () => speaking() || waits() }); after(() => talks.speaking() && !closeup.isOpen())
  // Whoever has met him before finds him at his work, and Fernip where it was.
  if (recall().met) { stage.skip(); begun = true; glade.arrive() } else { pip.x = 512; pip.y = 690; pip.path = []; pip.sly = false }
  /** When the child has last looked into something small: what was seen there has its last word before he begins with something else. */
  let /** When the child was last at the top of the stair, on its way out: somebody very quick is there before the door may be used again. */ leaves = -99, looked = -99, held = 0, beat = 0, lead = 6, been = false, was = 0, since = 0, opened = 0, hold = 0
  const tied = stand.find((s) => s.k === 'birch' && s.y === 612)
  if (src && !alone) { engage('live'); engage('soil') }
  { const l = readLook(); if (l) wear(l) }
  // Where one was the last time, there one is again: by the crystals, or below.
  try { const h = JSON.parse(sessionStorage.getItem('here') ?? 'null') ?? (recall().at ? [...recall().at!, 0] : null); sessionStorage.removeItem('here'); if (h) { scene = hero.here = h[0]; was = scene; hero.x = h[1] || (scene === 1 ? 404 : 74); hero.y = h[2] || (scene === 1 ? 420 : 312); eve = eveTo = h[3]; intro = 9; if (scene === 1 && !can(2, hero.x, hero.y)) [hero.x, hero.y] = [404, 420]; disc.classList.toggle('low', eve > 0) } /* In the middle of its challenge, or later: it begins where the two were, and the eye is there already. */ else if (recall().met && recall().fernip < 3 && (recall().dared || recall().fernip > 0)) { hero.x = AT_BOOTS[0]; hero.y = AT_BOOTS[1]; intro = 9 }
    // Whoever has shut the page in the middle of Fernip's story stands where that goes on, and has the ferns in the picture.
    else if (recall().met && glade.story && !glade.tale.early) [hero.x, hero.y] = glade.tale.hidden ? [462, 770] : AT_BOOTS } catch { /* from the start */ }
  if (/[?&]room=below\b/.test(location.search)) scene = 2
  // An oak of the days before he came may stand in his way: it is found once a little farther off.
  { const o = glade.oak; if (o && his2(o.x, o.y)) { const [x, y] = soilAt2(o.x, o.y); glade.replant(x, y) } }
  if (scene === 2) { was = 2; hero.here = 2; const L = glade.story ? [] : [pip]; for (const b of L) b.here = 2; cellar.enter(L); intro = 9 }
  fit(); requestAnimationFrame(turn)
  // For looking at it from outside, when it is tested.
  ;(window as any).walk = { kid, wear, spot, order: () => seenKid, DEEP, quiet: (v: number) => { quiet = v }, man, prof, stage, desk, things, air, HAT, LINE, GLADE, still: (v: number) => { grow.x = v }, eye: () => [camX, camY, zoom, close], seenAt, talk: talks.talk, speaker: talks.speaker, begun: () => begun, sit: () => seated, pen: () => { const p = ring ?? start(); return { x: p[0], y: p[1] } }, hero, pip, dew, all, glade, sun: sunNow, say, stat: () => ({ work: work.slice(), gaps: gaps.slice(), rung, tiles: tiles.size, frames: painted, late, px: mem.px, painted, live: !!live, soil: !!soil, T, scene, shown, ready, open: [...tiles.values()].filter((t) => !t.done).length }), lead: leadTo, come: hello, den: () => den, open: () => openDen(), at: (x: number, y: number) => { const p = seenAt(x, y); return [p.x, p.y] }, cam: () => [camX, camY], eve: (v: number) => { eve = eveTo = v; disc.classList.toggle('low', v > 0) }, put: (b: Body, x: number, y: number) => { b.x = x; b.y = y; b.path = []; b.hop = null; b.mind = 3; b.to = '' }, swap, seen: () => { const L = look(); return { all: L.length, s: L.filter((q) => q.s).length, c: L.filter((q) => q.c).length, r: L.filter((q) => q.r).length, near: L.filter((q) => q.r && all.some((b) => Math.abs(b.x - q.r!.x) < 42 && b.y > q.r!.y - 27 && b.y < q.r!.y + 12)).length, bent: L.filter((q) => q.r && q.r.four.some((c) => c.p > 0.05)).length, d: L.filter((q) => q.d).length, sheen: sheen.length } }, closeup, cave, cellar, recall, keep, route, go: (x: number, y: number) => can(scene ? 2 : 0, x, y), snap: () => { snap = true; intro = 9 }, along, set, clear: () => { work.length = gaps.length = 0 }, hold: (n: number) => { slow = []; hush = n } }
}
