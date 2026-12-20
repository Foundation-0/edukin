import { ALPHA } from './flags'
import { answer, shownEvolved, shownName, withoutEvolution, species, type Game, type Id } from './game'
import { readyProjects } from './fieldwork'
import { lessons } from './lessons'
import { creature } from './art/creatures'
import { painter, sheet, type Ctx } from './art/pixel'
import {
  clips,
  coilTurns,
  drift,
  droplets,
  hotLength,
  orbitReading,
  reading,
  runoff,
  sugars,
  waterBalance,
} from './art/experiment-model'
import './study.css'

// A player can repeat a demonstration without spending a turn or recording an answer.
type Trial = [action: string, observation: string]
const trials: Record<Id, Trial[]> = {
  pip: [
    ['Check for sugar', 'The sunny plant makes more sugar.'],
    ['Shade one plant', 'Same water, different light.'],
    ['Add carbon dioxide', 'Only the plant with extra CO₂ makes more sugar.'],
  ],
  ember: [
    ['Wait a moment', 'The metal handle warms faster.'],
    ['Warm the air', 'Warm air rises.'],
    ['Let sunlight through', 'The tile absorbs energy.'],
  ],
  dew: [
    ['Wait in the sun', 'Water escapes as invisible vapor.'],
    ['Chill the lid', 'Drops form under the lid.'],
    ['Make it rain', 'More water runs off the stone.'],
  ],
  volt: [
    ['Open the switch', 'The bulb goes out.'],
    ['Turn on the current', 'The steel clips lift.'],
    ['Add turns on the right', 'The right coil pulls harder.'],
  ],
  stone: [
    ['Cool the lava', 'The lava hardens into rock.'],
    ['Pack and cement the grains', 'The grains form sandstone.'],
    ['Add heat and pressure', 'Solid limestone changes to marble.'],
  ],
  luna: [
    ['Wait a day', 'The peak clock gains a tiny lead.'],
    ['Fly the jet', 'Speed alone slows the jet clock.'],
    ['Combine both effects', 'Subtract the loss of 7 from the gain of 45.'],
  ],
}

const ink = '#202b43',
  white = '#fffde4',
  yellow = '#ffdd59',
  gold = '#ff9b39'
const water = '#229adb',
  mint = '#97f3ed',
  brick = '#ba6241'

function drawTrial(ctx: Ctx, id: Id, index: number, p: number, brightness: number, phase: number) {
  const { box, oval, line, shape } = painter(ctx)
  function spark(x: number, y: number, color = white) {
    box(x - 2, y, 5, 1, color)
    box(x, y - 2, 1, 5, color)
  }
  function sky() {
    box(0, 0, 168, 44, '#7cd4ef')
    box(0, 16, 168, 28, '#99e4ec')
    box(0, 24, 168, 20, '#ccf6ec')
    for (const x of [9, 63, 127, 161]) {
      const y = 9 + (x % 11)
      oval(x, y, 7, 4, white)
      oval(x + 6, y + 1, 5, 3, white)
      box(x - 13, y + 2, 27, 2, white)
    }
    for (const x of [4, 39, 68, 114, 156]) oval(x, 40, 30, 7 + (x % 10), '#78bf98')
    for (let x = 0; x <= 168; x += 8) oval(x, 41, 6, 4 + (x % 5), '#438978')
  }
  function space() {
    box(0, 0, 168, 44, '#272551')
    for (let n = 1; n < 70; n++) box((n * 71) % 168, (n * n) % 43, 1, 1, '#9589d6')
    for (const [x, y] of [
      [11, 30],
      [48, 6],
      [93, 36],
      [152, 13],
    ])
      spark(x, y)
  }
  function sun(x: number, y: number, r: number) {
    oval(x, y, r + 4, r + 4, '#fffc8a55')
    oval(x, y, r + 1, r + 1, gold)
    oval(x, y, r, r, yellow)
    oval(x - 1, y - 1, r - 2, r - 2, '#fff7ac')
  }
  function arrow(x: number, y: number, direction: number, color: string) {
    line(x, y, x, y - direction * 8, color, 2)
    for (const dx of [-3, 3]) line(x, y - direction * 8, x + dx, y - direction * 5, color, 2)
  }
  function drop(x: number, y: number) {
    oval(x, y, 2, 2, water)
    line(x, y, x, y - 4, water)
    box(x - 1, y - 1, 1, 2, mint)
  }
  function counter(x: number, sugar: number) {
    // A full gold block is one model unit. A partial block fills from below.
    for (let i = 0; i < 3; i++) {
      const h = Math.round(Math.min(1, Math.max(0, sugar - i)) * 7)
      const y = 32 - i * 9
      box(x, y - 7, 10, 9, ink)
      box(x + 1, y - 6, 8, 7, '#51617b')
      if (h) {
        box(x + 1, y + 1 - h, 8, h, yellow)
        box(x + 1, y + 1 - h, 8, 1, white)
      }
    }
  }

  sky()
  if (id === 'pip') {
    const production = sugars(index, p, brightness)
    for (const x of [42, 126]) {
      const left = x === 42
      const sugar = production[left ? 0 : 1]
      if (index === 2) {
        box(x - 42, 0, 84, 36, '#25304e')
        box(x - 2, 0, 4, 5, ink)
        box(x - 10, 4, 20, 4, ink)
        box(x - 8, 6, 16, 2, brightness ? yellow : '#8997bc')
        ctx.globalAlpha = brightness
        shape('#ffffac66', x - 8, 8, x + 8, 8, x + 19, 35, x - 19, 35)
        ctx.globalAlpha = 1
        if (!left) {
          box(x - 32, 23, 9, 13, ink)
          box(x - 31, 24, 7, 11, '#6c9ab4')
          box(x - 31, 35 - 11 * p, 7, 11 * p, mint)
          for (let i = 0; i < Math.round(p * 6); i++) {
            const t = (phase * 0.6 + i / 6) % 1
            oval(x - 28 + 15 * t, 20 - 9 * t + 2 * Math.sin(t * 9), 1, 1, mint)
          }
        }
      } else {
        const shade = left ? (index === 0 ? 1 : p) : index === 0 ? 1 - p : 0
        sun(x - 22, 9, 6)
        const width = Math.round(84 * shade)
        const start = left ? x - 42 : x + 42 - width
        box(start, 0, width, 36, '#484466')
        for (let i = start; i < start + width; i += 9) box(i, 0, 1, 36, '#38374e')
        if (shade) box(left ? start + width - 2 : start, 0, 2, 36, '#b38472')
        ctx.globalAlpha = 1 - shade
        shape('#fffdbf88', x - 21, 11, x - 15, 9, x + 5, 25, x - 6, 25)
        ctx.globalAlpha = 1
      }
      box(x - 42, 36, 84, 8, '#be7348')
      box(x - 42, 36, 84, 2, '#ffcb79')
      oval(x, 37, 15, 2, '#905049')
      box(x - 8, 28, 16, 10, ink)
      box(x - 7, 29, 14, 8, brick)
      box(x - 6, 30, 9, 6, '#ed8650')
      box(x - 10, 25, 20, 6, ink)
      box(x - 9, 26, 18, 3, '#ffac64')
      box(x - 1, 16, 2, 10, '#24473f')
      for (const d of [1, -1]) {
        const y = d === 1 ? 17 : 21
        oval(x + 6 * d, y - 3, 6, 4, '#164942')
        oval(x + 6 * d, y - 4, 5, 3, '#8ee444')
        line(x, y, x + 8 * d, y - 4, '#3b9544', 2)
      }
      if (index === 1) drop(x - 18, 31)
      counter(x + 20, sugar)
      if (sugar) {
        const t = (phase * sugar * 0.35) % 1
        spark(x + 10 + t * 8, 14 + 10 * t, yellow)
      }
    }
  }
  if (id === 'ember' && index === 0) {
    box(0, 0, 168, 44, '#ffda9a')
    for (let i = 0; i < 168; i += 16) box(i, 0, 8, 44, '#ffce89')
    box(0, 34, 168, 10, '#c77450')
    oval(84, 38, 49, 4, '#944d47')
    oval(84, 24, 38, 15, ink)
    oval(84, 24, 36, 13, '#6690b3')
    oval(84, 22, 37, 12, '#c4e7ed')
    oval(84, 21, 40, 7, ink)
    oval(84, 21, 39, 6, white)
    oval(84, 22, 36, 4, '#df632a')
    for (const x of [55, 78, 85, 103, 111]) box(x, 20 + (x % 3), 4, 2, yellow)
    for (const d of [-1, 1]) {
      const x = 84 + 14 * d
      line(x - 3, 18, x + 12 * d - 3, 2, ink, 7)
      line(x - 2, 18, x + 12 * d - 2, 3, d < 0 ? '#ab5934' : '#8d9fb7', 5)
      line(x - 1, 18, x + 12 * d - 1, 4, d < 0 ? '#ffc16f' : white, 2)
      const hot = hotLength(p, d > 0)
      if (hot) {
        line(x - 2, 18, x - 2 + 12 * d * hot, 18 - 15 * hot, '#ff622dca', 5)
        if (hot === 1) for (const y of [1, 7, 13]) line(120, 8, 126 + Math.sin(phase * 4), y, '#bd4335', 2)
      }
    }
  }
  if (id === 'ember' && index === 1) {
    box(0, 0, 168, 44, '#a9deee')
    box(0, 0, 168, 3, '#716079')
    box(0, 38, 168, 6, '#b96a48')
    for (const x of [13, 126]) {
      box(x, 7, 29, 26, ink)
      box(x + 2, 9, 25, 22, '#68a4cd')
      box(x + 13, 9, 3, 22, white)
      box(x + 2, 17, 25, 3, white)
    }
    box(60, 33, 48, 6, ink)
    for (let x = 62; x < 107; x += 5) box(x, 34, 3, 4, x < 62 + 45 * p ? gold : '#7485a1')
    for (const d of [-1, 0, 1]) {
      const x = 84 + d * (6 + p * 10)
      const y = 26 - 17 * p + Math.sin(phase * 4 + d) * p
      oval(x, y + Math.abs(d) * 3, 2, 2, p ? '#ec653c' : '#4f91bc')
      if (p > 0.3) arrow(x, 30, 1, '#d84a2e')
    }
  }
  if (id === 'ember' && index === 2) {
    space()
    sun(24, 22, 14)
    ctx.globalAlpha = p
    for (const y of [16, 22, 28]) {
      for (let x = 42; x < 125; x++) box(x, y + Math.sin(x * 0.42 - phase * 5) * 2, 1, 2, yellow)
    }
    oval(133, 22, 16, 19, '#f8764888')
    ctx.globalAlpha = 1
    box(126, 8, 14, 28, p ? gold : '#a7b0c7')
    box(127, 9, 12, 26, '#11172a')
  }
  if (id === 'dew' && index === 0) {
    sun(139, 10, 6)
    oval(84, 40, 75, 15, '#54657b')
    oval(84, 37, 72, 13, '#9ba9ae')
    const r = Math.sqrt(waterBalance(p).liquid / 100)
    oval(84, 33, 51 * r, 7 * r, water)
    oval(84, 32, 47 * r, 5 * r, '#61d8ef')
    box(78 + Math.sin(phase * 2) * 3, 31, 9, 1, white)
    if (p) for (const x of [64, 83, 102]) arrow(x, 20 - 3 * Math.sin(phase * 2 + x), 1, '#287098')
  }
  if (id === 'dew' && index === 1) {
    box(0, 37, 168, 7, '#b57857')
    oval(84, 39, 40, 3, '#815049')
    box(56, 9, 56, 31, ink)
    box(58, 11, 52, 27, '#bdfffcdf')
    box(61, 16, 3, 19, white)
    box(54, 4, 60, 8, ink)
    box(56, 5, 56, 5, '#9c96ae')
    box(56, 5, 56 * p, 5, '#71d8fd')
    for (let i = 0; i < droplets(p); i++) drop(65 + 8 * i, 15 + (i % 2) + Math.sin(phase * 3 + i))
  }
  if (id === 'dew' && index === 2) {
    for (const x of [0, 84]) {
      shape(x ? '#64768b' : '#b56741', x, 13, x + 83, 40, x + 83, 44, x, 44)
      line(x, 12, x + 82, 39, x ? '#a9b4bf' : '#92ce59', 4)
      for (let dx = 5; dx < 42; dx += 6) box(x + dx, 30 + (dx % 10), 3, 2, x ? '#4d5974' : '#8c4c3b')
      const { rain, soil, stone, soaked } = runoff(p)
      for (let i = 0; i < rain; i++) {
        const dx = 7 + i * 8
        const y = (phase * 28 + dx * 3) % (10 + dx / 3)
        line(x + dx, y, x + dx - 2, y + 4, water, 2)
      }
      const flow = x ? stone : soil
      if (flow) {
        line(x + 10, 13, x + 80, 36, water, 1 + flow / 3)
        const dx = 11 + ((phase * flow * 6) % 65)
        box(x + dx, 10 + dx / 3, 4, 1, mint)
      }
      if (!x) for (let i = 0; i < soaked; i++) arrow(6 + i * 9, 18 + i * 3, -1, '#72ebfe')
    }
  }
  if (id === 'volt') {
    box(0, 0, 168, 44, '#374366')
    for (let x = 4; x < 168; x += 8) for (let y = 2; y < 44; y += 8) box(x, y, 1, 1, '#707894')
    if (index === 0) {
      box(32, 10, 98, 3, '#ec8b51')
      box(32, 10, 3, 27, '#ec8b51')
      box(127, 10, 3, 27, '#ec8b51')
      box(32, 34, 98, 3, '#ec8b51')
      box(67, 9, 22, 5, '#374366')
      const open = p > 0
      line(66, 10, 88, open ? 5 - 5 * p : 10, white, 2)
      if (!open) {
        for (let i = 0; i < 6; i++) {
          const u = (phase * 25 + i * 15) % 90
          box(35 + u, 10, 3, 2, yellow)
          box(125 - u, 34, 3, 2, yellow)
        }
      }
      for (const x of [66, 89]) oval(x, 11, 3, 3, gold)
      box(22, 13, 23, 20, ink)
      box(24, 15, 19, 16, '#3fa996')
      box(24, 15, 19, 6, gold)
      spark(33, 18)
      box(31, 26, 5, 1, white)
      if (!open) oval(128, 14, 18, 17, '#ffcf5344')
      oval(128, 14, 11, 11, ink)
      oval(128, 14, 9, 9, open ? '#a2c1d0' : yellow)
      oval(125, 11, 3, 3, white)
      box(122, 22, 13, 9, ink)
      for (const y of [23, 26, 29]) box(123, y, 11, 1, '#8ca1bb')
    } else {
      for (const x of index === 1 ? [84] : [42, 126]) {
        box(x - 30, 9, 60, 11, ink)
        box(x - 29, 10, 58, 9, '#7a8da7')
        box(x - 29, 11, 58, 3, '#c6dce4')
        const turns = index === 2 && x === 126 ? coilTurns(p) : 6
        for (let i = 0; i < turns; i++) {
          const d = -21 + (42 * i) / (turns - 1)
          line(x + d, 6, x + d - 3, 20, brick, 4)
          line(x + d, 7, x + d - 3, 19, gold, 2)
        }
        if (index === 2) {
          const pull = turns / 12
          box(x - 22, 27, 44, 8, ink)
          box(x - 21, 28, 42 * pull, 6, yellow)
          box(x - 21, 28, 42 * pull, 1, white)
        }
      }
      if (index === 1) {
        for (const x of [28, 40, 127, 139]) {
          oval(x, 36, 5, 5, ink)
          oval(x, 36, 4, 4, x < 84 ? '#d8905c' : '#6ebfdf')
          oval(x - 1, 35, 1, 1, white)
        }
        for (const x of [59, 76, 92]) {
          const y = x < 59 + clips(p) * 16 ? 23 : 35
          box(x, y, 14, 6, white)
          box(x + 1, y + 1, 12, 4, '#374366')
          box(x + 3, y + 2, 11, 1, white)
        }
      }
    }
  }
  if (id === 'stone') {
    if (index === 0) {
      shape('#54435a', 6, 44, 67, 6, 101, 6, 162, 44)
      shape('#846179', 6, 44, 67, 6, 75, 6, 52, 38)
      shape('#332f49', 112, 44, 99, 7, 162, 44)
      for (const [x, y, xx, yy] of [
        [68, 6, 94, 6],
        [77, 7, 88, 18],
        [88, 18, 70, 28],
        [70, 28, 98, 44],
      ]) {
        line(x - 3, y, xx - 3, yy, '#e7442c', 10)
        line(x, y, xx, yy, '#ffc147', 4)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 44 - 39 * p, 168, 44)
        ctx.clip()
        line(x - 3, y, xx - 3, yy, '#2f3248', 10)
        line(x, y, xx, yy, '#5d6374', 4)
        ctx.restore()
      }
    } else {
      for (const [y, c] of [
        [0, '#584056'],
        [7, '#935451'],
        [13, '#cd7950'],
        [31, '#a35944'],
        [38, '#77424b'],
      ] as const)
        box(0, y, 168, 44 - y, c)
      box(0, 13, 168, 18, index === 1 ? '#8e4f30' : '#dec496')
      if (index === 1) {
        for (let y = 13; y < 31; y += 4)
          for (let x = (y % 3) - 4; x < 168; x += 5) {
            const c = (x + y) % 3 ? '#f0aa52' : '#ffd693'
            const packed = y + (21 - y) * p * 0.32
            if (p >= 0.65) box(x, packed, 5, 3, c)
            else oval(x, packed + 1, 2, 1, c)
          }
      } else {
        for (let x = 0; x < 168; x++) {
          if ((x * 71) % 168 >= 168 * p) continue
          box(x, 13, 1, 18, white)
          box(x, 21 + Math.sin(x / 8) * 4 + Math.sin(x / 3), 1, 2, '#aeabbe')
        }
      }
      if (p)
        for (const x of [37, 83, 129]) {
          arrow(x, 1 + p * 4, -1, yellow)
          arrow(x, 41 - p * 4, 1, yellow)
        }
    }
  }
  if (id === 'luna') {
    const { hours, gain, loss } = drift(p)
    const day = hours / 24
    const clock = (x: number, y: number, lead: boolean) => {
      oval(x, y, 9, 9, ink)
      oval(x, y, 7, 7, white)
      const angle = day * Math.PI * 2
      line(x, y, x + 5 * Math.sin(angle), y - 5 * Math.cos(angle), ink)
      const hand = angle + (lead ? day * 1.4 : 0)
      line(x, y, x + 5 * Math.sin(hand), y - 5 * Math.cos(hand), '#d54e36', 2)
      if (lead && hours) {
        oval(x + 12, y - 5, 4, 4, ink)
        spark(x + 12, y - 5, yellow)
      }
    }
    if (index === 0) {
      shape('#5b6795', 38, 44, 98, 6, 118, 6, 164, 44)
      shape('#8794be', 38, 44, 98, 6, 118, 6, 91, 44)
      shape(white, 73, 22, 98, 6, 118, 6, 136, 21, 113, 17, 103, 23, 96, 15)
      clock(33, 31, false)
      clock(107, 11, true)
    } else if (index === 1) {
      box(0, 39, 168, 5, '#6f7185')
      box(13, 22, 48, 17, ink)
      box(16, 25, 42, 14, '#9eacba')
      const x = 85 + 42 * day
      if (hours) for (const y of [11, 15, 19]) line(x - 40 + (y % 5), y, x - 24, y, white)
      shape(ink, x - 27, 9, x - 20, 9, x - 12, 15, x + 17, 15, x + 27, 22, x - 17, 22)
      shape(white, x - 23, 11, x - 20, 11, x - 13, 16, x + 16, 16, x + 23, 20, x - 16, 20)
      clock(x, 11, false)
      clock(36, 29, true)
    } else {
      space()
      oval(12, 55, 44, 47, mint)
      oval(12, 55, 43, 45, water)
      oval(10, 27, 14, 9, '#5ccd81')
      oval(21, 37, 6, 7, '#5ccd81')
      for (const x of [71, 103]) {
        box(x, 8, 24, 12, white)
        for (let k = 0; k < 4; k++) box(x + 1 + 6 * k, 9, 5, 10, '#4c65b4')
      }
      clock(99, 14, false)
      spark(60, 31, mint)
      box(65, 28, 90, 6, ink)
      box(65, 28, gain * 2, 6, '#53d6a3')
      box(65 + 2 * (gain - loss), 28, loss * 2, 6, '#fa805f')
      box(65, 36, 2 * (gain - loss), 3, white)
    }
  }
}

function portrait(id: Id, form: boolean) {
  // The art cache returns a shared canvas. Never reparent it out of another view.
  const sprite = creature(id, form)
  const ctx = sheet(sprite.width, sprite.height)
  ctx.drawImage(sprite, 0, 0)
  ctx.canvas.setAttribute('aria-hidden', 'true')
  return ctx.canvas
}

export function renderStudy(
  g: Game,
  id: Id,
  lessonIndex: number,
  container: HTMLElement,
  onSave: (correct: boolean) => void,
  onDone: () => void,
): void {
  const partner = g.team.find((m) => m.id === id)
  const lesson = lessons[id][lessonIndex]
  if (!partner || !lesson || lessonIndex > partner.mastery) {
    onDone()
    return
  }
  const oldName = shownName(partner)
  const review = lessonIndex < partner.mastery
  const prize = species[id].moves[lessonIndex + 1]
  const [action, result] = trials[id][lessonIndex]
  const paper = document.createElement('section')
  paper.className = 'study'
  paper.innerHTML = `
    <header>
      <div><small>${species[id].domain}</small><h2>${lesson.title}</h2></div>
      <div class="study-rank"></div>
      <button class="study-close" type="button" aria-label="Close lesson">×</button>
    </header>
    <div class="study-guide"><div><b>${oldName}</b> ${lesson.clue}</div></div>
    <div class="study-test">
      <div class="trial-scene"></div>
      <label class="trial-control">
        <span></span><input type="range" min="0" max="100" value="0">
      </label>
      ${id === 'pip' && lessonIndex === 2 ? '<label class="trial-control">Both lamps<input type="range" min="0" max="100" value="100"></label>' : ''}
      <div class="trial-line">
        <output></output>
        <button type="button"></button>
      </div>
      <div class="trial-summary" role="status"></div>
    </div>
    <section class="study-quiz">
      <h3>${lesson.question}</h3>
      <div class="study-options"></div>
      <div class="study-hint" role="status"></div>
      <div class="study-prize">${review ? 'Review' : 'Learn'} <b>${ALPHA ? lesson.title : prize}</b>${review || ALPHA ? '' : ' · +6 XP'}</div>
    </section>`
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => paper.querySelector<T>(selector)!
  const mastery = () => {
    find('.study-rank').innerHTML = `<small>Mastery ${partner.mastery}/3</small><div aria-hidden="true">${[
      1, 2, 3,
    ]
      .map((n) => `<i class="${n <= partner.mastery ? 'is-filled' : ''}"></i>`)
      .join('')}</div>`
  }
  mastery()
  find('.study-close').onclick = onDone
  find('.study-guide').prepend(portrait(id, shownEvolved(partner)))

  const ctx = sheet(168, 44)
  ctx.canvas.setAttribute('aria-hidden', 'true')
  const toggle = find<HTMLButtonElement>('.study-test button')
  find('.trial-scene').append(ctx.canvas)
  const input = find<HTMLInputElement>('.trial-control input')
  const lamp = paper.querySelector<HTMLInputElement>('.trial-control + .trial-control input')
  const readout = find('output')
  const note = find('.trial-summary')
  const initial = reading(id, lessonIndex, 0, 1)
  find('.trial-control span').textContent = initial.label
  ctx.canvas.title = 'Drag left or right to adjust ' + initial.label.toLowerCase()
  const quiet =
    document.documentElement.classList.contains('quiet') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  let phase = 0
  let frameId = 0
  let animateUntil = 0
  const level = () => input.valueAsNumber / 100
  const brightness = () => (lamp ? lamp.valueAsNumber / 100 : 1)
  const paint = () => drawTrial(ctx, id, lessonIndex, level(), brightness(), phase)
  // Animate the changed condition briefly. An idle or closed study costs
  // no animation frames, and the controls still work with reduced motion.
  function frame(now: number) {
    frameId = 0
    if (!paper.isConnected || now > animateUntil) return
    if (now / 1000 - phase > 1 / 24) {
      phase = now / 1000
      paint()
    }
    frameId = requestAnimationFrame(frame)
  }
  function update() {
    const p = level()
    const full = p === 1 && brightness() === 1
    const current = reading(id, lessonIndex, p, brightness())
    readout.textContent = current.text
    input.setAttribute('aria-valuetext', input.value + '% · ' + current.text)
    toggle.textContent = full ? '↺ Reset' : '▶ ' + action
    let observation = full ? result : ''
    if (lamp) {
      lamp.setAttribute('aria-valuetext', lamp.value + '% · ' + current.text)
      if (brightness() <= 2 / 3) observation = 'In dimmer light, extra CO₂ makes no difference.'
      else if (p === 0) observation = 'Try dimming both lamps, then turn them back up.'
      else if (!full) observation = 'Only the right plant has extra carbon dioxide.'
    }
    if (id === 'dew' && lessonIndex === 2 && !full && runoff(p).rain) {
      const { soaked } = runoff(p)
      observation = `The soil soaked up ${soaked} drops. The stone took in none.`
    }
    if (id === 'luna' && lessonIndex === 2 && partner?.mastery === 3)
      observation = orbitReading(p) + ' · Uses a finer estimate than the rounded lesson values.'
    if (note.textContent !== observation) note.textContent = observation
    paint()
    if (!quiet && (id === 'pip' || id === 'dew' || id === 'ember' || (id === 'volt' && !lessonIndex))) {
      animateUntil = performance.now() + 4000
      if (!frameId) frameId = requestAnimationFrame(frame)
    }
  }
  function showTrial(run: boolean) {
    input.value = run ? '100' : id === 'pip' && lessonIndex === 0 ? '65' : '0'
    if (lamp) lamp.value = '100'
    update()
  }
  toggle.onclick = () => showTrial(level() !== 1 || brightness() !== 1)
  input.oninput = update
  if (lamp) lamp.oninput = update
  // The scene and native slider address the same reversible control. Neither
  // submits an answer, so a player can investigate during a battle for free.
  function scrub(e: PointerEvent) {
    const rect = ctx.canvas.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    // Press the switch itself to flip it, or slide over the whole circuit
    // to inspect how even a small opening interrupts the loop.
    if (id === 'volt' && !lessonIndex && e.type === 'pointerdown' && x > 0.35 && x < 0.58) {
      showTrial(!level())
      return
    }
    input.value = String(Math.round(100 * Math.max(0, Math.min(1, (x - 0.04) / 0.92))))
    update()
  }
  ctx.canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    ctx.canvas.setPointerCapture(e.pointerId)
    scrub(e)
  }
  ctx.canvas.onpointermove = (e) => {
    if (ctx.canvas.hasPointerCapture(e.pointerId)) scrub(e)
  }
  showTrial(false)
  const quiz = find('.study-quiz')
  const options = find('.study-options')
  let complete = false
  lesson.choices.forEach((choice, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.innerHTML = `<span aria-hidden="true">${'ABC'[index]}</span>${choice}`
    button.onclick = () => {
      if (complete || button.disabled) return
      const correct = index === lesson.answer
      const message = withoutEvolution(answer(g, id, lessonIndex, index))
      onSave(correct)
      showTrial(true)
      if (!correct) {
        button.disabled = true
        button.querySelector('span')!.textContent = '×'
        const hint = find('.study-hint')
        hint.textContent = message
        options.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true })
        hint.scrollIntoView({ block: 'nearest' })
        return
      }
      complete = true
      const changed = shownName(partner) !== oldName
      const unlocked = review
        ? []
        : readyProjects(g).filter((p) => p.needs.some((n) => n.id === id && n.lesson === lessonIndex + 1))
      mastery()
      quiz.innerHTML = `
        <article tabindex="-1" aria-describedby="study-reward">
          <strong>Correct! ${choice}</strong> ${lesson.why}
        </article>
        ${changed ? '<div class="study-evolution" aria-hidden="true">➜</div>' : ''}
        <div class="study-prize" id="study-reward">${review ? 'Review complete' : ALPHA ? 'You learned: ' + lesson.title : message}</div>
        ${(ALPHA ? [] : unlocked).map((p) => '<div class="study-prize">Fieldwork ready · ' + p.title + '</div>').join('')}
        <button type="button" class="study-done">Continue</button>`
      if (changed) {
        find('.study-evolution').prepend(portrait(id, false))
        find('.study-evolution').append(portrait(id, true))
      }
      find('.study-done').onclick = onDone
      find('article').focus({ preventScroll: true })
      find('.study-done').scrollIntoView({ block: 'nearest' })
    }
    options.append(button)
  })
  container.replaceChildren(paper)
  container.scrollTop = 0
}
