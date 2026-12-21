// The airship has no music of its own. The valley's music (src/music) goes up with the ship: the same key and the
// same kin singing, with the figure lifted high in the sky, the tune leaning upward in rising air, and more going
// on the faster the ship flies. This file keeps only the one-off sounds of the big moments (the horn, the fanfare,
// the mooring lamps), which are written in D major and are moved into whatever key the music is in.
import { sharedAudio } from '../audio'
import type { Music } from '../music'

type Tone = { midi: number; at: number; dur: number; vol: number; wave: OscillatorType }

export function score(music?: Music, musicOn: () => boolean = () => true) {
  /** With the music off but sound on, the moments still sound, in the key they were written in. */
  function plain(list: Tone[]) {
    try {
      const audio = sharedAudio()
      if (!audio) return
      const now = audio.currentTime + 0.03
      for (const n of list) {
        const osc = audio.createOscillator(),
          env = audio.createGain()
        osc.type = n.wave
        osc.frequency.value = 440 * 2 ** ((n.midi - 69) / 12)
        env.gain.setValueAtTime(0.0001, now + n.at)
        env.gain.exponentialRampToValueAtTime(n.vol, now + n.at + 0.025)
        env.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur)
        osc.connect(env).connect(audio.destination)
        osc.start(now + n.at)
        osc.stop(now + n.at + n.dur + 0.02)
      }
    } catch {
      /* No audio output: the moment passes in silence. */
    }
  }
  let sound = true
  /** Sound on or off, and whether a duel is on (the music quickens and takes up a pulse). */
  function play(enabled: boolean, _progress: number[], isBattle: boolean) {
    sound = enabled
    music?.enable(enabled, musicOn())
    music?.urgency(isBattle ? 1 : 0)
  }
  function stop() {
    music?.urgency(0)
  }
  /** One-off sounds for the big moments, played over the music. `i` picks the step for the climbing islands cue. */
  function cue(kind: 'horn' | 'swell' | 'fanfare' | 'cheer' | 'island' | 'lamp' | 'bump' | 'pool' | 'drop', i = 0) {
    if (!sound) return
    const list: Tone[] = []
    const note = (midi: number, at: number, dur: number, vol: number, wave: boolean | OscillatorType = false) =>
      list.push({ midi, at, dur, vol, wave: wave === true ? 'triangle' : wave === false ? 'sine' : wave })
    if (kind === 'horn') {
      note(43, 0, 0.9, 0.11, 'sawtooth')
      note(50, 0.02, 0.9, 0.08, 'sawtooth')
      note(43, 1.0, 0.6, 0.1, 'sawtooth')
    } else if (kind === 'swell') {
      ;[62, 66, 69, 74, 78, 81].forEach((m, k) => {
        note(m, k * 0.3, 2.2, 0.03 + k * 0.01, 'triangle')
        note(m - 12, k * 0.3, 2.2, 0.02 + k * 0.006)
      })
    } else if (kind === 'fanfare') {
      ;[[74, 0], [74, 0.16], [74, 0.32], [78, 0.5], [81, 0.8], [86, 1.15]].forEach(([m, d], k) => {
        note(m, d, k === 5 ? 1.6 : 0.3, 0.07, 'triangle')
        note(m - 12, d, k === 5 ? 1.6 : 0.3, 0.05, 'sawtooth')
      })
    } else if (kind === 'cheer') {
      ;[79, 83, 86, 91].forEach((m, k) => note(m, k * 0.09, 0.3, 0.045, 'triangle'))
    } else if (kind === 'island') {
      note([74, 78, 81, 86][i % 4], 0, 1.4, 0.07, 'triangle')
      note([62, 66, 69, 74][i % 4], 0, 1.4, 0.05)
    } else if (kind === 'lamp') {
      note(88, 0, 0.8, 0.05)
      note(93, 0.1, 0.8, 0.035)
    } else if (kind === 'pool') {
      // A struck glass sounds lower the more water it holds: the water it has to move slows its shaking. `i` is the
      // number of drops. These are neighbours in the scale, so unequal pools rub together and equal ones make one note.
      const m = [88, 86, 85, 83, 81, 79, 78, 76, 74][Math.max(0, Math.min(8, i))]
      note(m - 12, 0, 0.9, 0.075)
      note(m, 0, 0.6, 0.02)
    } else if (kind === 'drop') {
      note([74, 76, 78, 81, 83][i % 5] + 12 * Math.min(1, Math.floor(i / 5) % 3), 0, 0.12, 0.03)
    } else {
      note(40, 0, 0.22, 0.09, 'triangle')
    }
    if (!music?.tones(list)) plain(list)
  }
  return { play, stop, cue }
}
