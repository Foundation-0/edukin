/**
 * The battle panel over the valley, and the controller that joins the rules (engine.ts), the animation queue
 * (fx.ts) and the world's drawing (scene.ts, stage.ts). The world forwards taps and calls `update` each frame.
 */
import './view.css'
import { flee, maxHp, nameOf, evolved, shownName, shownEvolved, type Game, type Id } from '../game'
import { portrait } from '../art/icons'
import { act, fieldMovesAt, togetherOptions } from './engine'
import { createFx, COLOR, type Fx, type FxEnv } from './fx'
import { createScene, newUnit, type Scene } from './scene'
import { lastPlates, sizeOf } from './stage'
import { BOOSTED, METER_FULL, type Action, type ComboDef, type Element, type FxEvent, type Outcome, type Point } from './types'

type Move = ReturnType<typeof fieldMovesAt>[number]

export interface BattleHooks {
  game: Game
  /** Where the panel goes. */
  parent: HTMLElement
  persist(): void
  chime(sound: 'hit' | 'heal' | 'catch' | 'miss' | 'run' | 'tap' | 'learn' | 'battle'): void
  /** A card or panel is open over the world: the battle waits. */
  blocked(): boolean
  /** A combo was found for the first time: show its card, then call `next`. */
  discovered(combo: ComboDef, actors: Id[], next: () => void): void
  /** The battle is over and the picture has finished. */
  ended(result: 'won' | 'rested' | 'fled', message: string, foe: Id | null): void
}

export interface BattleView {
  scene: Scene
  fx: Fx
  /** Called by the world every frame with what the sky is doing. */
  update(dt: number, env: FxEnv): void
  /** A tap on the world, in world coordinates. */
  tap(p: Point): void
  /** Height in CSS pixels of the panel covering the bottom of the world. */
  inset(): number
  setInert(on: boolean): void
  /** Rebuilds the panel now. */
  refresh(): void
  /** For tests: what is on the buttons now. */
  buttons(): { name: string; damage: string; label: string; glowing: boolean }[]
  /** For tests: the state of the battle as the view sees it. */
  state(): Record<string, unknown>
  /** For tests: act now, as a button would. */
  move(index: number): void
  together(actors?: Id[]): void
  step(p: Point): void
  run(): void
}

const ICONS: Record<Element, string> = {
  leaf: '<path d="M4 20C4 9 10 4 20 4c0 10-5 16-14 16z" fill="currentColor"/><path d="M4 20 15 9" stroke="#fff8" stroke-width="2" fill="none"/>',
  fire: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 2 2 3 1-1-2-1-4 0-6z" fill="currentColor"/><path d="M12 22a3 3 0 0 1-3-3c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-3 3z" fill="#fff8"/>',
  water: '<path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13z" fill="currentColor"/><path d="M9 15a3 3 0 0 0 3 3" stroke="#fff9" stroke-width="2" fill="none"/>',
  spark: '<path d="M13 2 5 13h6l-1 9 9-12h-6z" fill="currentColor"/>',
  earth: '<path d="M2 20 9 7l4 7 3-4 6 10z" fill="currentColor"/><path d="M9 7l2 4-2-1-2 1z" fill="#fff8"/>',
  sky: '<path d="M12 2l2.6 6.2 6.4.6-4.9 4.3 1.5 6.4L12 16l-5.6 3.5 1.5-6.4L3 8.8l6.4-.6z" fill="currentColor"/>',
}
export const elementIcon = (e: Element) =>
  `<svg class="cb-el" viewBox="0 0 24 24" width="22" height="22" style="color:${COLOR[e]}" aria-hidden="true">${ICONS[e]}</svg>`

const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const trim = (n: number) => String(Math.round(n * 100) / 100)

export function createBattleView(h: BattleHooks): BattleView {
  const g = h.game
  const scene = createScene()
  const fx = createFx(scene, {
    event(ev: FxEvent) {
      if (ev.kind === 'hit' && ev.amount > 0) h.chime('hit')
      else if (ev.kind === 'heal') h.chime('heal')
      else if (ev.kind === 'move' && ev.boosted) h.chime('learn')
      else if (ev.kind === 'combo') h.chime('catch')
    },
  })
  const root = document.createElement('div')
  root.className = 'cb-hud'
  root.hidden = true
  root.setAttribute('role', 'region')
  root.setAttribute('aria-label', 'Battle')
  h.parent.append(root)

  let log = ''
  let picking = false
  let logOpen = false
  let note: string | null = null
  let noteKey = ''
  let signature = ''
  let moves: Move[] = []
  let recompute = 0
  let last: Outcome | null = null

  const field = () => g.battle?.field
  const mon = (id: Id) => g.team.find((m) => m.id === id)

  // ---------- the scene follows the real state ----------

  function begin() {
    const f = field()!
    scene.active = true
    scene.t = 0
    scene.ring = 0
    scene.centre = { ...f.centre }
    scene.radius = f.radius
    scene.units.clear()
    for (const id of f.out) {
      const m = mon(id)!
      scene.units.set(id, newUnit(id, id, f.at[id] ?? f.centre, m.hp, maxHp(m), shownName(m, g), shownEvolved(m, g)))
    }
    const foe = g.battle!.foe
    scene.foe = foe.id
    scene.units.set('foe', newUnit('foe', foe.id, f.foeAt, foe.hp, maxHp(foe), 'Wild ' + nameOf(foe), evolved(foe)))
    scene.selected = f.out.includes(g.lead) && mon(g.lead)!.hp > 0 ? g.lead : (f.out.find((id) => mon(id)!.hp > 0) ?? null)
    const team = f.out.map((id) => f.at[id] ?? f.centre)
    const mx = team.reduce((s, p) => s + p.x, 0) / team.length,
      my = team.reduce((s, p) => s + p.y, 0) / team.length
    const dx = mx - f.foeAt.x,
      dy = my - f.foeAt.y,
      d = Math.hypot(dx, dy) || 1
    scene.heroSpot = { x: mx + (dx / d) * 58, y: my + (dy / d) * 46 }
    log = g.battle!.log
    picking = false
    note = null
    signature = ''
    root.hidden = false
  }

  /** Companions that walked in from the bench stand at the ring's centre until their walk event plays. */
  function addBench() {
    const f = field()
    if (!f) return
    for (const id of f.out)
      if (!scene.units.has(id)) {
        const m = mon(id)!
        scene.units.set(id, newUnit(id, id, f.centre, m.hp, maxHp(m), shownName(m, g), shownEvolved(m, g)))
      }
  }
  function follow(dt: number) {
    const f = field()
    if (!f) return
    if (!fx.busy())
      for (const [who] of scene.units) if (who !== 'foe' && !f.out.includes(who)) scene.units.delete(who)
    addBench()
    const k = Math.min(1, dt * 9)
    const team = f.out.map((id) => scene.units.get(id)!).filter(Boolean)
    for (const u of scene.units.values()) {
      const target = u.who === 'foe' ? f.foeAt : (f.at[u.who] ?? f.centre)
      if (!fx.busy()) {
        u.x += (target.x - u.x) * k
        u.y += (target.y - u.y) * k
        if (Math.hypot(target.x - u.x, target.y - u.y) < 0.2) (u.x = target.x), (u.y = target.y)
        const hp = u.who === 'foe' ? g.battle!.foe.hp : (mon(u.who)?.hp ?? 0)
        u.hpTarget = hp
        const look = u.who === 'foe' ? team.find((t) => t.hpTarget > 0) : scene.units.get('foe')
        if (look && Math.abs(look.x - u.x) > 2) u.face = look.x > u.x ? 1 : -1
        u.sleep += ((hp <= 0 ? 1 : 0) - u.sleep) * k
      }
    }
  }

  function easeHealth(dt: number) {
    for (const u of scene.units.values()) {
      const d = u.hpTarget - u.hp
      u.hp = Math.abs(d) < 0.05 ? u.hpTarget : u.hp + d * Math.min(1, dt * 7)
    }
  }

  // ---------- acting ----------

  function run(action: Action) {
    if (fx.busy() || !field() || h.blocked()) return
    picking = false
    logOpen = false
    note = null
    const out = act(g, action)
    addBench()
    last = out
    log = out.log
    h.persist()
    signature = ''
    fx.play(out.events, () => done(out))
    root.classList.toggle('busy', true)
  }
  function done(out: Outcome) {
    signature = ''
    const end = out.events.find((e): e is Extract<FxEvent, { kind: 'end' }> => e.kind === 'end')
    const finish = () => {
      if (end) h.ended(end.result, out.log, scene.foe)
    }
    if (out.discovered) {
      const combo = out.discovered
      const ev = out.events.find((e): e is Extract<FxEvent, { kind: 'combo' }> => e.kind === 'combo')
      h.discovered(combo, ev?.actors ?? [], finish)
    } else finish()
  }

  function select(id: Id) {
    const m = mon(id)
    if (!m || m.hp <= 0 || !field()?.out.includes(id)) return
    scene.selected = id
    picking = false
    note = null
    recompute = 0
    signature = ''
  }

  function stepTo(p: Point) {
    const f = field(),
      id = scene.selected
    if (!f || !id || fx.busy() || h.blocked()) return
    if (f.stepped) {
      log = 'You already moved this turn. Pick a move.'
      signature = ''
      return
    }
    run({ kind: 'step', actor: id, to: p })
  }

  function useMove(i: number) {
    const id = scene.selected
    if (!id || fx.busy()) return
    run({ kind: 'move', actor: id, index: i })
  }

  function openTogether() {
    const f = field()
    if (!f || fx.busy()) return
    if (f.out.filter((id) => mon(id)!.hp > 0).length < 2) {
      log = 'Together needs two companions on their feet.'
    } else if (f.meter < METER_FULL) {
      log = `The Together meter needs ${METER_FULL - f.meter} more. Boosted moves fill it.`
    } else picking = !picking
    note = null
    signature = ''
  }

  function runAway() {
    if (fx.busy() || !field()) return
    const message = flee(g)
    h.persist()
    h.chime('run')
    log = message
    h.ended('fled', message, scene.foe)
  }

  // ---------- taps in the world ----------

  function tap(p: Point) {
    const f = field()
    if (!f || fx.busy() || h.blocked() || !scene.active) return
    let best: { id: Id; d: number } | null = null
    for (const id of f.out) {
      const u = scene.units.get(id)
      if (!u) continue
      const { w, h: hh } = sizeOf(u)
      const dx = Math.abs(p.x - u.x),
        dy = p.y - u.y
      if (dx < w / 2 + 8 && dy > -hh - 10 && dy < 10) {
        const d = dx + Math.abs(dy + hh / 2) * 0.5
        if (!best || d < best.d) best = { id, d }
      }
    }
    if (best) {
      if (mon(best.id)!.hp > 0) select(best.id)
      return
    }
    if (Math.hypot(p.x - f.centre.x, p.y - f.centre.y) <= f.radius) stepTo(p)
  }

  // ---------- the panel ----------

  function currentMoves(): Move[] {
    const f = field(),
      id = scene.selected
    if (!f || !id) return []
    // While a companion walks, the buttons follow where it is now, not where it will end up.
    const u = scene.units.get(id),
      at = fx.walking() === id && u ? { x: u.x, y: u.y } : (f.at[id] ?? g.position)
    return fieldMovesAt(g, id, at)
  }

  function moveButton(m: Move, i: number, off: boolean) {
    const boosted = m.boost.factor >= BOOSTED,
      weaker = m.boost.factor < 0.9,
      el = m.boost.element,
      skyOff = m.sky && m.sky.factor !== 1
    const tag = boosted && m.boost.label ? m.boost.label : weaker && m.boost.label ? m.boost.label : ''
    const why = boosted || weaker || skyOff
    return `<div class="cb-move ${boosted ? 'boosted' : ''} ${weaker ? 'weak' : ''}" style="--el:${COLOR[el]}">
      <button type="button" class="cb-btn" data-move="${i}" ${off ? 'disabled' : ''} aria-keyshortcuts="${i + 1}"
        aria-label="${esc(m.name)}, ${m.damage} damage${boosted ? ', stronger here: ' + esc(m.boost.label) : ''}">
        <span class="cb-key">${i + 1}</span>
        ${elementIcon(el)}
        <span class="cb-name">${esc(m.name)}</span>
        <span class="cb-dmg"><b>${m.damage}</b> damage${boosted ? ' <i class="up">▲</i>' : weaker ? ' <i class="down">▼</i>' : ''}</span>
        <span class="cb-tag">${tag ? esc(tag) : `<small>${esc(m.hint)}</small>`}</span>
      </button>
      ${why ? `<button type="button" class="cb-i" data-why="${i}" aria-label="Why is ${esc(m.name)} ${boosted ? 'stronger' : 'different'} here?" aria-expanded="${noteKey === 'm' + i}">i</button>` : ''}
    </div>`
  }

  function noteFor(i: number) {
    const m = moves[i]
    if (!m) return ''
    const parts: string[] = []
    if (m.sky && m.sky.factor !== 1) parts.push(`<b>Sky:</b> ${esc(m.sky.why)}`)
    if (m.boost.why) parts.push(`<b>Here:</b> ${esc(m.boost.why)}`)
    return parts.join('<br>')
  }

  function chips(f: NonNullable<ReturnType<typeof field>>) {
    return f.out
      .map((id) => {
        const m = mon(id)!,
          u = scene.units.get(id),
          hp = Math.max(0, Math.ceil(u?.hp ?? m.hp)),
          max = maxHp(m),
          frac = Math.max(0, Math.min(1, hp / max)),
          faint = m.hp <= 0
        return `<button type="button" class="cb-chip ${id === scene.selected ? 'on' : ''} ${faint ? 'out' : ''}" data-pick="${id}" ${faint ? 'disabled' : ''} aria-pressed="${id === scene.selected}" aria-label="${esc(shownName(m, g))}, ${faint ? 'resting' : hp + ' of ' + max + ' health'}">
          ${portrait(m)}<span class="cb-who"><b>${esc(shownName(m, g))}</b><span class="cb-hp"><i style="width:${Math.round(frac * 100)}%" class="${frac > 0.5 ? 'g' : frac > 0.25 ? 'y' : 'r'}"></i></span><small>${faint ? 'Resting' : hp + '/' + max}</small></span></button>`
      })
      .join('')
  }

  /** The last whole sentences of the log that fit two lines. Nothing is ever cut in the middle of a sentence. */
  function shortLog(text: string) {
    if (logOpen) return text
    const budget = window.innerWidth <= 560 ? 84 : 168
    const parts = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)?.map((x) => x.trim()) ?? [text]
    let out = ''
    for (let i = parts.length - 1; i >= 0; i--) {
      const next = parts[i] + (out ? ' ' + out : '')
      if (next.length > budget && out) break
      out = next
    }
    return out
  }

  function picker(_f: NonNullable<ReturnType<typeof field>>) {
    const opts = togetherOptions(g)
    if (!opts.length) return `<p class="cb-empty">No pair is ready.</p>`
    const rows = opts
      .map((o, i) => {
        const found = !!o.combo && !!g.together?.includes(o.combo.id)
        const sparkle = !!o.combo && o.ready && !found
        const locked = !!o.combo && !o.ready
        const name = !o.combo ? 'Team up' : found ? o.combo.name : '?'
        const sub = !o.combo ? 'Hit together' : locked ? (o.hint ?? '') : ''
        return `<button type="button" class="cb-opt ${sparkle ? 'spark' : ''} ${found && !locked ? 'found' : ''} ${locked ? 'locked' : ''} ${!o.combo ? 'plain' : ''}" data-opt="${i}">
          <span class="cb-faces">${o.actors.map((id) => portrait({ id })).join('<b>+</b>')}</span>
          <span class="cb-opt-text"><span class="cb-opt-name">${sparkle ? '<span class="sp">✦</span> ? <span class="sp">✦</span>' : esc(name)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`
      })
      .join('')
    return `<div class="cb-pick"><div class="cb-pick-head"><p class="cb-pick-title">Who works together?</p><button type="button" class="cb-back" data-back>Back</button></div><div class="cb-pick-list">${rows}</div></div>`
  }

  function build() {
    const f = field()
    if (!f) return
    const off = fx.busy() || h.blocked()
    const meter = Array.from({ length: METER_FULL }, (_, i) => `<i class="${i < f.meter ? 'on' : ''}"></i>`).join('')
    const full = f.meter >= METER_FULL
    const body = picking
      ? picker(f)
      : `<div class="cb-moves">${moves.map((m, i) => moveButton(m, i, off)).join('')}</div>`
    const shown = noteKey ? noteFor(Number(noteKey.slice(1))) : ''
    root.innerHTML = `
      <span class="cb-step ${f.stepped ? 'used' : ''}">${f.stepped ? 'Moved' : 'Tap the ground to move'}</span>
      ${picking ? '' : `<div class="cb-top"><p class="cb-log ${logOpen ? 'open' : ''}" role="status" data-log title="Tap to read it all">${esc(shortLog(log))}</p></div>`}
      <div class="cb-chips">${chips(f)}</div>
      ${body}
      <div class="cb-note" ${shown ? '' : 'hidden'}>${shown}</div>
      <div class="cb-row">
        <button type="button" class="cb-together ${full ? 'full' : ''}" data-together ${off ? 'disabled' : ''} aria-keyshortcuts="t">
          <span class="cb-key">T</span><span class="cb-tl">Together</span><span class="cb-pips" aria-label="${f.meter} of ${METER_FULL}">${meter}</span></button>
        <button type="button" class="cb-run" data-run ${off ? 'disabled' : ''}>Run</button>
      </div>`
    root.classList.toggle('busy', off)
  }

  function refresh() {
    const f = field()
    if (!f || !scene.active) return
    moves = currentMoves()
    build()
  }

  function sign() {
    const f = field()
    if (!f) return ''
    return JSON.stringify([
      scene.selected,
      f.meter,
      f.stepped,
      fx.busy(),
      h.blocked(),
      log,
      logOpen,
      picking,
      noteKey,
      f.out.map((id) => Math.ceil(scene.units.get(id)?.hp ?? 0)),
      moves.map((m) => [m.name, m.damage, m.boost.factor, m.boost.label]),
    ])
  }

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-move],[data-pick],[data-why],[data-together],[data-run],[data-opt],[data-back],[data-log]')
    if (!t) return
    if (t.dataset.log !== undefined) {
      logOpen = !logOpen
      signature = ''
    } else if (t.dataset.move !== undefined) useMove(Number(t.dataset.move))
    else if (t.dataset.pick) select(t.dataset.pick as Id)
    else if (t.dataset.why !== undefined) {
      const key = 'm' + t.dataset.why
      noteKey = noteKey === key ? '' : key
      signature = ''
    } else if (t.dataset.together !== undefined) openTogether()
    else if (t.dataset.run !== undefined) runAway()
    else if (t.dataset.back !== undefined) {
      picking = false
      signature = ''
    } else if (t.dataset.opt !== undefined) {
      const o = togetherOptions(g)[Number(t.dataset.opt)]
      if (o) run({ kind: 'together', actors: o.actors })
    }
  })

  document.addEventListener('keydown', (e) => {
    if (!scene.active || !field() || h.blocked() || e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (k >= '1' && k <= '4') {
      e.preventDefault()
      useMove(Number(k) - 1)
    } else if (k === 't') {
      e.preventDefault()
      openTogether()
    } else if (k === 'arrowleft' || k === 'arrowright') {
      const f = field()!,
        alive = f.out.filter((id) => mon(id)!.hp > 0),
        at = alive.indexOf(scene.selected as Id)
      if (alive.length) {
        e.preventDefault()
        select(alive[(at + (k === 'arrowright' ? 1 : alive.length - 1)) % alive.length])
      }
    }
  })

  const view: BattleView = {
    scene,
    fx,
    update(dt, env) {
      if (field() && !scene.active && !fx.busy()) begin()
      if (!scene.active) {
        root.hidden = true
        return
      }
      scene.t += dt
      fx.update(dt, env)
      easeHealth(dt)
      if (field()) {
        follow(dt)
        scene.ring = Math.min(1, scene.ring + dt * 2.2)
        if ((recompute -= dt) <= 0) {
          moves = currentMoves()
          recompute = fx.walking() ? 0.08 : 0.4
        }
        if (!scene.selected || mon(scene.selected)!.hp <= 0) {
          const next = field()!.out.find((id) => mon(id)!.hp > 0)
          if (next) select(next)
        }
        const s = sign()
        if (s !== signature) {
          signature = s
          build()
        }
      } else if (fx.busy()) {
        // The battle is decided and the last moments play over the world: the panel has done its job.
        root.hidden = true
      } else {
        // The battle is over and the picture has finished (or the player ran): the ring fades.
        scene.ring -= dt * 2.5
        if (scene.ring <= 0) {
          scene.active = false
          scene.units.clear()
          root.hidden = true
        }
      }
    },
    tap,
    inset: () => (root.hidden ? 0 : root.offsetHeight),
    setInert(on) {
      root.inert = on
    },
    refresh,
    buttons: () =>
      moves.map((m) => ({
        name: m.name,
        damage: String(m.damage),
        label: m.boost.label,
        glowing: m.boost.factor >= BOOSTED,
      })),
    state: () => ({
      active: scene.active,
      busy: fx.busy(),
      selected: scene.selected,
      log,
      out: field()?.out ?? [],
      meter: field()?.meter ?? 0,
      stepped: field()?.stepped ?? false,
      units: [...scene.units.values()].map((u) => ({ who: u.who, x: u.x, y: u.y, hp: u.hp })),
      ring: scene.ring,
      field: field() && { centre: field()!.centre, radius: field()!.radius },
      plates: lastPlates.map((p) => ({ ...p })),
      last: last && { log: last.log, events: last.events.map((e) => e.kind) },
      picking,
    }),
    move: useMove,
    together(actors) {
      if (actors) run({ kind: 'together', actors })
      else openTogether()
    },
    step: stepTo,
    run: runAway,
  }
  return view
}
