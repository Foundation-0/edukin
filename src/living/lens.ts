// The lens: the panel a player sees when they press E at a specimen. It names the thing (once the player has
// worked out what it is), lets the lead companion say one true thing about it, and lists what can be
// measured here. Running an investigation walks through its steps one at a time. Every answer is graded
// by `gradeStep`; a miss gives the hint and a free retry, and a finished run is logged with `record`.
//
// The panel never invents a number. Scales, truths and results come from `plan`, pictures from
// `paintScene`, and the only values it shows of its own are the ones the player has just entered.
//
// Simplifications, for docs/science.md:
// - The header says what the sky is doing in words only. It gives no temperature, because reading the
//   thermometer is the player's job.
// - A count can be made by tapping things in the picture or by clicking the tally button, like a real click
//   counter. On a tree core the player may also drag along the wood, because an old oak has hundreds of
//   rings.
// - The log keeps the specimen's own value (from `plan`), not the half-mark reading the player took. The
//   result screen shows both and says so.
// - The sum pad works left to right with times and divide first, as a pocket calculator does.
import './lens.css'
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Compass,
  createElement,
  Delete,
  Drill,
  Eye,
  Fish,
  Flashlight,
  MapPin,
  Minus,
  Moon,
  Pickaxe,
  Pipette,
  Plus,
  Ruler,
  Search,
  Sun,
  Tally5,
  Thermometer,
  Timer,
  Undo2,
  X,
  type IconNode,
} from 'lucide'
import { paintScene, type Hotspot, type SceneState } from '../art/closeups'
import { portrait } from '../art/icons'
import { isEmerged, stampReady } from '../curiosity/emergence'
import { sheet } from '../art/pixel'
import { specimenSprite, taxonIcon } from '../art/specimens'
import { nameOf, species, type Game } from '../game'
import { region } from '../land'
import { lookOf } from '../scenery'
import { clockText, dateText, riverFactor, skyAt, soilMoisture } from './almanac'
import {
  availability,
  examine,
  ownResult,
  gradeStep,
  investigations,
  investigationsFor,
  namedBy,
  plan,
  record,
} from './investigations'
import { instruments, pending, pickFruit } from './kit'
import { askedAbout } from '../curiosity/asks'
import { QUESTIONS } from '../curiosity/questions'
import { ALPHA } from '../flags'
import { progress } from './patterns'
import { badgeFor, bare, choiceKey, untestedRock } from './lenshelp'
import { remark } from './remarks'
import { specimenName } from './specimens'
import { taxon } from './taxa'
import type {
  InstrumentId,
  Investigation,
  InvestigationId,
  Living,
  Procedure,
  Reading,
  Scene,
  Sky,
  Specimen,
  Step,
} from './types'

export interface LensHooks {
  close(): void
  persist(): void
  chime(sound: 'tap' | 'right' | 'wrong' | 'win'): void
  reduced(): boolean
  /** Close the lens and open the field book, on a tab if one is named, at one of its cards if one is given. */
  openBook(tab?: string, at?: string): void
}

type StepOf<T extends Step['type']> = Extract<Step, { type: T }>
/** One thing the player has just found out, kept beside the next step. */
interface Note {
  label: string
  text: string
  /** The number alone, for readings that can go into a sum. */
  figure?: string
  close?: boolean
}
interface Run {
  inv: Investigation
  p: Procedure
  notes: Note[]
  grade: 'exact' | 'close'
  /** True once a choice step was answered wrongly. The run then logs as done with help. */
  missed: boolean
  /** Things marked in the picture and tools used on it. They stay while the steps share one scene. */
  counted: number[]
  applied: string[]
}

const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const svg = (i: IconNode, size = 20) =>
  createElement(i, { width: size, height: size, 'stroke-width': 2.6, 'aria-hidden': 'true' }).outerHTML
const capital = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text)
const lower = (text: string) => (text ? text[0].toLowerCase() + text.slice(1) : text)
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
/** A value with its unit. A bare degree sign sits against the number. */
const withUnit = (figure: string | number, unit: string) =>
  unit === '°' ? `${figure}°` : `${figure} ${unit}`
/** Decimal places needed to show a value that moves in steps of `step`. */
function places(step: number): number {
  for (let d = 0; d < 4; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-9) return d
  return 4
}
const tidy = (v: number) => String(Number(v.toFixed(Math.abs(v) >= 100 ? 1 : 2)))
/** "1 ring", "2 rings": the unit of a count, made singular for one. */
const tallyText = (n: number, unit: string) =>
  `${n} ${n === 1 ? unit.replace(/ies\b/, 'y').replace(/s\b/, '') : unit}`
/** A unit chip says the degree sign in words too, because the sign alone is easy to miss. */
const chipText = (unit: string) => (unit === '°' ? '° degrees' : unit)

const TOOL_ICON: Record<InstrumentId, IconNode> = {
  stick: Ruler,
  lens: Search,
  thermometer: Thermometer,
  stopwatch: Timer,
  compass: Compass,
  borer: Drill,
  scratch: Pickaxe,
  dropper: Pipette,
  tally: Tally5,
  almanac: BookOpen,
  lantern: Flashlight,
  net: Fish,
}
const LETTERS = 'ABCDEFGH'

/** The sky in a word or two. Only what the player could see by looking up. */
function weatherOf(sky: Sky): { text: string; icon: IconNode } {
  const w = sky.weather
  if (w.fog) return { text: 'Fog', icon: CloudFog }
  if (w.state === 'storm') return { text: 'Thunderstorm', icon: CloudLightning }
  if (w.state === 'rain') return { text: 'Rain', icon: CloudRain }
  if (w.state === 'overcast') return { text: 'Overcast', icon: Cloud }
  if (!sky.daylight)
    return w.state === 'clear'
      ? { text: 'Clear night', icon: Moon }
      : { text: 'Night, some cloud', icon: Moon }
  if (!sky.sunny) return { text: 'Sun very low', icon: CloudSun }
  return w.state === 'clear'
    ? { text: 'Clear and sunny', icon: Sun }
    : { text: 'Sun and cloud', icon: CloudSun }
}

/** The specimen's own picture: its map sprite as it stands today, or the reach of river it marks. */
function picture(s: Specimen, sky: Sky, living: Living, named: boolean): HTMLElement {
  if (s.kind === 'water' && s.water) {
    // The river has no sprite of its own, so show this reach from above with its real bank.
    const ctx = sheet(320, 180)
    const scene: Scene = {
      id: 'river-float',
      taxon: s.taxon,
      seed: s.seed,
      params: {
        speed: s.water.baseSpeed * riverFactor(living.t, living.seed),
        distance: 10,
        bank: s.water.bank,
      },
    }
    paintScene(ctx, scene, 320, 180, { time: 0, running: false, counted: [], applied: [] })
    ctx.canvas.className = 'is-wide'
    return ctx.canvas
  }
  // The same look the map draws today.
  const art = specimenSprite(s, lookOf(s, sky, soilMoisture(living.t, living.seed), living))
  if (art.width > 2 && art.height > 2) {
    // The sprite cache hands out a shared canvas, so draw a copy and leave the original where it is.
    const ctx = sheet(art.width, art.height)
    ctx.drawImage(art, 0, 0)
    return ctx.canvas
  }
  const img = document.createElement('img')
  img.className = 'pixel'
  img.alt = ''
  img.src = taxonIcon(s.taxon, named)
  return img
}

/** A past reading in a few words, for the list of things to do. */
function lastText(r: Reading): string {
  const x = r.extra ?? {}
  if (r.unit === 'species') return taxon(r.taxon).common
  if (r.unit === 'identified') return r.value ? taxon(r.taxon).common : untestedRock(x.family)
  if (r.unit === 'fizz') return r.value ? 'It fizzed' : 'No fizz'
  if (r.unit === 'Mohs') return `${x.low} to ${x.high} Mohs`
  return withUnit(r.value, r.unit)
}

/**
 * Works out a typed sum such as "12.5 ÷ 1.25". Times and divide go first, then plus and minus, with no
 * brackets. Returns null when the text is not a sum.
 */
export function work(text: string): number | null {
  const clean = text.replace(/,/g, '.').replace(/\s+/g, '')
  const tokens = clean.match(/\d+\.?\d*|\.\d+|[+\-−*×x/÷:]/gi)
  if (!tokens || tokens.join('') !== clean) return null
  const terms: number[] = []
  let sign = 1,
    op = '',
    wantNumber = true
  for (const tk of tokens) {
    const isNumber = /\d/.test(tk)
    if (wantNumber) {
      if (!isNumber) {
        // A minus before a number makes it negative.
        if ((tk === '-' || tk === '−') && sign === 1) sign = -1
        else return null
        continue
      }
      const n = sign * Number(tk)
      if ('*×xX'.includes(op) && op) terms[terms.length - 1] *= n
      else if ('/÷:'.includes(op) && op) terms[terms.length - 1] /= n
      else terms.push(op === '-' || op === '−' ? -n : n)
      sign = 1
      wantNumber = false
    } else {
      if (isNumber) return null
      op = tk
      wantNumber = true
    }
  }
  if (wantNumber || !terms.length) return null
  const total = terms.reduce((a, b) => a + b, 0)
  return Number.isFinite(total) ? total : null
}

/** Opens the lens on one specimen in a dialog panel. */
export function openLens(panel: HTMLElement, g: Game, s: Specimen, hooks: LensHooks): void {
  const tx = taxon(s.taxon)
  panel.classList.add('lens')
  const closeButton = `<button type="button" data-act="close" aria-label="Close">${svg(X, 22)}</button>`
  const living = g.living
  if (!living) {
    panel.setAttribute('aria-label', tx.unknown)
    panel.innerHTML = `<header class="panel-title"><h1>${esc(tx.unknown)}</h1>${closeButton}</header>
      <div class="panel-body"><p>You can look closer once you step into the valley.</p></div>`
    panel.onclick = (e) => {
      if ((e.target as HTMLElement).closest('[data-act="close"]')) hooks.close()
    }
    return
  }
  const book: Living = living
  examine(book, s)
  hooks.persist()

  /** Stops the frame loop and timers of whatever view is showing. */
  let teardown = () => {}
  // The river and the built things have no naming step: you can see what they are.
  const named = () => s.kind === 'water' || s.kind === 'structure' || book.known.includes(s.taxon)
  const title = () => specimenName(book, s)
  /** Set by the step on view: handles keys pressed inside the dialog. Cleared whenever the view changes. */
  let keys: ((e: KeyboardEvent) => void) | null = null
  const owns = (id: InstrumentId) => id === 'stick' || id === 'lens' || book.kit.includes(id)

  function shell(head: string, label: string, bench = false): HTMLElement {
    teardown()
    teardown = () => {}
    keys = null
    panel.classList.toggle('is-bench', bench)
    panel.setAttribute('aria-label', label)
    panel.innerHTML = `<header class="panel-title">${head}${closeButton}</header><div class="panel-body"></div>`
    return panel.querySelector<HTMLElement>('.panel-body')!
  }
  function focusOn(selector?: string) {
    const target = selector ? panel.querySelector<HTMLElement>(selector) : null
    ;(target ?? panel).focus({ preventScroll: true })
  }

  // ---------- the specimen ----------

  /** `asker` is the kin's picture, on a row that helps with a question it asked. */
  function row(inv: Investigation, asker = ''): string {
    const tool = inv.instrument
    const toolName = tool ? instruments[tool].name : 'Your own eyes'
    const badge = `<span class="lens-tool">${svg(tool ? TOOL_ICON[tool] : Eye, 22)}</span>`
    const text = (note: string, extra = '') =>
      `<span class="lens-inv-text"><b>${esc(inv.title)}</b><i>${esc(toolName)}</i>
        <small>${esc(note)}</small>${asker ? `<em class="lens-asked">${asker} This could answer it</em>` : ''}${extra}</span>`
    if (tool && !owns(tool)) {
      if (pending(g).includes(tool))
        return `<li><button type="button" class="lens-inv is-waiting" data-act="book" data-id="kit" data-at="${tool}">${badge}${text(
          ALPHA ? `Your ${lower(toolName)} is ready. Answer its question to take it.` : `Your ${lower(toolName)} is ready. Claim it in your field book.`,
        )}${svg(BookOpen, 20)}</button></li>`
      // A tool you do not have yet is not shown at all: the lens lists only what you can try or are about to.
      return ''
    }
    const can = availability(inv.id, s, book)
    if (!can.ok) return `<li><div class="lens-inv is-closed">${badge}${text(can.why)}</div></li>`
    const last = [...book.readings].reverse().find((r) => r.specimen === s.id && r.investigation === inv.id)
    const before = last ? `<em>${svg(Check, 14)} Last time: ${esc(lastText(last))}</em>` : ''
    return `<li><button type="button" class="lens-inv" data-act="run" data-id="${inv.id}">${badge}${text(
      inv.asks,
      before,
    )}${svg(ChevronRight, 20)}</button></li>`
  }

  function home(focus?: string) {
    const sky = skyAt(book.t, book.seed)
    const body = shell(
      `<img class="pixel" alt="" src="${taxonIcon(s.taxon, named())}"><h1>${esc(title())}</h1>`,
      title(),
    )
    const weather = weatherOf(sky)
    const by = namedBy[s.kind]
    const about = named()
      ? `${tx.scientific ? `<em>${esc(tx.scientific)}</em> ` : ''}${esc(tx.summary)}`
      : `You have not named this yet.${by ? ` "${esc(investigations[by].title)}" will tell you what it is.` : ''}`
    // A question a kin asked about this is still open: it asks again here, and what could answer it comes first.
    const asked = ALPHA ? askedAbout(g, s) : null,
      who = asked && (g.curiosity?.asked?.[asked.key]?.who ?? g.lead)
    const say = asked && who ? { who, text: QUESTIONS[asked.key]!.ask } : g.team.length ? remark(g, s, sky) : null
    const mate = say && g.team.find((m) => m.id === say.who)
    const helps = (inv: Investigation) => !!asked?.ways.includes(inv.id)
    const list = investigationsFor(s)
      .sort((a, b) => Number(helps(b)) - Number(helps(a)))
      .map((inv) => row(inv, helps(inv) && say ? portrait({ id: say.who }) : ''))
      .filter(Boolean)
    body.innerHTML = `
      <section class="lens-hero">
        <div class="lens-pic${sky.daylight ? '' : ' is-night'}"></div>
        <div class="lens-about">
          <p>${about}</p>
          <ul class="lens-chips" aria-label="Where and when">
            <li>${svg(MapPin, 15)}${esc(s.region === 'valley' ? region(s) : 'The shore')}</li>
            <li>${svg(Clock, 15)}${esc(dateText(book.t).split(',')[0])}, ${clockText(book.t)}</li>
            <li>${svg(weather.icon, 15)}${weather.text}</li>
          </ul>
        </div>
      </section>
      ${
        say
          ? `<div class="lens-says">${portrait(mate ?? { id: say.who })}<p><b>${esc(
              mate ? nameOf(mate) : species[say.who].name,
            )}</b> ${esc(say.text)}</p></div>`
          : ''
      }
      ${list.length ? `<h2>Investigate</h2><ul class="lens-list">${list.join('')}</ul>` : ''}
      <button type="button" class="action secondary" data-act="book" data-id="${
        ALPHA || (named() && namedBy[s.kind]) ? 'guide' : 'readings'
      }"${ALPHA ? ` data-at="fb-taxon-${s.taxon}"` : ''}>${svg(BookOpen, 20)} Field book</button>`
    body.querySelector('.lens-pic')!.append(picture(s, sky, book, named()))
    focusOn(focus ?? '[data-act="run"]')
  }

  // ---------- one step of an investigation ----------

  function start(id: InvestigationId) {
    const inv = investigations[id]
    if (!inv || !availability(id, s, book).ok) return home()
    let p: Procedure
    try {
      p = plan(id, s, book)
    } catch {
      return home()
    }
    if (!p.steps.length) return home()
    hooks.chime('tap')
    step({ inv, p, notes: [], grade: 'exact', missed: false, counted: [], applied: [] }, 0)
  }

  function step(run: Run, at: number) {
    const st = run.p.steps[at],
      total = run.p.steps.length
    // Marks and tool traces stay in the picture while the steps share one scene, so the grooves a scratch
    // left are still there when the next step asks about them.
    if (at === 0 || run.p.steps[at - 1].scene.id !== st.scene.id) {
      run.counted = []
      run.applied = []
    } else if (st.type === 'count') run.counted = []
    const body = shell(
      `<button type="button" data-act="home" aria-label="Back to ${esc(lower(title()))}">${svg(ArrowLeft, 22)}</button>
        <h1>${esc(run.inv.title)}</h1>`,
      run.inv.title,
      true,
    )
    body.classList.add('lens-run', `is-${st.type}`)
    const notes = st.type === 'calc' ? [] : run.notes
    body.innerHTML = `
      <div class="lens-steps" role="img" aria-label="Step ${at + 1} of ${total}">${run.p.steps
        .map((_, k) => `<i class="${k < at ? 'is-done' : k === at ? 'is-now' : ''}"></i>`)
        .join('')}<span>Step ${at + 1} of ${total} · ${esc(st.label)}</span></div>
      <div class="lens-left">
        <div class="lens-scene"><canvas role="img" aria-label="Close-up: ${esc(lower(st.label))}"></canvas></div>
        ${
          notes.length
            ? `<ul class="lens-notes" aria-label="Your notes so far">${notes
                .map((n) => `<li>${svg(Check, 14)}<b>${esc(n.label)}</b> ${esc(n.text)}</li>`)
                .join('')}</ul>`
            : ''
        }
      </div>
      <div class="lens-right">
        <p class="lens-prompt">${esc(st.prompt)}</p>
        <div class="lens-widget"></div>
        <p class="lens-hint" role="status"></p>
      </div>`
    const find = <T extends HTMLElement = HTMLElement>(selector: string) => body.querySelector<T>(selector)!
    const stage = find('.lens-scene'),
      canvas = find<HTMLCanvasElement>('canvas'),
      widget = find('.lens-widget'),
      hint = find('.lens-hint')
    const ctx = canvas.getContext('2d')!
    // Escape steps back one level. With steps already done it asks first, so a stray press loses nothing.
    let leaving = false
    let widgetKey: ((e: KeyboardEvent) => boolean) | null = null
    keys = (e) => {
      if (e.key !== 'Escape') {
        leaving = false
        if (!locked && widgetKey?.(e)) e.preventDefault()
        return
      }
      e.preventDefault()
      e.stopPropagation()
      if (!at && !run.notes.length && !run.missed) return home(`[data-act="run"][data-id="${run.inv.id}"]`)
      if (leaving) return home(`[data-act="run"][data-id="${run.inv.id}"]`)
      leaving = true
      say('You have steps done. Press Escape again to leave and lose them, or carry on.', false)
    }

    // ----- the picture -----
    const view: SceneState = { time: 0, running: false, counted: run.counted, applied: run.applied }
    let spots: Hotspot[] = []
    let alive = true,
      raf = 0,
      locked = false
    let began = performance.now()
    const clock = () => (performance.now() - began) / 1000
    /** Set by a widget: moves the scene's clock on before each frame. */
    let tick = () => {
      if (!hooks.reduced()) view.time = clock()
    }
    /** Set by a widget: true while something timed is under way, so frames run even with reduced motion. */
    let busy = () => false
    const timers = new Set<number>()
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id)
        if (alive && panel.isConnected) fn()
      }, ms)
      timers.add(id)
    }
    function paint() {
      if (!alive || !canvas.isConnected) return
      const wide = canvas.clientWidth,
        dpr = Math.min(3, window.devicePixelRatio || 1)
      // On a small, low-density screen draw at twice the size so scale numbers keep enough pixels.
      const ratio = dpr < 2 && wide < 400 ? 2 : dpr
      canvas.classList.toggle('is-soft', ratio !== dpr)
      const w = Math.round(wide * ratio),
        h = Math.round(canvas.clientHeight * ratio)
      if (w < 16 || h < 9) return
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      spots = paintScene(ctx, st.scene, w, h, view)
    }
    function frame() {
      raf = 0
      if (!alive || !canvas.isConnected) return
      tick()
      paint()
      // A still picture needs no more frames. Decoration moves only when motion is welcome.
      if (!hooks.reduced() || busy()) raf = requestAnimationFrame(frame)
    }
    const kick = () => {
      if (alive && !raf) raf = requestAnimationFrame(frame)
    }
    const watcher = new ResizeObserver(kick)
    watcher.observe(canvas)
    teardown = () => {
      alive = false
      cancelAnimationFrame(raf)
      watcher.disconnect()
      for (const id of timers) clearTimeout(id)
      timers.clear()
    }

    // ----- answers -----
    function say(text: string, ok: boolean) {
      hint.className = `lens-hint ${text ? (ok ? 'is-ok' : 'is-miss') : ''}`
      hint.innerHTML = text ? `${ok ? svg(Check, 18) : ''}<span>${esc(text)}</span>` : ''
      if (text) hint.scrollIntoView({ block: 'nearest' })
    }
    /**
     * Grades an answer. A miss shows the hint and leaves the step open. A hit writes the notes, shows the
     * confirmation and moves on to the next step, or to the result after the last one.
     */
    function settle(answer: number, found: Note[], unit?: string, done?: string): boolean {
      if (locked) return false
      const res = gradeStep(st, answer, unit)
      if (res.grade === 'off') {
        if (st.type === 'choice') run.missed = true
        say(res.hint, false)
        // When the hint reads the child's own note back, that note lights up once.
        for (const li of stage.parentElement!.querySelectorAll<HTMLElement>('.lens-notes li')) {
          li.classList.remove('is-named')
          void li.offsetWidth
          const note = run.notes[[...li.parentElement!.children].indexOf(li)]
          li.classList.toggle('is-named', !!note && res.hint.toLowerCase().includes(`"${bare(note.text).toLowerCase()}"`))
        }
        hooks.chime('wrong')
        widget.classList.remove('is-miss')
        void widget.offsetWidth
        widget.classList.add('is-miss')
        return false
      }
      locked = true
      const close = res.grade === 'close'
      if (close) run.grade = 'close'
      const lastNote = found[found.length - 1]
      run.notes.push(...found.map((n) => ({ ...n, close })))
      // Keep the focus inside the dialog while the controls switch off.
      panel.focus({ preventScroll: true })
      for (const el of widget.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button,input'))
        el.disabled = true
      say(`${done ?? `${lastNote.label}: ${bare(lastNote.text)}.`}${res.hint ? ` ${res.hint}` : ''}`, true)
      stage.classList.add('is-right')
      widget.classList.add('is-logged')
      hooks.chime('right')
      later(() => (at + 1 < total ? step(run, at + 1) : finish(run)), close ? 1900 : 1000)
      return true
    }

    // ----- gauge: read a scale to half a mark, then pick the unit -----
    function gauge(st: StepOf<'gauge'>) {
      const { scale } = st,
        half = scale.division / 2,
        dp = places(half)
      // A dial comes back round to its start, so 360 is the same mark as 0.
      const circle = scale.max - scale.min === 360
      const top = Math.round((scale.max - scale.min) / half) - (circle ? 1 : 0)
      // Tapes start at zero. A thermometer starts mid scale, so neither end is nearer the answer.
      let index = scale.min === 0 ? 0 : Math.round(top / 2 / 2) * 2
      let unit: string | null = null
      widget.innerHTML = `
        <div class="lens-read">
          <button type="button" data-d="-1" aria-label="Half a mark lower">${svg(Minus, 22)}</button>
          <output></output>
          <button type="button" data-d="1" aria-label="Half a mark higher">${svg(Plus, 22)}</button>
        </div>
        <input class="lens-slide" type="range" min="0" max="${top}" step="1" aria-label="Your reading">
        <div class="lens-units" role="group" aria-label="Unit">${scale.units
          .map(
            (u) =>
              `<button type="button" data-unit="${esc(u)}" aria-pressed="false">${esc(chipText(u))}</button>`,
          )
          .join('')}</div>
        <button type="button" class="action" data-log>Log reading</button>`
      const out = widget.querySelector('output')!,
        slide = widget.querySelector<HTMLInputElement>('.lens-slide')!
      const value = () => Number((scale.min + index * half).toFixed(dp))
      // One decimal stays put so the display does not jump about. Longer ones drop their spare zeros.
      const text = () => (dp > 1 ? String(value()) : value().toFixed(dp))
      const show = () => {
        const figure = text()
        out.textContent = unit ? withUnit(figure, unit) : figure
        slide.value = String(index)
        slide.setAttribute('aria-valuetext', unit ? withUnit(figure, unit) : figure)
        view.value = value()
      }
      const bump = (d: number) => {
        index = circle ? (index + d + top + 1) % (top + 1) : clamp(index + d, 0, top)
        show()
      }
      slide.oninput = () => {
        index = clamp(Math.round(slide.valueAsNumber), 0, top)
        show()
      }
      // A press steps half a mark. Holding the button down keeps stepping.
      let hold = 0,
        held = false
      const release = () => {
        clearTimeout(hold)
        clearInterval(hold)
      }
      for (const button of widget.querySelectorAll<HTMLButtonElement>('[data-d]')) {
        const d = Number(button.dataset.d)
        button.onclick = () => {
          if (held) held = false
          else bump(d)
        }
        button.onpointerdown = (e) => {
          if (e.button !== 0) return
          release()
          held = false
          hold = window.setTimeout(() => {
            held = true
            hold = window.setInterval(() => (alive && panel.isConnected ? bump(d) : release()), 70)
          }, 380)
        }
        button.onpointerup = release
        button.onpointerleave = button.onpointercancel = () => {
          release()
          held = false
        }
      }
      const chips = [...widget.querySelectorAll<HTMLButtonElement>('[data-unit]')]
      for (const chip of chips)
        chip.onclick = () => {
          unit = chip.dataset.unit!
          for (const other of chips) other.setAttribute('aria-pressed', String(other === chip))
          hooks.chime('tap')
          show()
        }
      widget.querySelector<HTMLButtonElement>('[data-log]')!.onclick = () => {
        if (!unit) {
          say('Pick the unit too. Tap one of the three.', false)
          chips[0].focus()
          return
        }
        const figure = text()
        settle(value(), [{ label: st.label, text: withUnit(figure, unit), figure }], unit)
      }
      show()
      return slide
    }

    // ----- count: tap each thing, or click the tally -----
    function count(st: StepOf<'count'>) {
      const seconds = typeof st.scene.params.seconds === 'number' ? Math.max(1, st.scene.params.seconds) : 0
      const timed = seconds > 0
      // An old tree has hundreds of rings, so a finger dragged along the core counts each one it crosses.
      const drag = st.scene.id === 'tree-core'
      /** Each entry is a spot in the picture, or -1 for a click on the tally button. */
      const taps: number[] = []
      let phase: 'ready' | 'watching' | 'over' = timed ? 'ready' : 'watching'
      let from = 0,
        lastChime = 0
      widget.innerHTML = `
        <div class="lens-tally"><output>0</output><span>${esc(st.unit)}</span></div>
        ${timed ? `<div class="lens-bar"><i></i><span>${seconds} s</span></div>` : ''}
        <div class="lens-keys">
          <button type="button" data-plus aria-label="Count one more">${svg(Plus, 18)} 1</button>
          <button type="button" data-undo>${svg(Undo2, 18)} Undo</button>
          ${timed ? '' : '<button type="button" data-clear>Start over</button>'}
        </div>
        <p class="lens-tip">${
          timed
            ? 'Tap each one while it sits on a flower. The tally button counts too.'
            : drag
              ? 'Tap a ring, or drag slowly along the core. The tally button counts too.'
              : 'Tap each one in the picture. The tally button counts too.'
        }</p>
        <button type="button" class="action" data-go>${timed ? `Start the ${seconds} seconds` : 'Done counting'}</button>`
      const out = widget.querySelector('output')!,
        tally = widget.querySelector<HTMLElement>('.lens-tally')!,
        plus = widget.querySelector<HTMLButtonElement>('[data-plus]')!,
        undo = widget.querySelector<HTMLButtonElement>('[data-undo]')!,
        go = widget.querySelector<HTMLButtonElement>('[data-go]')!,
        bar = widget.querySelector<HTMLElement>('.lens-bar i'),
        left = widget.querySelector<HTMLElement>('.lens-bar span')
      const unitText = widget.querySelector<HTMLElement>('.lens-tally span')!
      const refresh = () => {
        out.textContent = String(taps.length)
        unitText.textContent = tallyText(taps.length, st.unit).replace(/^\d+ /, '')
        plus.disabled = phase !== 'watching'
        undo.disabled = phase !== 'watching' || !taps.length
      }
      const add = (spot: number) => {
        if (locked || phase !== 'watching') return
        taps.push(spot)
        if (spot >= 0) run.counted.push(spot)
        refresh()
        tally.classList.remove('is-pop')
        void tally.offsetWidth
        tally.classList.add('is-pop')
        // A fast drag along a core counts many rings a second. One click sound is enough for them.
        const now = performance.now()
        if (now - lastChime > 110) {
          lastChime = now
          hooks.chime('tap')
        }
        kick()
      }
      const clear = () => {
        taps.length = 0
        run.counted.length = 0
        refresh()
        kick()
      }
      plus.onclick = () => add(-1)
      undo.onclick = () => {
        const spot = taps.pop()
        if (spot !== undefined && spot >= 0) run.counted.splice(run.counted.lastIndexOf(spot), 1)
        refresh()
        kick()
      }
      const clearButton = widget.querySelector<HTMLButtonElement>('[data-clear]')
      if (clearButton)
        clearButton.onclick = () => {
          clear()
          say('', true)
        }
      const judge = () =>
        settle(taps.length, [
          { label: st.label, text: tallyText(taps.length, st.unit), figure: String(taps.length) },
        ])
      if (timed) {
        busy = () => phase === 'watching'
        tick = () => {
          if (phase !== 'watching') return
          const gone = (performance.now() - from) / 1000
          view.time = Math.min(gone, seconds)
          if (bar) bar.style.width = `${(100 * view.time) / seconds}%`
          if (left) left.textContent = `${Math.max(0, Math.ceil(seconds - gone))} s left`
          if (gone < seconds) return
          phase = 'over'
          view.running = false
          refresh()
          if (!judge()) {
            go.hidden = false
            go.textContent = 'Watch again'
            go.focus({ preventScroll: true })
          }
        }
        go.onclick = () => {
          if (locked || phase === 'watching') return
          clear()
          say('', true)
          phase = 'watching'
          from = performance.now()
          view.time = 0
          view.running = true
          refresh()
          plus.focus({ preventScroll: true })
          go.hidden = true
          kick()
        }
      } else go.onclick = judge

      // Taps and drags on the picture.
      const point = (e: PointerEvent) => {
        const box = canvas.getBoundingClientRect()
        return {
          x: ((e.clientX - box.left) * canvas.width) / box.width,
          y: ((e.clientY - box.top) * canvas.height) / box.height,
          reach: (16 * canvas.width) / box.width,
        }
      }
      /** The spot whose centre is nearest, if the point is on it. `reach` widens small spots for a finger. */
      const nearest = (x: number, y: number, reach: number) => {
        let best = -1,
          least = Infinity
        spots.forEach((h, i) => {
          if (h.r <= 0) return
          const d = Math.hypot(h.x - x, h.y - y)
          if (d <= Math.max(h.r, reach) && d < least) [best, least] = [i, d]
        })
        return best
      }
      const touch = (x: number, y: number, reach: number) => {
        const spot = nearest(x, y, reach)
        if (spot >= 0 && !run.counted.includes(spot)) add(spot)
      }
      let trail: { x: number; y: number } | null = null
      canvas.classList.add('is-tappable')
      canvas.classList.toggle('is-drag', drag)
      canvas.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0 || locked) return
        if (phase !== 'watching') {
          if (phase === 'ready') say('Press start first, then tap each one as it lands.', false)
          return
        }
        const p = point(e)
        touch(p.x, p.y, p.reach)
        if (drag) {
          canvas.setPointerCapture(e.pointerId)
          trail = p
        }
      }
      canvas.onpointermove = (e) => {
        if (!trail || !canvas.hasPointerCapture(e.pointerId)) return
        const p = point(e)
        // Walk the line the finger took, so a quick stroke cannot jump over a thin ring.
        const n = Math.max(1, Math.ceil(Math.hypot(p.x - trail.x, p.y - trail.y) * 2))
        for (let k = 1; k <= n; k++)
          touch(trail.x + ((p.x - trail.x) * k) / n, trail.y + ((p.y - trail.y) * k) / n, 0)
        trail = p
      }
      canvas.onpointerup = canvas.onpointercancel = () => (trail = null)
      refresh()
      return timed ? go : plus
    }

    // ----- timing: start and stop the watch -----
    function timing(st: StepOf<'timing'>) {
      const startText =
        st.scene.id === 'river-float'
          ? 'Drop the cork and start'
          : st.scene.id === 'storm'
            ? 'Lightning! Start the watch'
            : st.scene.id === 'cave-drip'
              ? 'A drop falls. Start the watch'
              : 'Start the watch'
      let phase: 'ready' | 'running' | 'stopped' = 'ready'
      let from = 0,
        elapsed = 0
      widget.innerHTML = `
        <div class="lens-watch"><output>0.0</output><span>s</span></div>
        <button type="button" class="action" data-go>${startText}</button>`
      const out = widget.querySelector('output')!,
        watch = widget.querySelector<HTMLElement>('.lens-watch')!,
        go = widget.querySelector<HTMLButtonElement>('[data-go]')!
      busy = () => phase === 'running'
      tick = () => {
        if (!hooks.reduced() || phase === 'running') view.time = clock()
        if (phase === 'running') out.textContent = (view.time - from).toFixed(1)
      }
      go.onclick = () => {
        if (locked) return
        if (phase === 'ready') {
          // Paint the waiting cork at this very moment, then let it go, so the float and the watch start
          // as one.
          view.time = clock()
          paint()
          from = view.time
          phase = 'running'
          view.running = true
          watch.classList.add('is-running')
          go.textContent = 'Stop the watch'
          say('', true)
          hooks.chime('tap')
          kick()
        } else if (phase === 'running') {
          elapsed = clock() - from
          view.time = from + elapsed
          view.running = false
          phase = 'stopped'
          watch.classList.remove('is-running')
          out.textContent = elapsed.toFixed(1)
          paint()
          kick()
          const figure = elapsed.toFixed(1)
          if (!settle(elapsed, [{ label: st.label, text: `${figure} s`, figure }]))
            go.textContent = 'Try again'
        } else {
          // Turning the clock back sends the cork to the first stake again.
          began = performance.now()
          view.time = 0
          elapsed = 0
          phase = 'ready'
          out.textContent = '0.0'
          go.textContent = startText
          say('', true)
          paint()
          kick()
        }
      }
      return go
    }

    // ----- calc: work a number out from the readings just taken -----
    function calc(st: StepOf<'calc'>) {
      const given = run.notes.filter((n) => n.figure !== undefined)
      const keys: [string, string][] = [
        ['÷', 'Divide'],
        ['×', 'Times'],
        ['−', 'Minus'],
        ['+', 'Plus'],
      ]
      widget.innerHTML = `
        ${
          given.length
            ? `<div class="lens-given" role="group" aria-label="Your readings. Press one to use it.">${given
                .map(
                  (n, k) =>
                    `<button type="button" data-use="${k}"><small>${esc(n.label)}</small><b>${esc(n.text)}</b></button>`,
                )
                .join('')}</div>`
            : ''
        }
        <div class="lens-sum">
          <input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="40"
            placeholder="Type a number or a sum" aria-label="Your answer in ${esc(st.unit)}. You can type a sum.">
          <span>${esc(st.unit)}</span>
        </div>
        <div class="lens-ops" role="group" aria-label="Sum keys">${keys
          .map(
            ([sign, name]) => `<button type="button" data-op="${sign}" aria-label="${name}">${sign}</button>`,
          )
          .join(
            '',
          )}<button type="button" data-del aria-label="Delete the last character">${svg(Delete, 20)}</button></div>
        <output class="lens-equals" aria-live="polite"></output>
        <button type="button" class="action" data-log>Log answer</button>`
      const input = widget.querySelector<HTMLInputElement>('input')!,
        equals = widget.querySelector<HTMLElement>('.lens-equals')!
      const refresh = () => {
        const v = work(input.value)
        // Show the working only when there is a sum to work out.
        equals.textContent =
          v !== null && /\d\s*[+\-−*×x/÷:]/i.test(input.value) ? `= ${tidy(v)} ${st.unit}` : ''
      }
      input.oninput = refresh
      for (const button of widget.querySelectorAll<HTMLButtonElement>('[data-use]'))
        button.onclick = () => {
          const figure = given[Number(button.dataset.use)].figure!
          // A reading takes the place of a number just typed, or follows a sign.
          const text = input.value.trimEnd()
          input.value = /[\d.,]$/.test(text)
            ? text.replace(/[\d.,]+$/, figure)
            : text
              ? `${text} ${figure}`
              : figure
          hooks.chime('tap')
          refresh()
        }
      for (const button of widget.querySelectorAll<HTMLButtonElement>('[data-op]'))
        button.onclick = () => {
          const text = input.value.trimEnd()
          if (text) input.value = `${text.replace(/\s*[+\-−*×x/÷:]$/i, '')} ${button.dataset.op} `
          else if (button.dataset.op === '−') input.value = '−'
          refresh()
        }
      widget.querySelector<HTMLButtonElement>('[data-del]')!.onclick = () => {
        input.value = input.value.trimEnd().slice(0, -1).trimEnd()
        refresh()
      }
      const log = () => {
        const v = work(input.value)
        if (v === null) {
          say('Type a number, or a sum like 10 ÷ 4.', false)
          input.focus()
          return
        }
        const figure = tidy(v)
        settle(v, [{ label: st.label, text: `${figure} ${st.unit}`, figure }])
      }
      widget.querySelector<HTMLButtonElement>('[data-log]')!.onclick = log
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          log()
        }
      }
      return widget.querySelector<HTMLElement>('[data-use]') ?? input
    }

    // ----- choice: pick one -----
    function choice(st: StepOf<'choice'>) {
      widget.innerHTML = `<div class="lens-options">${st.choices
        .map(
          (c, k) =>
            `<button type="button" data-k="${k}"><span aria-hidden="true">${LETTERS[k] ?? k + 1}</span>${esc(c)}</button>`,
        )
        .join('')}</div>`
      const buttons = [...widget.querySelectorAll<HTMLButtonElement>('button')]
      widgetKey = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return false
        const k = choiceKey(e.key, buttons.length)
        if (k === null || buttons[k].disabled) return false
        buttons[k].click()
        return true
      }
      for (const button of buttons)
        button.onclick = () => {
          const k = Number(button.dataset.k)
          if (settle(k, [{ label: st.label, text: st.choices[k] }])) button.classList.add('is-right')
          else if (!locked) {
            // A tried idea stays readable, with an eye where its letter was: looked at, not crossed out.
            button.disabled = true
            button.setAttribute('aria-label', `${st.choices[k]}, tried`)
            button.querySelector('span')!.innerHTML = svg(Eye, 18)
            buttons.find((b) => !b.disabled)?.focus({ preventScroll: true })
          }
        }
      return buttons[0]
    }

    // ----- apply: use each tool and watch -----
    function apply(st: StepOf<'apply'>) {
      const used = new Set<string>()
      widget.innerHTML = `
        <div class="lens-tools">${st.tools
          .map(
            (t, k) =>
              `<button type="button" data-k="${k}" aria-pressed="false"><span aria-hidden="true">${
                k + 1
              }</span>${esc(t.label)}</button>`,
          )
          .join('')}</div>
        <ul class="lens-seen" role="status" aria-label="What happened"></ul>
        <button type="button" class="action" data-log disabled>Next</button>`
      const seen = widget.querySelector('.lens-seen')!,
        next = widget.querySelector<HTMLButtonElement>('[data-log]')!
      widgetKey = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return false
        const b = widget.querySelectorAll<HTMLButtonElement>('[data-k]')[Number(e.key) - 1]
        if (!b) return false
        b.click()
        return true
      }
      for (const button of widget.querySelectorAll<HTMLButtonElement>('[data-k]'))
        button.onclick = () => {
          const tool = st.tools[Number(button.dataset.k)]
          if (locked || used.has(tool.id)) return
          used.add(tool.id)
          run.applied.push(tool.id)
          button.setAttribute('aria-pressed', 'true')
          button.querySelector('span')!.innerHTML = svg(Check, 16)
          const item = document.createElement('li')
          item.innerHTML = `<b>${esc(capital(tool.id))}</b> ${esc(tool.result)}`
          seen.append(item)
          hooks.chime('tap')
          kick()
          if (used.size < st.tools.length) return
          next.disabled = false
          next.focus({ preventScroll: true })
          next.scrollIntoView({ block: 'nearest' })
        }
      next.onclick = () =>
        settle(
          0,
          // The first sentence says what was seen. The rest is the reasoning, which the next step asks for.
          st.tools.map((t) => ({ label: capital(t.id), text: t.result.split('. ')[0].replace(/\.$/, '') })),
          undefined,
          at + 1 < total ? 'Noted. Now say what it tells you.' : 'Noted.',
        )
      return widget.querySelector<HTMLElement>('[data-k]')!
    }

    const first =
      st.type === 'gauge'
        ? gauge(st)
        : st.type === 'count'
          ? count(st)
          : st.type === 'timing'
            ? timing(st)
            : st.type === 'calc'
              ? calc(st)
              : st.type === 'choice'
                ? choice(st)
                : apply(st)
    body.scrollTop = 0
    first.focus({ preventScroll: true })
    kick()
  }

  // ---------- the result ----------

  function finish(run: Run) {
    const wasKnown = book.known.includes(s.taxon)
    let reading: Reading
    try {
      reading = record(book, run.p, run.missed ? 'close' : run.grade, () => stampReady(g))
    } catch {
      return home()
    }
    hooks.persist()
    const clues = progress(book).filter((p) => !p.found && p.filled.some((r) => r?.n === reading.n))
    const newName = run.p.identifies && !wasKnown
    const ripe =
      run.inv.id === 'shrub-fruit' && run.p.steps.some((x) => x.type === 'count') && !!tx.shrub?.edible
    const ready = clues.some((p) => p.blocked === null)
    const body = shell(
      `<button type="button" data-act="home" aria-label="Back to ${esc(lower(title()))}">${svg(ArrowLeft, 22)}</button>
        <h1>${esc(run.inv.title)}</h1>`,
      'Reading logged',
    )
    // The log keeps the specimen's own value. The player's readings sit beside it, to the half mark they
    // were read to, with a line to say why the two can differ a little.
    const measured = run.p.steps.some((x) => x.type === 'gauge')
      ? 'You read to the nearest half mark. Your field book keeps the finer value too.'
      : run.p.steps.some((x) => x.type === 'timing')
        ? 'Your timing is to a tenth of a second. Your field book keeps the finer value too.'
        : ''
    const own = ownResult(run.p, run.notes)
    // The book writes what the child worked out, not only the finer value.
    if (own) {
      reading.mine = own.text.slice(0, 120)
      hooks.persist()
    }
    const badge = badgeFor(run.p.steps, run.grade, run.missed)
    const gains = [
      newName
        ? `<li class="is-new"><img class="pixel" alt="" src="${taxonIcon(s.taxon, true)}">
            <span><small>New in your guide</small><b>${esc(tx.common)}</b></span></li>`
        : '',
      ...clues.map((p) => {
        const got = p.filled.filter(Boolean).length,
          open = p.blocked === null
        // A companion that has not come out yet stays a shadow, so the clue does not give it away.
        const face = isEmerged(g, p.pattern.companion)
          ? portrait({ id: p.pattern.companion })
          : `<span class="mb-silhouette">${portrait({ id: p.pattern.companion })}</span>`
        return `<li class="${open ? 'is-ready' : 'is-clue'}">${face}
          <span><small>${open ? 'Pattern ready to answer' : 'Pattern clue'}</small><b>${esc(p.pattern.title)}</b>
          ${open ? 'You have every reading it needs.' : ALPHA ? esc(p.next?.invite ?? p.blocked ?? '') : `${got} of ${p.pattern.slots.length} readings. ${esc(p.blocked ?? '')}`}</span></li>`
      }),
    ].join('')
    body.innerHTML = `
      <section class="lens-stamp is-${run.missed ? 'close' : run.grade}" tabindex="-1" aria-label="Logged in your field book">
        <span class="lens-tick">${svg(Check, 30)}</span>
        <small>Logged in your field book</small>
        <strong>${esc(capital(own?.text ?? run.p.result.text))}</strong>
        ${badge ? `<em>${badge}</em>` : ''}
        <span>Reading ${reading.n} · ${esc(dateText(reading.t).split(',')[0])}, ${clockText(reading.t)}</span>
      </section>
      <p class="lens-meaning">${esc(own?.meaning ?? run.p.meaning)}</p>
      <div class="lens-yours">
        <h2>Your notes</h2>
        <ul class="lens-notes">${run.notes
          .map((n) => `<li>${svg(Check, 14)}<b>${esc(n.label)}</b> ${esc(n.text)}</li>`)
          .join('')}</ul>
        ${measured ? `<small>${measured}</small>` : ''}
      </div>
      ${gains ? `<ul class="lens-gains">${gains}</ul>` : ''}
      ${
        ripe
          ? `<div class="lens-pick"><button type="button" class="action secondary" data-act="pick">Pick some</button>
              <p role="status"></p>
              <small>Wild food is only ever eaten with an adult who knows the plant.</small></div>`
          : ''
      }
      <div class="lens-ends">
        <button type="button" class="action" data-act="home" data-id="${run.inv.id}">More to try here</button>
        <button type="button" class="action secondary" data-act="book" data-id="${
          clues.length ? 'patterns' : newName || ALPHA ? 'guide' : 'readings'
        }" data-at="${clues.length ? `fb-pattern-${(clues.find((p) => p.blocked === null) ?? clues[0]).pattern.id}` : `fb-taxon-${s.taxon}`}">${svg(BookOpen, 20)} ${ready ? 'Answer it now' : 'Field book'}</button>
      </div>`
    hooks.chime('win')
    focusOn('.lens-stamp')
  }

  panel.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    if (!el || (el instanceof HTMLButtonElement && el.disabled)) return
    const id = el.dataset.id
    switch (el.dataset.act) {
      case 'close':
        teardown()
        return hooks.close()
      case 'home':
        return home(id ? `[data-act="run"][data-id="${id}"]` : undefined)
      case 'run':
        return start(id as InvestigationId)
      case 'book':
        teardown()
        return hooks.openBook(id, el.dataset.at)
      case 'pick': {
        const picked = pickFruit(g, s)
        const note = el.parentElement?.querySelector('p')
        if (note) {
          note.textContent = picked.message
          note.className = picked.ok ? 'is-ok' : 'is-miss'
        }
        hooks.chime(picked.ok ? 'right' : 'wrong')
        if (picked.ok) hooks.persist()
        // The handful is taken, or it cannot be: either way the offer is over. Keep the focus in the dialog.
        focusOn('.lens-ends button')
        el.remove()
      }
    }
  }
  panel.onkeydown = (e) => keys?.(e)
  home()
}
