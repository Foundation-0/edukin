/**
 * The kin moment in the valley: runs the rules (src/field) every frame, turns their events into pop words, hops and
 * toasts, and owns the small screen furniture: one card per kin out, a goal line, a tiny command strip, the noticing
 * card and the end card. There is no ring and nothing big on the main screen. The world calls `ground`, `units`, `air`
 * and `top` to draw it inside the valley, and `update` every frame.
 */
import { portrait } from '../art/icons'
import { COMBOS } from '../clash/combos'
import { maxHp, shownEvolved, shownName, species, type Game, type Id, type Mon } from '../game'
import { arrive } from './arrive'
import { NEED_TEXT, NEED_WANTS, loneBare } from './goals'
import { featuresNear, openPuzzle, answer, REACH_TO_NOTICE } from './notice'
import {
  GUIDE_CAP, GUIDE_REPEAT, GUIDE_RISE, GUIDE_STEPS, STEP, goTick, guideEndLines, guideGo, guideHint, guideKey, guideLine, guidePuzzle, guideVisit, isGuided, isTaught, lessonFor, markTaught,
  plantGuide, skipTips, trialSpot, type Go, type Taught,
} from './guide'
import { effectOf } from './moves'
import { explainStep, lineOf, reflectStep, rngFrom, type ExplainStep } from './teach'
import {
  EFFECT_COLOR, EFFECT_ICON, drawIcon, hash, iconURL, label, paintAir, paintArea, paintBadge, paintCalmBar, paintKin, paintPops, paintSeedling,
  paintSurfaces, paintWind, paintWindup, type IconName, type Pop, planIcon, kinSize,
} from './paint'
import { BIT_LIFE, paintBits, paintIdea, reliefBits, type Bit } from './mood'
import { REACTIONS, cellAt, neighbours, windToward } from './surfaces'
import { addTrace, seenSoFar, traceOf } from './traces'
import { drainEvents, finishMoment, isOver, quickFinish, startEvent, step } from './sim'
import { brew, tickValley, type Brewing } from './valley'
import { causeLines, endWords, goalWords, leftWords } from './words'
import type { Command, Effect, FieldEvent, Moment, MomentResult, Point, Puzzle, PuzzleStep } from './types'

type Ctx = CanvasRenderingContext2D

export interface MomentHooks {
  game: Game
  parent: HTMLElement
  persist(): void
  chime(sound: 'tap' | 'learn' | 'miss' | 'catch' | 'hit' | 'heal' | 'battle'): void
  /** The valley's own small toast, for announcements outside a moment. */
  toast(message: string, ms?: number): void
  /** A card or menu is open: the moment holds still and no new one starts. */
  blocked(): boolean
  reduced(): boolean
  /** Hide a wild kin's picture in the valley for some seconds (it has wandered off). */
  hideWild(id: Id, seconds: number): void
  /** The nearest open, dry, walkable spot to a point (the guided scene stands the hero on one). */
  openSpot?(near: Point): Point | null
  /** The lead kin as it follows the hero outside a moment: where it stands, and to stand it somewhere. */
  follower?: { at(): Point; place(p: Point): void }
  /** Tell the page to redraw its furniture (the toolbar hides while a moment is on). */
  changed(): void
}

/** What the world gives the view each frame. Positions are world units; `css` is css pixels per world unit. */
export interface ViewEnv {
  cam: Point
  w: number
  h: number
  css: number
  wall: number
  reduced: boolean
}

export const DEFAULT_SPEED = 0.7
export const PUZZLE_SPEED = 0.25
/** The scale the world draws the kin at that follows the hero. */
const FOLLOWER = 0.77

interface Look {
  x: number
  y: number
  face: 1 | -1
  lift: number
  flash: number
  hop: { t: number; dur: number; from: Point; to: Point } | null
  trail: Point[]
  dash: number
  /** Seconds since it stepped out: it grows from the follower's size to its own. */
  born: number
  /** Seconds left of shaking its head, and of looking the other way. */
  shake: number
}

/** The guided first moment's state. Step index into GUIDE_STEPS. */
interface Guided {
  step: number
  /** Time the step began (it says its line again after GUIDE_REPEAT seconds of nothing). */
  since: number
  glow: Point
  /** The right answer is in: the cap is off and the calm rises. */
  released: boolean
  /** When the kin's first try landed (or it had a good look, with no move that cools), or 0. Whether the try helped. */
  tried: number
  helped: boolean
  /** Option ids the player has already tried and missed, and the kind hint for the last one. */
  wrong: string[]
  hint: string
  /** Time of the last repeat (the line pulses for a moment). */
  again: number
  helper: string
  /** The prediction question, kept while a wrong idea is tried on screen. */
  puzzle: Puzzle | null
  /** A wrong idea being tried: the helper goes and the calm bar stays where it was. */
  trial: { from: number; until: number; hold: number; key: string; at: Point } | null
  /** What the helper does after the right idea, and whether its splash really landed. */
  go: Go | null
  splashed: boolean
  /** The child tapped the glow from afar: arriving there is enough. */
  going: boolean
}

/** The kin explains it back: the open question after a won moment. */
interface Explaining {
  step: ExplainStep
  kin: string
  wrong: string[]
  counter: string
  /** Set once the right idea is picked: when the end card comes. */
  doneAt: number
  line: string
  /** Where what is asked about really happened: these places glow. */
  spots: Point[]
  /** The kin runs to one of them to look, and shakes its head. */
  run: { t: number; from: Point; to: Point } | null
  /** After a lost event: ideas for next time. Any pick is a fair one; nothing is written as learned. */
  reflect?: boolean
}
const ICON_COLOR: Record<string, string> = { drop: '#4fb8ff', sun: '#ffb04a', rock: '#b08a5a', flame: '#ff8a3a', cloud: '#cfe6f0', wind: '#c9a8ff', bolt: '#ffe14d', wave: '#4a90e2', leaf: '#6ccf5c', bank: '#b08a5a', cover: '#e6d28a', heart: '#ff9fb0', star: '#ffd86c' }

interface Toast {
  title: string
  text: string
  ms: number
  /** A reaction banner: the name shows first and "why?" opens the line. */
  why?: boolean
}

const NEED_DONE: Record<string, string> = {
  hot: 'has cooled down',
  coldwet: 'is warm and dry',
  fog: 'can see where it is',
  mud: 'is out of the mud',
  fright: 'feels safe',
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const pct = (x: number) => Math.round(x * 100)
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export function createMomentView(h: MomentHooks) {
  const g = h.game
  let f: Moment | undefined = g.moment
  let time = 0
  let paused = false
  let accum = 0
  let hudAt = 0
  let saveAt = 0
  let bias = 0
  let wildName = ''
  let ended: { r: MomentResult; title: string; lines: string[]; chips: string[]; wild: Id | null; learned: { kin: string; line: string; icon: string } | null } | null = null
  /** The kin asking "Why did that work?" (between the moment and its end card). */
  let ex: Explaining | null = null
  /** A new kin joining: it runs to the hero, bounces, and the end card waits for it. */
  let joining: { t: number; from: Point; to: Point; id: string; bounced: boolean } | null = null
  const bursts: { x: number; y: number; age: number }[] = []
  const iconPops: { icon: string; x: number; y: number; age: number }[] = []
  /** What the team did this moment, for the explain step: moves used, reactions seen, fixes that met a need. */
  let teamMoves = 0
  let lastTeamMove = -99
  let lastEffect: { fx: Effect; at: number } | null = null
  const helped: Effect[] = []
  /** Reactions that came soon after one of the team's moves (the only ones the kin asks about). */
  const teamCaused = new Map<string, Point[]>()
  /** Where the fixes landed that met a wild kin's need. */
  const helpedAt: Point[] = []
  /** Cells seen to burn or flood in this moment: what stays on the ground afterwards (see traces.ts). */
  const touched = new Set<number>()
  const bits: Bit[] = []
  /** Rings that open where a kin was sent. */
  const pings: { x: number; y: number; age: number; ok: boolean }[] = []
  /** Where the pointer is, for the line from a picked kin, and when it last moved. */
  let aimed: { at: Point; t: number } | null = null
  /** The hero was in the flames: the step back, until when, and when the next may come. */
  let back: { to: Point; until: number } | null = null
  let backAt = -99
  let toldHot = false
  /** The kin that was last sent somewhere, and whether it could go (for the state the checks read). */
  let lastSent: { who: string; ok: boolean } | null = null
  /** A frost night: the kin has pointed out the cutting that is still bare. */
  let toldBare = false
  /** The moment that just closed, fading away for a breath while the child already walks on. */
  let bye: { m: Moment; t: number } | null = null
  /** The player has used a command in this moment (the command strip waits for that). */
  let acted = false
  let reason: { text: string; right: boolean; until: number } | null = null
  const cmds: Command[] = []
  const looks = new Map<string, Look>()
  const pops: Pop[] = []
  const toasts: Toast[] = []
  let toastLeft = 0
  let near: ReturnType<typeof featuresNear> = []
  let nearAt = -9
  let prompt: { x: number; y: number; w: number; h: number } | null = null
  /** Which side of the feature the prompt is on (an index, see `top`). */
  let side = 0
  let lastEnv: ViewEnv | null = null
  /** The guided first moment: which of the five steps it is on, and what it has shown. */
  let gd: Guided | null = null
  /** The one control this moment teaches (a line at the top until the player uses it), or null. */
  let lesson: { id: Taught; line: string; until: number } | null = null
  /** When the player last did something themselves (pop words follow what the player caused). */
  let lastAct = -99
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

  // ---------- the furniture ----------

  const root = document.createElement('div')
  root.className = 'km-hud'
  root.hidden = true
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', 'Kin moment')
  root.innerHTML = `<div class="km-cards"></div><div class="km-top"><div class="km-goal" aria-live="polite"></div><div class="km-guide" hidden role="group" aria-label="Guide"></div><div class="km-toast" hidden aria-live="polite"></div></div>
    <div class="km-strip" role="toolbar" aria-label="Commands"></div><div class="km-ask" hidden role="group" aria-label="Look closer"></div>
    <div class="km-end" hidden role="group" aria-label="Moment finished"></div><button type="button" class="km-leave" data-leave hidden>Leave</button>`
  h.parent.append(root)
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const cardsEl = $('.km-cards'),
    goalEl = $('.km-goal'),
    guideEl = $('.km-guide'),
    toastEl = $('.km-toast'),
    stripEl = $('.km-strip'),
    askEl = $('.km-ask'),
    endEl = $('.km-end'),
    leaveEl = $<HTMLButtonElement>('.km-leave')

  const mon = (id: string) => g.team.find((m) => m.id === id)
  const nameOf = (id: string): string => {
    const m = mon(id)
    return m ? shownName(m, g) : (species[id as Id]?.name ?? id)
  }
  const formOf = (u: Moment['units'][number]) => {
    const m = u.side === 'ally' ? mon(u.key) : undefined
    return m ? shownEvolved(m, g) : u.evolved
  }
  const allies = () => (f ? f.units.filter((u) => u.side === 'ally') : [])
  const wild = () => f?.units.find((u) => u.side === 'wild')
  const hero = () => g.position as Point

  function buildStrip() {
    const out = allies()
    const first = isTaught(g, 'first')
    // On a touch screen there are no key caps: each button carries a word instead.
    const WORD: Record<string, string> = { q: 'Come', r: 'Bold', f: 'Together', e: 'Look', space: 'Pause' }
    const btn = (key: string, icon: IconName, color: string, title: string, extra = '') =>
      `<button type="button" class="km-btn${coarse ? ' word' : ''} ${extra}" data-km="${key}" title="${esc(title)}" aria-label="${esc(title)}"><img alt="" src="${iconURL(icon, 16, color)}">${coarse ? `<span>${WORD[key] ?? ''}</span>` : `<kbd>${key === 'space' ? '␣' : key.toUpperCase()}</kbd>`}</button>`
    // A control's button and key cap show only after the guide has taught it.
    stripEl.innerHTML =
      (isTaught(g, 'pick') && !coarse ? out.map((u, i) => `<button type="button" class="km-btn km-kin" data-km="${i + 1}" title="${esc('Pick ' + nameOf(u.key))}" aria-label="${esc('Pick ' + nameOf(u.key))}">${portrait(mon(u.key) ?? { id: u.key as Id })}${coarse ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('') : '') +
      (isTaught(g, 'come') ? btn('q', 'come', '#fff1b8', 'Come to me') : '') +
      (isTaught(g, 'bold') ? btn('r', 'bold', '#fff1b8', 'Bolder or steadier') : '') +
      (isTaught(g, 'focus') ? btn('f', 'star', '#ffd86c', 'Everyone together') : '') +
      // On a touch screen the kin cards pick, a tap on the glowing prompt looks closer, so only the three commands are here.
      (first && !coarse ? btn('e', 'eye', '#fff1b8', 'Look closer') + btn('space', 'pause', '#fff1b8', 'Pause') : '')
    stripEl.dataset.n = String(stripEl.childElementCount)
  }

  stripEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-km]')
    if (b) {
      press(b.dataset.km!, true)
      ;(b as HTMLElement).blur()
    }
  })
  cardsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-card]')
    if (b) {
      press(String(allies().findIndex((u) => u.key === b.dataset.card) + 1), true)
      ;(b as HTMLElement).blur()
    }
  })
  askEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-opt],[data-close]')
    if (!b) return
    if (ex) return b.dataset.close !== undefined ? skipExplain() : explainWith(Number(b.dataset.opt))
    if (b.dataset.close !== undefined) return closeAsk()
    answerWith(Number(b.dataset.opt))
  })
  endEl.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-done]')) closeEnd()
  })
  leaveEl.addEventListener('click', () => {
    leave()
    leaveEl.blur()
  })

  function renderCards() {
    if (!f) return
    const numbers = isTaught(g, 'pick')
    const sig = allies()
      .map((u) => [u.key, Math.round(u.stamina / 4), Math.round((u.hp / u.maxHp) * 20), u.plan.kind, u.plan.move, u.downed, f!.picked.includes(u.key as Id), u.temper, u.stun > 0, numbers].join(':'))
      .join('|')
    if (sig === (cardsEl.dataset.sig ?? '')) return
    cardsEl.dataset.sig = sig
    cardsEl.innerHTML = allies()
      .map((u, i) => {
        const p = planIcon(u),
          m = mon(u.key),
          picked = f!.picked.includes(u.key as Id),
          // Bars show only for a kin that is picked or running low (under half).
          lowHp = u.hp < u.maxHp * 0.5 || u.downed,
          lowSta = u.stamina < u.maxStamina * 0.5
        return `<button type="button" class="km-card${picked ? ' on' : ''}${u.downed ? ' down' : ''}" data-card="${u.key}" aria-label="${esc(nameOf(u.key))}${p ? ', ' + p.word : ''}">
          <span class="km-pic">${portrait(m ?? { id: u.key as Id })} ${numbers && !coarse ? `<i>${i + 1}</i>` : ''}</span>
          <span class="km-info"><b>${esc(nameOf(u.key))}</b>
            ${picked || lowSta ? `<span class="km-bar stamina" title="Stamina"><span style="width:${Math.round((u.stamina / u.maxStamina) * 100)}%"></span></span>` : ''}
            ${picked || lowHp ? `<span class="km-bar health" title="Health"><span style="width:${Math.round((u.hp / u.maxHp) * 100)}%"></span></span>` : ''}</span>
          <span class="km-plan">${p ? `<img alt="${esc(p.word)}" src="${iconURL(p.icon, 14, p.color)}">` : ''}</span></button>`
      })
      .join('')
  }

  function renderGoal() {
    if (!f) return
    const goal = f.goal
    let title = '',
      sub = '',
      frac = f.score
    if (goal.kind === 'calm') {
      title = `Calm ${pct(goal.calm / 100)}%`
      sub = `${wildName} ${goal.calm >= 100 ? NEED_DONE[goal.need] : NEED_TEXT[goal.need]}`
      frac = goal.calm / 100
    } else {
      ;({ title, sub } = goalWords(goal, f.score))
      if (goal.kind === 'frost') frac = goal.seedlings.filter((s) => !s.lost).length / goal.seedlings.length
    }
    goalEl.hidden = !!gd || !!ended
    const sig = title + sub + Math.round(frac * 50) + (paused ? 'p' : '')
    if (sig === goalEl.dataset.sig) return
    goalEl.dataset.sig = sig
    goalEl.innerHTML = `<b>${esc(title)}</b>${paused ? '<em>Paused</em>' : ''}<span class="km-meter"><span style="width:${Math.round(frac * 100)}%"></span></span><small>${esc(sub)}</small>`
  }

  /** The guide line at the top: the guided first moment's five steps, or the one control this moment teaches. */
  function renderGuide() {
    if (!f || ended) {
      guideEl.hidden = true
      return
    }
    let html = '',
      sig = ''
    if (gd) {
      const st = GUIDE_STEPS[gd.step]
      const again = time - gd.again < 2.2
      sig = `g${gd.step}${gd.hint}${again ? 'a' : ''}${gd.wrong.length}${gd.trial ? 't' : ''}`
      const line = gd.trial ? `${nameOf(gd.helper)} tries it. Watch ${wildName}.` : guideLine(st, coarse, gd.helped)
      html = `<p class="km-gl">${esc(line)}</p><span class="km-gs"><span class="km-dots" aria-hidden="true">${GUIDE_STEPS.map((_, i) => `<i class="${i < gd!.step ? 'done' : i === gd!.step ? 'now' : ''}"></i>`).join('')}</span>Step ${gd.step + 1} of ${GUIDE_STEPS.length}</span>
        <span class="km-gb">${st.next ? '<button type="button" class="km-next" data-guide="next">Next</button>' : ''}<button type="button" class="km-skip" data-guide="skip">Skip tips</button></span>`
      guideEl.className = 'km-guide first' + (again ? ' again' : '')
    } else if (lesson) {
      sig = 'l' + lesson.id
      html = `<p class="km-gl">${esc(lesson.line)}</p><span class="km-gb"><button type="button" class="km-skip" data-guide="skip">Skip tips</button></span>`
      guideEl.className = 'km-guide'
    }
    guideEl.hidden = !html
    if (sig === guideEl.dataset.sig) return
    guideEl.dataset.sig = sig
    guideEl.innerHTML = html
  }

  guideEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-guide]')
    if (!b) return
    if (b.dataset.guide === 'next') nextStep()
    else skip()
    ;(b as HTMLElement).blur()
  })

  function setStep(n: number) {
    if (!gd) return
    gd.step = n
    gd.since = time
    gd.again = -99
    guideEl.dataset.sig = ''
    renderGuide()
  }
  /** The "Next" button, or Enter, on a reading step. */
  function nextStep() {
    if (gd && GUIDE_STEPS[gd.step].next) {
      h.chime('tap')
      setStep(gd.step + 1)
    }
  }
  /** "Skip tips": everything counts as taught and the guide goes away; the moment goes on as any other. */
  function skip() {
    skipTips(g)
    gd = null
    lesson = null
    buildStrip()
    cardsEl.dataset.sig = ''
    guideEl.dataset.sig = ''
    renderGuide()
    updateStripState()
    h.persist()
  }

  function updateStripState() {
    if (!f) return
    const rb = stripEl.querySelector('[data-km="r"]')
    const bold = allies().filter((u) => !f!.picked.length || f!.picked.includes(u.key as Id))
    rb?.classList.toggle('on', bold.length > 0 && bold.every((u) => u.temper === 'bold'))
    stripEl.querySelector('[data-km="space"]')?.classList.toggle('on', paused)
    stripEl.querySelector('[data-km="e"]')?.classList.toggle('hot', near.length > 0 && !f.puzzle)
    allies().forEach((u, i) => stripEl.querySelector(`[data-km="${i + 1}"]`)?.classList.toggle('on', f!.picked.includes(u.key as Id)))
    // The strip waits until the player first does something (or a control is being taught); no need to show it before.
    stripEl.hidden = !!f.puzzle || !!reason || !!ended || !stripEl.childElementCount || !(acted || !!lesson)
    leaveEl.hidden = !!ended || !!gd
  }

  // ---------- toasts ----------

  function say(title: string, text: string, ms = 5200, why = false) {
    // The guided moment says everything in the guide line and the end card.
    if (gd) return
    if (toasts.some((t) => t.text === text)) return
    toasts.push({ title, text, ms, why })
    if (toasts.length > 3) toasts.shift()
  }
  function runToasts(dt: number) {
    toastLeft -= dt
    if (toastLeft > 0) return
    const t = toasts.shift()
    if (!t) {
      toastEl.hidden = true
      return
    }
    toastLeft = t.ms / 1000
    toastEl.hidden = false
    toastEl.dataset.why = t.why ? t.text : ''
    toastEl.dataset.name = t.why ? t.title : ''
    toastEl.innerHTML = t.why
      ? `<b>${esc(t.title)}</b> <button type="button" class="km-why" data-why>why?</button>`
      : `${t.title ? `<b>${esc(t.title)}</b> ` : ''}${esc(t.text)}`
  }
  toastEl.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-why]')) return
    toastEl.innerHTML = `<b>${esc(toastEl.dataset.name ?? '')}</b> ${esc(toastEl.dataset.why ?? '')}`
    toastLeft = Math.max(toastLeft, 7)
  })

  // ---------- starting and ending ----------

  /** Begins a moment `m`: the kin gather round the hero and the wild one (if any) stands where it was met. */
  function begin(m: Moment, o: { wildAt?: Point } = {}) {
    const at = hero()
    if (o.wildAt) for (const u of m.units) if (u.side === 'wild') u.pos = { ...o.wildAt }
    // The team stands in a small arc round the hero, on the side of the event and out of the flames, so each kin is seen.
    arrive(m, at, o.wildAt ?? m.centre)
    if (isGuided(g, m)) {
      // Room to see everyone: the wild kin stays put, the hero stops a step short of it and the helper stands beside it.
      const w = m.units.find((u) => u.side === 'wild')
      const helper = m.units.find((u) => u.side === 'ally')
      if (w && helper) {
        const d = dist(at, w.pos) || 1,
          dx = (w.pos.x - at.x) / d,
          dy = (w.pos.y - at.y) / d
        if (d < 64) {
          // Only onto open ground: never into the river, a trunk or a wall.
          const want = { x: w.pos.x - dx * 64, y: w.pos.y - dy * 64 }
          const spot = h.openSpot ? h.openSpot(want) : want
          if (spot) {
            g.position.x = spot.x
            g.position.y = spot.y
          }
        }
        const o = m.grid.origin
        helper.pos = { x: Math.min(o.x + 376, Math.max(o.x + 8, w.pos.x - dy * 48)), y: Math.min(o.y + 376, Math.max(o.y + 8, w.pos.y + dx * 48)) }
      }
    }
    m.player = { ...hero() }
    g.moment = m
    const from = h.follower?.at()
    start(m)
    // The lead kin hops out from where it was following, and the others from beside the hero.
    if (!h.reduced())
      for (const u of m.units) {
        const l = looks.get(u.key)
        if (!l || u.side !== 'ally' || u.key === m.guest) continue
        l.born = 0
        l.hop = { t: 0, dur: 0.6, from: { ...(u.key === g.lead && from && dist(from, at) < 120 ? from : at) }, to: { ...u.pos } }
      }
    h.persist()
  }
  function start(m: Moment, restoring = false) {
    f = m
    bye = null
    ended = null
    reason = null
    paused = false
    looks.clear()
    pops.length = 0
    toasts.length = 0
    toastLeft = 0
    cmds.length = 0
    wildName = species[wild()?.species ?? 'pip']?.name ?? ''
    gd = null
    lesson = null
    ex = null
    joining = null
    bursts.length = 0
    iconPops.length = 0
    teamMoves = 0
    lastTeamMove = -99
    lastEffect = null
    helped.length = 0
    teamCaused.clear()
    helpedAt.length = 0
    touched.clear()
    // Loaded again in the middle: what is already black or under water was seen before the page went away.
    if (restoring) for (const i of seenSoFar(m)) touched.add(i)
    bits.length = 0
    pings.length = 0
    aimed = back = lastSent = null
    toldHot = toldBare = false
    acted = false
    guideEl.dataset.sig = ''
    if (isGuided(g, m)) {
      const w = m.units.find((u) => u.side === 'wild')
      const glow = restoring ? savedGlow(m) : null
      gd = {
        step: 0, since: time, glow: glow ?? plantGuide(m, hero()), released: false, tried: 0, helped: false, wrong: [], hint: '', again: -99,
        helper: m.units.find((u) => u.side === 'ally')?.key ?? '', puzzle: null, trial: null, go: null, splashed: false, going: false,
      }
      void w
    } else if (!restoring) {
      // The one control this moment teaches. It counts as taught as soon as it is shown, so its button and key cap appear.
      const l = lessonFor(g, m.units.filter((u) => u.side === 'ally').length, coarse)
      if (l) {
        lesson = { ...l, until: time + 40 }
        markTaught(g, l.id)
      }
    }
    for (const u of m.units) looks.set(u.key, { x: u.pos.x, y: u.pos.y, face: u.side === 'wild' ? -1 : 1, lift: 0, flash: 0, hop: null, trail: [], dash: 0, born: 9, shake: 0 })
    root.hidden = false
    cardsEl.hidden = goalEl.hidden = stripEl.hidden = false
    cardsEl.dataset.sig = ''
    goalEl.dataset.sig = ''
    buildStrip()
    askEl.hidden = true
    endEl.hidden = true
    document.body.classList.add('in-moment')
    // A wild kin of the place came to help: say so, so nobody wonders where it came from.
    if (m.guest && !restoring) say('', `A wild ${species[m.guest].name} came to help.`, 5200)
    if (!restoring) h.changed()
  }

  /** A restored guided moment: the puddle that was planted, nearest the wild kin. */
  function savedGlow(m: Moment): Point | null {
    const w = m.units.find((u) => u.side === 'wild')
    if (!w) return null
    let best: Point | null = null,
      bd = 90
    for (let i = 0; i < m.grid.ground.length; i++) {
      if (m.grid.ground[i] !== 'puddle') continue
      const c = { x: m.grid.origin.x + (i % 24) * 16 + 8, y: m.grid.origin.y + Math.floor(i / 24) * 16 + 8 }
      const d = dist(c, w.pos)
      if (d < bd) (bd = d), (best = c)
    }
    return best
  }

  /** Writes the result back to the game and shows the end card (after the new kin's welcome and the kin's question). */
  function conclude(left = false) {
    if (!f || ended) return
    const m = f
    const hadCalmed = (g.calmed ?? []).slice()
    const r = finishMoment(g, m)
    const wildUnit = m.units.find((u) => u.side === 'wild')
    const wildId = r.calmed ?? wildUnit?.species ?? null
    const lines: string[] = []
    const goal = m.goal
    // Only reactions the team set off are explained to the kin: the world's own are not the child's doing.
    const happened = [...teamCaused.keys()]
    let title = ''
    const allDown = allies().every((u) => u.downed)
    const newKin = goal.kind === 'calm' && r.won && !!wildUnit && !hadCalmed.includes(wildUnit.species)
    if (left) {
      title = 'You rested'
      lines.push(goal.kind === 'calm' ? `You stepped away. ${species[wildUnit!.species].name} reached ${pct(m.score)}% calm.` : `You stepped away. ${goalWords(goal, m.score).title}.`)
      lines.push(leftWords(goal.kind))
    } else if (goal.kind === 'calm') {
      const n = species[wildUnit!.species].name
      if (r.won) {
        title = `${n} is calm and trusts you`
        if (gd) {
          // The guided first moment: what the player did, and the true reason it worked.
          lines.push(...guideEndLines(nameOf(gd.helper), n, gd.splashed))
          markTaught(g, 'first')
        }
        lines.push(hadCalmed.includes(wildUnit!.species) ? `${n} remembers you from last time.` : `${n} is now in your Kin book.`)
      } else {
        title = `${n} is not calm yet`
        lines.push(`It reached ${pct(m.score)}% calm, so it went off to rest. You can help it another time.`)
      }
    } else {
      const w = endWords(goal, r.won, m.score)
      title = w.title
      lines.push(w.line)
    }
    if (allDown) lines.push('Your kin were worn out. They are rested now.')
    const chips = [...r.reactions.map((id) => REACTIONS[id]?.name).filter(Boolean), ...r.combos.map((id) => COMBOS.find((c) => c.id === id)?.name ?? id)] as string[]
    // The true cause, from what really happened (the kin's own words come in the question that follows).
    const cause = !gd && r.won && !left ? causeLines(goal.kind, goal.kind === 'calm' ? goal.need : undefined, happened, helped, teamMoves > 0) : []
    // The first lesson is about cooling down: the reactions it stirred up are in the book, but not on its card.
    ended = { r: gd ? { ...r, reactions: [], combos: [] } : r, title, lines, chips: gd ? [] : chips, wild: wildId, learned: null }
    const asker = allies().find((u) => u.key === g.lead) ?? allies()[0]
    // The ground remembers what really burned or was under water.
    const left_ = traceOf(m, touched, g.living?.t ?? 0)
    if (left_) (g.valley ??= { day: -1, brewing: null }).traces = addTrace(g.valley?.traces, left_)
    const known = (g.explained ?? []).filter((x) => x.kin === asker?.key).flatMap((x) => (x.id === 'calm' ? [x.line] : [x.id]))
    const step =
      !gd && r.won && !left
        ? explainStep({ known, goal: goal.kind, need: goal.kind === 'calm' ? goal.need : undefined, happened, helped: [...helped], teamActed: teamMoves > 0 }, rngFrom((m.seed ^ Math.floor(m.time * 1000) ^ (m.rng >>> 3)) >>> 0))
        : null
    const look =
      !gd && !r.won && !left && goal.kind !== 'calm'
        ? reflectStep(goal.kind, happened, rngFrom((m.seed ^ Math.floor(m.time * 1000) ^ (m.rng >>> 5)) >>> 0))
        : null
    pending = { step: (step ?? look) && asker ? (step ?? look) : null, kin: asker?.key ?? '', cause, reflect: !step && !!look }
    gd = null
    lesson = null
    guideEl.hidden = true
    cardsEl.hidden = goalEl.hidden = toastEl.hidden = stripEl.hidden = leaveEl.hidden = true
    toasts.length = 0
    h.chime(r.won ? 'catch' : 'miss')
    h.persist()
    if (newKin && wildUnit) beginJoin(wildUnit)
    else afterConclude()
  }
  /** What follows the moment: the kin's question and the end card. */
  let pending: { step: ExplainStep | null; kin: string; cause: string[]; reflect?: boolean } = { step: null, kin: '', cause: [] }
  function afterConclude() {
    if (!ended) return
    if (pending.step && pending.kin) {
      const spots = pending.reflect ? [] : pending.step.reaction === 'calm' ? helpedAt : (teamCaused.get(pending.step.reaction) ?? [])
      ex = { step: pending.step, kin: pending.kin, wrong: [], counter: '', doneAt: 0, line: '', spots: spots.slice(-4).map((p) => ({ ...p })), run: null, reflect: pending.reflect }
      const l = looks.get(pending.kin)
      const u = f?.units.find((x) => x.key === pending.kin)
      if (u && l) pop('?', l.x, l.y - kinSize(u, formOf(u)).h - 20, '#ffd86c', 2.2, 24)
      h.chime('tap')
      renderExplain()
      return
    }
    if (!ended.learned) for (const c of pending.cause) ended.lines.push(c)
    renderEnd()
  }

  /** A new kin: it runs to the hero, bounces, its tune plays and motes burst. The end card waits for it. */
  function beginJoin(u: Moment['units'][number]) {
    const hp = hero()
    const d = dist(u.pos, hp) || 1
    const to = { x: hp.x + ((u.pos.x - hp.x) / d) * 26, y: hp.y + ((u.pos.y - hp.y) / d) * 26 }
    joining = { t: 0, from: { ...u.pos }, to, id: u.key, bounced: false }
    askEl.hidden = true
    endEl.hidden = true
    if (h.reduced()) {
      u.pos = { ...to }
      joinBurst(u)
    }
  }
  function joinBurst(u: Moment['units'][number]) {
    if (!joining) return
    joining.bounced = true
    const l = looks.get(u.key)
    if (l) l.hop = { t: 0, dur: 0.5, from: { ...u.pos }, to: { ...u.pos } }
    bursts.push({ x: u.pos.x, y: u.pos.y - 8, age: 0 })
    pop(`${species[u.species].name}!`, u.pos.x, u.pos.y - kinSize(u, formOf(u)).h - 18, '#ffd86c', 2.2, 22)
    h.chime('learn')
  }
  function runJoin(real: number) {
    if (!joining || !f) return
    const u = f.units.find((x) => x.key === joining!.id)
    if (!u) {
      joining = null
      return afterConclude()
    }
    joining.t += real
    const k = h.reduced() ? 1 : Math.min(1, joining.t / 1.2)
    const e = k * k * (3 - 2 * k)
    u.pos = { x: joining.from.x + (joining.to.x - joining.from.x) * e, y: joining.from.y + (joining.to.y - joining.from.y) * e }
    if (k >= 1 && !joining.bounced) joinBurst(u)
    if (joining.t > (h.reduced() ? 0.4 : 2.7)) {
      joining = null
      afterConclude()
    }
  }

  // ---------- the kin asks "Why did that work?" ----------

  function renderExplain() {
    if (!ex || !ended) return
    endEl.hidden = true
    askEl.hidden = false
    askEl.className = 'km-ask explain'
    const kin = nameOf(ex.kin)
    askEl.innerHTML = `<p class="km-q"><span class="km-what">${esc(kin)} tilts its head</span><b>${ex.reflect ? 'What could we try next time?' : 'Why did that work?'}</b></p>${ex.counter ? `<p class="km-hint">${esc(ex.counter)}</p>` : ''}
      <div class="km-opts">${ex.step.options
        .map((o, i) => `<button type="button" class="km-opt${ex!.wrong.includes(o.id) ? ' miss' : ''}" data-opt="${i}"${ex!.wrong.includes(o.id) ? ' disabled' : ''}>${coarse ? '' : `<kbd>${i + 1}</kbd>`}<span>${esc(o.text)}</span></button>`)
        .join('')}</div><button type="button" class="km-x" data-close aria-label="Not now">Not now</button>`
    askEl.querySelector<HTMLButtonElement>('.km-opt:not([disabled])')?.focus({ preventScroll: true })
  }
  function explainWith(i: number) {
    if (!ex || !ended || ex.doneAt) return
    const o = ex.step.options[i]
    if (!o || ex.wrong.includes(o.id)) return
    const kin = nameOf(ex.kin)
    if (ex.reflect) {
      // Every idea is a fair one: the kin takes it in, and nothing is written down as understood.
      ex.line = o.text
      ex.doneAt = time + 1.6
      const l = looks.get(ex.kin)
      const u = f?.units.find((x) => x.key === ex!.kin)
      if (u && l) l.hop = { t: 0, dur: 0.5, from: { x: u.pos.x, y: u.pos.y }, to: { x: u.pos.x, y: u.pos.y } }
      h.chime('tap')
      askEl.className = 'km-ask reason right'
      askEl.innerHTML = `<p class="km-q"><b>Good idea. You can try it next time.</b></p>`
      return
    }
    if (o.id !== ex.step.right) {
      // The kin takes the idea to the place where it happened, looks, and shakes its head. Then the child picks again.
      h.chime('miss')
      ex.wrong.push(o.id)
      const ran = lookAgain()
      ex.counter = `${kin} ${ran ? 'runs to look.' : 'thinks back.'} ${ex.step.counters[o.id] ?? 'It does not fit what we saw.'}`
      renderExplain()
      return
    }
    // Right: the kin gets it. A learned icon pops over it, a sting plays, and it is written down in the child's words.
    const line = lineOf(ex.step, o.id)
    ex.line = line
    ex.doneAt = time + 1.5
    if (!(g.explained ??= []).some((x) => x.kin === ex!.kin && x.id === ex!.step.reaction && x.line === line)) g.explained.push({ kin: ex.kin, id: ex.step.reaction, line, t: g.living?.t ?? 0, ...(f ? { at: { x: Math.round(f.centre.x), y: Math.round(f.centre.y) } } : {}) })
    if (g.explained.length > 200) g.explained.splice(0, g.explained.length - 200)
    ended!.learned = { kin: ex.kin, line, icon: ex.step.icon }
    const l = looks.get(ex.kin)
    const u = f?.units.find((x) => x.key === ex!.kin)
    if (u && l) {
      iconPops.push({ icon: ex.step.icon, x: l.x, y: l.y - kinSize(u, formOf(u)).h - 22, age: 0 })
      l.hop = { t: 0, dur: 0.5, from: { x: u.pos.x, y: u.pos.y }, to: { x: u.pos.x, y: u.pos.y } }
    }
    // What it understood shows once more where it happened.
    for (const p of ex.spots) {
      bursts.push({ x: p.x, y: p.y - 4, age: 0 })
      iconPops.push({ icon: ex.step.icon, x: p.x, y: p.y - 12, age: 0 })
    }
    h.chime('catch')
    askEl.className = 'km-ask reason right'
    askEl.innerHTML = `<p class="km-q"><b>${esc(kin)} gets it!</b></p>`
    h.persist()
  }
  /** The kin runs to the nearest place where it happened, if that is on the screen. False when it only shakes its head. */
  function lookAgain(): boolean {
    const u = f?.units.find((x) => x.key === ex?.kin),
      l = u && looks.get(u.key)
    if (!ex || !u || !l) return false
    l.shake = h.reduced() ? 0 : 1.7
    const c = hero(),
      env = lastEnv
    const seen = ex.spots.filter((p) => !env || (Math.abs(p.x - c.x) < env.w / 2 - 24 && Math.abs(p.y - c.y) < env.h / 2 - 40))
    const to = seen.sort((a, b) => dist(a, u.pos) - dist(b, u.pos))[0]
    if (!to) return false
    // It stops a step short, so the place can be seen beside it.
    const d = dist(to, u.pos) || 1,
      stop = Math.max(0, d - 22)
    ex.run = { t: 0, from: { ...u.pos }, to: { x: u.pos.x + ((to.x - u.pos.x) / d) * stop, y: u.pos.y + ((to.y - u.pos.y) / d) * stop } }
    if (h.reduced()) u.pos = { ...ex.run.to }
    return true
  }
  function runLook(real: number) {
    const u = f?.units.find((x) => x.key === ex?.kin)
    if (!ex?.run || !u) return
    ex.run.t += real
    const k = Math.min(1, ex.run.t / 0.7),
      e = k * k * (3 - 2 * k)
    u.pos = { x: ex.run.from.x + (ex.run.to.x - ex.run.from.x) * e, y: ex.run.from.y + (ex.run.to.y - ex.run.from.y) * e }
    if (k >= 1) ex.run = null
  }
  function skipExplain() {
    if (!ex || ex.doneAt) return
    ex = null
    askEl.hidden = true
    if (ended) for (const c of pending.cause) ended.lines.push(c)
    renderEnd()
  }
  function finishExplain() {
    ex = null
    askEl.hidden = true
    renderEnd()
  }

  /** The Leave button: the moment ends as "rested", saying only what was reached so far. */
  function leave() {
    if (!f || ended || gd) return
    if (f.puzzle) closeAsk()
    if (!f.over) {
      f.over = 'lost'
    }
    conclude(true)
  }

  function renderEnd() {
    if (!ended) return
    askEl.hidden = true
    endEl.hidden = false
    const names = ended.r.combos.map((id) => COMBOS.find((c) => c.id === id)?.name ?? id)
    endEl.innerHTML = `<h2>${esc(ended.title)}</h2>${ended.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      ${ended.learned ? `<p class="km-learned"><img alt="" src="${iconURL(ended.learned.icon as IconName, 28, ICON_COLOR[ended.learned.icon] ?? '#ffd86c')}"><span><b>${esc(nameOf(ended.learned.kin))} learned:</b> ${esc(ended.learned.line)}</span></p>` : ''}
      ${ended.r.reactions.length ? `<p class="km-found"><b>Reactions found</b> ${ended.r.reactions.map((id) => `<span>${esc(REACTIONS[id]?.name ?? id)}</span>`).join('')}</p>` : ''}
      ${names.length ? `<p class="km-found"><b>Together moves</b> ${names.map((n) => `<span>${esc(n)}</span>`).join('')}</p>` : ''}
      <button type="button" class="km-done" data-done>Done${coarse ? '' : ' <kbd>E</kbd>'}</button>`
    $<HTMLButtonElement>('.km-done').focus({ preventScroll: true })
  }

  function closeEnd() {
    if (!ended) return
    const wildId = f?.units.find((u) => u.side === 'wild')?.species
    const m = f
    ended = null
    ex = null
    joining = null
    f = undefined
    root.hidden = true
    endEl.hidden = true
    leaveEl.hidden = true
    cardsEl.innerHTML = ''
    gd = null
    lesson = null
    pops.length = 0
    document.body.classList.remove('in-moment')
    // The child walks on at once, while the last of the moment fades and the others run off to rest.
    bye = m ? { m, t: 0 } : null
    if (bye && h.reduced()) endBye()
    if (wildId) h.hideWild(wildId, 45)
    h.persist()
    h.changed()
  }

  /** Seconds the moment takes to fade once its card is closed. */
  const BYE = 1.6
  function endBye() {
    // The lead kin follows on from where it stood.
    const lead = bye?.m.units.find((u) => u.side === 'ally' && u.key === g.lead)
    bye = null
    looks.clear()
    if (lead) h.follower?.place({ ...lead.pos })
  }
  function runBye(real: number) {
    if (!bye) return
    bye.t += real
    const c = hero()
    for (const u of bye.m.units) {
      const l = looks.get(u.key)
      if (!l) continue
      l.born = 9
      if (u.side === 'ally' && u.key === g.lead) {
        // Back to the hero's side.
        const d = dist(u.pos, c)
        if (d > 32) u.pos = { x: u.pos.x + ((c.x - u.pos.x) / d) * Math.min(d - 32, 90 * real), y: u.pos.y + ((c.y - u.pos.y) / d) * Math.min(d - 32, 90 * real) }
        l.face = c.x >= u.pos.x ? 1 : -1
      } else {
        const d = dist(u.pos, c) || 1,
          dx = u.pos.x - c.x || 1
        u.pos = { x: u.pos.x + (dx / d) * 46 * real, y: u.pos.y + ((u.pos.y - c.y) / d) * 30 * real }
        l.face = dx > 0 ? 1 : -1
        l.lift = Math.abs(Math.sin(bye.t * 9)) * 5
      }
      l.x = u.pos.x
      l.y = u.pos.y
    }
    if (bye.t >= BYE) endBye()
  }

  // ---------- commands ----------

  /** Which lesson a key belongs to: it works only once the guide has taught it. */
  const KEY_LESSON: Record<string, Taught> = { '1': 'pick', '2': 'pick', '3': 'pick', q: 'come', r: 'bold', f: 'focus', e: 'first', space: 'first' }
  function press(k: string, clicked = false) {
    if (!f || ended) return
    if (f.puzzle) {
      if (/^[1-9]$/.test(k)) answerWith(Number(k) - 1)
      return
    }
    // A control the guide has not taught yet does nothing (its button is not on screen either).
    const need = KEY_LESSON[k]
    if (need && !isTaught(g, need) && !(k === 'e' && gd)) return
    if (k !== 'space') {
      lastAct = time
      acted = true
    }
    if (lesson && need === lesson.id) lesson = null
    if (k === '1' || k === '2' || k === '3') {
      const u = allies()[Number(k) - 1]
      if (!u || u.downed) return
      const held = f.picked.includes(u.key as Id) && f.picked.length === 1
      // Its key pressed again sends it to where the hero stands. Its card tapped again lets go of it.
      if (held && !clicked) cmds.push({ kind: 'send', to: { ...hero() } })
      else pickKin(u, held)
    } else if (k === 'q') {
      cmds.push({ kind: 'come', to: { ...hero() } })
      say('', 'Your kin come to you.', 1800)
    } else if (k === 'r') cmds.push({ kind: 'bold' })
    else if (k === 'f') {
      cmds.push({ kind: 'focus' })
      say('', 'Your kin gather their strength to help together.', 2600)
    } else if (k === 'e') {
      if (!look()) say('', 'Nothing close enough to look at. Walk up to a puddle, rock, plants or the river.', 2800)
    } else if (k === 'space') paused = !paused
    renderGuide()
    h.chime('tap')
  }

  /** Picks a kin: it hops and turns to the hero, ready to go. Or lets go of it. */
  function pickKin(u: Moment['units'][number], held: boolean) {
    cmds.push({ kind: 'pick', ids: held ? [] : [u.key as Id] })
    const l = looks.get(u.key)
    if (held || !l) return
    l.face = hero().x >= u.pos.x ? 1 : -1
    if (!l.hop && !h.reduced()) l.hop = { t: 0, dur: 0.35, from: { ...u.pos }, to: { ...u.pos } }
  }

  /** E: look closer at what is in reach. False when there is nothing, so the world can use E as usual. */
  function look(): boolean {
    if (!f || ended) return false
    if (f.puzzle) return true
    if (gd) return guidedLook()
    near = featuresNear(f, hero())
    if (!near.length) return false
    const p = openPuzzle(f, hero())
    if (!p) {
      say('', f.noticeWait > 0 ? 'Give it a moment, then look again.' : 'You have noticed what you can here for now.', 2200)
      return true
    }
    reason = null
    renderAsk()
    h.chime('tap')
    return true
  }

  /** E in the guided moment: only the glowing puddle can be looked at, and only after the right idea is picked. */
  function guidedLook(): boolean {
    if (!f || !gd) return false
    if (gd.step !== STEP.walk) return true
    if (dist(hero(), gd.glow) > REACH_TO_NOTICE) {
      // Too far from the glow: the line says itself again so the child sees where to go.
      gd.again = time
      guideEl.dataset.sig = ''
      renderGuide()
      return true
    }
    lastAct = time
    acted = true
    // The helper goes to the puddle and uses water on the wild kin (a real splash; see guide.ts).
    gd.go = guideGo(f, gd.glow)
    gd.released = true
    const l = gd.go ? looks.get(gd.go.helper) : undefined
    const u = gd.go ? f.units.find((x) => x.key === gd!.go!.helper) : undefined
    if (l && u) {
      l.dash = 1.6
      pop('Dash!', u.pos.x, u.pos.y - kinSize(u, formOf(u)).h - 18, '#ffd86c', 1.1, 15)
    }
    h.chime('learn')
    setStep(STEP.calms)
    return true
  }

  /** The prediction: three pictures, asked before anything glows. */
  function openPredict() {
    if (!f || !gd) return
    holdHelper()
    if (!gd.puzzle) gd.puzzle = guidePuzzle(f, gd.glow)
    f.puzzle = gd.puzzle
    gd.hint = ''
    reason = null
    renderAsk()
  }
  /** While the child thinks, the helper waits: a move it had begun is dropped, so nothing else cools the wild kin. */
  function holdHelper() {
    const helper = f?.units.find((u) => u.key === gd?.helper)
    if (!f || !helper) return
    f.windups = f.windups.filter((w) => w.by !== helper.key)
    helper.casting = null
    helper.plan = { kind: 'idle', until: f.time + 1 }
    helper.thinkIn = 1
  }
  /** Seconds a wrong idea is tried on screen. */
  const TRIAL = 3
  /** A wrong idea runs for a moment on screen: a warm rock or a patch of Sun, and the helper beside it. It changes nothing. */
  function startTrial(key: string) {
    if (!f || !gd || f.goal.kind !== 'calm') return
    const helper = f.units.find((u) => u.key === gd!.helper)
    gd.puzzle = f.puzzle
    f.puzzle = null
    askEl.hidden = true
    holdHelper()
    // The wild kin does nothing else meanwhile, so what the child watches is the idea.
    const w = f.units.find((u) => u.side === 'wild')
    if (w) {
      f.windups = f.windups.filter((x) => x.by !== w.key)
      w.casting = null
      w.plan = { kind: 'idle', until: f.time + TRIAL }
      w.thinkIn = TRIAL
    }
    const at = trialSpot(f, hero(), key)
    gd.trial = { from: time, until: time + TRIAL, hold: f.goal.calm, key, at }
    if (helper && !helper.downed) {
      // It stands beside the idea, not on it.
      const side = helper.pos.x >= at.x ? 26 : -26
      helper.plan = { kind: 'move', to: { x: at.x + side, y: at.y + 6 }, until: f.time + 4 }
      helper.thinkIn = 4
    }
    guideEl.dataset.sig = ''
    renderGuide()
  }
  function endTrial() {
    if (!f || !gd) return
    const helper = f.units.find((u) => u.key === gd!.helper)
    if (helper) {
      helper.plan = { kind: 'idle', until: f.time + 1 }
      helper.thinkIn = 1
    }
    gd.trial = null
    f.puzzle = gd.puzzle
    guideEl.dataset.sig = ''
    renderGuide()
    renderAsk()
  }

  // ---------- the noticing card ----------

  function renderAsk() {
    const p = f?.puzzle
    if (!p) return
    const st = p.steps[p.step]
    askEl.hidden = false
    askEl.className = 'km-ask'
    const hint = gd?.hint ? `<p class="km-hint">${esc(gd.hint)}</p>` : ''
    const predict = !!gd && gd.step === STEP.predict
    askEl.innerHTML = `<p class="km-q"><span class="km-what">${predict ? 'Think first' : 'Look closer · ' + esc(p.feature.label)}</span><b>${esc(st.prompt)}</b></p>${hint}
      <div class="km-opts">${st.options
        .map((o, i) => `<button type="button" class="km-opt${gd?.wrong.includes(o.id) ? ' miss' : ''}" data-opt="${i}"${gd?.wrong.includes(o.id) ? ' disabled' : ''}>${coarse ? '' : `<kbd>${i + 1}</kbd>`}${optionLabel(o)}</button>`)
        .join('')}</div>${predict ? '' : '<button type="button" class="km-x" data-close aria-label="Not now">Not now</button>'}`
    askEl.querySelector<HTMLButtonElement>('.km-opt:not([disabled])')?.focus({ preventScroll: true })
  }
  function optionLabel(o: PuzzleStep['options'][number]) {
    const m = mon(o.id)
    const pic = o.icon ? `<img alt="" src="${iconURL(o.icon as IconName, 28, ICON_COLOR[o.icon] ?? '#fff1b8')}">` : m ? portrait(m) : ''
    return `${pic}<span>${esc(o.text)}</span>`
  }

  function closeAsk() {
    if (!f) return
    if (f.puzzle) {
      // The guided prediction cannot be put off: the moment waits for it.
      if (gd && gd.step === STEP.predict) return
      f.puzzle = null
      f.noticeWait = 1
    }
    askEl.hidden = true
  }

  function answerWith(i: number) {
    if (!f?.puzzle) return
    const p: Puzzle = f.puzzle
    const o = p.steps[p.step].options[i]
    if (!o) return
    const doer = p.dash?.who
    if (gd && p.concept === 'guide:cool') {
      acted = true
      if (p.right[0] !== o.id) {
        // A wrong idea is tried on screen, then the question comes back with what was seen.
        h.chime('miss')
        gd.wrong.push(o.id)
        gd.hint = guideHint(p, o.id, nameOf(gd.helper))
        startTrial(guideKey(p, o.id))
        return
      }
      // The right idea lights the puddle.
      h.chime('learn')
      f.puzzle = null
      gd.puzzle = null
      gd.hint = ''
      setStep(STEP.walk)
      reason = { text: 'Yes! Water carries heat away. See the glow?', right: true, until: time + 2.6 }
      askEl.hidden = false
      askEl.className = 'km-ask reason right'
      askEl.innerHTML = `<p class="km-q"><b>${esc(reason.text)}</b></p>`
      return
    }
    const r = answer(f, p.id, o.id)
    if (r.right) {
      h.chime('learn')
      const d = p.kind === 'who' ? o.id : doer
      const l = d ? looks.get(d) : undefined
      if (l && !r.next) {
        l.dash = 1.6
        const u = f.units.find((x) => x.key === d)
        if (u) pop('Dash!', u.pos.x, u.pos.y - kinSize(u, formOf(u)).h - 18, '#ffd86c', 1.1, 15)
      }
    } else h.chime('miss')
    if (r.next) {
      reason = { text: 'Yes! ' + r.reason, right: true, until: time + 3 }
      renderAsk()
      return
    }
    reason = { text: (r.right ? 'Yes! ' : 'Not this time. ') + r.reason, right: r.right, until: time + 3.4 }
    askEl.hidden = false
    askEl.className = 'km-ask reason ' + (r.right ? 'right' : 'wrong')
    askEl.innerHTML = `<p class="km-q"><b>${esc(reason.text)}</b></p>`
  }

  // ---------- events to pop words ----------

  /** Whether a place is on the screen (or a little past its edge). What happens out of sight is not told. */
  const inSight = (p: Point): boolean => !lastEnv || (Math.abs(p.x - lastEnv.cam.x - lastEnv.w / 2) < lastEnv.w / 2 + 16 && Math.abs(p.y - lastEnv.cam.y - lastEnv.h / 2) < lastEnv.h / 2 + 40)

  function pop(text: string, x: number, y: number, color: string, life = 1.3, size = 18) {
    if (!inSight({ x, y })) return
    // Words do not pile on each other: nudge up past any that are close.
    let yy = y
    for (const q of pops) if (Math.abs(q.x - x) < 50 && Math.abs(q.y - yy) < 14 && q.age < q.life * 0.7) yy -= 15
    // Big words take turns: with two already up, the next waits (a negative age is time still to wait), so a burst of
    // reactions reads one after the other instead of all at once. A long queue drops its newest words.
    let age = 0
    if (size >= 18) {
      const big = pops.filter((q) => q.size >= 18)
      const waiting = big.filter((q) => q.age < 0).length
      // One word at a time: a second waits until the one showing is gone, a third is not told.
      if (waiting >= 1) return
      const showing = big.filter((q) => q.age >= 0)
      if (showing.length) age = -Math.max(...showing.map((q) => q.life - q.age)) - 0.15
    }
    pops.push({ text, x, y: yy, color, age, life, size })
  }
  const headOf = (key: string): Point => {
    const u = f!.units.find((x) => x.key === key)
    const l = looks.get(key)
    return u ? { x: l?.x ?? u.pos.x, y: (l?.y ?? u.pos.y) - kinSize(u, formOf(u)).h - 16 } : { x: 0, y: 0 }
  }

  /**
   * Pop words are only for what the player caused or what changes the goal, and they come one at a time. A kin's own
   * moves, health numbers, dodges and guards are not told: the bars and the land already show them.
   */
  function handle(events: FieldEvent[]) {
    if (!f) return
    const mine = time - lastAct < 6
    for (const e of events) {
      if (e.kind === 'hit') {
        const l = looks.get(e.target)
        if (l) l.flash = 1
        h.chime('hit')
      } else if (e.kind === 'dodge') {
        const l = looks.get(e.who)
        if (e.success && l) l.hop = { t: 0, dur: 0.45, from: { ...e.from }, to: { ...e.to } }
      } else if (e.kind === 'move') {
        if (gd && gd.step === STEP.watch && !gd.tried && e.by === gd.helper && NEED_WANTS.hot.includes(effectOf(e.name))) gd.tried = time
        // The helper's splash landed (it only counts once the right idea was picked).
        if (gd && gd.released && e.by === gd.helper) gd.splashed = true
        if (f.units.some((u) => u.key === e.by && u.side === 'ally')) {
          teamMoves++
          lastTeamMove = f.time
          lastEffect = { fx: e.name === 'Splash' ? 'drench' : effectOf(e.name), at: f.time }
        }
      } else if (e.kind === 'reaction') {
        if (!gd && (mine || e.firstTime)) pop(`${e.name}!`, e.at.x, e.at.y - 12, '#fff1b8', 1.6, 20)
        if (f.time - lastTeamMove < 6) {
          const spots = teamCaused.get(e.id) ?? []
          // Places apart from each other, the newest last.
          if (!spots.some((p) => dist(p, e.at) < 24)) spots.push({ ...e.at })
          teamCaused.set(e.id, spots)
        }
        if (e.firstTime) {
          // It goes in the Reactions book at once. The banner is only for what the player's team caused.
          g.reactions = [...new Set([...(g.reactions ?? []), e.id])]
          if (f.time - lastTeamMove < 2.5 && inSight(e.at)) {
            say(`New: ${e.name}`, e.why, 3000, true)
            h.chime('learn')
          }
        }
      } else if (e.kind === 'combo') {
        if (!gd) pop(`${e.name}!`, e.to.x, e.to.y - 16, '#ffd86c', 1.8, 20)
        if (e.found) {
          say('New Together move: ' + e.name + '.', e.why, 7000)
          h.chime('catch')
        }
      } else if (e.kind === 'calm') {
        const w = wild()
        if (w && e.delta >= 6 && !gd) {
          const p = headOf('wild')
          pop('Calmer!', p.x, p.y - 10, '#ffb36b', 1.4, 20)
        }
        if (e.why) {
          say('', e.why, 6200)
          if (w) {
            // Relief shows on the kin itself.
            if (!h.reduced() && f.goal.kind === 'calm') bits.push(...reliefBits(f.goal.need, w.pos))
            const l = looks.get(w.key)
            if (l && !l.hop && !h.reduced()) l.hop = { t: 0, dur: 0.35, from: { ...w.pos }, to: { ...w.pos } }
            if (!helpedAt.length) helpedAt.push({ ...w.pos })
          }
          // The fix that met the need: what the explain step asks about.
          if (lastEffect && f.time - lastEffect.at < 3 && f.goal.kind === 'calm' && NEED_WANTS[f.goal.need].includes(lastEffect.fx) && !helped.includes(lastEffect.fx)) helped.push(lastEffect.fx)
        }
      } else if (e.kind === 'seedling') {
        if (e.why) say('', e.why, 6200)
        if (e.lost && f.goal.kind === 'frost') {
          const s = f.goal.seedlings[e.index]
          if (s) pop('Frost got it', s.at.x, s.at.y - 24, '#bfe3ff', 1.8, 18)
        }
      } else if (e.kind === 'surface') {
        if (e.layer === 'ground' && (e.to === 'ash' || e.to === 'flood')) touched.add(e.cell)
      } else if (e.kind === 'sent') {
        sent(e.who, e.to, e.ok)
      } else if (e.kind === 'faint') {
        const p = headOf(e.who)
        pop('Worn out', p.x, p.y, '#cfd6e6', 1.6, 18)
      }
    }
  }

  /** A kin the child sent: it dashes and a ring opens where it goes. With no safe way there it hops back and shakes its head. */
  function sent(who: string, to: Point, ok: boolean) {
    lastSent = { who, ok }
    const u = f?.units.find((x) => x.key === who),
      l = looks.get(who)
    if (!u || !l) return
    aimed = null
    pings.push({ x: to.x, y: to.y, age: 0, ok })
    if (ok) {
      l.dash = 1
      h.chime('learn')
      return
    }
    l.shake = h.reduced() ? 0 : 0.9
    if (!h.reduced()) l.hop = { t: 0, dur: 0.35, from: { ...u.pos }, to: { ...u.pos } }
    h.chime('miss')
    say('', `${nameOf(who)} cannot find a safe spot there.`, 2600)
  }

  /** The hero in the flames steps back to open ground, with a puff. Said once; never while a question is open. */
  function mindFlames() {
    if (!f || f.puzzle || ended || time - backAt < 1.5) return
    const c = hero(),
      i = cellAt(f.grid, c)
    if (i < 0 || f.grid.ground[i] !== 'fire') return
    let best: Point | null = null
    for (let r = 20; r <= 84 && !best; r += 12) {
      let calm = -1
      for (let k = 0; k < 16; k++) {
        const p = { x: c.x + Math.cos((k / 8) * Math.PI) * r, y: c.y + Math.sin((k / 8) * Math.PI) * r },
          j = cellAt(f.grid, p)
        if (j < 0 || ['fire', 'water', 'flood'].includes(f.grid.ground[j])) continue
        const open = h.openSpot ? h.openSpot(p) : p
        if (!open || dist(open, p) > 6) continue
        const clear = 8 - neighbours(j).filter((n) => f!.grid.ground[n] === 'fire').length
        if (clear > calm) (calm = clear), (best = open)
      }
    }
    if (!best) return
    backAt = time
    back = { to: best, until: time + 0.4 }
    bits.push(...reliefBits('hot', c))
    h.chime('hit')
    if (!toldHot) {
      toldHot = true
      pop('Too hot! Step back.', c.x, c.y - 44, '#ffb04a', 1.8, 20)
    }
  }

  /** The kin sees that one cutting is still bare, once the others have been seen to: it wonders, and one line says so. */
  function mindBare() {
    if (!f || f.goal.kind !== 'frost' || toldBare || f.time < 9) return
    if (!loneBare(f)) return
    toldBare = true
    const u = allies().find((x) => x.key === g.lead) ?? allies()[0]
    const p = headOf(u.key)
    pop('?', p.x, p.y - 4, '#ffd86c', 2.4, 24)
    h.chime('tap')
    say('', isTaught(g, 'pick') ? 'One plant is still bare. Walk to it, or send a kin.' : 'One plant is still bare. What if you walk to it?', 6000)
  }

  // ---------- the frame ----------

  /** Every frame the world runs, with the real seconds that passed. */
  function update(real: number, env: ViewEnv) {
    lastEnv = env
    time += real
    for (const p of pops) p.age += real
    for (let i = pops.length - 1; i >= 0; i--) if (pops[i].age >= pops[i].life) pops.splice(i, 1)
    for (const b of bursts) b.age += real
    for (let i = bursts.length - 1; i >= 0; i--) if (bursts[i].age > 1.2) bursts.splice(i, 1)
    for (const b of iconPops) b.age += real
    for (let i = iconPops.length - 1; i >= 0; i--) if (iconPops[i].age > 2) iconPops.splice(i, 1)
    for (const list of [bits, pings]) {
      for (const b of list) b.age += real
      for (let i = list.length - 1; i >= 0; i--) if (list[i].age > (list === bits ? BIT_LIFE : 0.9)) list.splice(i, 1)
    }
    if (bye) runBye(real)
    if (joining) runJoin(real)
    if (ex?.run) runLook(real)
    if (ex && ex.doneAt && time > ex.doneAt) finishExplain()
    if (!f) {
      valley()
      return
    }
    if (reason && time > reason.until) {
      reason = null
      if (!f.puzzle) {
        askEl.hidden = true
      }
    }
    if (!ended && !h.blocked()) {
      let dt = paused ? 0 : real * (f.puzzle ? PUZZLE_SPEED : DEFAULT_SPEED)
      // The guided moment holds still while the first line is read.
      if (gd && gd.step === 0) dt = 0
      f.player = { ...hero() }
      if (cmds.length || dt > 0) {
        step(f, dt, cmds.splice(0))
        handle(drainEvents(f))
      }
      if (dt > 0) {
        mindFlames()
        mindBare()
      }
      if (gd && f.goal.kind === 'calm') guideTick(f.goal, dt, real)
      else if (gd) void real
      accum += real
      if (accum > 6) {
        accum = 0
        h.persist()
      }
      if (isOver(f)) {
        if (f.puzzle) closeAsk()
        conclude()
      }
      void dt
    }
    // Motion of each kin: hops, facing, trails.
    for (const u of f.units) {
      const l = looks.get(u.key)
      if (!l) continue
      l.flash = Math.max(0, l.flash - real * 3)
      l.born += real
      l.shake = Math.max(0, l.shake - real)
      if (l.hop) {
        l.hop.t += real
        const k = Math.min(1, l.hop.t / l.hop.dur)
        l.x = l.hop.from.x + (u.pos.x - l.hop.from.x) * k
        l.y = l.hop.from.y + (u.pos.y - l.hop.from.y) * k
        l.lift = Math.sin(k * Math.PI) * 11
        if (k >= 1) l.hop = null
      } else {
        l.x = u.pos.x
        l.y = u.pos.y
        l.lift = 0
      }
      if (Math.abs(u.vel.x) > 3) l.face = u.vel.x > 0 ? 1 : -1
      else if (u.side === 'ally') {
        const w = wild()
        const to = w ? w.pos : hero()
        l.face = to.x >= u.pos.x ? 1 : -1
      } else l.face = hero().x >= u.pos.x ? 1 : -1
      // The lead kin looks from the child to the plant nobody has seen to.
      if (f.goal.kind === 'frost' && u.key === g.lead && Math.abs(u.vel.x) <= 3 && f.picked.length === 0) {
        const bare = f.goal.seedlings.find((s) => s.wait && !s.lost)
        if (bare) l.face = (Math.floor(time / 1.4) % 2 ? bare.at.x : hero().x) >= u.pos.x ? 1 : -1
      }
      // A kin the child picked waits for a word.
      if (f.picked.includes(u.key as Id) && Math.abs(u.vel.x) <= 3) l.face = hero().x >= u.pos.x ? 1 : -1
      if (l.shake > 0) l.face = Math.floor(l.shake * 7) % 2 ? 1 : -1
      if (l.dash > 0) {
        l.dash -= real
        l.trail.push({ x: l.x, y: l.y - l.lift })
        if (l.trail.length > 6) l.trail.shift()
      } else l.trail.length = 0
    }
    // What is in reach to look at (not every frame).
    if (time - nearAt > 0.25 && !ended) {
      nearAt = time
      near = f.puzzle ? [] : gd ? (gd.step === STEP.walk && dist(hero(), gd.glow) <= REACH_TO_NOTICE ? [{ kind: 'puddle', at: gd.glow, label: 'the puddle' }] : []) : featuresNear(f, hero())
    }
    if (time - hudAt > 0.2) {
      hudAt = time
      cardsEl.hidden = !!gd || !!ended
      root.classList.toggle('km-first', !!gd)
      if (lesson && time > lesson.until) lesson = null
      renderCards()
      renderGoal()
      renderGuide()
      updateStripState()
    }
    runToasts(real)
    // The camera lifts a little while the card is open, so the kin and the feature stay above it.
    const k = h.reduced() ? 1 : Math.min(1, real * 5)
    const want = f.puzzle || reason ? Math.min(60, (0.5 * (askEl.offsetHeight + 16)) / env.css) : 0
    bias += (want - bias) * k
  }

  /** The guided calm between steps: the cap before the answer, the rise after it, and the step changes. */
  function guideTick(goal: Extract<Moment['goal'], { kind: 'calm' }>, dt: number, real: number) {
    if (!gd || !f) return
    if (!gd.released) goal.calm = Math.min(goal.calm, GUIDE_CAP)
    else if (dt > 0) goal.calm = Math.min(100, goal.calm + GUIDE_RISE * dt)
    if (gd.trial) {
      // A wrong idea changes nothing: the bar stays where it was until the trial is over.
      goal.calm = Math.min(goal.calm, gd.trial.hold)
      if (time > gd.trial.until) endTrial()
    }
    if (gd.go) goTick(f, gd.go)
    if (gd.step === STEP.predict) {
      // The helper keeps from its own moves the whole time, also once it has arrived at the idea it is trying.
      const helper = f.units.find((u) => u.key === gd!.helper)
      if (helper) helper.thinkIn = Math.max(helper.thinkIn, 0.5)
      // And the kin in trouble has no accident while the child watches the idea.
      const w = gd.trial ? f.units.find((u) => u.side === 'wild') : null
      if (w) w.cd[0] = Math.max(w.cd[0], 0.5)
    }
    // Tapped from afar: arriving at the glow is enough.
    if (gd.going && gd.step === STEP.walk && dist(hero(), gd.glow) <= REACH_TO_NOTICE - 4) {
      gd.going = false
      guidedLook()
    }
    // A kin with no move that cools walks up, looks, and shakes its head.
    if (gd.step === STEP.watch && guideVisit(f, gd.helper) && !gd.tried) {
      gd.tried = time
      const l = looks.get(gd.helper),
        p = headOf(gd.helper)
      if (l) l.shake = h.reduced() ? 0 : 0.9
      pop('?', p.x, p.y - 4, '#ffd86c', 2.4, 24)
      h.chime('tap')
    }
    // The kin has tried on its own: now the child thinks first.
    if (gd.step === STEP.watch && ((gd.tried && time - gd.tried > 2.5) || time - gd.since > 16)) {
      // Only a try that the wild kin felt is said to have helped.
      gd.helped = goal.met > 0
      setStep(STEP.predict)
      openPredict()
    }
    // Wandered off for a minute: the guide says the step again and the glow pulses.
    if (gd.step === STEP.walk && time - gd.since > GUIDE_REPEAT) {
      gd.since = time
      gd.again = time
      guideEl.dataset.sig = ''
      h.chime('tap')
    }
    void real
  }

  /** Outside a moment: the valley's events rise, pass, or start when the player walks to them (see valley.ts). */
  function valley() {
    if (h.blocked() || document.body.classList.contains('in-moment')) return
    const before = g.valley?.brewing ?? null
    const hit = tickValley(g, hero(), (line, ms) => h.toast(line, ms))
    if (hit) {
      const m = startEvent(g, hit.kind, hit.at)
      if (m && m.units.some((u) => u.side === 'ally')) begin(m)
    }
    if ((g.valley?.brewing ?? null) !== before) h.persist()
  }

  // ---------- drawing (world units; the context is already moved by the camera) ----------

  /** The moment to draw: the one that is on, or the last one while it fades. */
  const drawn = () => f ?? bye?.m
  const gone = () => (bye && !f ? Math.min(1, bye.t / BYE) : 0)
  const groundEnv = (env: ViewEnv) => {
    const m = drawn()!,
      w = windToward(m.sky)
    return { t: env.wall, wind: w, windSpeed: m.sky.windSpeed, reduced: env.reduced, view: { x0: env.cam.x, y0: env.cam.y, x1: env.cam.x + env.w, y1: env.cam.y + env.h } }
  }

  /** Under the kin: the land, wind, goal marks. */
  function ground(ctx: Ctx, env: ViewEnv) {
    const m = drawn()
    if (!m) return
    const ge = groundEnv(env)
    if (!f) {
      // It fades cell by cell, back to the valley's own ground.
      const k = gone()
      paintSurfaces(ctx, { ...m, grid: { ...m.grid, ground: m.grid.ground.map((x, i) => (hash(i, 77) < k * 1.1 ? 'bare' : x)), charge: m.grid.charge.map(() => 0) } }, ge)
      return
    }
    paintSurfaces(ctx, f, ge)
    paintWind(ctx, f, ge)
    if (gd?.trial) paintIdea(ctx, gd.trial.key, gd.trial.at, env.wall, env.reduced)
    // Ripples round the hero's legs in high water, and a warm light on the ground when the flames are close.
    const c = hero(),
      i = cellAt(f.grid, c)
    if (i >= 0 && f.grid.ground[i] === 'flood') {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 1.5
      for (let n = 0; n < 2; n++) {
        const k = env.reduced ? 0.4 + n * 0.4 : (env.wall * 0.9 + n * 0.5) % 1
        ctx.globalAlpha = 1 - k
        ctx.beginPath()
        ctx.ellipse(c.x, c.y, 8 + k * 14, 3 + k * 5, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    } else if (i >= 0 && neighbours(i).some((n) => f!.grid.ground[n] === 'fire')) {
      const k = env.reduced ? 0.4 : 0.35 + 0.15 * Math.sin(env.wall * 9)
      const gl = ctx.createRadialGradient(c.x, c.y - 10, 4, c.x, c.y - 10, 34)
      gl.addColorStop(0, `rgba(255,140,50,${k.toFixed(2)})`)
      gl.addColorStop(1, 'rgba(255,120,40,0)')
      ctx.fillStyle = gl
      ctx.fillRect(c.x - 34, c.y - 44, 68, 68)
    }
  }

  /** Over the kin and under the words: steam and mist, which drift with the wind. */
  function air(ctx: Ctx, env: ViewEnv) {
    if (f) paintAir(ctx, f, groundEnv(env))
  }

  /** The kin as things to stand in the valley's depth order. */
  function units(env: ViewEnv): { x: number; y: number; paint: (ctx: Ctx) => void }[] {
    const m = drawn()
    if (!m) return []
    const fade = gone()
    return m.units.filter((u) => looks.has(u.key)).map((u) => {
      const l = looks.get(u.key)!,
        picked = m.picked.includes(u.key as Id),
        form = formOf(u),
        cast = u.casting !== null ? (m.windups.find((w) => w.id === u.casting)?.effect ?? 'none') : null,
        lead = u.side === 'ally' && u.key === g.lead,
        // A kin in trouble shows it, less and less as the right help lands.
        mood = u.side === 'wild' && m.goal.kind === 'calm' && !fade && !ended ? { need: m.goal.need, left: 1 - m.goal.calm / 100 } : null,
        // It steps out from the size it had on the map, and the lead goes back to it.
        small = FOLLOWER / kinSize(u, form).s,
        out = Math.min(1, l.born / 0.6),
        size = fade && lead ? 1 + (small - 1) * fade : small + (1 - small) * out,
        alpha = fade && !lead ? 1 - fade : 1
      let dx = 0
      if (gd?.trial && u.side === 'wild' && !env.reduced) {
        // It leans to the idea, finds it no better, and leans away.
        const k = (time - gd.trial.from) / (gd.trial.until - gd.trial.from),
          to = Math.sign(gd.trial.at.x - u.pos.x) || 1
        dx = k < 0.35 ? 0 : k < 0.6 ? to * 6 * ((k - 0.35) / 0.25) : to * (6 - 14 * Math.min(1, (k - 0.6) / 0.2))
      }
      return {
        x: l.x,
        y: l.y,
        paint: (ctx: Ctx) => {
          // Afterimages behind a kin that is dashing to help.
          l.trail.forEach((p, i) => {
            ctx.save()
            ctx.globalAlpha = 0.14 + i * 0.05
            paintKin(ctx, u, { x: p.x, y: p.y, face: l.face, lift: 0, flash: 0, picked: false, n: 0, t: env.wall, form }, true, null)
            ctx.restore()
          })
          paintKin(ctx, u, { x: l.x + dx, y: l.y, face: l.face, lift: l.lift, flash: l.flash, picked, n: allies().indexOf(u) + 1, t: env.wall, form, mood, size, alpha, tilt: ex && ex.kin === u.key && !ex.doneAt && !ex.run && l.shake <= 0 ? 0.24 : 0 }, env.reduced, cast ? EFFECT_COLOR[cast] : null)
        },
      }
    })
  }

  /** Over everything: the ground tells of wind-ups, plan icons, the calm bar, shimmer on features, pop words. */
  /**
   * After dusk the hero carries a lantern: a soft warm pool of light around the hero, and a faint pale rim on the ground
   * under every kin, so they read clearly without washing the night out. Added light only ('lighter').
   */
  function lantern(ctx: Ctx, m: Moment, env: ViewEnv) {
    const el = m.sky.sunElevation,
      x = (el + 6) / 12,
      dark = 1 - (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
    if (dark < 0.05) return
    const c = hero(),
      flick = env.reduced ? 0 : Math.sin(env.wall * 5.3) * 0.015 + Math.sin(env.wall * 2.1) * 0.01
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const gr = ctx.createRadialGradient(c.x, c.y - 10, 8, c.x, c.y - 10, 190)
    gr.addColorStop(0, `rgba(255,190,100,${((0.3 + flick) * dark).toFixed(3)})`)
    gr.addColorStop(0.5, `rgba(255,170,80,${((0.14 + flick) * dark).toFixed(3)})`)
    gr.addColorStop(1, 'rgba(255,160,70,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.ellipse(c.x, c.y - 10, 190, 150, 0, 0, Math.PI * 2)
    ctx.fill()
    // The rim: a faint pale ring on the ground and a thin soft halo, for each kin.
    const mark = (px: number, py: number, rx: number, strength: number) => {
      const hg = ctx.createRadialGradient(px, py - 8, 2, px, py - 8, rx * 1.5)
      hg.addColorStop(0, `rgba(220,236,255,${(0.16 * strength * dark).toFixed(3)})`)
      hg.addColorStop(1, 'rgba(220,236,255,0)')
      ctx.fillStyle = hg
      ctx.beginPath()
      ctx.ellipse(px, py - 8, rx * 1.5, rx * 1.3, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = `rgba(214,234,255,${(0.34 * strength * dark).toFixed(3)})`
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(px, py, rx, rx * 0.4, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const u of m.units) {
      const l = looks.get(u.key)
      if (l && !u.downed) mark(l.x, l.y, 20, 1)
    }
    ctx.restore()
  }

  /** A soft light on the ground where something happened. */
  function paintSpot(ctx: Ctx, p: Point, env: ViewEnv) {
    const s = env.reduced ? 0.7 : 0.55 + 0.35 * Math.sin(env.wall * 3.4)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const gl = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26)
    gl.addColorStop(0, `rgba(255,226,130,${(0.55 * s).toFixed(2)})`)
    gl.addColorStop(1, 'rgba(255,226,130,0)')
    ctx.fillStyle = gl
    ctx.fillRect(p.x - 26, p.y - 26, 52, 52)
    ctx.restore()
    paintRing(ctx, p, 18, env)
  }
  /** A dashed ring on the ground. */
  function paintRing(ctx: Ctx, p: Point, r: number, env: ViewEnv) {
    ctx.save()
    for (const [w, c] of [[4, 'rgba(22,32,58,0.75)'], [2, '#ffe9a0']] as const) {
      ctx.lineWidth = w
      ctx.strokeStyle = c
      ctx.setLineDash([7, 5])
      ctx.lineDashOffset = env.reduced ? 0 : -env.wall * 9
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }
  /** From a picked kin to where it would go: the pointer, or the hero when no pointer is moving. */
  function aimLine(ctx: Ctx, m: Moment, env: ViewEnv) {
    if (!m.picked.length || ended || m.puzzle) return
    const to = aimed && time - aimed.t < 5 ? aimed.at : coarse ? null : hero()
    if (!to) return
    for (const id of m.picked) {
      const l = looks.get(id)
      if (!l) continue
      const d = dist(l, to)
      for (let s = 22 + (env.reduced ? 0 : (env.wall * 16) % 10); s < d - 14; s += 10) {
        const x = Math.round(l.x + ((to.x - l.x) / d) * s),
          y = Math.round(l.y + ((to.y - l.y) / d) * s)
        ctx.fillStyle = 'rgba(22,32,58,0.8)'
        ctx.fillRect(x - 2, y - 2, 4, 4)
        ctx.fillStyle = '#ffe9a0'
        ctx.fillRect(x - 1, y - 1, 2, 2)
      }
    }
    paintRing(ctx, to, 13, env)
  }

  function top(ctx: Ctx, env: ViewEnv) {
    const m = f
    if (!m) return
    lantern(ctx, m, env)
    // The young plants stand out of the dark: what the cold does to each of them is what this night is about.
    if (m.goal.kind === 'frost')
      for (const s of m.goal.seedlings) {
        if (s.wait && !s.lost) {
          const gl = ctx.createRadialGradient(s.at.x, s.at.y - 8, 2, s.at.x, s.at.y - 8, 30)
          gl.addColorStop(0, `rgba(255,232,150,${(0.3 + (env.reduced ? 0 : 0.12 * Math.sin(env.wall * 3))).toFixed(2)})`)
          gl.addColorStop(1, 'rgba(255,232,150,0)')
          ctx.fillStyle = gl
          ctx.fillRect(s.at.x - 30, s.at.y - 38, 60, 60)
        }
        paintSeedling(ctx, s, env.wall, env.reduced)
      }
    if (ex && !ex.doneAt) for (const p of ex.spots) paintSpot(ctx, p, env)
    // The thing a question is about is ringed while the question is open.
    if (m.puzzle && !ended && !(gd && gd.step === STEP.predict)) paintRing(ctx, m.puzzle.feature.at, 17, env)
    aimLine(ctx, m, env)
    for (const p of pings) {
      const k = p.age / 0.9
      ctx.globalAlpha = 1 - k
      ctx.strokeStyle = p.ok ? '#ffd86c' : '#ff8a5a'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, env.reduced ? 14 : 6 + 20 * k, env.reduced ? 8 : 3 + 12 * k, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    paintBits(ctx, bits)
    // The place the goal protects: a dashed ring and its name, over the crowns so it is never lost.
    if (m.goal.kind === 'fire' || m.goal.kind === 'flood') for (const a of m.goal.areas) paintArea(ctx, a.name, a.at, a.r, m.score, env.wall, env.reduced, !pops.some((q) => q.size >= 18 && q.age >= 0))
    // A move's name shows once per kin (its newest wind-up), for under a second, and never over the prompt.
    const newest = new Map<string, number>()
    for (const w of m.windups) newest.set(w.by, Math.max(newest.get(w.by) ?? -1, w.id))
    for (const w of m.windups) {
      const gone = w.total - w.left
      // A move's name is only for the kin the player has picked.
      let named = newest.get(w.by) === w.id && m.picked.includes(w.by as Id) ? 1 - Math.min(1, Math.max(0, (gone - 0.45) / 0.35)) : 0
      const ly = w.to.y + w.radius * 0.72 + 9
      if (prompt && Math.abs(w.to.x - prompt.x) < prompt.w / 2 + 40 && Math.abs(ly - prompt.y) < prompt.h / 2 + 10) named = 0
      paintWindup(ctx, w, env.wall, env.reduced, m.units.find((u) => u.key === w.by), named)
    }
    let n = 0
    for (const u of m.units) {
      const l = looks.get(u.key)
      if (!l) continue
      const hd = kinSize(u, formOf(u)).h,
        y = l.y - l.lift - hd - 12
      if (u.side === 'ally') {
        n++
        // Plan badges and numbers wait for the guide: the first moment shows the calm bar and nothing else.
        if (!gd) paintBadge(ctx, u, l.x, y, isTaught(g, 'pick') ? n : 0)
      } else if (m.goal.kind === 'calm') {
        paintCalmBar(ctx, l.x, y - 6, m.goal.calm)
        label(ctx, species[u.species].name, l.x, y - 14, 9, '#ffe9c4')
        const p = planIcon(u)
        void p
      }
    }
    // Features shimmer softly, only when the player is within reach.
    prompt = null
    // In the guided moment only the one useful puddle glows, and it glows from afar so the child can see where to go.
    const glows = gd ? (gd.step === STEP.walk ? [{ kind: 'puddle' as const, at: gd.glow, label: 'the puddle' }] : []) : near
    if (!m.puzzle && !ended && glows.length) {
      const hp = hero()
      const reach = gd ? 22 : 14
      for (const ft of glows) {
        const s = env.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(env.wall * 3 + ft.at.x)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const gl = ctx.createRadialGradient(ft.at.x, ft.at.y, 1, ft.at.x, ft.at.y, reach)
        gl.addColorStop(0, `rgba(255,244,190,${(0.3 + 0.3 * s + (gd ? 0.15 : 0)).toFixed(2)})`)
        gl.addColorStop(1, 'rgba(255,244,190,0)')
        ctx.fillStyle = gl
        ctx.fillRect(ft.at.x - reach, ft.at.y - reach, reach * 2, reach * 2)
        ctx.restore()
        for (let i = 0; i < 3; i++) {
          const a = env.wall * 1.3 + i * 2.1 + ft.at.y,
            tw = env.reduced ? 0.7 : 0.5 + 0.5 * Math.sin(env.wall * 4 + i * 2)
          ctx.fillStyle = `rgba(255,252,220,${tw.toFixed(2)})`
          ctx.fillRect(Math.round(ft.at.x + Math.cos(a) * 8), Math.round(ft.at.y - 4 + Math.sin(a) * 5), 2, 2)
        }
      }
      void hp
    }
    // The E prompt shows only beside something in reach.
    if (!m.puzzle && !ended && near.length) {
      const hp = hero()
      let best = near[0]
      for (const ft of near) if (dist(ft.at, hp) < dist(best.at, hp)) best = ft
      const text = coarse ? 'Tap · Look closer' : 'E · Look closer'
      ctx.save()
      ctx.font = '12px "Jersey 10", monospace'
      const w = Math.ceil(ctx.measureText(text).width) + 14
      // Beside the feature, never on a kin's face or a young plant: to its right, else its left, else under or over it,
      // else under or over the hero as well.
      const beds = m.goal.kind === 'frost' ? m.goal.seedlings.map((s) => s.at) : []
      // Nor on the child, or on the thing they are here to protect and its name.
      const kept = m.goal.kind === 'fire' || m.goal.kind === 'flood' ? m.goal.areas.map((a) => a.at) : []
      const covers = (cx: number, cy: number) =>
        beds.some((p) => Math.abs(p.x - cx) < w / 2 + 24 && cy > p.y - 42 && cy < p.y + 14) ||
        kept.some((p) => Math.abs(p.x - cx) < w / 2 + 22 && cy > p.y - 44 && cy < p.y + 16) ||
        (Math.abs(hp.x - cx) < w / 2 + 14 && cy > hp.y - 50 && cy < hp.y + 13) ||
        m.units.some((u) => {
          const l = looks.get(u.key),
            k = kinSize(u, formOf(u)),
            ux = l?.x ?? u.pos.x,
            uy = (l?.y ?? u.pos.y) - (l?.lift ?? 0)
          return Math.abs(ux - cx) < k.w / 2 + w / 2 && cy > uy - k.h - 9 && cy < uy + 9
        })
      const sides = [
        { x: best.at.x + 14 + w / 2, y: best.at.y - 3 },
        { x: best.at.x - 14 - w / 2, y: best.at.y - 3 },
        { x: best.at.x, y: best.at.y + 16 },
        { x: best.at.x, y: best.at.y - 22 },
        ...(beds.length ? [{ x: best.at.x, y: Math.max(...beds.map((p) => p.y)) + 18 }] : []),
        ...[hp.y + 24, hp.y - 60].map((y) => ({ x: Math.min(env.cam.x + env.w - 7 - w / 2, Math.max(env.cam.x + 7 + w / 2, best.at.x)), y })),
      ]
      const fits = (c: Point) => c.x - w / 2 >= env.cam.x + 6 && c.x + w / 2 <= env.cam.x + env.w - 6
      // It stays on the side it is on while that side is free, so it does not jump about as the kin walk past.
      const free = (c?: Point) => !!c && fits(c) && !covers(c.x, c.y)
      if (!free(sides[side])) side = sides.findIndex(free)
      const spot = sides[side] ?? [sides[2], sides[3]].find(fits) ?? sides[3]
      const px = spot.x,
        py = spot.y
      ctx.fillStyle = 'rgba(22,32,58,0.9)'
      ctx.beginPath()
      ctx.roundRect(px - w / 2, py - 9, w, 18, 6)
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#f7de9d'
      ctx.stroke()
      ctx.restore()
      label(ctx, text, px, py + 0.5, 12, '#fff8dd')
      prompt = { x: px, y: py, w, h: 18 }
    }
    for (const b of bursts) {
      const k = b.age / 1.2
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.3,
          r = 6 + k * 46 * (0.7 + 0.3 * ((i * 7) % 5) / 4)
        ctx.fillStyle = `rgba(${i % 2 ? '255,216,108' : '255,244,190'},${(1 - k).toFixed(2)})`
        ctx.fillRect(Math.round(b.x + Math.cos(a) * r), Math.round(b.y + Math.sin(a) * r * 0.8 - k * 10), 3, 3)
      }
    }
    for (const b of iconPops) {
      const k = Math.min(1, b.age / 0.35)
      ctx.save()
      ctx.globalAlpha = b.age > 1.5 ? Math.max(0, 1 - (b.age - 1.5) / 0.5) : 1
      ctx.fillStyle = 'rgba(22,32,58,0.85)'
      ctx.beginPath()
      ctx.arc(b.x, b.y - b.age * 8, 12 * k, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.globalAlpha = b.age > 1.5 ? Math.max(0, 1 - (b.age - 1.5) / 0.5) : 1
      drawIcon(ctx, b.icon as IconName, b.x, b.y - b.age * 8, 8.5 * k, ICON_COLOR[b.icon] ?? '#ffd86c')
      ctx.restore()
    }
    paintPops(ctx, pops, env.reduced, { x0: env.cam.x, x1: env.cam.x + env.w, y0: env.cam.y + 58 / env.css, y1: env.cam.y + env.h - 58 / env.css }, 8, prompt ? [{ x: prompt.x, y: prompt.y, w: prompt.w + 4, h: prompt.h + 4 }] : [])
  }

  /** A tap on the prompt over a feature is the same as E. */
  function tap(p: Point): boolean {
    if (!f || ended) return false
    if (prompt && Math.abs(p.x - prompt.x) <= prompt.w / 2 && Math.abs(p.y - prompt.y) <= prompt.h / 2 + 4) return look()
    if (gd) {
      // The glow is the thing to tap, from any distance: a tap from afar walks there, and arriving is enough.
      gd.going = false
      if (gd.step !== STEP.walk || dist(p, gd.glow) > 26) return false
      if (dist(hero(), gd.glow) <= REACH_TO_NOTICE) return guidedLook()
      gd.going = true
      return false
    }
    if (f.puzzle) return false
    if (isTaught(g, 'pick')) {
      // A tap on a kin picks it, and the next tap says where it should help.
      const kin = allies().filter((u) => !u.downed).map((u) => ({ u, d: dist(p, { x: u.pos.x, y: u.pos.y - kinSize(u, formOf(u)).h * 0.45 }) })).sort((a, b) => a.d - b.d)[0]
      const held = !!kin && f.picked.includes(kin.u.key as Id)
      if (kin && kin.d < 22 && (!f.picked.length || held)) {
        press(String(allies().indexOf(kin.u) + 1), true)
        return true
      }
      if (f.picked.length) {
        lastAct = time
        acted = true
        cmds.push({ kind: 'send', to: { ...p } })
        return true
      }
    }
    // A tap on the glint itself is as good as one on its prompt.
    if (near.some((x) => dist(p, x.at) <= 18)) return look()
    return false
  }

  /** Keys while a moment is on. True when the key was used. */
  function key(k: string): boolean {
    if (!f) return false
    if (ended) {
      // The kin's question: 1 to 3 pick, Escape puts it off. Nothing else closes the moment while it is asked.
      if (ex) {
        if (/^[1-9]$/.test(k)) explainWith(Number(k) - 1)
        else if (k === 'escape') skipExplain()
        return true
      }
      if (joining || endEl.hidden) return true
      if (k === 'e' || k === 'enter' || k === ' ') {
        closeEnd()
        return true
      }
      return false
    }
    if (f.puzzle) {
      if (/^[1-9]$/.test(k)) {
        answerWith(Number(k) - 1)
        return true
      }
      if (k === 'escape') {
        closeAsk()
        return true
      }
      return k === 'e' || k === 'q' || k === 'r' || k === 'f'
    }
    if (k === 'escape' && f.picked.length) {
      cmds.push({ kind: 'pick', ids: [] })
      return true
    }
    if (reason && (k === 'e' || k === 'enter')) {
      reason = null
      askEl.hidden = true
      // In the guide the same press goes on to act (the walk to the glow ends with E).
      if (!gd) return true
    }
    // The first line of the guide is just reading: E, Enter or Space is "Next".
    if (gd && GUIDE_STEPS[gd.step].next && (k === 'e' || k === 'enter' || k === ' ')) {
      nextStep()
      return true
    }
    if (['1', '2', '3', 'q', 'r', 'f', ' ', 'e'].includes(k)) {
      // Every key of the moment is used here, taught or not, so none leaks to the world's menus (F opens one).
      press(k === ' ' ? 'space' : k)
      return true
    }
    return false
  }

  if (f) start(f, true)

  return {
    get active() {
      return !!f
    },
    /** There is something of a moment to draw: the one that is on, or the last one fading away. */
    get shown() {
      return !!f || !!bye
    },
    /** Where the pointer is, in world units. */
    aim(p: Point) {
      aimed = { at: { ...p }, t: time }
    },
    /** Where the flames send the hero back to, for the third of a second that takes; else null. */
    shove(): Point | null {
      // Once the step is made the child has the hero again at once.
      if (back && (!f || time >= back.until || dist(back.to, hero()) < 1)) back = null
      return back?.to ?? null
    },
    /** The hero's pace on this ground: high water is slow to wade through. */
    wade(): number {
      const i = f && !ended ? cellAt(f.grid, hero()) : -1
      return f && i >= 0 && f.grid.ground[i] === 'flood' ? 0.6 : 1
    },
    begin,
    update,
    ground,
    air,
    units,
    top,
    tap,
    key,
    look,
    /** World units the camera lifts while the noticing card is open. */
    bias: () => bias,
    /**
     * How see-through a tree crown, a roof or a bush should be so the moment shows through it: faded where it stands
     * in front of a kin, a flame, ice, mud or any other mark of the moment.
     */
    fadeFor(b: { x: number; y: number; w: number; h: number }): number {
      const m = f
      if (!m) return 1
      const x0 = b.x - b.w / 2,
        x1 = b.x + b.w / 2,
        y0 = b.y - b.h
      for (const u of m.units) {
        if (b.y <= u.pos.y + 1) continue
        const s = kinSize(u, formOf(u))
        if (u.pos.x + s.w / 2 > x0 && u.pos.x - s.w / 2 < x1 && u.pos.y > y0 && u.pos.y - s.h < b.y) return 0.35
      }
      for (const wu of m.windups) if (b.y > wu.to.y && wu.to.x > x0 && wu.to.x < x1 && wu.to.y > y0) return 0.4
      const g = m.grid,
        c0 = Math.max(0, Math.floor((x0 - g.origin.x) / 16)),
        c1 = Math.min(23, Math.floor((x1 - g.origin.x) / 16)),
        r0 = Math.max(0, Math.floor((y0 - g.origin.y) / 16)),
        r1 = Math.min(23, Math.floor((b.y - g.origin.y) / 16))
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) {
          const i = r * 24 + c
          if (g.origin.y + r * 16 + 8 >= b.y) continue
          const k = g.ground[i]
          if ((k !== 'bare' && k !== 'water' && k !== 'wet' && k !== 'grass' && k !== 'leaves') || g.charge[i] > 0 || g.air[i] !== 'none') return 0.5
        }
      if (m.goal.kind === 'frost') for (const s of m.goal.seedlings) if (b.y > s.at.y && s.at.x > x0 && s.at.x < x1 && s.at.y > y0) return 0.4
      return 1
    },
    /** The wild kin's picture is drawn by the moment itself while it is on. */
    // A wild kin of a kind that is in the moment steps out of sight, so nobody on screen looks doubled.
    hides: (id: string) => !!drawn()?.units.some((u) => u.species === id),
    get moment() {
      return f
    },
    /** For tests: what is going on. */
    state() {
      return {
        active: !!f,
        kind: f?.goal.kind ?? null,
        over: f?.over ?? null,
        time: f?.time ?? 0,
        score: f?.score ?? 0,
        paused,
        puzzle: !!f?.puzzle,
        asking: !askEl.hidden,
        reason: reason?.text ?? null,
        ended: !!ended,
        endTitle: ended?.title ?? null,
        explain: ex ? { kin: ex.kin, options: ex.step.options.length, rightIndex: ex.step.options.findIndex((o) => o.id === ex!.step.right), wrong: [...ex.wrong], done: !!ex.doneAt, reaction: ex.step.reaction, reflect: !!ex.reflect, texts: ex.step.options.map((x) => x.text) } : null,
        joining: !!joining,
        acted,
        teamMoves,
        pending: g.valley?.brewing ? { kind: g.valley.brewing.kind, at: g.valley.brewing.at, line: g.valley.brewing.line } : null,
        picked: f ? [...f.picked] : [],
        guide: gd ? { step: gd.step, id: GUIDE_STEPS[gd.step].id, glow: { ...gd.glow }, released: gd.released, wrong: [...gd.wrong], trial: !!gd.trial, going: gd.going, splashed: gd.splashed, go: gd.go ? gd.go.kind : null } : null,
        lesson: lesson ? lesson.id : null,
        taught: [...(g.taught ?? [])],
        near: near.length,
        prompt: prompt ? { ...prompt } : null,
        units: f ? f.units.map((u) => ({ key: u.key, side: u.side, x: u.pos.x, y: u.pos.y, plan: u.plan.kind, who: u.plan.who ?? null, busy: u.casting !== null, temper: u.temper })) : [],
        windups: f ? f.windups.length : 0,
        wind: f ? { from: f.sky.windFrom, speed: f.sky.windSpeed } : null,
        calm: f?.goal.kind === 'calm' ? f.goal.calm : null,
        lastSent,
        met: f?.goal.kind === 'calm' ? f.goal.met : null,
        seedlings: f?.goal.kind === 'frost' ? f.goal.seedlings.map((s) => ({ ...s, at: { ...s.at } })) : [],
        follower: h.follower?.at() ?? null,
        fading: !!bye,
      }
    },
    /** For tests: runs the moment to its end with the kin deciding for themselves, then shows the end card. */
    finish() {
      if (!f || ended) return null
      // Step by step, handling what happens as it happens, so the end (and the kin's question) is what play would give.
      for (let s = 0; s < 300 && !f.over; s += 0.5) {
        step(f, 0.5)
        handle(drainEvents(f))
      }
      if (!f.over) quickFinish(f, 0)
      handle(drainEvents(f))
      conclude()
      return ended
    },
    /** For tests: runs the moment for some seconds of game time at full speed. */
    run(seconds: number) {
      if (!f || ended) return
      for (let s = 0; s < seconds && !f.over; s += 0.5) {
        step(f, 0.5)
        handle(drainEvents(f))
      }
      if (f.over) conclude()
    },
    close: closeEnd,
    /** For tests: the guide's "Next" and "Skip tips", and the Leave button. */
    nextStep,
    skip,
    leave,
    /** For tests: the dark world around the moment, set by the page. */
    get env() {
      return lastEnv
    },
    /** A valley event that is brewing (announced, waiting for the player to come). */
    get brewing() {
      return g.valley?.brewing ?? null
    },
    /** For tests and the dev hook: announce a brewing event now, as the hourly check would. */
    brewNow() {
      const b = brew(g, hero(), g.living?.t ?? 0)
      if (b) (g.valley ??= { day: -1, brewing: null }).brewing = b
      return b
    },
    setBrewing(b: Brewing | null) {
      ;(g.valley ??= { day: -1, brewing: null }).brewing = b
    },
  }
}

export type MomentView = ReturnType<typeof createMomentView>
export type { Mon }
void maxHp
void shownEvolved
void EFFECT_ICON
void drawIcon
