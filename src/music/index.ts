/**
 * The music of the game: one generated score that follows the world and the player. See docs/music.md.
 *
 * This file is the only part the rest of the game talks to. It is told what the world is doing (`scene`), what the
 * player is doing (`walking`, `urgency`, `reading`), who is on the team, and what just happened (`event`). It works
 * out a mood from those and hands it to the engine, which plays what the composer writes.
 */
import { setTuner, sharedAudio } from '../audio'
import { createEngine } from './engine'
import type { Walk } from './feet'
import { chosen, flourish, gesture, tuned, tunedOne, turned, turning, type GestureId } from './gestures'
import { knownByTrust, moodOf, nightOf, singer, type Doing, type Scene, type Singer } from './mood'
import { hz, midiOf, snap } from './theory'
import { stir } from '../stir'

export type { Scene, Setting } from './mood'
export { settingOf } from './mood'
export type { GestureId } from './gestures'
export type { Ground, Walk } from './feet'

export interface Call {
  notes: readonly number[]
  wave: OscillatorType
  gap: number
  decay: number
}

export interface MusicOptions {
  /** The save's own number: each valley has its own tunes. */
  seed: () => number
  /** Every kin's call, by id. */
  calls: Record<string, Call>
}

/** A gesture, or one of two plain cues: `say` (the lead sings its call in the next bar) and `home` (the next bar is the home chord). */
export type MusicEvent = GestureId | 'say' | 'home'

/** A number from 0 to 1 whatever is passed in: the music is told things every frame and must not trip on one. */
const unit = (x: number) => (x > 0 ? Math.min(1, x) : 0)

export function createMusic(o: MusicOptions) {
  // Every note played is told to the stir stream, so the world can move to it (src/stir).
  const engine = createEngine(sharedAudio, o.seed, stir.stream)
  let scene: Scene | undefined
  const doing: Doing & { rise: number; fill: number; going: number } = {
    moving: 0,
    tension: 0,
    hush: 0,
    urgency: 0,
    rise: 0,
    fill: 0,
    going: 0,
  }
  // A piece of work with a known number of parts, and where the player is in it.
  let part: { phase: number; phases: number } | undefined
  // Right answers in a row in one sitting, and the seconds the world has run since anything was tried.
  let run = 0,
    idle = 0
  // Whether the player was last in the light or the shade, and when the music last said so.
  let lit: boolean | undefined,
    litSaid = -Infinity
  let team: Singer[] = [],
    shy: Singer | undefined
  let reading = false,
    listening = 0,
    sound = true,
    wanted = true

  const voices = () => (shy ? [...team, shy] : team)
  const who = (id: string | undefined) =>
    id
      ? (voices().find((v) => v.id === id) ?? (o.calls[id] ? singer(id, o.calls[id]) : undefined))
      : undefined

  function push() {
    if (!scene) return
    engine.setMood(
      moodOf(scene, { ...doing, hush: Math.max(doing.hush, listening, reading ? 0.45 : 0) }, voices()),
    )
  }

  // While the music plays, every other sound the game makes is moved into its key.
  setTuner(() => {
    const h = engine.harmony()
    if (!h) return undefined
    return { one: (f) => tunedOne(h.key, f), many: (fs) => tuned(h.key, fs) }
  })

  function play(id: GestureId, singerId?: string) {
    // Written whether or not it is heard: with the music off the world still answers what happened.
    const h = engine.harmony() ?? engine.written()
    if (!h) return
    const s = who(singerId)
    engine.play(gesture(id, h, s), s ? [s] : undefined, id)
  }

  /**
   * The day's own moments, as the clock goes over them: sunrise, the Sun at its highest, sunset, and the first
   * stars of a clear night. Nothing when the clock has jumped (a rest, a wait at the sky view) or underground.
   */
  function daily(before: Scene, now: Scene) {
    if (before.day !== now.day || now.setting === 'cave') return
    const moved = now.hour - before.hour
    if (!(moved > 0) || moved > 1.5) return
    const over = (mark: number) => before.hour < mark && now.hour >= mark
    const clear = !now.fog && now.rain < 0.2 && now.cover < 0.7
    if (over(now.sunrise)) {
      play('dawn')
      // The dawn chorus: when the first light has climbed, everyone on the team sings in turn.
      const h = engine.harmony() ?? engine.written()
      if (h && !reading)
        team.slice(0, 4).forEach((s, i) =>
          engine.play(
            gesture('call', h, s).map((n) => ({ ...n, step: n.step + 7 + i * 5, vel: n.vel * 0.8 })),
            [s],
            'chorus',
          ),
        )
    } else if (over((now.sunrise + now.sunset) / 2)) {
      if (clear) play('noon')
    } else if (over(now.sunset)) play('dusk')
    else if (clear && nightOf(before) < 0.9 && nightOf(now) >= 0.9) play('stars')
  }

  return {
    /** Sound as a whole, and music as its own setting. Music plays only when both are on. */
    enable(soundOn: boolean, musicOn: boolean) {
      sound = soundOn
      wanted = musicOn
      engine.setOn(sound && wanted)
    },
    /** What the world is doing. Called about once a second; also moves what is unanswered slowly toward rest. */
    scene(next: Scene) {
      if (scene) daily(scene, next)
      scene = next
      doing.tension = Math.max(0, doing.tension - 0.02)
      // How it was going fades, and a sitting is over when nothing has been tried for a while.
      doing.going = Math.abs(doing.going) < 0.03 ? 0 : doing.going * 0.97
      if (++idle > 25 && (run || part || doing.fill)) {
        run = 0
        part = undefined
        doing.fill = 0
      }
      push()
    },
    /** Called every frame: is the player moving. Smoothed, so a pause in a walk does not empty the music. */
    walking(moving: boolean, dt: number, walk?: Walk) {
      // What is underfoot: while they walk, every eighth of the bar is a footfall on it (feet.ts).
      engine.live.walk = moving ? walk : undefined
      engine.live.said = performance.now() / 1000
      if (!(dt > 0)) return
      const k = 1 - Math.exp(-Math.min(dt, 1) / (moving ? 3 : 5))
      doing.moving = unit(doing.moving + ((moving ? 1 : 0) - doing.moving) * k)
    },
    /** The kin `id` is hopping along beside the player (or, with no id, nobody is): each landing is a note in its voice. */
    hopping(id?: string) {
      const s = who(id)
      engine.live.hop = s ? { id: s.id, centre: s.centre } : undefined
    },
    /** How fast the airship is going (0 to 1) stands in for walking, in the sky. */
    cruising(speed: number) {
      doing.moving = unit(speed)
    },
    /**
     * The player is at part `phase` (from 0) of a piece of work that has `phases` parts; with nothing passed, it
     * is over. The music fills in as the work goes on, and each new part is marked by two notes that begin a step
     * higher than the last part's did.
     */
    activity(phase?: number, phases?: number) {
      if (phase === undefined || !(phases! >= 1) || !(phase >= 0)) {
        if (!part && !doing.fill) return
        part = undefined
        run = 0
        doing.fill = 0
        return push()
      }
      const next = {
        phase: Math.min(Math.floor(phase), Math.floor(phases!) - 1),
        phases: Math.floor(phases!),
      }
      const forward = !!part && part.phases === next.phases && next.phase > part.phase
      if (part && part.phases === next.phases && part.phase === next.phase) return
      part = next
      idle = 0
      doing.fill = unit((next.phase + 0.5) / next.phases)
      const h = engine.harmony() ?? engine.written()
      if (forward && h) engine.play(turned(h, next.phase, next.phases), undefined, 'turn')
      push()
    },
    /**
     * A try at something came out right, or did not. Going well lifts the music; a miss is never punished: after
     * a few the harmony is held open and the music waits. Right answers one after another each add a note to a
     * little run upward after the answer.
     */
    went(well: boolean) {
      idle = 0
      if (well) {
        doing.going = Math.min(1, (doing.going < 0 ? doing.going * 0.3 : doing.going) + 0.45)
        run++
        // With no parts to count, each right answer of a sitting fills the music in a little more.
        if (!part) doing.fill = unit(1 - 0.62 ** run)
        const h = engine.harmony() ?? engine.written()
        if (h && run > 1) engine.play(flourish(h, run), undefined, 'flourish')
      } else {
        doing.going = Math.max(-1, doing.going - (doing.going > 0 ? 0.5 : 0.4))
        run = 0
      }
      push()
    },
    /**
     * How a struggle is going, -1 to 1 (a battle: the lead's health against the other's). With nothing passed it
     * is over, and how it was going fades on its own.
     */
    fortune(k?: number) {
      if (k === undefined || !(k === k)) return
      doing.going += (Math.max(-1, Math.min(1, k)) - doing.going) * 0.3
      idle = 0
    },
    /**
     * The player picked number `which` (from 0) of `of` things. Each choice has its own note, and the next bar
     * turns to a chord of its own, so a different choice takes the tune a different way.
     */
    choice(which: number, of: number) {
      const h = engine.harmony() ?? engine.written()
      if (!h || !(which >= 0)) return
      engine.play(chosen(h, which, of), undefined, 'choice')
      engine.cue({ to: turning(which) })
    },
    /**
     * How much direct light the player stands in, 0 (the shade of a tree or a cloud) to 1 (open Sun); nothing
     * when there is no direct light to be in or out of. Shade closes the sound in. Stepping out into the light, or
     * in under the leaves, is said with one note, but not over and over along a dappled path.
     */
    light(k?: number) {
      if (k === undefined || !(k === k)) {
        if (doing.light === undefined) return
        doing.light = undefined
        lit = undefined
        return push()
      }
      const before = doing.light,
        v = unit(k)
      doing.light = before === undefined ? v : before + (v - before) * 0.5
      const now = performance.now() / 1000,
        next = doing.light > 0.7 ? true : doing.light < 0.3 ? false : lit
      if (next !== lit) {
        if (lit !== undefined && now - litSaid > 5 && !reading) {
          play(next ? 'sunlit' : 'shaded')
          litSaid = now
        }
        lit = next
      }
      if (before === undefined || Math.abs(doing.light - before) > 0.01) push()
    },
    /** The gust at the player now, 0 to 1. The running figure fills in and swells with it. */
    gust(g: number) {
      engine.live.gust = unit(g)
    },
    /** A battle, a fire, a flood (0 to 1). */
    urgency(k: number) {
      if (doing.urgency === unit(k)) return
      doing.urgency = unit(k)
      push()
    },
    /** The airship in rising (+) or sinking (-) air. `atOnce` when the flight is over and there is no air to lean on. */
    rise(k: number, atOnce = false) {
      // Said every frame, and lift comes and goes in gusts: the tune leans with the air of the last second or so.
      doing.rise += ((k < 0 ? -unit(-k) : unit(k)) - doing.rise) * (atOnce ? 1 : 0.04)
    },
    /** Something is waiting to be looked at (the companion sits by what it noticed). Say so about once a second. */
    waiting() {
      doing.tension = Math.max(doing.tension, 0.6)
    },
    /** A card is open and being read: the tune steps back. */
    reading(on: boolean) {
      if (reading === on) return
      reading = on
      push()
    },
    /** Who is on the team, the lead first. They are the tune. */
    team(ids: readonly string[]) {
      const next = ids.filter((id) => o.calls[id]).map((id) => singer(id, o.calls[id]))
      if (next.map((s) => s.id).join() === team.map((s) => s.id).join()) return
      team = next
      push()
    },
    /**
     * A shy kin is about (or, with no id, is not). `trust` is 0 to 1. `close` says the player is near it and
     * keeping still, and the music holds back to listen. When its trust has earned another note of its call, it
     * sings what it now knows.
     */
    shyKin(id: string | undefined, trust = 0, close = false) {
      const before = shy
      if (!id || !o.calls[id]) shy = undefined
      else {
        const known = knownByTrust(trust, o.calls[id].notes.length)
        if (!before || before.id !== id || before.known !== known) shy = singer(id, o.calls[id], known)
      }
      const hush = shy && close ? 0.5 : 0
      const changed = shy !== before || hush !== listening
      listening = hush
      if (changed) push()
      if (shy && before && shy.id === before.id && (shy.known ?? 0) > (before.known ?? 0))
        play('call', shy.id)
    },
    /** Something happened. The music answers at once, and the next bar takes it up. */
    event(id: MusicEvent, singerId?: string) {
      if (id === 'say') return engine.cue({ say: true })
      if (id === 'home') return engine.cue({ home: true })
      if (id === 'question') doing.tension = 0.85
      if (id === 'answer' || id === 'friend' || id === 'settle') {
        doing.tension = 0
        engine.cue({ home: true, say: id === 'friend' })
      }
      play(id, singerId)
      if (id === 'question' || id === 'answer') push()
    },
    /** Holds the music down (0 to 1) for a moment that needs the quiet; 1 lets it back up. */
    duck: (k: number) => engine.duck(k),
    /**
     * Plain tones played now over the music, for the airship's horn and fanfares. They are written in D major and
     * are moved into the key the music is in.
     */
    tones(list: readonly { midi: number; at: number; dur: number; vol: number; wave: OscillatorType }[]) {
      const h = engine.harmony()
      if (!h) return false
      let shift = (((h.key.tonic - 2) % 12) + 12) % 12
      if (shift > 6) shift -= 12
      engine.tones(list.map((n) => ({ ...n, midi: snap(h.key, n.midi + shift, false) })))
      return true
    },
    /** True while music is sounding. */
    playing: () => engine.state().running,
    state: () => ({
      ...engine.state(),
      scene,
      doing: { ...doing },
      part: part ? { ...part } : undefined,
      run,
      team: team.map((s) => s.id),
      shy: shy ? { id: shy.id, known: shy.known } : undefined,
      on: sound && wanted,
    }),
  }
}

export type Music = ReturnType<typeof createMusic>

/** A pitch in Hz as the nearest MIDI note number (for tests and tools). */
export const noteOf = (freq: number) => Math.round(midiOf(freq))
export { hz }
