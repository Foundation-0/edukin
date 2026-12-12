import './flow.css'
import type { ScienceRoute } from './route-science'
import type { Trail } from './trail'
import { crossesGate, distance, sweep, touches, type Point } from './flow-model'

type Options = {
  turn: number
  theme: number
  reduced: boolean
  route: ScienceRoute | null
  finish: (result: Trail) => void
  sound: (id: 'tap' | 'learn' | 'hit') => void
  canCatch: boolean
  catch: () => void
}

const burst = `<g class="flow-burst">${Array.from(
  { length: 8 },
  (_, i) =>
    `<path transform="rotate(${i * 45})" d="M0 -15v-6" stroke="#fff8bd" stroke-width="3" stroke-linecap="round"/>`,
).join('')}</g>`
const tau = Math.PI * 2
const star = `<path d="M0 -14 4 -5 14 -4 7 3 9 13 0 8 -9 13 -7 3 -14 -4 -4 -5Z" fill="#ffbe26" stroke="#673740" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M0 -11 3 -3 11 -2 0 1 -11 -2 -3 -3Z" fill="#fffdd7"/>
  <path d="M-6 6 0 1 6 6 0 5Z" fill="#ff8934"/>`
const cloud = `<path d="M-10 9a7 7 0 0 1 -3 -13q2 -9 10 -7 8 -9 14 2 7 0 5 7 7 9 -4 12Z" fill="#753494" stroke="#331b5a" stroke-width="3"/>
  <path d="M-12 -4q2 -7 10 -5 7 -8 12 2" fill="none" stroke="#ef9bec" stroke-width="3"/>
  <path d="m-9 -2 6 3m6 0 6 -3" stroke="#fff6cd" stroke-width="3"/>`
const xy = (p: Point) => `${p.x},${p.y}`
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi))

export function installFlow(field: HTMLElement, options: Options): void {
  const ally = field.querySelector<HTMLElement>('.battle-partner, .sk-self')!
  const enemy = field.querySelector<HTMLElement>('.battle-wild, .sk-enemy')!
  const loop = options.canCatch
  const route = loop ? null : options.route
  const board = document.createElement('div')
  board.className = 'flow-board' + (options.reduced ? ' flow-still' : '')
  board.tabIndex = 0
  board.setAttribute('role', 'application')
  board.setAttribute(
    'aria-label',
    loop
      ? 'Draw a circle around the other creature or press Enter to invite it.'
      : route
        ? `Drag or steer with arrows. ${route.goal}. Take the upper path for ${route.paths[0].label} or lower path for ${route.paths[1].label}, then reach the ring. Backspace resets.`
        : 'Drag the blue light or steer with arrow keys. Collect stars, dodge purple clouds and reach the other creature. Backspace resets the trail.',
  )
  board.innerHTML = `<svg aria-hidden="true">
    <g class="flow-route">
      <polyline class="flow-shadow"/><polyline class="flow-guide"/>
      ${route ? '<g class="flow-alternate"><polyline class="flow-shadow"/><polyline class="flow-guide"/></g>' : ''}
      ${[0, 1, 2].map(() => `<g class="flow-star">${star}${burst}</g>`).join('')}
      ${[0, 1].map(() => `<g class="flow-cloud">${cloud}</g>`).join('')}
    </g>
    <g class="flow-end">
      <circle class="flow-shadow"/><circle class="flow-guide"/>
      <circle class="flow-progress" pathLength="100" stroke-dasharray="0 100"/>
    </g>
    <polyline class="flow-trail"/><polyline class="flow-glint"/>
    <g class="flow-orb">
      <circle r="15" fill="#1378ae" stroke="#142f55" stroke-width="3"/>
      <circle r="12" fill="#36e5ff" stroke="white" stroke-width="2"/>
      <path d="M-5 -7 5 0 -5 7" stroke="#103c60" stroke-width="4" fill="none" stroke-linejoin="round"/>
    </g>
  </svg><div class="flow-hint" role="status"></div>`
  field.append(board)
  const find = <T extends Element>(s: string) => board.querySelector<T>(s)!
  const hint = find<HTMLElement>('.flow-hint')
  const orb = find<SVGGElement>('.flow-orb')
  const goal = find<SVGGElement>('.flow-end')
  const arc = find<SVGCircleElement>('.flow-progress')
  const trail = find<SVGPolylineElement>('.flow-trail')
  const glint = find<SVGPolylineElement>('.flow-glint')
  const sparks = [...board.querySelectorAll<SVGGElement>('.flow-star')]
  const clouds = [...board.querySelectorAll<SVGGElement>('.flow-cloud')]
  const gates =
    route?.paths.map(({ label }) => {
      const gate = document.createElement('div')
      gate.className = 'flow-gate'
      gate.textContent = label
      board.append(gate)
      return gate
    }) ?? []
  if (route) sparks[1].remove()
  let fork: Point[] = []
  let choice: number | null = null
  const collected = new Set<number>()
  const arrows = new Set<string>()
  const seed = options.turn + 3 * options.theme
  let w = 0,
    h = 0,
    top = 0,
    bottom = 0,
    size = 1,
    radius = 0
  let start: Point, end: Point, player: Point
  let motes: Point[] = [],
    hazards: (Point & { scale: number })[] = [],
    path: Point[] = []
  let pointer: number | null = null
  let angle = 0,
    time = 0,
    last = 0,
    hit = false,
    ended = false
  const active = () => !ended && board.isConnected && !field.closest('[inert],[hidden]')
  const place = (node: SVGGElement, p: Point, scale = 1) =>
    node.setAttribute('transform', `translate(${xy(p)}) scale(${scale})`)
  function paint() {
    place(orb, player, size)
    const points = path.map(xy).join(' ')
    trail.setAttribute('points', points)
    glint.setAttribute('points', points)
  }
  function reset() {
    arrows.clear()
    pointer = null
    angle = 0
    hit = false
    path = []
    player = start
    collected.clear()
    choice = null
    gates.forEach((g) => (g.className = 'flow-gate'))
    sparks.forEach((s) => s.classList.remove('gathered'))
    arc.setAttribute('stroke-dasharray', '0 100')
    board.classList.remove('flow-hit', 'flow-moving')
    resetHint()
    paint()
  }
  function resetHint() {
    hint.textContent = loop
      ? 'Trace the gold ring or press Enter'
      : route
        ? 'Drag blue · ' + route.goal + ' (+4)'
        : w >= 650
          ? 'Drag the blue light or use arrows · Gather stars · Dodge purple clouds'
          : 'Drag blue to ring · Gather stars · Dodge clouds'
  }
  function layout() {
    const rect = field.getBoundingClientRect()
    w = field.clientWidth
    h = field.clientHeight
    resetHint()
    const center = (sprite: HTMLElement) => {
      const r = sprite.getBoundingClientRect()
      return { x: r.left + r.width / 2 - rect.left, y: r.top + r.height / 2 - rect.top }
    }
    const a = center(ally)
    end = center(enemy)
    size = clamp(Math.min(w / 470, h / 350), 0.72, 1.32)
    const stats = field.querySelectorAll<HTMLElement>('.battle-stat,.battle-label,.sk-stat')
    const hp = Math.max(0, ...[...stats].map((el) => el.getBoundingClientRect().bottom - rect.top))
    top = hp + 20 * size
    bottom = h - hint.offsetHeight - 26 * size
    const span = Math.max(24, bottom - top)
    end.y = clamp(end.y, top, bottom)
    radius = loop
      ? Math.max(25, Math.min(w * 0.21, span * 0.54, enemy.clientWidth * 0.67))
      : Math.min(w * 0.084, h * 0.13, 68)
    if (loop) end.y = clamp(end.y, hp + radius + 4, h - hint.offsetHeight - radius - 8)
    else end.y = clamp(end.y, hp + radius + 3, bottom)
    place(goal, end)
    goal.querySelectorAll('circle').forEach((c) => c.setAttribute('r', String(radius)))
    start = loop
      ? { x: end.x, y: end.y - radius }
      : { x: a.x + w * 0.054, y: clamp(a.y + h * 0.09, top, bottom) }
    if (loop) {
      board.querySelector('.flow-route')?.remove()
      board.classList.add('flow-loop')
    } else {
      const curves = [
        [0.38, 0.11, 0.52],
        [0.7, 0.29, 0.1],
        [0.16, 0.59, 0.27],
        [0.54, 0.18, 0.7],
        [0.2, 0.52, 0.78],
      ]
      motes = curves[Math.abs(seed) % curves.length].map((fraction, i) => ({
        x: w * (0.398 + i * 0.101),
        y: top + fraction * span,
      }))
      if (route) {
        fork = [0.16, 0.84].map((t) => ({ x: w * 0.5, y: top + t * span }))
        gates.forEach((gate, i) => {
          gate.style.top = fork[i].y + 'px'
          gate.style.left = fork[i].x + 'px'
        })
        motes = [{ x: w * 0.385, y: top + span * 0.49 }, fork[0], { x: w * 0.615, y: top + span * 0.49 }]
        for (const node of board.querySelectorAll('.flow-alternate polyline'))
          node.setAttribute('points', [motes[0], fork[1], motes[2]].map(xy).join(' '))
      }
      motes.forEach((p, i) => place(sparks[i], p, size))
      const last = motes[2]
      const ratio = radius / distance(end, last)
      const edge = { x: end.x + (last.x - end.x) * ratio, y: end.y + (last.y - end.y) * ratio }
      for (const node of board.querySelectorAll('.flow-route > polyline'))
        node.setAttribute('points', [start, ...motes, edge].map(xy).join(' '))
      weather()
    }
    reset()
  }
  function weather() {
    hazards = clouds.map((node, i) => {
      const y = (1 + Math.sin(time * (1.8 + i * 0.43) + seed + i * 2)) / 2
      const p = { x: w * (0.4485 + i * 0.101), y: top + (bottom - top) * (0.03 + 0.94 * y) }
      // Let a cloud recede behind a star on narrow screens, leaving a safe pocket.
      const scale = clamp((Math.min(...motes.map((m) => distance(m, p))) / size - 18) / 20, 0, 1)
      const visible = route
        ? Math.min(scale, clamp((Math.min(...fork.map((m) => Math.abs(m.y - p.y))) - 17) / 20, 0, 1))
        : scale
      place(node, p, size * visible)
      return { ...p, scale: visible }
    })
  }
  function move(p: Point) {
    if (!active() || distance(player, p) < 0.4) return
    board.classList.add('flow-moving')
    const prev = player
    player = p
    if (loop) {
      const delta = sweep(prev, p, end, radius)
      if (delta == null) {
        angle = 0
        path = []
      } else angle += delta
      const progress = Math.min(100, Math.round((Math.abs(angle) * 100) / (tau * 0.91)))
      const direction = Math.atan2(p.y - end.y, p.x - end.x) - Math.max(0, angle)
      arc.setAttribute('transform', `rotate(${(direction * 360) / tau})`)
      arc.setAttribute('stroke-dasharray', `${(Math.abs(angle) * 100) / tau} 100`)
      hint.textContent = progress ? `Keep circling · ${progress}%` : 'Follow the gold ring'
      if (progress === 100) {
        ended = true
        options.catch()
        return
      }
    } else {
      if (route && choice === null) {
        // The first gate crossed locks the fork until release. A stroke
        // through both cannot claim both results.
        const crossed = fork
          .map((m, i) => ({ m, i }))
          .sort((a, b) => distance(prev, a.m) - distance(prev, b.m))
          .find(({ m, i }) => crossesGate(prev, p, m, gates[i].offsetWidth, gates[i].offsetHeight))
        if (crossed) {
          choice = crossed.i
          collected.add(1)
          const success = route.paths[choice].bonus
          gates[choice].classList.add(success ? 'energized' : 'spent')
          gates[1 - choice].classList.add('bypassed')
          options.sound(success ? 'learn' : 'tap')
        }
      }
      motes.forEach((m, i) => {
        if (route && i === 1) return
        if (collected.has(i) || !touches(prev, p, m, Math.max(19, 20 * size))) return
        collected.add(i)
        sparks[i].classList.add('gathered')
        options.sound('learn')
      })
      if (
        !hit &&
        hazards.some((cloud) => cloud.scale > 0.35 && touches(prev, p, cloud, size * 15 * cloud.scale))
      ) {
        hit = true
        board.classList.add('flow-hit')
        options.sound('hit')
      }
      const event = route && choice !== null ? route.paths[choice] : null
      const feedback = route
        ? (event ? (event.bonus ? '+4 · ' : '') + event.feedback : route.goal) + (hit ? ' · Cloud!' : '')
        : `${'★'.repeat(collected.size)}${'☆'.repeat(3 - collected.size)} · ${hit ? 'Cloud hit! Keep going' : 'Reach the ring'}`
      if (feedback !== hint.textContent) hint.textContent = feedback
      if (touches(prev, p, end, radius)) {
        ended = true
        options.finish({ stars: collected.size, dodged: !hit, insight: event?.bonus })
        return
      }
    }
    path.push(p)
    if (path.length > 24) path.shift()
    paint()
  }
  function local(event: PointerEvent) {
    const r = board.getBoundingClientRect()
    return { x: clamp(event.clientX - r.left, 0, w), y: clamp(event.clientY - r.top, 0, h) }
  }
  board.onpointerdown = (e) => {
    if (!active() || e.button !== 0 || !e.isPrimary || pointer !== null) return
    if (!w) layout()
    const p = local(e)
    if (
      loop
        ? Math.abs(distance(p, end) - radius) > Math.max(24, radius * 0.64)
        : distance(p, start) > Math.max(39, ally.clientWidth * 0.68) && distance(p, player) > 36
    ) {
      hint.textContent = loop ? 'Start on the gold ring' : 'Start at the blue light or your partner'
      return
    }
    board.focus({ preventScroll: true })
    board.setPointerCapture(e.pointerId)
    arrows.clear()
    pointer = e.pointerId
    if (loop) player = p
    path = [player]
    options.sound('tap')
    if (!loop && distance(p, player) < 35) move(p)
    paint()
  }
  board.onpointermove = (e) => {
    if (pointer === e.pointerId) move(local(e))
  }
  board.onpointerup = (e) => {
    if (pointer !== e.pointerId || !active()) return
    move(local(e))
    if (ended) return
    reset()
    hint.textContent = loop ? 'Almost! Trace one full circle' : 'Try again · Drag all the way to the ring'
  }
  board.onlostpointercapture = board.onpointercancel = () => {
    if (pointer !== null && !ended) reset()
  }
  function steer(amount: number) {
    const x = Number(arrows.has('ArrowRight')) - Number(arrows.has('ArrowLeft'))
    const y = Number(arrows.has('ArrowDown')) - Number(arrows.has('ArrowUp'))
    const mag = Math.hypot(x, y)
    if (mag > 0)
      move({
        x: clamp(player.x + (x * amount) / mag, 0, w),
        y: clamp(player.y + (y * amount) / mag, top, bottom),
      })
  }
  const arena = field.parentElement ?? field
  const controls = new AbortController()
  const signal = controls.signal
  arena.addEventListener(
    'keydown',
    (e) => {
      if (!active() || e.ctrlKey || e.altKey || e.metaKey || pointer !== null) return
      if (!w) layout()
      if (loop && e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault()
        if (!e.repeat) {
          ended = true
          options.catch()
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        reset()
      } else if (!loop && e.key.startsWith('Arrow')) {
        e.preventDefault()
        if (!e.repeat) {
          arrows.add(e.key)
          steer(9 * size)
        }
      }
    },
    { signal },
  )
  arena.addEventListener('keyup', (e) => arrows.delete(e.key), { signal })
  arena.addEventListener('focusout', () => arrows.clear(), { signal })

  function frame(now: number) {
    if (!board.isConnected || ended) return controls.abort()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (active() && !document.hidden) {
      if (!w || w !== field.clientWidth || h !== field.clientHeight) layout()
      if (!loop && !options.reduced) {
        time += dt
        weather()
      }
      if (arrows.size) {
        if (document.hasFocus()) steer(dt * Math.max(145, w * 0.39) * (options.reduced ? 0.72 : 1))
        else arrows.clear()
      }
    } else if (pointer !== null || arrows.size) reset()
    if (ended) controls.abort()
    else requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
