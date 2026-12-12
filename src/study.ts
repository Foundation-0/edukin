import { answer, evolved, nameOf, species, type Game, type Id } from './game'
import { readyProjects } from './fieldwork'
import { lessons } from './lessons'
import { creature } from './art/creatures'
import { painter, sheet, type Ctx } from './art/pixel'
import './study.css'

// A player can repeat a demonstration without spending a turn or recording an answer.
type Trial = [action: string, observation: string]
const trials: Record<Id, Trial[]> = {
  pip: [
    ['Check for sugar', 'The sunny plant makes more sugar.'],
    ['Shade one plant', 'Same water, different light.'],
    ['Add carbon dioxide', 'The seedlings make sugar faster.'],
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

function drawTrial(ctx: Ctx, id: Id, index: number, after: boolean) {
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
  function counter(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      box(x, y - 5 * i, 9, 5, ink)
      box(x + 1, y - 5 * i + 1, 7, 3, yellow)
      box(x + 1, y - 5 * i + 1, 7, 1, white)
    }
  }

  sky()
  if (id === 'pip') {
    if (index !== 2) sun(152, 9, 6)
    for (const x of [42, 126]) {
      if (x === 42 && (index === 0 || (index === 1 && after))) {
        box(0, 0, 84, 44, '#484466')
        for (let i = 0; i < 84; i += 14) box(i, 0, 1, 44, '#38374e')
        box(81, 0, 3, 44, '#725368')
      } else if (index === 2) {
        box(x - 2, 0, 4, 5, ink)
        box(x - 10, 4, 20, 4, ink)
        box(x - 8, 6, 16, 2, yellow)
        shape('#ffffac66', x - 8, 8, x + 8, 8, x + 19, 35, x - 19, 35)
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
      if (index === 1) drop(x + 19, 31)
      if ((index === 0 && x === 126 && after) || index === 2) {
        counter(x + 17, 31, after ? 4 : 1)
        if (after) spark(x + 21, 11, white)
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
      if (after) {
        line(x - 2, 19, x + (d < 0 ? -2 : 12) - 2, d < 0 ? 16 : 3, '#ff622dca', 5)
        if (d > 0) for (const y of [1, 7, 13]) line(120, 8, 128, y, '#bd4335', 2)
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
    for (let x = 62; x < 107; x += 5) box(x, 34, 3, 4, after ? gold : '#7485a1')
    for (const d of [-1, 0, 1]) {
      const x = 84 + d * (after ? 16 : 6)
      const y = after ? 9 : 26
      oval(x, y + Math.abs(d) * 3, 2, 2, after ? '#ec653c' : '#4f91bc')
      if (after) arrow(x, 28, 1, '#d84a2e')
    }
  }
  if (id === 'ember' && index === 2) {
    space()
    sun(24, 22, 14)
    if (after) {
      for (const y of [16, 22, 28]) {
        for (let x = 42; x < 125; x++) box(x, y + Math.sin(x * 0.42) * 2, 1, 2, yellow)
      }
      oval(133, 22, 16, 19, '#f8764888')
    }
    box(126, 8, 14, 28, after ? gold : '#a7b0c7')
    box(127, 9, 12, 26, '#11172a')
  }
  if (id === 'dew' && index === 0) {
    sun(139, 10, 6)
    oval(84, 40, 75, 15, '#54657b')
    oval(84, 37, 72, 13, '#9ba9ae')
    oval(84, 33, after ? 18 : 51, after ? 3 : 7, water)
    oval(84, 32, after ? 15 : 47, after ? 2 : 5, '#61d8ef')
    box(78, 31, 9, 1, white)
    if (after) for (const x of [64, 83, 102]) arrow(x, 19, 1, '#287098')
  }
  if (id === 'dew' && index === 1) {
    box(0, 37, 168, 7, '#b57857')
    oval(84, 39, 40, 3, '#815049')
    box(56, 9, 56, 31, ink)
    box(58, 11, 52, 27, '#bdfffcdf')
    box(61, 16, 3, 19, white)
    box(54, 4, 60, 8, ink)
    box(56, 5, 56, 5, after ? '#71d8fd' : '#9c96ae')
    if (after) for (const x of [70, 79, 90, 101]) drop(x, 15 + (x % 4))
  }
  if (id === 'dew' && index === 2) {
    for (const x of [0, 84]) {
      shape(x ? '#64768b' : '#b56741', x, 13, x + 83, 40, x + 83, 44, x, 44)
      line(x, 12, x + 82, 39, x ? '#a9b4bf' : '#92ce59', 4)
      for (let dx = 5; dx < 42; dx += 6) box(x + dx, 30 + (dx % 10), 3, 2, x ? '#4d5974' : '#8c4c3b')
      if (after) {
        for (let dx = 6; dx < 81; dx += 10) line(x + dx, dx % 11, x + dx - 2, (dx % 11) + 5, water, 2)
        if (x) line(x + 12, 14, x + 80, 36, water, 3)
        else for (const dx of [9, 21, 33]) arrow(dx, 18 + dx / 3, -1, '#72ebfe')
      }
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
      line(66, 10, 88, after ? 1 : 10, white, 2)
      for (const x of [66, 89]) oval(x, 11, 3, 3, gold)
      box(22, 13, 23, 20, ink)
      box(24, 15, 19, 16, '#3fa996')
      box(24, 15, 19, 6, gold)
      spark(33, 18)
      box(31, 26, 5, 1, white)
      if (!after) oval(128, 14, 18, 17, '#ffcf5344')
      oval(128, 14, 11, 11, ink)
      oval(128, 14, 9, 9, after ? '#a2c1d0' : yellow)
      oval(125, 11, 3, 3, white)
      box(122, 22, 13, 9, ink)
      for (const y of [23, 26, 29]) box(123, y, 11, 1, '#8ca1bb')
    } else {
      for (const x of index === 1 ? [84] : [42, 126]) {
        box(x - 30, 9, 60, 11, ink)
        box(x - 29, 10, 58, 9, '#7a8da7')
        box(x - 29, 11, 58, 3, '#c6dce4')
        const stronger = index === 2 && after && x === 126
        for (let d = -21; d <= 21; d += stronger ? 4 : 8) {
          line(x + d, 6, x + d - 3, 20, brick, 4)
          line(x + d, 7, x + d - 3, 19, gold, 2)
        }
        if (index === 2) arrow(x, 37, 1, yellow)
        if (stronger) for (const dx of [-12, 12]) arrow(x + dx, 37, 1, yellow)
      }
      if (index === 1) {
        for (const x of [28, 40, 127, 139]) {
          oval(x, 36, 5, 5, ink)
          oval(x, 36, 4, 4, x < 84 ? '#d8905c' : '#6ebfdf')
          oval(x - 1, 35, 1, 1, white)
        }
        for (const x of [59, 76, 92]) {
          const y = after ? 23 : 35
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
        line(x - 3, y, xx - 3, yy, after ? '#2f3248' : '#e7442c', 10)
        line(x, y, xx, yy, after ? '#5d6374' : '#ffc147', 4)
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
            if (after) box(x, y, 5, 4, c)
            else oval(x, y + 1, 2, 1, c)
          }
      } else if (after) {
        box(0, 13, 168, 18, white)
        for (let x = 0; x < 168; x++) box(x, 21 + Math.sin(x / 8) * 4 + Math.sin(x / 3), 1, 2, '#aeabbe')
      }
      if (after)
        for (const x of [37, 83, 129]) {
          arrow(x, 1, -1, yellow)
          arrow(x, 41, 1, yellow)
        }
    }
  }
  if (id === 'luna') {
    const clock = (x: number, y: number, lead: boolean) => {
      oval(x, y, 9, 9, ink)
      oval(x, y, 7, 7, white)
      line(x, y, x, y - 5, ink)
      line(x, y, x + 4, y + 1, '#d54e36', 2)
      if (lead && after) {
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
      const x = after ? 127 : 85
      if (after) for (const y of [11, 15, 19]) line(73 + (y % 5), y, 93, y, white)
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
      box(65, 28, after ? 76 : 90, 6, '#53d6a3')
      if (!after) box(134, 37, 5, 1, '#fa805f')
      if (!after) box(141, 35, 14, 5, '#fa805f')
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
  const oldName = nameOf(partner)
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
      <button type="button"><span></span></button>
      <div role="status"></div>
    </div>
    <section class="study-quiz">
      <h3>${lesson.question}</h3>
      <div class="study-options"></div>
      <div class="study-hint" role="status"></div>
      <div class="study-prize">${review ? 'Review' : 'Learn'} <b>${prize}</b>${review ? '' : ' · +6 XP'}</div>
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
  find('.study-guide').prepend(portrait(id, evolved(partner)))

  const ctx = sheet(168, 44)
  ctx.canvas.setAttribute('aria-hidden', 'true')
  const toggle = find<HTMLButtonElement>('.study-test button')
  toggle.prepend(ctx.canvas)
  let after = false
  function showTrial(run: boolean) {
    after = run
    drawTrial(ctx, id, lessonIndex, after)
    find('.study-test span').textContent = after ? '↺  Reset' : '▶  ' + action
    find('.study-test div').textContent = after ? result : ''
  }
  toggle.onclick = () => showTrial(!after)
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
      const message = answer(g, id, lessonIndex, index)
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
      const changed = nameOf(partner) !== oldName
      const unlocked = review
        ? []
        : readyProjects(g).filter((p) => p.needs.some((n) => n.id === id && n.lesson === lessonIndex + 1))
      mastery()
      quiz.innerHTML = `
        <article tabindex="-1" aria-describedby="study-reward">
          <strong>Correct! ${choice}</strong> ${lesson.why}
        </article>
        ${changed ? '<div class="study-evolution" aria-hidden="true">➜</div>' : ''}
        <div class="study-prize" id="study-reward">${review ? 'Review complete' : message}</div>
        ${unlocked.map((p) => '<div class="study-prize">Fieldwork ready · ' + p.title + '</div>').join('')}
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
