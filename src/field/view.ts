/**
 * The kin moment in the valley: runs the rules (src/field) every frame, turns their events into pop words, hops and
 * toasts, and owns the small screen furniture: one card per kin out, a goal line, a tiny command strip, the noticing
 * card and the end card. There is no ring and nothing big on the main screen. The world calls `ground`, `units`, `air`
 * and `top` to draw it inside the valley, and `update` every frame.
 */
import { portrait } from '../art/icons'
import { FIELD_XP, maxHp, shownEvolved, shownName, species, type Game, type Id, type Mon } from '../game'
import { NEED_TEXT } from './goals'
import { featuresNear, openPuzzle, answer, REACH_TO_NOTICE } from './notice'
import {
  GUIDE_CAP, GUIDE_REPEAT, GUIDE_RISE, GUIDE_STEPS, guideEndLines, guideHint, guidePuzzle, isGuided, isTaught, lessonFor, markTaught, plantGuide, skipTips,
  type Taught,
} from './guide'
import {
  EFFECT_COLOR, EFFECT_ICON, drawIcon, iconURL, label, paintAir, paintArea, paintBadge, paintCalmBar, paintKin, paintPops, paintSeedling,
  paintSurfaces, paintWind, paintWindup, type IconName, type Pop, planIcon, kinSize,
} from './paint'
import { REACTIONS, windToward } from './surfaces'
import { drainEvents, finishMoment, isOver, quickFinish, startEvent, step } from './sim'
import { brew, tickValley, type Brewing } from './valley'
import { endWords, goalWords } from './words'
import type { Command, FieldEvent, Moment, MomentResult, Point, Puzzle, PuzzleStep } from './types'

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

interface Look {
  x: number
  y: number
  face: 1 | -1
  lift: number
  flash: number
  hop: { t: number; dur: number; from: Point; to: Point } | null
  trail: Point[]
  dash: number
}

/** The guided first moment's state. Step index into GUIDE_STEPS. */
interface Guided {
  step: number
  /** Time the step began (it says its line again after GUIDE_REPEAT seconds of nothing). */
  since: number
  glow: Point
  /** The right answer is in: the cap is off and the calm rises. */
  released: boolean
  /** When the kin's first try landed, or 0. */
  tried: number
  /** Option ids the player has already tried and missed, and the kind hint for the last one. */
  wrong: string[]
  hint: string
  /** Time of the last repeat (the line pulses for a moment). */
  again: number
  helper: string
}

interface Toast {
  title: string
  text: string
  ms: number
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
  let ended: { r: MomentResult; title: string; lines: string[]; chips: string[]; wild: Id | null } | null = null
  let reason: { text: string; right: boolean; until: number } | null = null
  const cmds: Command[] = []
  const looks = new Map<string, Look>()
  const pops: Pop[] = []
  const toasts: Toast[] = []
  let toastLeft = 0
  let near: ReturnType<typeof featuresNear> = []
  let nearAt = -9
  let prompt: { x: number; y: number; w: number; h: number } | null = null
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
    <div class="km-end" hidden role="group" aria-label="Moment finished"></div>`
  h.parent.append(root)
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const cardsEl = $('.km-cards'),
    goalEl = $('.km-goal'),
    guideEl = $('.km-guide'),
    toastEl = $('.km-toast'),
    stripEl = $('.km-strip'),
    askEl = $('.km-ask'),
    endEl = $('.km-end')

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
    const btn = (key: string, icon: IconName, color: string, title: string, extra = '') =>
      `<button type="button" class="km-btn ${extra}" data-km="${key}" title="${esc(title)}" aria-label="${esc(title)}"><img alt="" src="${iconURL(icon, 16, color)}"><kbd>${key === 'space' ? '␣' : key.toUpperCase()}</kbd></button>`
    // A control's button and key cap show only after the guide has taught it.
    stripEl.innerHTML =
      (isTaught(g, 'pick') ? out.map((u, i) => `<button type="button" class="km-btn km-kin" data-km="${i + 1}" title="${esc('Pick ' + nameOf(u.key))}" aria-label="${esc('Pick ' + nameOf(u.key))}">${portrait(mon(u.key) ?? { id: u.key as Id })}<kbd>${i + 1}</kbd></button>`).join('') : '') +
      (isTaught(g, 'come') ? btn('q', 'come', '#fff1b8', 'Come to me') : '') +
      (isTaught(g, 'bold') ? btn('r', 'bold', '#fff1b8', 'Bolder or steadier') : '') +
      (isTaught(g, 'focus') ? btn('f', 'star', '#ffd86c', 'Everyone together') : '') +
      (first ? btn('e', 'eye', '#fff1b8', 'Look closer') + btn('space', 'pause', '#fff1b8', 'Pause') : '')
    stripEl.dataset.n = String(stripEl.childElementCount)
  }

  stripEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-km]')
    if (b) {
      press(b.dataset.km!)
      ;(b as HTMLElement).blur()
    }
  })
  cardsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-card]')
    if (b) {
      press(String(allies().findIndex((u) => u.key === b.dataset.card) + 1))
      ;(b as HTMLElement).blur()
    }
  })
  askEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-opt],[data-close]')
    if (!b) return
    if (b.dataset.close !== undefined) return closeAsk()
    answerWith(Number(b.dataset.opt))
  })
  endEl.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-done]')) closeEnd()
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
          <span class="km-pic">${portrait(m ?? { id: u.key as Id })} ${numbers ? `<i>${i + 1}</i>` : ''}</span>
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
    goalEl.hidden = !!gd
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
      sig = `g${gd.step}${gd.hint}${again ? 'a' : ''}${gd.wrong.length}`
      html = `<p class="km-gl">${esc(st.line)}</p><span class="km-gs"><span class="km-dots" aria-hidden="true">${GUIDE_STEPS.map((_, i) => `<i class="${i < gd!.step ? 'done' : i === gd!.step ? 'now' : ''}"></i>`).join('')}</span>Step ${gd.step + 1} of ${GUIDE_STEPS.length}</span>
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
    stripEl.hidden = !!f.puzzle || !!reason || !!ended || !stripEl.childElementCount
  }

  // ---------- toasts ----------

  function say(title: string, text: string, ms = 5200) {
    // The guided moment says everything in the guide line and the end card.
    if (gd) return
    if (toasts.some((t) => t.text === text)) return
    toasts.push({ title, text, ms })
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
    toastEl.innerHTML = `${t.title ? `<b>${esc(t.title)}</b> ` : ''}${esc(t.text)}`
  }

  // ---------- starting and ending ----------

  /** Begins a moment `m`: the kin gather round the hero and the wild one (if any) stands where it was met. */
  function begin(m: Moment, o: { wildAt?: Point } = {}) {
    const at = hero()
    for (const u of m.units) {
      if (u.side === 'ally') {
        const x = at.x + (u.pos.x - m.centre.x),
          y = at.y + (u.pos.y - m.centre.y)
        u.pos = { x: Math.min(m.grid.origin.x + 376, Math.max(m.grid.origin.x + 8, x)), y: Math.min(m.grid.origin.y + 376, Math.max(m.grid.origin.y + 8, y)) }
      } else if (o.wildAt) u.pos = { ...o.wildAt }
    }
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
    start(m)
    h.persist()
  }
  function start(m: Moment, restoring = false) {
    f = m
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
    guideEl.dataset.sig = ''
    if (isGuided(g, m)) {
      const w = m.units.find((u) => u.side === 'wild')
      const glow = restoring ? savedGlow(m) : null
      gd = { step: 0, since: time, glow: glow ?? plantGuide(m, hero()), released: false, tried: 0, wrong: [], hint: '', again: -99, helper: m.units.find((u) => u.side === 'ally')?.key ?? '' }
      void w
    } else if (!restoring) {
      // The one control this moment teaches. It counts as taught as soon as it is shown, so its button and key cap appear.
      const l = lessonFor(g, m.units.filter((u) => u.side === 'ally').length, coarse)
      if (l) {
        lesson = { ...l, until: time + 40 }
        markTaught(g, l.id)
      }
    }
    for (const u of m.units) looks.set(u.key, { x: u.pos.x, y: u.pos.y, face: u.side === 'wild' ? -1 : 1, lift: 0, flash: 0, hop: null, trail: [], dash: 0 })
    root.hidden = false
    cardsEl.hidden = goalEl.hidden = stripEl.hidden = false
    cardsEl.dataset.sig = ''
    goalEl.dataset.sig = ''
    buildStrip()
    askEl.hidden = true
    endEl.hidden = true
    document.body.classList.add('in-moment')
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

  /** Writes the result back to the game and shows the end card. */
  function conclude() {
    if (!f || ended) return
    const m = f
    const hadCalmed = (g.calmed ?? []).slice()
    const r = finishMoment(g, m)
    const wildUnit = m.units.find((u) => u.side === 'wild')
    const wildId = r.calmed ?? wildUnit?.species ?? null
    const lines: string[] = []
    const goal = m.goal
    let title = ''
    const allDown = allies().every((u) => u.downed)
    if (goal.kind === 'calm') {
      const n = species[wildUnit!.species].name
      if (r.won) {
        title = `${n} is calm and trusts you`
        if (gd) {
          // The guided first moment: what the player did, and the true reason it worked.
          lines.push(...guideEndLines(nameOf(gd.helper), n))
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
    const chips = [...r.reactions.map((id) => REACTIONS[id]?.name).filter(Boolean), ...r.combos.map((id) => id)] as string[]
    if (r.won && !lines.some((l) => /^You found the puddle/.test(l))) lines.push(`Every kin on the team gets +${FIELD_XP} xp.`)
    // The first lesson is about cooling down: the reactions it stirred up are in the book, but not on its card.
    ended = { r: gd ? { ...r, reactions: [], combos: [] } : r, title, lines, chips: gd ? [] : chips, wild: wildId }
    gd = null
    lesson = null
    guideEl.hidden = true
    cardsEl.hidden = goalEl.hidden = toastEl.hidden = stripEl.hidden = true
    toasts.length = 0
    renderEnd()
    h.chime(r.won ? 'catch' : 'miss')
    h.persist()
  }

  function renderEnd() {
    if (!ended) return
    askEl.hidden = true
    endEl.hidden = false
    endEl.innerHTML = `<h2>${esc(ended.title)}</h2>${ended.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      ${ended.r.reactions.length ? `<p class="km-found"><b>Reactions found</b> ${ended.r.reactions.map((id) => `<span>${esc(REACTIONS[id]?.name ?? id)}</span>`).join('')}</p>` : ''}
      ${ended.r.combos.length ? `<p class="km-found"><b>Together moves</b> ${ended.r.combos.map((id) => `<span>${esc(id)}</span>`).join('')}</p>` : ''}
      <button type="button" class="km-done" data-done>Done <kbd>E</kbd></button>`
    $<HTMLButtonElement>('.km-done').focus({ preventScroll: true })
  }

  function closeEnd() {
    if (!ended) return
    const wildId = f?.units.find((u) => u.side === 'wild')?.species
    ended = null
    f = undefined
    root.hidden = true
    endEl.hidden = true
    cardsEl.innerHTML = ''
    gd = null
    lesson = null
    looks.clear()
    pops.length = 0
    document.body.classList.remove('in-moment')
    if (wildId) h.hideWild(wildId, 45)
    h.persist()
    h.changed()
  }

  // ---------- commands ----------

  /** Which lesson a key belongs to: it works only once the guide has taught it. */
  const KEY_LESSON: Record<string, Taught> = { '1': 'pick', '2': 'pick', '3': 'pick', q: 'come', r: 'bold', f: 'focus', e: 'first', space: 'first' }
  function press(k: string) {
    if (!f || ended) return
    if (f.puzzle) {
      if (/^[1-9]$/.test(k)) answerWith(Number(k) - 1)
      return
    }
    // A control the guide has not taught yet does nothing (its button is not on screen either).
    const need = KEY_LESSON[k]
    if (need && !isTaught(g, need) && !(k === 'e' && gd)) return
    if (k !== 'space') lastAct = time
    if (lesson && need === lesson.id) lesson = null
    if (k === '1' || k === '2' || k === '3') {
      const u = allies()[Number(k) - 1]
      if (!u || u.downed) return
      // Pressing a picked kin again lets go of it.
      cmds.push({ kind: 'pick', ids: f.picked.includes(u.key as Id) && f.picked.length === 1 ? [] : [u.key as Id] })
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

  /** E in the guided moment: only the glowing puddle can be looked at, and only at step three. */
  function guidedLook(): boolean {
    if (!f || !gd) return false
    if (gd.step !== 2) return true
    if (dist(hero(), gd.glow) > REACH_TO_NOTICE) {
      // Too far from the glow: the line says itself again so the child sees where to go.
      gd.again = time
      guideEl.dataset.sig = ''
      renderGuide()
      return true
    }
    lastAct = time
    f.puzzle = guidePuzzle(f, gd.glow)
    gd.wrong = []
    gd.hint = ''
    reason = null
    setStep(3)
    renderAsk()
    h.chime('tap')
    return true
  }

  // ---------- the noticing card ----------

  function renderAsk() {
    const p = f?.puzzle
    if (!p) return
    const st = p.steps[p.step]
    askEl.hidden = false
    askEl.className = 'km-ask'
    const hint = gd?.hint ? `<p class="km-hint">${esc(gd.hint)}</p>` : ''
    askEl.innerHTML = `<p class="km-q"><span class="km-what">Look closer · ${esc(p.feature.label)}</span><b>${esc(st.prompt)}</b></p>${hint}
      <div class="km-opts">${st.options
        .map((o, i) => `<button type="button" class="km-opt${gd?.wrong.includes(o.id) ? ' miss' : ''}" data-opt="${i}"${gd?.wrong.includes(o.id) ? ' disabled' : ''}><kbd>${i + 1}</kbd>${optionLabel(o)}</button>`)
        .join('')}</div><button type="button" class="km-x" data-close aria-label="Not now">Not now</button>`
    askEl.querySelector<HTMLButtonElement>('.km-opt:not([disabled])')?.focus({ preventScroll: true })
  }
  function optionLabel(o: PuzzleStep['options'][number]) {
    const m = mon(o.id)
    return `${m ? portrait(m) : ''}<span>${esc(o.text)}</span>`
  }

  function closeAsk() {
    if (!f) return
    if (f.puzzle) {
      f.puzzle = null
      f.noticeWait = 1
      // Closing the guided question goes back to the walk to the glow.
      if (gd && gd.step === 3) setStep(2)
    }
    askEl.hidden = true
  }

  function answerWith(i: number) {
    if (!f?.puzzle) return
    const p: Puzzle = f.puzzle
    const o = p.steps[p.step].options[i]
    if (!o) return
    const doer = p.dash?.who
    if (gd && p.concept === 'guide:cool' && p.right[0] !== o.id) {
      // A kind hint and another try: the question stays open and the wrong answer is greyed out.
      h.chime('miss')
      gd.wrong.push(o.id)
      gd.hint = guideHint(p, o.id)
      renderAsk()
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
    if (gd && r.right) {
      // The right answer: the kin goes to the puddle, the cap comes off and the wild kin settles.
      gd.released = true
      gd.hint = ''
      setStep(4)
    }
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

  function pop(text: string, x: number, y: number, color: string, life = 1.3, size = 18) {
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
        if (gd && gd.step === 1 && !gd.tried && e.by !== 'wild') gd.tried = time
      } else if (e.kind === 'reaction') {
        if (!gd && (mine || e.firstTime)) pop(`${e.name}!`, e.at.x, e.at.y - 12, '#fff1b8', 1.6, 20)
        if (e.firstTime) {
          // It goes in the Reactions book at once.
          g.reactions = [...new Set([...(g.reactions ?? []), e.id])]
          say('New in your Reactions book: ' + e.name + '.', e.why, 7000)
          h.chime('learn')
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
        if (e.why) say('', e.why, 6200)
      } else if (e.kind === 'seedling') {
        if (e.why) say('', e.why, 6200)
        if (e.lost && f.goal.kind === 'frost') {
          const s = f.goal.seedlings[e.index]
          if (s) pop('Frost got it', s.at.x, s.at.y - 24, '#bfe3ff', 1.8, 18)
        }
      } else if (e.kind === 'faint') {
        const p = headOf(e.who)
        pop('Worn out', p.x, p.y, '#cfd6e6', 1.6, 18)
      }
    }
  }

  // ---------- the frame ----------

  /** Every frame the world runs, with the real seconds that passed. */
  function update(real: number, env: ViewEnv) {
    lastEnv = env
    time += real
    for (const p of pops) p.age += real
    for (let i = pops.length - 1; i >= 0; i--) if (pops[i].age >= pops[i].life) pops.splice(i, 1)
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
      if (gd && f.goal.kind === 'calm') guideTick(f.goal, dt, real)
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
      if (l.dash > 0) {
        l.dash -= real
        l.trail.push({ x: l.x, y: l.y - l.lift })
        if (l.trail.length > 6) l.trail.shift()
      } else l.trail.length = 0
    }
    // What is in reach to look at (not every frame).
    if (time - nearAt > 0.25 && !ended) {
      nearAt = time
      near = f.puzzle ? [] : gd ? (gd.step === 2 && dist(hero(), gd.glow) <= REACH_TO_NOTICE ? [{ kind: 'puddle', at: gd.glow, label: 'the puddle' }] : []) : featuresNear(f, hero())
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
    if (!gd) return
    if (!gd.released) goal.calm = Math.min(goal.calm, GUIDE_CAP)
    else if (dt > 0) goal.calm = Math.min(100, goal.calm + GUIDE_RISE * dt)
    if (gd.step === 1 && ((gd.tried && time - gd.tried > 2.5) || time - gd.since > 16)) setStep(2)
    // Wandered off for a minute: the guide says the step again and the glow pulses.
    if (gd.step === 2 && time - gd.since > GUIDE_REPEAT) {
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

  const groundEnv = (env: ViewEnv) => {
    const m = f!,
      w = windToward(m.sky)
    return { t: env.wall, wind: w, windSpeed: m.sky.windSpeed, reduced: env.reduced, view: { x0: env.cam.x, y0: env.cam.y, x1: env.cam.x + env.w, y1: env.cam.y + env.h } }
  }

  /** Under the kin: the land, wind, goal marks. */
  function ground(ctx: Ctx, env: ViewEnv) {
    if (!f) return
    const ge = groundEnv(env)
    paintSurfaces(ctx, f, ge)
    paintWind(ctx, f, ge)
    const goal = f.goal
    if (goal.kind === 'frost') for (const s of goal.seedlings) paintSeedling(ctx, s, env.wall, env.reduced)
  }

  /** Over the kin and under the words: steam and mist, which drift with the wind. */
  function air(ctx: Ctx, env: ViewEnv) {
    if (f) paintAir(ctx, f, groundEnv(env))
  }

  /** The kin as things to stand in the valley's depth order. */
  function units(env: ViewEnv): { x: number; y: number; paint: (ctx: Ctx) => void }[] {
    const m = f
    if (!m) return []
    return m.units.map((u) => {
      const l = looks.get(u.key)!,
        picked = m.picked.includes(u.key as Id),
        form = formOf(u),
        cast = u.casting !== null ? (m.windups.find((w) => w.id === u.casting)?.effect ?? 'none') : null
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
          paintKin(ctx, u, { x: l.x, y: l.y, face: l.face, lift: l.lift, flash: l.flash, picked, n: allies().indexOf(u) + 1, t: env.wall, form }, env.reduced, cast ? EFFECT_COLOR[cast] : null)
        },
      }
    })
  }

  /** Over everything: the ground tells of wind-ups, plan icons, the calm bar, shimmer on features, pop words. */
  /**
   * After dusk the hero carries a lantern: a soft warm pool of light around the hero, and a faint pale rim on the ground
   * under every kin and cutting, so they read clearly without washing the night out. Added light only ('lighter').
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
    // The rim: a faint pale ring on the ground and a thin soft halo, for each kin and each cutting.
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
    if (m.goal.kind === 'frost') for (const sd of m.goal.seedlings) if (!sd.lost) mark(sd.at.x, sd.at.y, 14, 1.1)
    ctx.restore()
  }

  function top(ctx: Ctx, env: ViewEnv) {
    const m = f
    if (!m) return
    lantern(ctx, m, env)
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
    const glows = gd ? (gd.step === 2 ? [{ kind: 'puddle' as const, at: gd.glow, label: 'the puddle' }] : []) : near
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
      const text = 'E · Look closer'
      ctx.save()
      ctx.font = '12px "Jersey 10", monospace'
      const w = Math.ceil(ctx.measureText(text).width) + 14
      // Beside the feature, never on a kin's face: to its right, else its left, else under it.
      const covers = (cx: number, cy: number) =>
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
      ]
      const fits = (c: Point) => c.x - w / 2 >= env.cam.x + 6 && c.x + w / 2 <= env.cam.x + env.w - 6
      const spot = sides.find((c) => fits(c) && !covers(c.x, c.y)) ?? sides.find(fits) ?? sides[3]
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
    paintPops(ctx, pops, env.reduced, { x0: env.cam.x, x1: env.cam.x + env.w, y0: env.cam.y + 58 / env.css, y1: env.cam.y + env.h - 58 / env.css }, 8, prompt ? [{ x: prompt.x, y: prompt.y, w: prompt.w + 4, h: prompt.h + 4 }] : [])
  }

  /** A tap on the prompt over a feature is the same as E. */
  function tap(p: Point): boolean {
    if (!f || ended) return false
    if (prompt && Math.abs(p.x - prompt.x) <= prompt.w / 2 && Math.abs(p.y - prompt.y) <= prompt.h / 2 + 4) return look()
    return false
  }

  /** Keys while a moment is on. True when the key was used. */
  function key(k: string): boolean {
    if (!f) return false
    if (ended) {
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
    if (reason && (k === 'e' || k === 'enter')) {
      reason = null
      askEl.hidden = true
      return true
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
    hides: (id: string) => !!f && f.units.some((u) => u.side === 'wild' && u.species === id),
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
        pending: g.valley?.brewing ? { kind: g.valley.brewing.kind, at: g.valley.brewing.at, line: g.valley.brewing.line } : null,
        picked: f ? [...f.picked] : [],
        guide: gd ? { step: gd.step, id: GUIDE_STEPS[gd.step].id, glow: { ...gd.glow }, released: gd.released, wrong: [...gd.wrong] } : null,
        lesson: lesson ? lesson.id : null,
        taught: [...(g.taught ?? [])],
        near: near.length,
        units: f ? f.units.map((u) => ({ key: u.key, side: u.side, x: u.pos.x, y: u.pos.y, plan: u.plan.kind, temper: u.temper })) : [],
        windups: f ? f.windups.length : 0,
        wind: f ? { from: f.sky.windFrom, speed: f.sky.windSpeed } : null,
        calm: f?.goal.kind === 'calm' ? f.goal.calm : null,
      }
    },
    /** For tests: runs the moment to its end with the kin deciding for themselves, then shows the end card. */
    finish() {
      if (!f || ended) return null
      quickFinish(f)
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
    /** For tests: the guide's "Next" and "Skip tips". */
    nextStep,
    skip,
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
