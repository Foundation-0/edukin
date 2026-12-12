import { practiceRoute } from './route-science'
import { installFlow } from './flow'
import { chime } from './audio'
import type { Trail } from './trail'
import {
  active,
  catchChance,
  evolved,
  intent,
  maxHp,
  moves,
  nameOf,
  species,
  trailMove,
  type Battle,
  type Game,
  type Mon,
} from './game'
import { berryHealing, guard } from './fieldwork'
import { creature } from './art/creatures'
import { foliage } from './art/forest'
import { painter, rng } from './art/pixel'
import './battle.css'

// The field and sprites share anchors so feet stay on grass when the viewport rotates.
const anchors = [
  [0.26, 0.83],
  [0.74, 0.69],
]
function landscape(canvas: HTMLCanvasElement) {
  const h = 168
  const w = Math.max(112, Math.round((h * canvas.clientWidth) / canvas.clientHeight))
  if (!Number.isFinite(w) || (canvas.width === w && canvas.height === h)) return
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const { box, oval, shape, line } = painter(ctx)
  const rand = rng(6184)
  const pick = (n: number) => Math.floor(rand(n))

  // Sunlit clouds behind a pair of receding mountain ranges.
  const sky = ['#53b7f1', '#63c1f7', '#72ceff', '#82d6ff', '#91dfff', '#a2e6ff', '#bdedff', '#d6f5f7']
  sky.forEach((c, i) => box(0, i * 11, w, 12, c))
  function cloud(x: number, y: number, s: number) {
    for (const [dx, dy, size] of [
      [-24, 2, 6],
      [-16, -1, 8],
      [-5, -5, 12],
      [6, -1, 8],
      [15, 1, 6],
      [21, 3, 3],
    ]) {
      oval(x + dx * s, y + dy * s, size * s, size * s, '#d1f3ff')
      oval(x + (dx - 1) * s, y + (dy - 2) * s, size * s, (size - 1) * s, '#fffef1')
    }
    box(x - 31 * s, y + 4 * s, 60 * s, 2 * s, '#fffef1')
    box(x - 36 * s, y + 5 * s, 15 * s, 1, '#fffef1')
    box(x + 4 * s, y + 8 * s, 29 * s, 1, '#d1f3ff')
  }
  for (let x = 5; x < w + 25; x += 42 + pick(41)) cloud(x, 20 + pick(32), 0.5 + rand(0.66))
  cloud(w * 0.44, 32, 0.75)
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -18; x < w + 33; x += 28 + pick(24)) {
      const y = 40 + 17 * layer + pick(19)
      const light = layer ? '#75b9da' : '#96d3ec'
      const dark = layer ? '#609aca' : '#78b5df'
      shape(light, x - 54, 93, x - 20, y + 16, x - 16, y + 15, x - 1, y, x + 2, y, x + 50, 93)
      shape(
        dark,
        x,
        y + 1,
        x + 16,
        y + 14,
        x + 21,
        y + 15,
        x + 55,
        93,
        x - 8,
        93,
        x + 4,
        y + 20,
        x - 1,
        y + 18,
        x + 2,
        y + 10,
      )
      if (!layer) {
        shape(
          '#e3f5ff',
          x - 14,
          y + 13,
          x - 1,
          y,
          x + 2,
          y,
          x + 15,
          y + 12,
          x + 6,
          y + 8,
          x + 5,
          y + 10,
          x,
          y + 6,
          x - 5,
          y + 10,
          x - 5,
          y + 8,
        )
        line(x - 17, y + 16, x - 24, y + 22, '#c2e9ff')
      }
    }
  }
  for (const [layer, c] of ['#75c7c6', '#53afa9', '#409a83', '#488e57'].entries()) {
    for (let x = 0; x < w + 10; x += 3) {
      const y = 83 + layer * 5 + Math.sin(x * 0.054 + layer * 2) * 4
      oval(x, y, 6, 4 + pick(5), c)
      box(x - 3, y, 7, 15, c)
      if (layer === 2) shape(c, x - 4, y, x, y - 9 - pick(10), x + 4, y)
    }
  }
  box(0, 98, w, 70, '#88d44e')
  box(0, 98, w, 5, '#bcec62')
  oval(w * 0.55, 109, w * 0.51, 8, '#a3e357')
  oval(w * 0.52, 129, w * 0.52, 12, '#94dc4f')
  for (let i = 0; i < w * 0.56; i++) {
    const y = 99 + pick(63)
    box(pick(w), y, 3 + pick(12), 1, pick(2) ? '#b3eb61' : '#7bc94a')
  }
  for (const side of [0, w]) {
    const size = Math.min(88, w * 0.35)
    ctx.drawImage(
      foliage(side + 95, 1),
      Math.round(side - size * 0.5),
      Math.round(108 - size * 1.17),
      Math.round(size),
      Math.round(size * 1.17),
    )
    for (let i = 0; i < 3; i++) {
      ctx.drawImage(foliage(i + 12, i % 2, true), side + (side ? -1 : 1) * i * 10 - 16, 91 + i * 2, 32, 24)
    }
  }
  function tuft(x: number, y: number, flower: boolean) {
    box(x - 2, y, 6, 1, '#69b845')
    line(x, y, x - 2, y - 2, '#4da148')
    line(x + 1, y, x + 2, y - 3, '#5ba849')
    box(x - 1, y - 3, 1, 3, '#c4ed62')
    if (!flower) return
    const color = ['#ffed70', '#ff91a8', '#fffce4', '#fffde8'][pick(4)]
    box(x - 1, y - 5, 3, 3, color)
    box(x, y - 4, 1, 1, '#f99436')
    box(x - 1, y - 5, 2, 1, '#fffbe3')
  }
  for (let i = 0; i < w * 0.67; i++) tuft(pick(w), 104 + pick(60), pick(4) === 0)
  anchors.forEach(([u, v], i) => {
    const x = u * w,
      y = v * h
    const r = Math.min(w * 0.222, i ? 63 : 73),
      depth = Math.min(13, r * 0.26)
    oval(x, y + 4, r + 2, depth + 1, '#51a147')
    oval(x, y + 2, r, depth + 1, '#65bb40')
    oval(x, y, r, depth, '#f2f883')
    oval(x, y, r - 2, depth - 2, '#c3eb5b')
    for (let j = 0; j < r * 0.4; j++) {
      const a = rand(2 * Math.PI)
      box(x + Math.cos(a) * r * 0.81 - 1, y + Math.sin(a) * (depth - 3), 2 + pick(3), 1, '#daef6a')
    }
    oval(x, y + 1, r * 0.55, depth * 0.41, '#88bd41')
    oval(x, y + 1, r * 0.34, depth * 0.27, '#649b40')
    for (const sign of [-1, 1]) tuft(x + sign * (r - 2), y + 3, true)
  })
  for (let x = -12; x < w + 20; x += 28 + pick(16)) {
    const edge = Math.abs(x / w - 0.5) * 2
    ctx.drawImage(foliage(x + 65, pick(2), true), x - 22, Math.round(154 - edge ** 4 * 18))
  }
}

function health(m: Mon, wild: boolean) {
  const fraction = m.hp / maxHp(m)
  const tint = fraction > 0.5 ? '#54ce75' : fraction > 0.25 ? '#ffba39' : '#ff6e5a'
  return `<div class="battle-stat">
    <div class="battle-name"><span>${nameOf(m)}</span><small>Lv. ${m.level}</small></div>
    <div class="battle-health"><b>HP</b><div><i style="width:${fraction * 100}%;background:${tint}"></i></div>
      <span>${m.hp}/${maxHp(m)}</span></div>
    <div class="battle-label">${wild ? 'Wild' : 'Partner'} · ${species[m.id].element}</div>
  </div>`
}

// Small, block-colour inventory and move symbols share a 16-pixel grid.
const glyphs = {
  hit: '<path fill="#e3553c" d="M1 2h3v2h3V0h2v4h3V2h3v3h-2v5h3v2h-5v3H5v-3H0v-2h3V5H1z"/><path fill="#ffed83" d="M5 6h2v2h2V6h2v5H5z"/>',
  learn:
    '<path d="M0 2h6v1h4V2h6v12h-6v1H6v-1H0z"/><path fill="#fff5ba" d="M2 3h3v1h2v9H6v-1H2zm9 0h3v9h-4v1H9V4h2z"/><path fill="#cd8950" d="M3 6h3v1H3zm7 0h3v1h-3zM3 9h3v1H3z"/>',
  catch:
    '<path d="M5 1h6v1h2v2h1v2h1v5h-2v2h-2v2H5v-2H3v-2H1V6h1V4h1V2h2z"/><path fill="#5170d4" d="M5 3h6v2h2v6h-2v2H5v-2H3V5h2z"/><path fill="#75ecf5" d="M5 3h6v2h2v3h-2v2H5V8H3V5h2z"/><path fill="white" d="M5 4h3v2H5z"/>',
  berry:
    '<path fill="#267b46" d="M7 6V3H5V1H2v3h2v1h4V3h2V1h5v3h-3v2z"/><path fill="#aa385a" d="M4 5h8v1h2v6h-2v2h-2v1H6v-1H4v-2H2V6h2z"/><path fill="#ff6871" d="M4 5h7v2h1v3h-2v2H4z"/><path fill="#ffdd94" d="M5 7h3v2H5z"/>',
  team: '<path d="M2 3h3v4H2zm9 0h3v4h-3zM6 1h4v4H6zM0 7h6v5H0zm10 0h6v5h-6z"/><path fill="#5683c8" d="M6 6h4v2h2v6H4V8h2z"/>',
  run: '<path d="M9 0h4v4H9zM5 5h5v2h2v1h3v2h-4V9H9v2h2v4H9v-3H6v2H4v2H0v-2h3v-2h2V7H4v2H1V7h2V5z"/>',
}

const keys = new Map([
  ['fight:0', '1'],
  ['fight:1', '2'],
  ['fight:2', '3'],
  ['fight:3', '4'],
  ['learn', 'L'],
  ['catch', 'C'],
  ['berry', 'B'],
  ['team', 'T'],
])

function button(
  action: string,
  glyph: keyof typeof glyphs,
  title: string,
  subtitle: string,
  disabled = false,
) {
  const key = keys.get(action)
  const hint = action === 'catch' ? 'Lower its HP for a better chance. ' : ''
  const shortcut = key && !disabled ? `aria-keyshortcuts="${key}" title="${hint}${title} (${key})"` : ''
  return `<button type="button" class="battle-btn battle-${glyph}" data-command="${action}" ${shortcut} ${disabled ? 'disabled' : ''}>
    <svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${glyphs[glyph]}</svg>
    <span>${title}<small>${subtitle}</small></span>
  </button>`
}

const previous = new WeakMap<Battle, { hp: number; lead: string; foeHp: number }>()
export function renderBattle(
  g: Game,
  container: HTMLElement,
  act: (action: string, trail?: Trail) => void,
): void {
  const b = g.battle!
  const partner = active(g),
    foe = b.foe
  const odds = catchChance(g)
  const heal = Math.min(berryHealing(g), maxHp(partner) - partner.hp)
  const attacks = moves(partner, b, g).map((move, i) => {
    const damage = Math.min(move.damage, foe.hp - (i === 1 ? 1 : 0))
    const detail =
      i === 1
        ? ' · Spares 1 HP'
        : i === 2
          ? ' · Blocks ' + guard(g)
          : i === 3 || g.garden.length
            ? ' · ' + move.hint
            : ''
    return button('fight:' + i, 'hit', move.name, damage + ' damage' + detail)
  })
  if (partner.mastery < 3)
    attacks.push(
      button(
        'learn',
        'learn',
        'Learn ' + species[partner.id].moves[partner.mastery + 1],
        'Make a prediction',
      ),
    )

  const root = document.createElement('section')
  root.className = 'battle-screen'
  root.tabIndex = -1
  root.setAttribute('aria-label', 'Wild encounter')
  root.innerHTML = `
    <div class="battle-field">
      <canvas class="battle-scenery" aria-hidden="true"></canvas>
      <div class="battle-stats">${health(partner, false)}${health(foe, true)}</div>
    </div>
    <div class="battle-tray">
      <div class="battle-log" role="status">
        <b>Turn ${b.turn}</b><span></span>
        <strong>Incoming · ${intent(g)}</strong>
      </div>
      <div class="battle-controls">
        <div class="battle-moves">${attacks.join('')}</div>
        <div class="battle-items">
          ${button('catch', 'catch', 'Catch' + (odds ? ' ' + odds + '%' : ''), odds ? g.bag.orbs + ' orb' + (g.bag.orbs === 1 ? '' : 's') : g.team.some((m) => m.id === foe.id) ? 'On team' : 'No orbs', !odds)}
          ${button('berry', 'berry', 'Berry ×' + g.bag.berries, heal ? '+' + heal + ' HP' : 'Full HP', !heal || !g.bag.berries)}
          ${button('team', 'team', 'Team', 'Switch')}
          ${button('run', 'run', 'Run', 'Leave safely')}
        </div>
      </div>
    </div>`
  root.querySelector('.battle-log span')!.textContent = b.log
  const field = root.querySelector<HTMLElement>('.battle-field')!
  const scene = field.querySelector('canvas')!
  const before = previous.get(b)
  previous.set(b, { hp: partner.hp, lead: partner.id, foeHp: foe.hp })
  for (const [i, m] of [partner, foe].entries()) {
    const src = creature(m.id, evolved(m))
    // The sprite cache is shared with the map and team. Never move its canvas into the DOM.
    const canvas = document.createElement('canvas')
    canvas.width = src.width
    canvas.height = src.height
    canvas.getContext('2d')!.drawImage(src, 0, 0)
    const holder = document.createElement('div')
    const diff = before && (i || before.lead === m.id) ? m.hp - (i ? before.foeHp : before.hp) : 0
    holder.className = 'battle-sprite ' + (i ? 'battle-wild' : 'battle-partner')
    holder.style.left = anchors[i][0] * 100 + '%'
    holder.style.bottom = (1 - anchors[i][1]) * 100 + '%'
    holder.append(canvas)
    if (diff) {
      const number = document.createElement('b')
      number.textContent = (diff > 0 ? '+' : '') + diff
      holder.classList.add(diff > 0 ? 'battle-gain' : 'battle-loss')
      holder.append(number)
    }
    field.append(holder)
  }
  root.addEventListener('click', (event) => {
    const control = (event.target as Element).closest<HTMLButtonElement>('button[data-command]')
    if (control && !control.disabled) act(control.dataset.command!)
  })
  root.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return
    const key = event.key.toUpperCase()
    if ([...keys.values()].includes(key)) {
      event.preventDefault()
      event.stopPropagation()
      root.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="${key}"]`)?.click()
    }
  })
  container.append(root)
  root.focus({ preventScroll: true })
  landscape(scene)
  const observer = new ResizeObserver(() => {
    if (!root.isConnected) observer.disconnect()
    else landscape(scene)
  })
  observer.observe(scene)
  installFlow(field, {
    turn: b.turn,
    theme: foe.level,
    reduced: document.documentElement.classList.contains('quiet'),
    route: practiceRoute(g, partner, b.turn)?.route ?? null,
    finish: (trail) => act('fight:' + trailMove(g), trail),
    sound: (tone) => {
      if (g.audio) chime(tone)
    },
    canCatch: odds === 100,
    catch: () => act('catch'),
  })
}
