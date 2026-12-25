import { installFlow } from '../flow'
import type { Trail } from '../trail'
import './expedition.css'
import {
  ArrowLeft,
  Compass,
  Music2,
  VolumeX,
  Wind,
  X,
  ChevronRight,
  Shield,
  Zap,
  Bell,
  Sparkles,
  Binoculars,
} from 'lucide'
import { type Game, active, nameOf, shownEvolved } from '../game'
import { icon, portraitSrc } from '../art/icons'
import { skyBeast } from '../art/sky-beasts'
import { creature } from '../art/creatures'
import { skyScene } from '../art/sky-scenes'
import { chime, playSound } from '../audio'
import { svg } from '../hud'
import { flight, type Cue } from './flight'
import type { Music, Scene } from '../music'
import { createVoyage } from './voyage'
import { logEntries, type LogId } from './air'
import { score } from './music'
import { renderTrial } from './trials'
import { available, insights, mirrored, pour, skyRoute, type Tanks } from './learning'
import { commands, act, islands, leadName, preview, startDuel, type Command } from './encounter'
import { freshSky, freshSeen, ports, flightHp, enemyHp, type Works } from './state'

const cache = new WeakMap<HTMLCanvasElement, string>()
function image(canvas: HTMLCanvasElement) {
  if (!cache.has(canvas)) cache.set(canvas, canvas.toDataURL())
  return cache.get(canvas)!
}
const beast = (i: number, form = false, frame = 0) => image(skyBeast(i, form, frame))
const button = (action: string, label: string, cls = '') =>
  `<button data-sky="${action}" class="${cls}">${label}</button>`
const choice = (action: string, label: string, alt = false) =>
  button(action, label, 'action' + (alt ? ' secondary' : ''))
const nav = (cmd: string, graphic: string, name: string) =>
  `<button class="frame sk-icon" data-sky="${cmd}" aria-label="${name}" title="${name}">${graphic}</button>`

export function expedition(
  g: Game,
  options: {
    persist: () => void
    leave: () => void
    reduced: () => boolean
    storageOff: () => boolean
    /** The game's music, which goes up with the ship (src/music). */
    music?: Music
    /** The world's sky as the music reads it, for the wind where the ship is (m/s). */
    scene?: (wind: number) => Scene
  },
) {
  const sky = (g.sky ??= freshSky())
  const wasAboard = sky.aboard
  sky.aboard = true
  const seen = (sky.seen ??= freshSeen())
  const host = document.createElement('div')
  host.id = 'skybound'
  host.innerHTML = `<canvas id="air" tabindex="0" aria-label="Drag to steer, or use the arrow keys or WASD. Tap an island to fly there on autopilot. E to dock. M opens the sky chart. Tap the ship or press B and your companion blows a dandelion clock from the bow: the seeds show where the air is going."></canvas>
    <div class="sk-hud"></div><div class="sk-front" hidden></div>`
  document.querySelector('main')!.append(host)
  const map = host.querySelector('canvas')!
  const hud = host.querySelector<HTMLElement>('.sk-hud')!
  const front = host.querySelector<HTMLElement>('.sk-front')!
  const soundtrack = score(options.music, () => g.music !== false)
  let musicFed = 0
  const voyage = createVoyage(host, options.reduced)
  let cleanup: (() => void) | undefined,
    close: () => void = back
  let near: number | null = null,
    hover: number | null = null,
    wind = 4,
    scratch: Works | undefined
  let reading = { wind, air: -wind, ground: 0, lift: 0, draft: 0 }
  let mode: 'fly' | 'panel' | 'duel' | 'lens' | 'cine' = 'fly'
  let starting = false,
    cardOpen = false
  /** What the lighthouse scene leads to: the panel that says who joined. */
  let after: (() => void) | null = null
  /** Old saves have no word on it, but a child who has docked or met something in the air can steer. */
  const flown = () => seen.steered === true || seen.arrived.length > 0 || seen.log.length > 0
  let unfold = 0
  let lastFrame = -1
  const pilot = () => (sky.lead === null ? nameOf(active(g)) : leadName(sky, sky.lead))
  const pilotImg = (frame = 0) =>
    sky.lead === null ? portraitSrc(active(g)) : beast(sky.lead, sky.evolved.includes(sky.lead), frame)
  const play = () => soundtrack.play(g.audio, sky.crew, mode === 'duel')
  const sound = (id: Parameters<typeof chime>[0]) => {
    if (g.audio) chime(id)
  }
  const vessel = flight(
    map,
    {
      cue,
      firstArrival: (i) => !seen.arrived.includes(i),
      air: learn,
      // No label for the air the ship is in ("Thermal! Warm air lifts you"), and no advice about landing. The ship
      // climbs, the kin at the bow jumps, the seeds go up, the dock's ring shakes: that is the telling (docs/play.md).
      knows: flown,
      steered() {
        seen.steered = true
        options.persist()
        openHud()
        prompt()
      },
      unlocked: () => seen.unlocked.includes(3),
      open: (i) => available(i, sky.crew),
      land,
      near(i) {
        near = i
        prompt()
      },
      inspected(i) {
        hover = i
        prompt()
      },
      paused: () => mode !== 'fly' || document.hidden,
      reduced: options.reduced,
      progress: () => sky.crew,
      solved: () => sky.solved,
      repairs: () => scratch ?? sky.works,
      wind: () => wind,
      telemetry(sample) {
        reading = sample
        updateGauge()
      },
      // The music goes up with the ship: higher in the sky the figure lifts, rising air leans the tune upward, the
      // wind aloft plays the figure, and speed stands in for walking. Each repaired island adds a little more.
      heard(now) {
        const m = options.music
        if (!m) return
        m.rise(now.lift / 3)
        m.cruising(Math.min(1, (now.speed / 16) * 0.75 + 0.07 * sky.crew.length))
        m.gust(Math.min(1, 0.3 + Math.abs(now.lift) / 4))
        const t = performance.now()
        if (t - musicFed < 900 || !options.scene) return
        musicFed = t
        m.scene({ ...options.scene(now.wind), height: now.height })
      },
      crew: () =>
        sky.lead === null
          ? creature(active(g).id, shownEvolved(active(g)))
          : skyBeast(sky.lead, sky.evolved.includes(sky.lead), 0),
      puffed: () => {
        if (g.audio) playSound('puff')
      },
      teased: () => sound('tap'),
      // A first time, kept with the valley's (docs/play.md): no card, the sketch is in the field book.
      seedsRose() {
        if (!g.play || g.play.firsts['first-sky']) return
        g.play.firsts['first-sky'] = Math.floor(g.living?.t ?? 0)
        if (g.audio) playSound('sketch')
        options.persist()
      },
    },
    sky.port ?? undefined,
  )
  function updateGauge() {
    const meter = hud.querySelector('.sk-meter')
    if (!meter) return
    const signed = (n: number) => (Math.round(n) > 0 ? '+' + Math.round(n) : String(Math.round(n)))
    const text = sky.solved.includes(0)
      ? `Air ${signed(reading.air)} · Wind ${signed(reading.wind)} · Ground ${signed(reading.ground)} m/s`
      : wind === 0
        ? 'Still air'
        : wind > 0
          ? 'Wind blowing east →'
          : '← Wind blowing west'
    if (meter.textContent !== text) meter.textContent = text
  }
  function prompt() {
    const area = hud.querySelector('.sk-prompt')
    if (!area) return
    // The first thing in the sky is how to fly, and only that. Once the child can, the hint is gone for good.
    area.innerHTML = !flown()
      ? '<span class="sk-keys">Drag to fly, or tap an island</span>'
      : near !== null
        ? button('dock', `Dock at ${islands[near].name} ${svg(ChevronRight, 17)}`, 'frame')
        : hover !== null
          ? `<span>${islands[hover].clue}</span>`
          : ''
  }
  /** The goal, the wind and the buttons along the bottom wait until the ship has been steered (or a while has passed). */
  function openHud() {
    clearTimeout(unfold)
    hud.classList.remove('sk-first')
  }
  function controls() {
    const ready = available(3, sky.crew)
    hud.innerHTML = `<div class="sk-place">
      ${button('chart', svg(Compass, 30) + 'Skybound', 'frame sk-title')}
      ${button('chart', icon('star') + (sky.crew.includes(3) ? 'The beacon shines' : ready ? 'Relight Stormcrown' : 'Find the guardians · ' + sky.crew.length + '/3'), 'sk-goal')}
      </div>
      <div class="sk-tools">${nav('music', svg(g.audio ? Music2 : VolumeX), g.audio ? 'Mute game' : 'Enable sound')}${nav('return', svg(ArrowLeft), 'Return to Sunleaf Valley')}</div>
      <div class="sk-dials">${button('lens:0', svg(Wind, 18) + '<span class="sk-meter"></span>', 'sk-instrument')}</div>
      <div class="sk-prompt"></div>
      <div class="sk-bar">
      ${button('crew', `<img class="pixel" src="${pilotImg()}" alt=""><span>${pilot()}<small>Sky crew · ${sky.crew.length}/4</small></span>`, 'frame sk-lead')}
      ${button('lens:0', svg(Binoculars, 26) + '<span>Observe</span>', 'frame sk-short')}
      ${button('chart', icon('map') + '<span>Chart</span>', 'frame sk-short')}
      </div>`
    prompt()
    updateGauge()
  }
  function clear() {
    voyage.clear()
    voyage.dropGo()
    voyage.skip(false, skipScene)
    cleanup?.()
    cleanup = undefined
    scratch = undefined
    front.replaceChildren()
    front.className = 'sk-front'
    vessel.watch(-1)
    vessel.stop()
  }
  function back() {
    clear()
    mode = 'fly'
    front.hidden = true
    hud.inert = map.inert = false
    hud.hidden = false
    controls()
    options.persist()
    map.focus({ preventScroll: true })
    play()
    while (waiting.length) learn(waiting.shift()!)
    maybeUnlock()
  }
  function show(kind: typeof mode, content: string, exit: () => void) {
    clear()
    mode = kind
    close = exit
    front.hidden = false
    hud.inert = map.inert = true
    hud.hidden = kind === 'duel' || kind === 'lens'
    front.classList.add('sk-' + kind)
    front.innerHTML = content
    const panel = front.firstElementChild as HTMLElement
    panel.tabIndex = -1
    panel.focus({ preventScroll: true })
    play()
    return panel
  }
  function panel(title: string, content: string, exit = back, cls = '') {
    return show(
      'panel',
      `<section class="paper sk-paper ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
      <header class="panel-title">${icon('star')}<h1>${title}</h1><button data-sky="close" aria-label="Close">${svg(X)}</button></header>
      <div class="panel-body">${content}</div></section>`,
      exit,
    )
  }
  function chart() {
    const end = sky.crew.includes(3)
    panel(
      'Sky chart',
      `<p>${end ? 'The lighthouse is calling the ferries home. Return to any island to spar or experiment.' : 'The lighthouse has gone dark. Repair the three islands and win their guardians’ trust to reach Stormcrown.'}</p>
      <div class="sk-ports">${islands
        .map((p, i) => {
          const done = sky.crew.includes(i)
          return `<button class="sk-port" aria-label="Fly to ${p.name}" data-sky="fly:${i}">
          <img class="sk-landscape" src="${image(skyScene(i))}" alt="">
          <img class="sk-token pixel ${available(i, sky.crew) ? '' : 'silhouette'}" src="${beast(i, sky.evolved.includes(i))}" alt="">
          <span>${p.name}<small>${done ? 'Restored · Spar again' : !available(i, sky.crew) ? 'Storm · ' + sky.crew.length + '/3 guardians' : sky.solved.includes(i) ? 'Meet ' + p.species : p.clue}</small></span></button>`
        })
        .join('')}</div>
      <p class="sk-tip">Tap an island to fly there. You can also steer with WASD or the arrow keys and press E to land.</p>
      ${
        seen.log.length
          ? `<section class="sk-log" aria-label="Sky log"><h2>Sky log</h2><ul>${(seen.log as LogId[])
              .filter((id) => logEntries[id])
              .map((id) => `<li><b>${logEntries[id][0]}</b>${logEntries[id][1]}</li>`)
              .join('')}</ul></section>`
          : ''
      }
      ${choice('return', 'Return to Sunleaf Valley', true)}${options.storageOff() ? '<p>Storage is off. Keep this tab open to keep playing.</p>' : ''}`,
      back,
      'sk-wide',
    )
  }
  function crew() {
    const lead = button(
      'choose:valley',
      `<img class="pixel" src="${portraitSrc(active(g))}" alt=""><span>${nameOf(active(g))}<small>Valley partner · Uses the island’s move</small></span>${sky.lead === null ? 'Lead' : svg(ChevronRight)}`,
      'sk-row',
    )
    panel(
      'Sky crew',
      `<p>Pick a lead. A guardian evolves after leading one win, even in a rematch.</p>
      ${lead}${sky.crew.map((i) => button('bio:' + i, `<img class="pixel" src="${beast(i, sky.evolved.includes(i))}" alt=""><span>${leadName(sky, i)}<small>${insights[i].title} · ${islands[i].skill}</small></span>${sky.lead === i ? 'Lead' : svg(ChevronRight)}`, 'sk-row')).join('')}
      ${sky.crew.length ? `<p>After each valley win your sky crew restores up to ${sky.crew.length * 2} HP to your active partner.</p>` : '<p>Repair an island, then ring the skybell in battle to welcome a guardian aboard.</p>'}
      ${choice('chart', 'Choose an island')}`,
    )
  }
  function bio(i: number) {
    const p = islands[i],
      evolved = sky.evolved.includes(i)
    panel(
      leadName(sky, i),
      `${postcard(i, evolved)}
      <h2>${insights[i].title}</h2><p>${insights[i].fact}</p>
      <p><b>${p.skill}</b> · ${['Three spins deal 7 damage each.', 'Deal 12 damage and heal up to 12 HP.', 'Reflect the full incoming hit and deal 8 more damage.', 'Three pulses deal 9 damage each and block 9.'][i]}</p>
      <p>${evolved ? 'Evolved · +6 HP and +3 Slipstream damage.' : 'Lead a winning duel to evolve into ' + p.form + '.'}</p>
      ${choice('choose:' + i, 'Fly with ' + leadName(sky, i))}${choice('lens:' + i, 'Observe ' + p.name, true)}`,
      crew,
    )
  }
  function postcard(i: number, form = false) {
    return `<div class="sk-postcard"><img class="sk-landscape" src="${image(skyScene(i))}" alt=""><img class="pixel sk-hero" src="${beast(i, form)}" alt=""></div>`
  }
  // ---- The voyage: ceremonies, discoveries and the sky log ----------------------------------------------
  const skipScene = () => vessel.skip()
  function enterScene(skippable = true) {
    clear()
    voyage.hushLog()
    mode = 'cine'
    close = skipScene
    front.hidden = true
    hud.inert = true
    hud.hidden = true
    map.inert = false
    if (skippable) voyage.skip(true, skipScene)
    play()
  }
  function leaveScene() {
    voyage.skip(false, skipScene)
    voyage.clear()
    mode = 'fly'
    close = back
    hud.inert = map.inert = false
    hud.hidden = false
    controls()
    options.persist()
    map.focus({ preventScroll: true })
    play()
  }
  /** The chart card was answered: whatever is left of the scene is over, and the ship is the player's again. */
  function endCeremony() {
    cardOpen = false
    vessel.finish()
    if (mode === 'cine') leaveScene()
  }
  function learn(id: LogId) {
    if (seen.log.includes(id) || mode !== 'fly') return
    seen.log.push(id)
    options.persist()
    sound('learn')
    voyage.log(id)
  }
  /** Three guardians aboard: the storm draws apart. The lighthouse behind it is still dark. */
  function maybeUnlock() {
    if (starting || mode !== 'fly' || vessel.busy() || sky.duel) return
    if (![0, 1, 2].every((i) => sky.crew.includes(i)) || seen.unlocked.includes(3)) return
    enterScene()
    vessel.unlock()
  }
  function cue(c: Cue) {
    const bell = (name: Parameters<typeof soundtrack.cue>[0], i = 0) => {
      if (g.audio) soundtrack.cue(name, i)
    }
    if (c.kind === 'approach') {
      // The island's sign pops and its guardian looks out (flight.ts). Nothing is written over the sky.
      if (mode === 'fly') bell('island', c.i)
    } else if (c.kind === 'bump') {
      bell('bump')
    } else if (c.kind === 'landing') {
      enterScene()
      if (!seen.arrived.includes(c.i)) seen.arrived.push(c.i)
      if (c.i === 3) voyage.dropChip()
      options.persist()
      if (c.into) learn2('headwind')
    } else if (c.kind === 'mark') {
      mark(c)
    } else if (c.kind === 'end') {
      if (c.scene === 'takeoff') {
        starting = false
        leaveScene()
        maybeUnlock()
      } else if (c.scene === 'bloom') {
        voyage.skip(false, skipScene)
        const i = c.i!
        close = back
        voyage.go((sky.crew.includes(i) ? 'Spar with ' : 'Meet ') + islands[i].species, () => begin(i))
      } else if (c.scene === 'relight') {
        const next = after
        after = null
        leaveScene()
        next?.()
      } else if (c.scene === 'unlock') {
        if (!seen.unlocked.includes(3)) seen.unlocked.push(3)
        options.persist()
        voyage.skip(false, skipScene)
        if (!cardOpen) leaveScene()
      }
      // A landing ends by opening the island's panel, which takes over the screen.
    }
  }
  // The headwind note waits until the island panel is closed and the ship is flying again.
  const waiting: LogId[] = []
  function learn2(id: LogId) {
    if (!seen.log.includes(id) && !waiting.includes(id)) waiting.push(id)
  }
  function mark(c: Extract<Cue, { kind: 'mark' }>) {
    const bell = (name: Parameters<typeof soundtrack.cue>[0], i = 0) => {
      if (g.audio) soundtrack.cue(name, i)
    }
    const n = c.name
    if (c.scene === 'takeoff') {
      if (n === 'horn') bell('horn')
      else if (n === 'ropes') sound('tap')
      else if (n === 'sun') bell('swell')
      else if (n.startsWith('island:')) {
        bell('island', Number(n.slice(7)))
      } else if (n === 'title') voyage.title('The Sky Islands', 'Four islands are waiting')
    } else if (c.scene === 'landing') {
      if (n === 'ropes') sound('tap')
      else if (n === 'bump') bell('bump')
      else if (n === 'lamps') bell('lamp')
      else if (n === 'cheer') {
        bell('cheer')
        sound('catch')
      }
    } else if (c.scene === 'bloom') {
      if (n.startsWith('tree:')) bell('drop', 3 + Number(n.slice(5)))
      else if (n === 'bells') bell('pool', sky.works.tanks[0])
      else if (n.startsWith('pair:')) bell('lamp')
      else if (n === 'ferry') bell('horn')
      else if (n === 'guardian') sound('catch')
    } else if (c.scene === 'relight') {
      if (n === 'ready') voyage.go('Light the lighthouse', () => {
        vessel.strike()
        voyage.skip(true, skipScene)
      })
      else if (n === 'lamp') bell('lamp')
      else if (n === 'beam') bell('swell')
      else if (n === 'fanfare') {
        bell('fanfare')
        voyage.banner({ title: 'The lighthouse shines again', ms: 4200 })
      }
    } else if (c.scene === 'unlock') {
      if (n.startsWith('thread:')) bell('island', Number(n.slice(7)))
      else if (n === 'part') {
        bell('swell')
        voyage.banner({ title: 'A way through the storm', ms: 2400 })
      } else if (n === 'card') {
        voyage.clear()
        // The storm stands open by now, and the route is on the chart: that is the moment it counts as seen.
        if (!seen.unlocked.includes(3)) seen.unlocked.push(3)
        options.persist()
        cardOpen = true
        voyage.card({
          names: islands.map((p) => p.name),
          known: [0, 1, 2],
          fresh: 3,
          line: 'Three guardians have opened a path. The lighthouse is still dark.',
          fly() {
            endCeremony()
            voyage.dropChip()
            vessel.flyTo(3)
          },
          later() {
            endCeremony()
            voyage.chip('Fly to Stormcrown', () => vessel.flyTo(3))
          },
        })
      }
    }
  }
  function land(i: number) {
    sky.port = i
    options.persist()
    sound('learn')
    const p = islands[i],
      solved = sky.solved.includes(i),
      done = sky.crew.includes(i)
    if (!available(i, sky.crew)) {
      panel(
        p.name,
        `${postcard(i)}<h2>The storm is too thick</h2>
        <p>Three guardians know a passage. Find ${ports
          .slice(0, 3)
          .filter((j) => !sky.crew.includes(j))
          .map((j) => islands[j].species)
          .join(', ')} to open it.</p>
        ${choice('chart', 'Find the missing guardians')}`,
      )
      return
    }
    panel(
      p.name,
      `${postcard(i)}<h2>${p.species}</h2>
      <p>${done ? p.voice : solved ? p.after : p.story}</p>
      ${solved ? `<p><b>${insights[i].title}</b> · ${insights[i].fact}</p>` : ''}
      ${choice((solved ? 'duel:' : 'trial:') + i, solved ? (done ? 'Spar with ' : 'Duel ') + p.species : p.clue)}
      ${solved ? choice('trial:' + i, 'Try the puzzle again', true) : ''}`,
      back,
      'sk-story',
    )
  }
  function trial(i: number) {
    const pane = panel(islands[i].clue, '<div class="sk-trial"></div>', () => land(i), 'sk-wide')
    const adjusted = structuredClone(sky.works)
    scratch = adjusted
    cleanup = renderTrial(pane.querySelector('.sk-trial')!, i, {
      reduced: options.reduced(),
      sound,
      ring: (level) => {
        if (g.audio) soundtrack.cue('pool', level)
      },
      drop: (n) => {
        if (g.audio) soundtrack.cue('drop', n)
      },
      guardian: islands[i].species,
      changed(stage: number, values: Works) {
        if (i === 3) return
        if (stage === 0) {
          adjusted.sails = values.sails
          adjusted.turns = values.turns
        }
        if (stage === 1) adjusted.tanks = [...values.tanks]
        if (stage === 2) adjusted.lights = [...values.lights]
      },
      solved() {
        if (!sky.solved.includes(i)) sky.solved.push(i)
        sky.works = adjusted
        options.persist()
        // The island answers first. At Stormcrown its answer is the lighthouse, and that comes last of all.
        if (i < 3) celebrate(i)
        else begin(i)
      },
    })
  }
  /** What the repair does, played on the island itself before anyone is met or any bell is rung. */
  function celebrate(i: number) {
    enterScene()
    vessel.celebrate(i)
  }
  function begin(i: number) {
    if (!startDuel(sky, i)) return
    sound('battle')
    options.persist()
    duel()
  }
  function withdraw() {
    panel(
      'Leave this duel?',
      `<p>The island repair will stay. Come back to start the duel with full HP.</p>
       ${choice('continue', 'Keep battling')}${choice('retreat', 'Leave duel', true)}`,
      () => duel(),
    )
  }
  const bonus = () => active(g).mastery
  function duel(delta?: { self: number; enemy: number }) {
    const b = sky.duel!,
      i = b.island,
      p = islands[i],
      view = preview(sky, bonus())
    const stat = (
      name: string,
      hp: number,
      max: number,
      info: string,
    ) => `<div class="sk-stat frame"><div>${name}<small>${hp}/${max}</small></div>
      <em><i style="width:${(hp / max) * 100}%;background:${hp / max > 0.4 ? '#79e89a' : '#ffd565'}"></i></em><small>${info}</small></div>`
    const spark = (n: number) => `<i class="sk-spark ${b.charge >= n ? 'lit' : ''}"></i>`
    const field = show(
      'duel',
      `<section class="sk-arena" aria-label="Guardian duel">
      <div class="sk-pit">
        <img class="sk-landscape" src="${image(skyScene(i))}" alt="">
        <div class="sk-stats">
          ${stat(pilot(), b.hp, flightHp(sky), '<span class="sk-sparks">' + spark(1) + spark(2) + '</span>' + b.charge + '/2 sparks')}
          ${stat(p.species, b.wild, enemyHp[i], view.ringing ? 'Ready to join' : view.intent + ' · ' + view.hit + ' damage')}
        </div>
        ${[pilotImg(), beast(i)]
          .map((url, j) => {
            const diff = j ? delta?.enemy : delta?.self
            return `<div class="sk-fighter ${j ? 'sk-enemy' : 'sk-self'} ${delta ? 'sk-swing' : ''}"><img class="pixel" src="${url}" alt="">${diff ? `<b>${diff > 0 ? '+' : ''}${diff}</b>` : ''}</div>`
          })
          .join('')}
      </div>
      <div class="sk-moves">
        <div class="sk-line"><b>Turn ${b.round}</b><span role="status"></span>${button('withdraw', 'Leave')}</div>
        <div class="sk-actions">${commands
          .map((key, j) => {
            const m = view.moves[key]
            return `<button data-sky="move:${key}" class="sk-command ${key}" ${m.enabled ? '' : 'disabled'} aria-keyshortcuts="${j + 1}">
            ${svg([Zap, Shield, Sparkles, Bell][j], 26)}<span>${m.name}<small>${key === 'special' && !m.enabled ? 'Needs 2 sparks' : m.hint}</small></span></button>`
          })
          .join('')}</div>
      </div></section>`,
      withdraw,
    )
    field.querySelector('[role=status]')!.textContent = b.message
    installFlow(field.querySelector('.sk-pit')!, {
      turn: b.round,
      theme: i,
      reduced: options.reduced(),
      sound,
      canCatch: view.ringing,
      route: view.moves.special.enabled ? skyRoute(sky.lead ?? i, b.round) : null,
      finish: (trail) => turn(view.moves.special.enabled ? 'special' : 'rush', trail),
      catch: () => turn('ring'),
    })
  }
  function turn(cmd: Command, trail?: Trail) {
    const b = sky.duel!
    const { island: i, hp, wild } = b
    const result = act(sky, cmd, bonus(), trail)
    if (result.status === 'invalid') return
    options.persist()
    if (result.status === 'turn') {
      sound(cmd === 'special' ? 'learn' : cmd === 'guard' ? 'heal' : 'hit')
      duel({ self: b.hp - hp, enemy: b.wild - wild })
    } else if (result.status === 'lost') {
      sound('miss')
      panel(
        'Back on deck',
        `${postcard(i)}<p>Guard when ${islands[i].species} winds up for a big hit. Use your two sparks to strike back.</p>
        ${choice('duel:' + i, 'Retry with full HP')}${choice('close', 'Keep flying', true)}`,
      )
    } else if (result.status === 'won') {
      sound('catch')
      const p = islands[i],
        evo = result.evolved
      const joined = () => panel(
        result.first ? p.species + ' joined!' : 'Sparring victory',
        `${postcard(i, sky.evolved.includes(i))}
        ${result.first ? `<p>${p.after} ${p.voice}</p><p><b>${p.species}</b> leads your crew. ${p.skill} is ready for the next duel.</p>` : ''}
        ${evo !== null ? `<div class="sk-growth"><img class="pixel" src="${beast(evo)}" alt="">${svg(ChevronRight)}<img class="pixel" src="${beast(evo, true)}" alt=""><span>${islands[evo].species} evolved into ${islands[evo].form}!</span></div>` : ''}
        ${result.first && sky.crew.length === 3 ? '<h2>Something is happening at Stormcrown.</h2>' : ''}
        ${result.first ? choice('lens:' + i, ['Try the wind gauge', 'Test the sluice gates', 'Change the signal', 'Trace the beacon'][i]) : ''}
        ${choice('close', result.first && sky.crew.length === 3 ? 'Go and see' : 'Keep flying', result.first)}`,
        back,
        'sk-story',
      )
      if (result.first && i === 3) {
        // Everything is mended and the lamp is still dark: the child lights it, and then hears who joined.
        after = joined
        enterScene(false)
        vessel.relight()
      } else joined()
    }
  }
  // The field lens keeps the actual flight renderer running. Sandbox changes to
  // a repaired site last for this observation. Wind also acts on the next flight.
  function observe(i: number) {
    const known = sky.solved.includes(i)
    const site = islands[i]
    const tabs = ['Wind', 'Water', 'Light', 'Beacon']
    const glass = show(
      'lens',
      `<section aria-label="Observe the islands">
      <div class="sk-strip"><div class="frame sk-switch">${tabs.map((title, j) => `<button aria-pressed="${i === j}" data-sky="lens:${j}">${title}</button>`).join('')}</div>
      ${nav('close', svg(X), 'Stop observing')}</div>
      <div class="sk-board frame"><h2>${site.name}</h2>
      <div class="sk-changes"></div>
      <div class="sk-reading" role="status"></div>
      ${!known ? button('fly:' + i, 'Visit island ' + svg(ChevronRight, 16), 'sk-visit') : ''}</div>
      </section>`,
      back,
    )
    vessel.watch(i)
    const work = (scratch = structuredClone(sky.works))
    const changes = glass.querySelector<HTMLElement>('.sk-changes')!
    const brief = glass.querySelector<HTMLElement>('.sk-reading')!
    let raised = 0
    if (i === 3 && known) work.lights.fill(false)
    function refresh() {
      if (i === 0) {
        changes.innerHTML = [-4, 0, 4]
          .map(
            (v, j) =>
              `<button data-exp="${v}" aria-pressed="${wind === v}">${['← West', 'Calm', 'East →'][j]}</button>`,
          )
          .join('')
        brief.textContent = known
          ? `Flying east at 15 m/s through the air, you’ll cross the ground at ${15 + wind} m/s. Try flying both ways. East is positive on your gauge.`
          : 'Watch the blades. Switch the wind, then fly with it and against it. Repair the pump to unlock your speed gauge.'
      } else if (i === 1) {
        changes.innerHTML = ['10', '01', '21', '12']
          .map((pair, j) => {
            const [a, b] = [...pair].map(Number)
            return `<button data-exp="${pair}" ${!work.tanks[a] || work.tanks[b] >= 8 ? 'disabled' : ''}>${['2 → 1', '1 → 2', '3 → 2', '2 → 3'][j]}</button>`
          })
          .join('')
        brief.textContent = known
          ? work.tanks.join(' + ') +
            ' = 12 drops. Each pool feeds its own fall. Watch the streams change width.'
          : 'Move a drop between pools 1, 2 and 3. Can you make one waterfall stop? Repair the pools to get a water gauge.'
      } else if (i === 2) {
        changes.innerHTML = work.lights
          .map((on, j) => `<button data-exp="${j}" aria-pressed="${on}">${j + 1}</button>`)
          .join('')
        brief.textContent = known
          ? `${work.lights.filter(Boolean).length} lit · ${mirrored(work.lights) ? 'Mirror signal' : 'Uneven signal'}. Try changing only the middle lantern.`
          : 'Switch lanterns on and off. Look for a pattern the night ferry can see from either side.'
      } else if (known) {
        changes.innerHTML = `<button data-exp="lift" ${raised >= 12 ? 'disabled' : ''}>Pump 3 ↑</button><button data-exp="run" ${!raised ? 'disabled' : ''}>Release 3 ↓</button>`
        brief.textContent = `Upper pool ${raised} · Lower pool ${12 - raised}. Pump water uphill, then let it fall through the turbine to flash the beacon. Each pulse uses three drops.`
      } else
        brief.textContent =
          'Bring three guardians to the lighthouse. Then try storing energy by lifting water.'
    }
    let flash = 0
    changes.onclick = (event) => {
      const key = (event.target as HTMLElement).closest('button')?.dataset.exp
      if (key == null) return
      sound('tap')
      if (i === 0) wind = +key
      if (i === 1) work.tanks = pour(work.tanks as Tanks, +key[0], +key[1])
      if (i === 2) work.lights[+key] = !work.lights[+key]
      if (i === 3) {
        raised += key === 'lift' ? 3 : -3
        if (key === 'run') {
          sound('learn')
          work.lights = [true, false, true, false, true]
          clearTimeout(flash)
          flash = window.setTimeout(() => work.lights.fill(false), 1700)
        }
      }
      refresh()
      changes.querySelector<HTMLElement>('[data-exp="' + key + '"]:enabled')?.focus({ preventScroll: true })
    }
    cleanup = () => clearTimeout(flash)
    refresh()
  }
  function click(e: MouseEvent) {
    const cmd = (e.target as Element).closest<HTMLElement>('[data-sky]')?.dataset.sky
    if (!cmd) return
    const [key, value] = cmd.split(':'),
      i = Number(value)
    if (!['music', 'move', 'duel'].includes(key)) sound('tap')
    switch (key) {
      case 'close':
        close()
        break
      case 'return':
        leave()
        break
      case 'chart':
        chart()
        break
      case 'crew':
        crew()
        break
      case 'bio':
        bio(i)
        break
      case 'choose':
        sky.lead = value === 'valley' ? null : i
        back()
        break
      case 'fly':
        back()
        vessel.flyTo(i)
        break
      case 'dock':
        vessel.interact()
        break
      case 'trial':
        trial(i)
        break
      case 'duel':
        begin(i)
        break
      case 'move':
        turn(value as Command)
        break
      case 'continue':
        duel()
        break
      case 'withdraw':
        withdraw()
        break
      case 'retreat':
        sky.duel = null
        back()
        break
      case 'lens':
        observe(i)
        break
      case 'music':
        g.audio = !g.audio
        options.persist()
        play()
        controls()
        sound('tap')
        break
    }
  }
  function keydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    const key = e.key.toLowerCase()
    if (key === 'escape') {
      e.preventDefault()
      if (mode === 'fly') chart()
      else close()
    } else if (mode === 'fly') {
      if (key === 'e' || (key === ' ' && document.activeElement === map)) {
        e.preventDefault()
        if (near === null) chart()
        else vessel.interact()
      }
      if (key === 'm') chart()
      if (key === 'b') vessel.blow()
      if (key === 't') crew()
      if (key === 'o') observe(0)
    } else if (mode === 'duel' && commands[+key - 1]) {
      e.preventDefault()
      turn(commands[+key - 1])
    }
  }
  function visible() {
    if (document.hidden) {
      vessel.stop()
      soundtrack.stop()
    } else play()
  }
  function leave() {
    sky.aboard = false
    cleanup?.()
    voyage.destroy()
    vessel.destroy()
    soundtrack.stop()
    clearInterval(animation)
    clearTimeout(unfold)
    document.removeEventListener('visibilitychange', visible)
    document.removeEventListener('keydown', keydown)
    host.remove()
    options.leave()
  }
  host.addEventListener('click', click)
  // A restored or deep-linked game may open before a browser allows audio.
  host.addEventListener('pointerdown', play, { once: true })
  host.addEventListener('keydown', play, { once: true })
  document.addEventListener('visibilitychange', visible)
  document.addEventListener('keydown', keydown)
  const animation = window.setInterval(() => {
    if (options.reduced() || document.hidden || !sky.duel || mode !== 'duel') return
    lastFrame = (lastFrame + 1) % 4
    const imgs = front.querySelectorAll<HTMLImageElement>('.sk-fighter img')
    imgs[0].src = pilotImg(lastFrame)
    imgs[1].src = beast(sky.duel.island, false, lastFrame)
  }, 190)
  if (sky.duel) duel()
  else {
    // Leaving the valley is a moment: the full takeoff the first time, a short one after. Coming back to a
    // flight that was already under way (a reload) skips it.
    starting = !wasAboard && !g.battle
    back()
    if (starting) {
      const full = !seen.boarded
      seen.boarded = true
      enterScene()
      vessel.takeoff(full)
    }
  }
  if (!flown()) {
    hud.classList.add('sk-first')
    unfold = window.setTimeout(openHud, 24000)
  }
  options.persist()
  if (import.meta.env?.DEV) {
    // Dev only: start each moment by hand, and read what the air is doing to the ship.
    Object.assign(window, {
      edumonSky: {
        sky,
        vessel,
        takeoff(full = true) {
          if (mode !== 'fly') return 'busy'
          enterScene()
          vessel.takeoff(full)
        },
        /** Fly to island `i` and dock. `full` replays the first-arrival version. */
        arrive(i: number, full = false) {
          if (mode !== 'fly') return 'busy'
          if (full) seen.arrived = seen.arrived.filter((j) => j !== i)
          else if (!seen.arrived.includes(i)) seen.arrived.push(i)
          vessel.place('ring', i)
          vessel.flyTo(i)
        },
        unlock() {
          if (mode !== 'fly') return 'busy'
          seen.unlocked = seen.unlocked.filter((i) => i !== 3)
          enterScene()
          vessel.unlock()
        },
        /** The lighthouse scene, from the dark lamp. */
        relight() {
          if (mode !== 'fly') return 'busy'
          enterScene(false)
          vessel.relight()
        },
        /** An island coming to life after its repair. */
        celebrate: (i: number) => (mode === 'fly' ? celebrate(i) : 'busy'),
        place: (kind: string, i = 0, out?: number) => vessel.place(kind, i, out),
        state: () => ({ ...vessel.state(), mode, reading, seen: structuredClone(seen) }),
      },
    })
  }
}
