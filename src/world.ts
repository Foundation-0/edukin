import { beanSprite } from './art/valley-lab'
import { freshBeds } from './bean-model'
import { skyship } from './art/sky-world'
import { active, canEncounter, evolved, species, type Game, type Id } from './game'
import { stamp, scenery, type Sprite } from './scenery'
import { sites, type Site } from './sites'
import { flag } from './art/flags'
import { projectState } from './fieldwork'
import { creature } from './art/creatures'
import { explorer } from './art/village'
import { painter, rng, sheet } from './art/pixel'
import {
  type Point,
  distance,
  region,
  Trails,
  halfW,
  halfH,
  river,
  water,
  bridges,
  wild,
  home,
  sign,
} from './land'

const mooring = { x: -55, y: -43, id: 'airship' as const }
const beans = { x: 49, y: 69, id: 'beans' as const }
export type Target = (Point & { id: Id | 'home' | 'sign' | 'airship' | 'beans'; fromProject?: string }) | Site
export const targets: Target[] = [
  ...wild,
  { ...home, id: 'home' },
  { ...sign, id: 'sign' },
  ...sites,
  mooring,
  beans,
]
export function targetName(t: Target) {
  if (t.id === 'beans') return 'Twin bean beds'
  if (t.id === 'airship') return 'Fly to Skybound'
  if (t.id === 'site') return t.project.title
  return t.id === 'home' ? 'Rest at cottage' : t.id === 'sign' ? 'Read sign' : species[t.id].name
}
export const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']
export function world(
  canvas: HTMLCanvasElement,
  g: Game,
  events: {
    interact: (t: Target) => void
    paused: () => boolean
    moved: () => void
    changeLocation: (name: string) => void
    proximity: (target?: Target) => void
    message: (s: string) => void
    pet: () => void
    reduced: () => boolean
  },
) {
  const { ground, sprites, blocks } = scenery(),
    paths = new Trails([...blocks, { x: beans.x, y: beans.y - 7, rx: 27, ry: 6 }])
  const starterBeds = freshBeds()
  const ctx = canvas.getContext('2d', { alpha: false })!,
    { box, oval, line } = painter(ctx)
  const hero = g.position
  if (!paths.walkable(hero.x, hero.y)) Object.assign(hero, { x: 0, y: 0 })
  const partner = { x: hero.x - 32, y: hero.y + 7 }
  const keys = new Set<string>()
  let facing: 'down' | 'up' | 'right' | 'left' = 'down',
    step = 0,
    walking = false
  let near: Target | undefined,
    hover: Target | undefined,
    route: Point[] = [],
    dest: Target | undefined
  let cam = { x: 0, y: 0 },
    previous = '',
    mouse: Point | undefined,
    last = 0,
    clock = 0
  const rand = rng(32842)
  const sparks = Array.from({ length: 245 }, () => ({
    x: rand(halfW * 2) - halfW,
    y: rand(halfH * 2) - halfH,
    d: rand(10),
  }))
  function camera() {
    const x = Math.min(halfW - canvas.width, Math.max(-halfW, hero.x - canvas.width / 2))
    const y = Math.min(halfH - canvas.height, Math.max(-halfH, hero.y - canvas.height / 2 - 13))
    return { x: Math.floor(x), y: Math.floor(y) }
  }
  function resize() {
    const w = canvas.offsetWidth,
      h = canvas.offsetHeight
    const scale = Math.max(w / 810, h / 590, Math.min(Math.max(w / 575, h / 394, 1.55), w / 270, h / 253))
    canvas.width = Math.floor(w / scale)
    canvas.height = Math.floor(h / scale)
    ctx.imageSmoothingEnabled = false
    cam = camera()
  }
  resize()
  window.addEventListener('resize', () => {
    resize()
    draw()
  })
  const targetAt = (p: Point) =>
    targets.find((t) =>
      t.id === 'home'
        ? Math.abs(p.x - t.x) < 55 && p.y > t.y - 96 && p.y < t.y + 7
        : t.id === 'beans'
          ? Math.abs(p.x - t.x) <= 31 && p.y > t.y - 36 && p.y < t.y + 5
          : t.id === 'airship'
            ? Math.abs(p.x - t.x) <= 36 && p.y > t.y - 68 && p.y < t.y + 4
            : Math.abs(p.x - t.x) < 21 && p.y > t.y - 41 && p.y < t.y + 5,
    )
  const toWorld = (e: PointerEvent) => ({
    x: cam.x + ((e.clientX - canvas.offsetLeft) * canvas.width) / canvas.clientWidth,
    y: cam.y + ((e.clientY - canvas.offsetTop) * canvas.height) / canvas.clientHeight,
  })
  const distanceTo = (t: Target) =>
    t.id === 'home' ? Math.hypot(Math.max(0, Math.abs(t.x - hero.x) - 46), t.y - hero.y) : distance(t, hero)
  const closest = () =>
    targets.filter((t) => distanceTo(t) < 35).sort((a, b) => distanceTo(a) - distanceTo(b))[0]
  const stop = () => {
    keys.clear()
    route = []
    dest = undefined
    mouse = hover = undefined
    canvas.style.cursor = 'crosshair'
  }
  function walkTo(p: Point, t?: Target) {
    stop()
    const target = t?.id === 'home' ? { x: t.x - 16, y: t.y + 6 } : p
    route = paths.route(hero, target)
    dest = t
    if (t && distanceTo(t) < 34) {
      stop()
      events.interact(t)
    }
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    mouse = toWorld(e)
    hover = targetAt(mouse)
    canvas.style.cursor = hover || distance(mouse, partner) < 21 ? 'pointer' : 'crosshair'
  })
  canvas.addEventListener('pointerleave', () => {
    mouse = hover = undefined
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (events.paused() || e.button !== 0) return
    const p = toWorld(e),
      t = targetAt(p)
    if (!t && distance(p, { x: partner.x, y: partner.y - 13 }) < 18) {
      stop()
      events.pet()
      return
    }
    walkTo(p, t)
  })
  function keyboard(key: string, isDown: boolean) {
    if (isDown) {
      route = []
      dest = undefined
      keys.add(key)
    } else keys.delete(key)
  }
  function interact() {
    const t = closest()
    if (t) {
      stop()
      events.interact(t)
    } else events.message('Walk up to a creature, bean bed, flag, sign, airship or cottage.')
  }
  function update(dt: number) {
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let dx = held('d', 'arrowright') - held('a', 'arrowleft'),
      dy = held('s', 'arrowdown') - held('w', 'arrowup')
    const speed = dt * 104
    if (route.length) {
      const next = route[0]
      dx = next.x - hero.x
      dy = next.y - hero.y
      if (Math.hypot(dx, dy) <= speed + 0.02) route.shift()
    }
    const length = Math.hypot(dx, dy)
    const wasWalking = walking
    walking = length > 0.01
    if (walking) {
      if (Math.abs(dx) > Math.abs(dy)) facing = dx > 0 ? 'right' : 'left'
      else facing = dy > 0 ? 'down' : 'up'
      const m = keys.size ? speed / length : Math.min(1, speed / length)
      step += dt * 9
      if (paths.walkable(hero.x + dx * m, hero.y)) hero.x += dx * m
      if (paths.walkable(hero.x, hero.y + dy * m)) hero.y += dy * m
    } else if (wasWalking) events.moved()
    const gap = distance(hero, partner)
    if (gap > 32) {
      const follow = (gap - 32) / gap
      partner.x += (hero.x - partner.x) * follow
      partner.y += (hero.y - partner.y) * follow
    }
    if (dest && (distanceTo(dest) < 29 || !route.length)) {
      const t = dest
      stop()
      if (distanceTo(t) < 36) {
        events.moved()
        events.interact(t)
      } else events.message('Try approaching from the path.')
    }
    const now = region(hero)
    if (previous !== now) {
      events.changeLocation(now)
      previous = now
    }
    const close = closest()
    if (close !== near) {
      near = close
      events.proximity(close)
    }
    if (walking) {
      hover = mouse = undefined
      canvas.style.cursor = 'crosshair'
    }
    cam = camera()
  }
  const visible = (p: Point) =>
    p.x > cam.x - 75 &&
    p.x < cam.x + canvas.width + 75 &&
    p.y > cam.y - 7 &&
    p.y < cam.y + canvas.height + 110
  const bubble = sheet(16, 19)
  {
    const { box } = painter(bubble)
    for (const [c, o] of [
      ['#29223d', 0],
      ['#fff7da', 1],
    ] as const) {
      box(2 + o, o, 12 - o * 2, 15 - o * 2, c)
      box(o, 2 + o, 16 - o * 2, 11 - o * 2, c)
      for (let j = 0; j < 4; j++) box(5 + j, 14 + j - o, 7 - j * 2, 1, c)
    }
    box(7, 3, 3, 6, '#e84936')
    box(7, 10, 3, 2, '#cd382c')
  }
  function draw() {
    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    ctx.drawImage(ground, -halfW, -halfH)
    for (let y = cam.y - 10; y < cam.y + canvas.height + 10; y++) {
      if (bridges.some((b) => Math.abs(b - y) < 28)) continue
      if (y % 7 === 0) {
        const x = river(y) + Math.sin(273 * y + clock * 0.71) * 24
        box(x, y, 2 + 2 * Math.sin(clock * 2 + y), 1, '#cefcff99')
        if (Math.sin(y * 17 + clock * 4) > 0.92) {
          box(x - 2, y, 5, 1, '#ffffff')
          box(x, y - 2, 1, 5, '#ffffff')
        }
      }
    }
    if (route.length) {
      for (let i = 0; i < route.length; i += 4) {
        const p = route[i]
        box(p.x - 1, p.y, 3, 2, '#fffddaaf')
      }
      const p = route[route.length - 1]
      oval(p.x, p.y, 5, 3, '#fcffdb')
      oval(p.x, p.y, 3, 2, '#d59842')
    }
    const mobs: Sprite[] = sprites
      .filter(visible)
      .map((s) =>
        hero.y < s.y && s.y - hero.y < s.art.height - 3 && Math.abs(hero.x - s.x) < s.art.width * 0.4
          ? { ...s, alpha: 0.6 }
          : s,
      )
    const marks: Array<() => void> = []
    const available = wild.filter((w) => canEncounter(g, w.id))
    const animated = (x: number, y: number, s: number, id: Id, isPet = false) => {
      const phase = Math.sin(clock * 3 + x * 0.1),
        flying = id === 'volt' || id === 'luna'
      const hop = flying
        ? 4 + phase * 2
        : Math.max(0, Math.sin(clock * 3.4 + (isPet ? 0 : x))) * (isPet && walking ? 3 : 1.5)
      const art = creature(id, isPet && evolved(active(g)))
      oval(x, y, 12, 4, '#17384d57')
      oval(x, y - 1, 9, 3, '#21394445')
      mobs.push({ x, y: y - hop, art, scale: s, flip: x < hero.x, priority: y })
      return y - hop - s * art.height
    }
    if (visible(beans)) {
      const { x, y } = beans
      oval(x, y - 1, 31, 5, '#18423962')
      mobs.push({
        x,
        y,
        art: beanSprite(g.beds ?? starterBeds),
        scale: 0.69,
        alpha: hero.y < y && y - hero.y < 23 && Math.abs(hero.x - x) < 30 ? 0.65 : 1,
      })
    }
    if (visible(mooring)) {
      const { x, y } = mooring
      oval(x, y - 1, 25, 5, '#16395958')
      const height = 7 + 2 * Math.sin(clock * 2)
      line(x - 11, y - height - 6, x - 16, y, '#763e36')
      line(x + 10, y - height - 6, x + 16, y, '#763e36')
      for (const a of [-16, 16]) {
        box(x + a - 2, y - 5, 5, 6, '#482c3a')
        box(x + a - 1, y - 5, 3, 5, '#b75f3c')
        box(x + a - 2, y - 6, 5, 2, '#f4c069')
      }
      mobs.push({ x, y: y - height, art: skyship(clock * 10), scale: 1, priority: y })
    }
    for (const site of sites) {
      if (!visible(site)) continue
      const state = projectState(g, site.project)
      mobs.push({ x: site.x, y: site.y, art: flag(state), scale: 1 })
      if (!hover && state === 'ready' && distance(hero, site) < 125)
        marks.push(() => label(site.x, site.y - 40, site.project.title))
    }
    for (const p of available) {
      if (!visible(p)) continue
      const { x, y, id } = p
      const top = animated(x, y, id === 'luna' ? 1 : 0.78, id)
      if (!hover && !g.wins && id === 'ember' && x === -103 && distance(p, hero) < 159)
        marks.push(() =>
          stamp(ctx, { x, y: top - 3 + Math.round(Math.sin(clock * 3)), art: bubble.canvas, scale: 1 }),
        )
    }
    if (!canEncounter(g, 'luna')) {
      const p = wild.find((w) => w.id === 'luna')!
      if (visible(p)) {
        oval(p.x, p.y, 14, 5, '#78629c99')
        marks.push(() => label(p.x, p.y - 25, 'Sealed · ' + g.team.length + '/3'))
      }
    }
    animated(partner.x, partner.y, 0.77, g.lead, true)
    oval(hero.x, hero.y, 12, 4, '#24274062')
    mobs.push({ ...hero, art: explorer(facing, walking ? [1, 0, 2, 0][Math.floor(step) % 4] : 0), scale: 1 })
    mobs.sort((a, b) => (a.priority ?? a.y) - (b.priority ?? b.y))
    for (const m of mobs) stamp(ctx, m)
    function label(x: number, y: number, text: string) {
      ctx.font = '14px "Jersey 10", monospace'
      const w = Math.ceil(ctx.measureText(text).width) + 14
      box(x - w / 2, y - 12, w, 17, '#202b43')
      box(x - w / 2 + 1, y - 11, w - 2, 15, '#344261')
      ctx.fillStyle = '#fffae1'
      ctx.textAlign = 'center'
      ctx.fillText(text, x, y + 1)
    }
    if (hover) {
      const familiar = g.team.some((m) => m.id === hover?.id)
      const labelText = familiar ? 'Practice · ' + targetName(hover) : targetName(hover)
      label(
        hover.x,
        hover.y - (hover.id === 'airship' ? 66 : hover.id === 'home' ? 92 : hover.id === 'sign' ? 31 : 43),
        labelText,
      )
    }
    for (const mark of marks) mark()
    for (const { x, y, d } of sparks) {
      if (!visible({ x, y }) || water(x, y)) continue
      const t = clock + d * 12,
        shine = Math.sin(t * 1.2)
      if (shine > 0.6) {
        const u = x + Math.sin(t) * 5,
          v = y + Math.cos(t * 0.53) * 7
        box(u, v, 2, 2, '#fffaaeaa')
        if (shine > 0.96) {
          box(u - 1, v, 4, 1, '#ffffdf')
          box(u, v - 2, 1, 5, '#fffad5')
        }
      }
    }
    for (const [x, y, c] of [
      [-53, 61, '#f6864f'],
      [101, 28, '#f9e594'],
      [-197, -33, '#fff4bb'],
      [53, -97, '#fc87cc'],
      [-288, 127, '#fcd57b'],
      [372, 169, '#ffa57c'],
    ] as const) {
      if (!visible({ x, y })) continue
      const u = x + Math.cos(clock * 0.87 + x) * 13,
        v = y + Math.sin(clock * 1.44 + x) * 6
      const w = 2 + Math.sin(clock * 13)
      line(u, v, u + 1, v + 2, '#512c48')
      box(u - w, v - 1, w, 3, c)
      box(u + 1, v - 1, w, 3, c)
      box(u - w, v - 1, w, 1, '#fff8e1')
    }
    ctx.restore()
  }
  function frame(ms: number) {
    const dt = Math.min(0.035, (ms - last) / 1000)
    last = ms
    if (!events.paused()) {
      if (!events.reduced()) clock += dt
      update(dt)
      draw()
    }
    requestAnimationFrame(frame)
  }
  const overview = sheet(halfW * 2, halfH * 2)
  overview.drawImage(ground, 0, 0)
  overview.translate(halfW, halfH)
  sprites.forEach((s) => stamp(overview, s))
  draw()
  requestAnimationFrame(frame)
  window.addEventListener('blur', stop)
  return { stop, keyboard, walkTo, interact, overview: overview.canvas, paths, draw }
}
