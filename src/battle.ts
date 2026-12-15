import { practiceRoute } from './route-science'
import { installFlow } from './flow'
import { chime } from './audio'
import type { Trail } from './trail'
import {
  active,
  battleBackdrop,
  shownEvolved,
  battlePlace,
  foeMove,
  intent,
  maxHp,
  moves,
  shownName,
  species,
  trailMove,
  type Backdrop,
  type Battle,
  type Game,
  type Mon,
} from './game'
import { berryHealing, guard } from './fieldwork'
import { airTemperature, skyAt } from './living/almanac'
import type { Sky } from './living/types'
import type { MoveFactor } from './curiosity/types'
import { creature } from './art/creatures'
import { foliage } from './art/forest'
import { painter, rng } from './art/pixel'
import './battle.css'

// The field and sprites share anchors so feet stay on grass when the viewport rotates.
const anchors = [
  [0.26, 0.83],
  [0.74, 0.69],
]
type Env = { sky: Sky | null; air: number }
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const hexRgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
function mix(a: string, b: string, t: number) {
  const [p, q] = [hexRgb(a), hexRgb(b)]
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * clamp01(t)).toString(16).padStart(2, '0')).join('')
}
const isSnow = (e: Env) => !!e.sky && e.sky.weather.rain > 0 && e.air <= 1

/** Plain words for the conditions, e.g. "Evening · cloudy · light rain". */
function conditions(e: Env) {
  const s = e.sky
  if (!s) return ''
  const elev = s.sun.elevation
  const time =
    elev < -6
      ? 'Night'
      : elev < 8
        ? s.hour < 12
          ? 'Dawn'
          : 'Evening'
        : s.hour < 11
          ? 'Morning'
          : s.hour < 14
            ? 'Midday'
            : 'Afternoon'
  const c = s.weather.cover
  const cloud = c < 0.2 ? 'clear' : c < 0.5 ? 'partly cloudy' : c < 0.8 ? 'cloudy' : 'overcast'
  const r = s.weather.rain
  const wet = !r
    ? ''
    : s.weather.thunder
      ? 'thunderstorm'
      : isSnow(e)
        ? r < 1 ? 'light snow' : 'snow'
        : r < 1 ? 'light rain' : r < 4 ? 'rain' : 'heavy rain'
  return [time, cloud, wet, s.weather.fog ? 'foggy' : ''].filter(Boolean).join(' · ')
}

function envKey(e: Env) {
  const s = e.sky
  if (!s) return 'day'
  const w = s.weather
  return [
    Math.round(s.sun.elevation),
    Math.round(w.cover * 20),
    Math.round(w.rain * 4),
    w.fog,
    Math.round(e.air),
    s.moon.elevation > 0 ? Math.round(s.moon.lit * 20) + ':' + Math.round(s.moon.azimuth / 5) : 'm0',
    Math.round(s.light * 20),
  ].join('/')
}

type Look = {
  /** Ground: base, light edge, two patches, two kinds of grass fleck. */
  ground: [string, string, string, string, string, string]
  /** Four shrub layers between the far scenery and the ground. */
  shrubs: [string, string, string, string]
  flowers: string[]
}
const looks: Record<Backdrop, Look> = {
  meadow: {
    ground: ['#88d44e', '#bcec62', '#a3e357', '#94dc4f', '#b3eb61', '#7bc94a'],
    shrubs: ['#75c7c6', '#53afa9', '#409a83', '#488e57'],
    flowers: ['#ffed70', '#ff91a8', '#fffce4', '#fffde8'],
  },
  heath: {
    ground: ['#a9b360', '#cfc873', '#bfb565', '#a8a458', '#d2cb7a', '#8d8a4a'],
    shrubs: ['#a98fb4', '#8c6f9c', '#7a6a86', '#6e7a50'],
    flowers: ['#b46fd0', '#d58be6', '#f0c0f5', '#fff2a8'],
  },
  wood: {
    ground: ['#4e9a46', '#7fc357', '#62ae4b', '#58a248', '#78bf55', '#3f8a3e'],
    shrubs: ['#2c6b4a', '#24593f', '#1f4e38', '#2d5f35'],
    flowers: ['#fffbe3', '#ffd9a0', '#c8e6a0', '#fffde8'],
  },
  water: {
    ground: ['#7fd058', '#b0e86a', '#9ae15c', '#8bd955', '#abe767', '#6fc352'],
    shrubs: ['#6fc4b8', '#4fa8a4', '#3c9684', '#4a8d5c'],
    flowers: ['#ffed70', '#ffb0c8', '#fffce4', '#d6f0ff'],
  },
  falls: {
    ground: ['#6fae70', '#9cd08a', '#82bd7c', '#76b472', '#9fd18c', '#5d9c63'],
    shrubs: ['#5d9a86', '#468a78', '#3b7a66', '#3f7a52'],
    flowers: ['#fffce4', '#d6f0ff', '#ffed70', '#fffde8'],
  },
  cave: {
    ground: ['#6c6a80', '#8f8da6', '#7d7b92', '#737188', '#a09eb8', '#575569'],
    shrubs: ['#4a4860', '#403e56', '#37354c', '#2f2d42'],
    flowers: ['#7ff0ff', '#c8a0ff', '#ffffff', '#9affd0'],
  },
  mill: {
    ground: ['#8ad452', '#c4ec68', '#a8e35c', '#98dc52', '#b8eb66', '#7ccb4c'],
    shrubs: ['#79c8a8', '#58b08a', '#46a070', '#4a9050'],
    flowers: ['#ffed70', '#ff91a8', '#fffce4', '#ffc070'],
  },
  summit: {
    ground: ['#9aa588', '#c8d0b4', '#aab596', '#a0ab8c', '#cfd6bd', '#7f8a70'],
    shrubs: ['#8fa6b6', '#7f97a8', '#728a9a', '#6a7f70'],
    flowers: ['#ffffff', '#e8f0ff', '#fffde8', '#ffe0a8'],
  },
  grove: {
    ground: ['#7cc65a', '#b0e47a', '#98d86a', '#8acf60', '#a8e07a', '#6cb552'],
    shrubs: ['#6fb8c8', '#5598b8', '#4c82a8', '#487a70'],
    flowers: ['#8ff0ff', '#d6a8ff', '#ffffff', '#b8ffd8'],
  },
}

function landscape(canvas: HTMLCanvasElement, env: Env, theme: Backdrop) {
  const h = 168
  const w = Math.max(112, Math.round((h * canvas.clientWidth) / canvas.clientHeight))
  const key = w + 'x' + theme + 'x' + envKey(env)
  if (!Number.isFinite(w) || canvas.dataset.scene === key) return
  canvas.dataset.scene = key
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const { box, oval, shape, line } = painter(ctx)
  const rand = rng(6184)
  const pick = (n: number) => Math.floor(rand(n))
  const sk = env.sky
  const cover = sk ? sk.weather.cover : 0.4
  const elev = sk ? sk.sun.elevation : 30
  const dayW = clamp01((elev + 4) / 14)
  const twi = sk ? clamp01(1 - Math.abs(elev - 1) / 10) : 0
  const grey = mix('#3a4252', '#9aa6b0', dayW)
  const look = looks[theme]
  const cave = theme === 'cave'

  // Sunlit clouds behind a pair of receding mountain ranges.
  const day = ['#53b7f1', '#63c1f7', '#72ceff', '#82d6ff', '#91dfff', '#a2e6ff', '#bdedff', '#d6f5f7']
  const night = ['#070d24', '#0a1230', '#0e1a3d', '#122448', '#172d54', '#1d3860', '#26456b', '#2e5176']
  const sky = day.map((d, i) => {
    let c = mix(night[i], d, dayW)
    c = mix(c, '#f6a05a', twi * (i / 7) ** 1.5 * 0.85 * (1 - cover * 0.6))
    return mix(c, grey, cover * 0.7 * (0.35 + 0.65 * dayW))
  })
  sky.forEach((c, i) => box(0, i * 11, w, 12, c))
  const cloudHi = mix(mix('#fffef1', '#ffc99a', twi * 0.5 * (1 - cover)), mix('#2a3144', '#aeb7bf', dayW), cover * 0.75)
  const cloudLo = mix(mix('#d1f3ff', '#e9a98a', twi * 0.5 * (1 - cover)), mix('#1e2434', '#8c96a0', dayW), cover * 0.8)
  function cloud(x: number, y: number, s: number) {
    for (const [dx, dy, size] of [
      [-24, 2, 6],
      [-16, -1, 8],
      [-5, -5, 12],
      [6, -1, 8],
      [15, 1, 6],
      [21, 3, 3],
    ]) {
      oval(x + dx * s, y + dy * s, size * s, size * s, cloudLo)
      oval(x + (dx - 1) * s, y + (dy - 2) * s, size * s, (size - 1) * s, cloudHi)
    }
    box(x - 31 * s, y + 4 * s, 60 * s, 2 * s, cloudHi)
    box(x - 36 * s, y + 5 * s, 15 * s, 1, cloudHi)
    box(x + 4 * s, y + 8 * s, 29 * s, 1, cloudLo)
  }
  if (!sk) {
    for (let x = 5; x < w + 25; x += 42 + pick(41)) cloud(x, 20 + pick(32), 0.5 + rand(0.66))
    cloud(w * 0.44, 32, 0.75)
  } else {
    // More cover means more clouds, bigger and lower.
    const n = Math.round(cover * 10)
    for (let i = 0; i < n; i++) {
      const x = ((i + rand(0.8)) * (w + 50)) / n - 15
      cloud(x, 18 + pick(30) + cover * 16, 0.5 + rand(0.5) + cover * 0.45)
    }
    if (cover > 0.7) {
      ctx.globalAlpha = (cover - 0.6) * 1.1
      box(0, 0, w, 48, mix(grey, '#000000', 0.15))
      ctx.globalAlpha = 1
    }
  }

  // Far scenery for each place, drawn behind the shrub layers.
  function hills(light: string, dark: string, base: number, lift: number) {
    for (let x = -30; x < w + 40; x += 34 + pick(20)) {
      const y = base + pick(lift)
      oval(x, y + 16, 64, 34, light)
      oval(x + 10, y + 20, 52, 28, dark)
    }
  }
  function pines(c1: string, c2: string, top: number, spread: number) {
    for (let x = -10; x < w + 12; x += 9 + pick(7)) {
      const y = top + pick(spread)
      shape(pick(2) ? c1 : c2, x - 8, 94, x, y, x + 8, 94)
      box(x - 1, 90, 3, 8, '#3d2f26')
    }
  }
  function farScenery() {
    switch (theme) {
      case 'heath':
        hills('#b79ec0', '#9b82a6', 62, 14)
        hills('#a7916f', '#8f7b5c', 76, 10)
        break
      case 'wood':
        pines('#2a6a4c', '#1f5640', 44, 22)
        pines('#357a52', '#2c6c4a', 62, 16)
        break
      case 'grove':
        hills('#9fd3dc', '#82bccc', 60, 14)
        for (let i = 0; i < 9; i++) {
          // Pale crystal spires on the far slope.
          const x = pick(w), y = 52 + pick(26)
          shape('#c8f4ff', x - 4, y + 30, x, y, x + 4, y + 30)
          shape('#a98cf0', x, y + 4, x + 4, y + 30, x - 1, y + 30)
        }
        break
      case 'falls': {
        // A tall cliff with a ribbon of falling water.
        box(0, 0, w, 96, '#8693a0')
        for (let x = 0; x < w; x += 7) box(x, 0, 3 + pick(4), 96, pick(2) ? '#7a8794' : '#97a3ae')
        const fx = Math.round(w * 0.5)
        box(fx - 12, 0, 24, 96, '#e9f7ff')
        for (let x = fx - 11; x < fx + 11; x += 4) box(x, 0, 2, 96, pick(2) ? '#bfe6fa' : '#ffffff')
        for (let i = 0; i < 6; i++) oval(fx - 20 + i * 8, 92, 18, 8, '#f4fbff')
        break
      }
      case 'mill': {
        hills('#8fd0a8', '#74b890', 64, 10)
        // A little mill with a turning wheel and a stream.
        const mx = Math.round(w * 0.5) - 14
        box(mx, 64, 36, 32, '#d8b48a')
        box(mx, 64, 36, 3, '#e8c9a0')
        shape('#a8553f', mx - 4, 66, mx + 18, 44, mx + 40, 66)
        box(mx + 14, 78, 8, 18, '#6a4a30')
        box(mx + 4, 72, 6, 6, '#6fb5d8')
        oval(mx + 40, 84, 12, 12, '#7a5a3a')
        oval(mx + 40, 84, 7, 7, '#d8b48a')
        for (let a = 0; a < 8; a++) {
          const t = (a * Math.PI) / 4
          line(mx + 40, 84, mx + 40 + Math.cos(t) * 12, 84 + Math.sin(t) * 12, '#7a5a3a')
        }
        break
      }
      default:
        // Meadow and waterside: soft green hills.
        hills(theme === 'water' ? '#9bd8c8' : '#a6dc9c', theme === 'water' ? '#7fc4b4' : '#86c887', 62, 16)
        hills(theme === 'water' ? '#7ec8b2' : '#8cc98a', theme === 'water' ? '#66b09c' : '#70b274', 76, 10)
    }
  }
  function cavern() {
    // A dim chamber: no sky, a rock ceiling with drips and a few glowing crystals.
    for (let i = 0; i < 12; i++) box(0, i * 9, w, 10, mix('#14122a', '#3a3858', i / 11))
    for (let x = -6; x < w + 8; x += 8 + pick(9)) {
      const len = 12 + pick(34)
      shape(pick(2) ? '#2a2842' : '#383656', x - 6, 0, x, len, x + 6, 0)
    }
    for (let x = 10; x < w; x += 30 + pick(30)) {
      const hgt = 14 + pick(22)
      shape('#4b496a', x - 10, 98, x, 98 - hgt, x + 10, 98)
    }
    for (let i = 0; i < 7; i++) {
      const x = pick(w), y = 64 + pick(28), c = ['#7ff0ff', '#c8a0ff', '#9affd0'][pick(3)]
      ctx.globalAlpha = 0.3
      oval(x, y + 3, 14, 10, c)
      ctx.globalAlpha = 1
      shape(c, x - 3, y + 8, x, y - 2, x + 3, y + 8)
    }
  }
  // Water, reeds and the like laid over the front of the ground.
  function nearScenery() {
    if (theme === 'water' || theme === 'falls' || theme === 'mill') {
      const top = theme === 'mill' ? 98 : 99, depth = theme === 'mill' ? 6 : 16
      box(0, top, w, depth, theme === 'falls' ? '#6ec8e8' : '#58b4dc')
      for (let i = 0; i < w * 0.2; i++) box(pick(w), top + 1 + pick(depth - 1), 3 + pick(8), 1, '#bfe8f8')
      if (theme !== 'mill')
        for (let x = 4; x < w; x += 9 + pick(14)) {
          const hgt = 8 + pick(12)
          box(x, top - hgt + 4, 1, hgt + 3, '#6a8f3e')
          box(x - 1, top - hgt + 1, 3, 5, '#7a5230')
        }
      if (theme === 'falls') for (let i = 0; i < 16; i++) oval(w * 0.5 - 24 + pick(48), top + pick(6), 10, 3, '#ffffff')
    }
    if (theme === 'heath')
      for (let i = 0; i < w * 0.3; i++) {
        const x = pick(w), y = 104 + pick(58)
        box(x, y - 3, 1, 4, '#6a8a3a')
        box(x - 1, y - 5, 3, 3, pick(2) ? '#b46fd0' : '#d58be6')
      }
    if (theme === 'summit')
      for (let i = 0; i < 18; i++) {
        const x = pick(w), y = 102 + pick(56), r = 2 + pick(5)
        oval(x, y, r * 2, r, '#8b9186')
        box(x - r, y - 1, r + 1, 1, '#c9cfc2')
      }
    if (theme === 'cave')
      for (let i = 0; i < 12; i++) {
        const x = pick(w), y = 104 + pick(56), c = ['#7ff0ff', '#c8a0ff', '#9affd0'][pick(3)]
        shape(c, x - 2, y, x, y - 7 - pick(5), x + 2, y)
      }
    if (theme === 'wood') {
      // Dapple of leaf shade and fallen leaves.
      ctx.globalAlpha = 0.18
      for (let i = 0; i < 20; i++) oval(pick(w), 104 + pick(56), 14 + pick(16), 5, '#14341f')
      ctx.globalAlpha = 1
      for (let i = 0; i < 24; i++) box(pick(w), 104 + pick(56), 2, 1, pick(2) ? '#d6a23a' : '#b4672c')
    }
  }
  if (theme === 'summit') {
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
  } else if (cave) cavern()
  else farScenery()
  for (const [layer, c] of look.shrubs.entries()) {
    if (cave) break
    for (let x = 0; x < w + 10; x += 3) {
      const y = 83 + layer * 5 + Math.sin(x * 0.054 + layer * 2) * 4
      oval(x, y, 6, 4 + pick(5), c)
      box(x - 3, y, 7, 15, c)
      if (layer === 2) shape(c, x - 4, y, x, y - 9 - pick(10), x + 4, y)
    }
  }
  if (sk?.weather.fog) {
    ctx.globalAlpha = 0.55
    box(0, 30, w, 70, mix('#dfe6ea', '#46505e', 1 - dayW))
    ctx.globalAlpha = 1
  }
  const [g0, g1, g2, g3, g4, g5] = look.ground
  box(0, 98, w, 70, g0)
  box(0, 98, w, 5, g1)
  oval(w * 0.55, 109, w * 0.51, 8, g2)
  oval(w * 0.52, 129, w * 0.52, 12, g3)
  for (let i = 0; i < w * 0.56; i++) {
    const y = 99 + pick(63)
    box(pick(w), y, 3 + pick(12), 1, pick(2) ? g4 : g5)
  }
  nearScenery()
  for (const side of cave || theme === 'summit' ? [] : [0, w]) {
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
    const color = look.flowers[pick(4)]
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
    oval(x, y + 4, r + 2, depth + 1, mix(g5, '#000000', 0.2))
    oval(x, y + 2, r, depth + 1, g5)
    oval(x, y, r, depth, mix(g1, '#ffffff', 0.35))
    oval(x, y, r - 2, depth - 2, g1)
    for (let j = 0; j < r * 0.4; j++) {
      const a = rand(2 * Math.PI)
      box(x + Math.cos(a) * r * 0.81 - 1, y + Math.sin(a) * (depth - 3), 2 + pick(3), 1, mix(g1, '#ffffff', 0.2))
    }
    oval(x, y + 1, r * 0.55, depth * 0.41, mix(g3, '#000000', 0.12))
    oval(x, y + 1, r * 0.34, depth * 0.27, mix(g3, '#000000', 0.28))
    for (const sign of [-1, 1]) tuft(x + sign * (r - 2), y + 3, true)
  })
  for (let x = -12; x < w + 20 && !cave; x += 28 + pick(16)) {
    const edge = Math.abs(x / w - 0.5) * 2
    ctx.drawImage(foliage(x + 65, pick(2), true), x - 22, Math.round(154 - edge ** 4 * 18))
  }
  if (!sk || cave) return
  if (sk.weather.fog) {
    ctx.globalAlpha = 0.3
    box(0, 0, w, h, mix('#dfe6ea', '#46505e', 1 - dayW))
    ctx.globalAlpha = 1
  }
  // Night dims the whole scene; the stars and Moon go on top afterwards.
  ctx.globalAlpha = (1 - sk.light) * 0.72
  box(0, 0, w, h, '#0a1030')
  ctx.globalAlpha = 1
  const clear = 1 - cover * 0.85
  if (dayW < 1) {
    const star = rng(77)
    ctx.globalAlpha = (1 - dayW) * clear
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(star(w)), y = Math.floor(star(44)), big = star(1) < 0.15
      box(x, y, big ? 2 : 1, big ? 2 : 1, '#fffbe0')
    }
    ctx.globalAlpha = 1
  }
  const moon = sk.moon
  if (moon.elevation > 2 && dayW < 0.9) {
    const mx = Math.round(w * clamp01((moon.azimuth - 60) / 240) * 0.8 + w * 0.1)
    const my = Math.round(Math.max(12, Math.min(34, 40 - moon.elevation * 0.4)))
    const r = 6
    ctx.globalAlpha = (1 - dayW) * clear
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(r * r + 0.5 - dy * dy))
      box(mx - hw, my + dy, hw * 2 + 1, 1, '#3b4a6e')
      const term = Math.round(hw * (1 - 2 * moon.lit))
      if (moon.phase < 0.5) box(mx + term, my + dy, hw - term + 1, 1, '#f8f3d2')
      else box(mx - hw, my + dy, hw + term + 1, 1, '#f8f3d2')
    }
    ctx.globalAlpha = 1
  }
  const fall = rng(4242)
  const r = sk.weather.rain
  if (r > 0) {
    const snow = isSnow(env)
    const n = Math.round(Math.min(130, 30 + r * 14) * (snow ? 0.7 : 1))
    for (let i = 0; i < n; i++) {
      const x = Math.floor(fall(w + 10)), y = Math.floor(fall(h))
      if (snow) box(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, '#ffffff')
      else line(x, y, x - 2, y + 6, mix('#cfe6ff', '#7d93b8', 1 - dayW))
    }
  }
}

function health(m: Mon, wild: boolean) {
  const fraction = m.hp / maxHp(m)
  const tint = fraction > 0.5 ? '#54ce75' : fraction > 0.25 ? '#ffba39' : '#ff6e5a'
  return `<div class="battle-stat">
    <div class="battle-name"><span>${shownName(m)}</span><small>Lv. ${m.level}</small></div>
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
  ['berry', 'B'],
  ['team', 'T'],
])

function button(
  action: string,
  glyph: keyof typeof glyphs,
  title: string,
  subtitle: string,
  disabled = false,
  factor: MoveFactor | null = null,
) {
  const key = keys.get(action)
  const why = factor && factor.factor !== 1 ? ' Today: ' + factor.why : ''
  const shortcut = key && !disabled ? `aria-keyshortcuts="${key}" title="${title} (${key})${why}"` : ''
  return `<button type="button" class="battle-btn battle-${glyph}" data-command="${action}" ${shortcut} ${disabled ? 'disabled' : ''}>
    <svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${glyphs[glyph]}</svg>
    <span>${title}${tag(factor)}<small>${subtitle}</small></span>
  </button>`
}

const trim = (n: number) => String(Number(n.toFixed(2)))
/** A small arrow and number: up when today's sky makes a move stronger, down when weaker, nothing when equal. */
function tag(f: MoveFactor | null) {
  if (!f || f.factor === 1) return ''
  const up = f.factor > 1
  return `<em class="battle-factor ${up ? 'up' : 'down'}"><span class="battle-sr">${up ? 'Stronger today' : 'Weaker today'}</span><span aria-hidden="true">${up ? '▲' : '▼'} ${trim(f.factor)}</span></em>`
}
const noteFor = (name: string, f: MoveFactor | null) =>
  f ? `${name}${f.factor === 1 ? ' is not changed today' : f.factor > 1 ? ' is stronger today' : ' is weaker today'} (${trim(f.factor)}). ${f.why}` : ''

const previous = new WeakMap<Battle, { hp: number; lead: string; foeHp: number }>()
export function renderBattle(
  g: Game,
  container: HTMLElement,
  act: (action: string, trail?: Trail) => void,
): void {
  const b = g.battle!
  const partner = active(g),
    foe = b.foe
  const heal = Math.min(berryHealing(g), maxHp(partner) - partner.hp)
  const attacks = moves(partner, b, g).map((move, i) => {
    const damage = Math.min(move.damage, foe.hp)
    const detail =
      i === 2
          ? ' · Blocks ' + guard(g)
          : i === 3 || g.garden.length
            ? ' · ' + move.hint
            : ''
    const why = move.factor && move.factor.factor !== 1 ? move.factor : null
    return `<div class="battle-move">${button('fight:' + i, 'hit', move.name, damage + ' damage' + detail, false, move.factor)}${
      why
        ? `<button type="button" class="battle-why" data-why="${i}" aria-label="Why is ${move.name} ${why.factor > 1 ? 'stronger' : 'weaker'} today?" aria-expanded="false">i</button>`
        : ''
    }</div>`
  })
  const notes = moves(partner, b, g).map((m) => noteFor(m.name, m.factor))
  const foeNow = foeMove(g)
  const foeTag = foeNow?.factor && foeNow.factor.factor !== 1 ? foeNow : null
  const foeNote = foeTag ? noteFor('Wild ' + foeTag.name, foeTag.factor) : ''
  const env: Env = g.living
    ? (() => {
        const t = Math.floor(g.living.t)
        return { sky: skyAt(t, g.living.seed), air: airTemperature(t, g.living.seed, { altitude: battlePlace(g).altitude }) }
      })()
    : { sky: null, air: 15 }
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
      <div class="battle-sky-caption"></div>
    </div>
    <div class="battle-tray">
      <div class="battle-log" role="status">
        <b>Turn ${b.turn}</b><span></span>
        <strong>Incoming · ${intent(g)}${foeTag ? ` <span class="battle-foe">· ${foeTag.name} ${tag(foeTag.factor)}</span>` : ''}</strong>
      </div>
      <p class="battle-note" role="status"></p>
      <div class="battle-controls">
        <div class="battle-moves">${attacks.join('')}</div>
        <div class="battle-items">
          ${button('berry', 'berry', 'Berry ×' + g.bag.berries, heal ? '+' + heal + ' HP' : 'Full HP', !heal || !g.bag.berries)}
          ${button('team', 'team', 'Team', 'Switch')}
          ${button('run', 'run', 'Run', 'Leave safely')}
        </div>
      </div>
    </div>`
  root.querySelector('.battle-log span')!.textContent = b.log
  root.querySelector('.battle-sky-caption')!.textContent = conditions(env)
  const note = root.querySelector<HTMLElement>('.battle-note')!
  const showNote = (text: string) => {
    note.textContent = text
    note.hidden = !text
  }
  showNote(foeNote)
  const field = root.querySelector<HTMLElement>('.battle-field')!
  const scene = field.querySelector('canvas')!
  const before = previous.get(b)
  previous.set(b, { hp: partner.hp, lead: partner.id, foeHp: foe.hp })
  for (const [i, m] of [partner, foe].entries()) {
    const src = creature(m.id, shownEvolved(m))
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
    const info = (event.target as Element).closest<HTMLButtonElement>('button[data-why]')
    if (info) {
      const open = info.getAttribute('aria-expanded') !== 'true'
      root.querySelectorAll('button[data-why]').forEach((x) => x.setAttribute('aria-expanded', 'false'))
      info.setAttribute('aria-expanded', String(open))
      showNote(open ? notes[Number(info.dataset.why)] : foeNote)
      return
    }
    const control = (event.target as Element).closest<HTMLButtonElement>('button[data-command]')
    if (control && !control.disabled) act(control.dataset.command!)
  })
  // Focusing a move (keyboard or first touch) shows today's reason without firing it.
  root.addEventListener('focusin', (event) => {
    const c = (event.target as Element).closest<HTMLButtonElement>('button[data-command^="fight:"]')
    if (c) showNote(notes[Number(c.dataset.command!.slice(6))] || foeNote)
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
  const theme = battleBackdrop(g)
  landscape(scene, env, theme)
  const observer = new ResizeObserver(() => {
    if (!root.isConnected) observer.disconnect()
    else landscape(scene, env, theme)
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
    canCatch: false,
    catch: () => {},
  })
}
