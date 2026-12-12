import { painter, rng, sheet } from '../art/pixel'
import { animateIsland, cloudBank, farSpires, skyIsland, skyship } from '../art/sky-world'

import type { Works } from './state'

type Point = { x: number; y: number }
type Events = {
  land: (i: number) => void
  near: (i: number | null) => void
  paused: () => boolean
  reduced: () => boolean
  progress: () => number[]
  wind?: () => number
  repairs?: () => Works | null
  telemetry?: (sample: { air: number; wind: number; ground: number }) => void
  inspected: (i: number | null) => void
}

const islands = [
  { name: 'Windmill Reach', x: -157, y: -75 },
  { name: 'Bellwater', x: -119, y: 94 },
  { name: 'Lantern Peak', x: 152, y: 90 },
  { name: 'Stormcrown', x: 127, y: -81 },
]
const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(x, h))
const dock = ({ x, y }: Point) => ({ x: x - Math.sign(x) * 93, y: y - 42 })

// Resolve the wind triangle in m/s. The pilot cancels the crosswind, using
// the remaining airspeed along the requested track. Zero input holds station.
export function courseVelocity(dx: number, dy: number, airspeed: number, wind: number): Point {
  const length = Math.hypot(dx, dy)
  if (!length) return { x: 0, y: 0 }
  const x = dx / length,
    y = dy / length
  const speed = Math.sqrt(airspeed ** 2 - (wind * y) ** 2) + wind * x
  return { x: x * speed, y: y * speed }
}

const pxPerMetre = 10
const wrap = (v: number, size: number) => ((v % size) + size) % size

export function flight(canvas: HTMLCanvasElement, events: Events, start?: number) {
  const screen = canvas.getContext('2d')!
  const ctx = sheet(1, 1)
  const { box, oval, shape, line } = painter(ctx)
  const art = islands.map((_, i) => skyIsland(i, false))
  const restored = skyIsland(3, true)
  const clouds = cloudBank(85, true),
    mist = cloudBank(721, false),
    spires = farSpires()
  const keys = new Set<string>()
  const ship = start != null && islands[start] ? dock(islands[start]) : { x: 0, y: 0 }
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
  let vx = 0,
    vy = 0,
    wind = 4,
    windDistance = 0
  let focus: number | null = null
  let lastWind = NaN,
    lastGround = NaN
  function report(ground: number) {
    if (ground === lastGround && wind === lastWind) return
    lastGround = ground
    lastWind = wind
    events.telemetry?.({ air: ground - wind, wind, ground })
  }

  function watch(i: number) {
    stop()
    const next = islands[i] ? i : null
    if (next !== focus) {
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
    if (focus !== null) scale = clamp(Math.min(w / 200, (h * 0.74 - 80) / 168), 1, 5)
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
    cameraX = ship.x + shift
    cameraY = ship.y
    if (focus !== null) {
      cameraX = islands[focus].x
      cameraY = islands[focus].y - 14
    }
    originX = Math.round(ctx.canvas.width / 2 - cameraX)
    originY = Math.round((focus === null ? h / 2 - 8 : h * 0.37 + 40) / scale - cameraY)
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
  function stop() {
    keys.clear()
    target = null
    vx = vy = 0
    hover = null
    events.inspected(null)
    canvas.style.cursor = 'crosshair'
  }
  function land(i: number) {
    stop()
    events.land(i)
  }
  function flyTo(i: number) {
    if (focus !== null || !islands[i]) return
    stop()
    if (near === i) return land(i)
    target = { ...dock(islands[i]), island: i }
    events.inspected(i)
  }
  function interact() {
    if (focus === null && near != null && !events.paused()) land(near)
  }

  function move(dt: number) {
    const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let dx = axis('arrowright', 'd') - axis('arrowleft', 'a')
    let dy = axis('arrowdown', 's') - axis('arrowup', 'w')
    if (target) {
      dx = target.x - ship.x
      dy = target.y - ship.y
    }
    const dist = Math.hypot(dx, dy)
    const velocity = courseVelocity(dx, dy, target ? 20 : 15, wind)
    const step = pxPerMetre * dt
    if (target && dist <= Math.hypot(velocity.x, velocity.y) * step) {
      const { x, y, island } = target
      ship.x = x
      ship.y = y
      updateNear()
      if (island != null) land(island)
      else stop()
    } else if (step > 0) {
      const x = clamp(ship.x + velocity.x * step, -355, 355)
      const y = clamp(ship.y + velocity.y * step, -230, 230)
      vx = x === ship.x ? 0 : velocity.x
      vy = y === ship.y ? 0 : velocity.y
      ship.x = x
      ship.y = y
      updateNear()
    }
  }

  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / scale - originX,
      y = (e.clientY - rect.top) / scale - originY
    const island = islands.findIndex(
      (p) =>
        Math.hypot((p.x - x) / 81, (p.y - 6 - y) / 68) < 1 ||
        (Math.abs(p.x - x) < 60 && y > p.y - 90 && y < p.y - 42) ||
        (Math.abs(p.x - x) < 61 && Math.abs(p.y + 54 - y) < 15),
    )
    return { x, y, island }
  }
  function pointer(e: PointerEvent) {
    if (focus !== null || events.paused() || e.button !== 0) return
    const { x, y, island } = hit(e)
    if (island >= 0) return flyTo(island)
    stop()
    target = { x: clamp(x, -355, 355), y: clamp(y, -230, 230) }
  }
  function inspect(e: PointerEvent) {
    if (focus !== null || events.paused() || target || e.pointerType === 'touch') return
    const i = e.type === 'pointerleave' ? -1 : hit(e).island
    const next = i < 0 ? null : i
    if (hover !== next) {
      hover = next
      events.inspected(hover)
      canvas.style.cursor = hover == null ? 'crosshair' : 'pointer'
    }
  }
  function key(e: KeyboardEvent) {
    const k = e.key.toLowerCase()
    if (!['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(k)) return
    if (e.type === 'keyup') {
      keys.delete(k)
      return
    }
    if (focus !== null || events.paused() || e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    if (target || hover != null) stop()
    keys.add(k)
  }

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
    const sx = W * 0.39 - cameraX * 0.09,
      sy = H * 0.24 - cameraY * 0.06
    for (let i = 5; i >= 0; i--) oval(sx, sy, 23 + i * 8, 23 + i * 8, i ? '#fffbc21a' : '#ffffd2')
    ctx.drawImage(rays.canvas, Math.round(sx - rays.canvas.width + 100), 0)
    const rand = rng(6526)
    for (let i = 0; i < 32; i++) {
      const x = wrap(rand(1600) + windDistance * 0.075 - cameraX * 0.18, 1600) - 100,
        y = rand(H * 0.69) - cameraY * 0.09
      const r = rand(40) + 8
      oval(x, y, r, 1 + r * 0.08, '#e6ffff5e')
      oval(x - r * 0.12, y - r * 0.09, r * 0.42, r * 0.17, '#e6ffff5e')
      box(x + r * 0.3, y + 5, r, 1, '#eeffffaa')
    }
    function layer(image: HTMLCanvasElement, x: number, y: number) {
      for (let u = Math.round(x % image.width) - image.width; u < W; u += image.width)
        ctx.drawImage(image, u, Math.round(y))
    }
    layer(clouds, windDistance * 0.05 - cameraX * 0.15, H * 0.45 - cameraY * 0.09)
    ctx.globalAlpha = 0.48
    layer(spires, -cameraX * 0.33, H * 0.52 - 91 - cameraY * 0.18)
    ctx.globalAlpha = 1
    layer(mist, windDistance * 0.15 - cameraX * 0.45, H * 0.68 - 62 - cameraY * 0.26)
    layer(clouds, windDistance * 0.22 - cameraX * 0.59 - 134, H * 0.91 - 44 - cameraY * 0.18)
    for (let i = 0; i < 55; i++) {
      const x = wrap(rand(1300) + windDistance - cameraX, 1300) - 40,
        y = rand(H + 200) - 100 - cameraY * 0.6
      const length = rand(19) + 3
      if (!wind) continue
      box(x, y, -Math.sign(wind) * length, 1, '#ffffff88')
      box(x, y - 1, 2, 3, '#fffbe9')
      if (i % 4 === 0) box(x - Math.sign(wind) * 7, y + 2, -Math.sign(wind) * 10, 1, '#ffffff88')
    }
    for (let i = 0; i < 7; i++) {
      const x = (W * 0.66 + i * 16 - t * 9 - cameraX * 0.37 + W * 2) % W,
        y = H * 0.32 + Math.sin(i) * 13 - cameraY * 0.3
      const flap = Math.sin(t * 4 + i) * 2
      line(x - 4, y - flap, x, y + 1, '#4377a3')
      line(x + 4, y - flap, x, y + 1, '#4377a3')
    }
  }

  function label(i: number, done: boolean) {
    const p = islands[i],
      x = Math.round((p.x + originX) * scale),
      y = Math.round((p.y + 53 + originY) * scale)
    const active = i === near || i === hover || i === target?.island
    const size = Math.round(clamp(scale * 13, 20, 32))
    screen.font = size + 'px "Jersey 10", monospace'
    const half = Math.ceil(screen.measureText(p.name).width / 2) + 13
    const a = Math.round(size * 0.64)
    const edge = active ? '#ffe076' : done ? '#9efcaf' : '#ffefbd'
    screen.save()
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

  function paint() {
    const done = events.progress(),
      cleared = [0, 1, 2].every((i) => done.includes(i))
    const repairs = events.repairs?.() ?? {
      sails: done.includes(0) ? 4 : 0,
      turns: done.includes(0) ? 3 : 0,
      tanks: done.includes(1) ? [4, 4, 4] : [7, 4, 1],
      lights: done.includes(2) ? [true, true, false, true, true] : [true, false, false, true, false],
    }
    backdrop()
    ctx.save()
    ctx.translate(originX, originY)
    const rand = rng(7895)
    islands.forEach(({ x, y }, i) => {
      if (focus !== null && focus !== i) return
      ctx.save()
      ctx.translate(x, y + Math.round(Math.sin(t * 1.3 + i) * 2))
      ctx.drawImage(i === 3 && cleared ? restored : art[i], -100, -92)
      animateIsland(ctx, i, t, cleared, done.includes(i), repairs, wind, windDistance)
      for (let k = 0; k < 12; k++) {
        const u = rand(172) - 86,
          v = rand(92) - 61
        if (Math.sin(t * 3 + k * 5 + i) > 0.72) {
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
    if (target && target.island == null) {
      oval(target.x, target.y, 6, 3, '#fffeb3')
      oval(target.x, target.y, 4, 2, '#3a5270')
    }
    ctx.translate(Math.round(ship.x), Math.round(ship.y + Math.sin(t * 2.6) * 2))
    ctx.scale(facing, 1)
    if (Math.abs(vx) + Math.abs(vy) > 1)
      for (let j = 0; j < 6; j++)
        box(-24 - ((t * 45 + j * 7) % 30), 10 + Math.sin(j * 5) * 7, 4, 1, '#fff9da')
    if (focus === null) ctx.drawImage(skyship(t * 14), -36, -24)
    ctx.restore()
    screen.drawImage(ctx.canvas, 0, 0, ctx.canvas.width * scale, ctx.canvas.height * scale)
    if (focus === null) islands.forEach((_, i) => label(i, done.includes(i)))
  }

  function loop(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    frame = requestAnimationFrame(loop)
    if (!w || !h) return
    wind = clamp(events.wind?.() ?? 4, -12, 12)
    if (!events.reduced()) {
      t += dt
      windDistance += wind * dt * pxPerMetre
    }
    if (events.paused() || focus !== null) {
      if (keys.size) stop()
      vx = vy = 0
    } else move(dt)
    if (Math.abs(vx - wind) > 0.01) facing = Math.sign(vx - wind)
    report(vx)
    positionCamera()
    paint()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', key)
  window.addEventListener('blur', stop)
  canvas.addEventListener('pointerdown', pointer)
  canvas.addEventListener('pointermove', inspect)
  canvas.addEventListener('pointerleave', inspect)
  frame = requestAnimationFrame(loop)
  function destroy() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    window.removeEventListener('keydown', key)
    window.removeEventListener('keyup', key)
    window.removeEventListener('blur', stop)
    canvas.removeEventListener('pointerdown', pointer)
    canvas.removeEventListener('pointermove', inspect)
    canvas.removeEventListener('pointerleave', inspect)
    canvas.style.cursor = ''
  }
  return { flyTo, destroy, interact, stop, watch }
}
