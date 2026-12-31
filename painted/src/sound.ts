/**
 * The sound of the cave, made here and nowhere else: for each voice one tone and a faint second at 6.27 times its pitch, which is the true overtone of a bar held at one end.
 * voice(id, pitch, loud) is said in every picture; so what is heard is what the law reckons. Nothing sounds before the first touch.
 * A line of the menu switches it off and on, and is remembered. show(true) where there is something to hear.
 */
import { recall, keep } from './memory'
import { rng } from './lib'
import { item, label } from './ui/paper'
type Voice = { a: OscillatorNode; b: OscillatorNode; ga: GainNode; gb: GainNode; last: number; loud: number }
let ac: AudioContext | null = null, out: GainNode | null = null, on = recall().sound, button: HTMLButtonElement | null = null
let last: GainNode | null = null
const voices = new Map<number, Voice>()
/** Said at every touch: a phone lets a page sound only after one. */
export const wake = () => {
  if (!on) return
  try {
    if (!ac) {
      ac = new AudioContext(); out = ac.createGain(); out.gain.value = 0.8
      // The room gives it back once, softly, and then again.
      const e = ac.createDelay(1), f = ac.createGain(), low = ac.createBiquadFilter(), w = ac.createGain(), c = ac.createDynamicsCompressor(); e.delayTime.value = 0.23; f.gain.value = 0.36; low.type = 'lowpass'; low.frequency.value = 1500; w.gain.value = 0.3
      out.connect(c); out.connect(e); e.connect(low); low.connect(f); f.connect(e); low.connect(w); w.connect(c); last = ac.createGain(); c.connect(last); last.connect(ac.destination)
      document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else if (on) ac?.resume().catch(() => { /* at the next touch */ }) })
    }
    // Some phones say 'interrupted', and some only believe the finger when it has gone up again.
    if (ac.state !== 'running') void ac.resume().catch(() => { /* at the next touch, then */ })
  } catch { ac = null }
}
export const voice = (id: number, pitch: number, loud: number) => {
  if (!ac || !out) return; const t = ac.currentTime; let v = voices.get(id); if (!v) {
    if (loud < 0.01 || !on) return
    const a = ac.createOscillator(), b = ac.createOscillator(), ga = ac.createGain(), gb = ac.createGain(); a.type = b.type = 'sine'; ga.gain.value = gb.gain.value = 0; a.frequency.value = pitch; b.frequency.value = pitch * 6.27; a.connect(ga); b.connect(gb); ga.connect(out); gb.connect(out); a.start(); b.start(); v = { a, b, ga, gb, last: t, loud: 0 }; voices.set(id, v)
  }
  // High ones are heard more easily, so they are made softer. The overtone dies sooner than the tone: it is there when the stone is struck.
  const k = on ? 0.2 * loud * (196 / pitch) ** 0.42 : 0, struck = loud > v.loud + 0.3; v.a.frequency.setTargetAtTime(pitch, t, 0.018); v.b.frequency.setTargetAtTime(Math.min(9000, pitch * 6.27), t, 0.018); v.ga.gain.setTargetAtTime(k, t, struck ? 0.006 : 0.03); v.gb.gain.setTargetAtTime(k * (struck ? 0.16 : 0.035), t, struck ? 0.004 : 0.22); v.loud = loud
  if (loud > 0.01) v.last = t; else if (t - v.last > 1.2) { v.a.stop(); v.b.stop(); v.a.disconnect(); v.b.disconnect(); v.ga.disconnect(); v.gb.disconnect(); voices.delete(id) }
}
/** A soft knock of stone on stone. */
export const knock = (loud: number, pitch = 90) => {
  if (!ac || !out || !on) return; const t = ac.currentTime, a = ac.createOscillator(), q = ac.createGain(); a.type = 'sine'; a.frequency.setValueAtTime(pitch * 1.8, t); a.frequency.exponentialRampToValueAtTime(pitch, t + 0.05); q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(0.22 * loud, t + 0.004); q.gain.exponentialRampToValueAtTime(0.0008, t + 0.17); a.connect(q); q.connect(out); a.start(t); a.stop(t + 0.2)
}
/** A green stem that bends: a short dry creak. And a small breath that is driven out of somebody. */
export const creak = (loud: number) => { if (!ac || !out || !on) return; const t = ac.currentTime, a = ac.createOscillator(), f = ac.createBiquadFilter(), q = ac.createGain(); a.type = 'sawtooth'; a.frequency.setValueAtTime(38, t); a.frequency.linearRampToValueAtTime(96, t + 0.22); a.frequency.linearRampToValueAtTime(62, t + 0.34); f.type = 'bandpass'; f.frequency.setValueAtTime(620, t); f.frequency.linearRampToValueAtTime(980, t + 0.3); f.Q.value = 5; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(0.16 * loud, t + 0.05); q.gain.exponentialRampToValueAtTime(0.0008, t + 0.36); a.connect(f); f.connect(q); q.connect(out); a.start(t); a.stop(t + 0.4) }
export const oof = (loud: number) => { if (!ac || !out || !on) return; const t = ac.currentTime, a = ac.createOscillator(), f = ac.createBiquadFilter(), q = ac.createGain(); a.type = 'triangle'; a.frequency.setValueAtTime(430, t); a.frequency.exponentialRampToValueAtTime(210, t + 0.17); f.type = 'lowpass'; f.frequency.value = 900; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(0.2 * loud, t + 0.02); q.gain.exponentialRampToValueAtTime(0.0008, t + 0.21); a.connect(f); f.connect(q); q.connect(out); a.start(t); a.stop(t + 0.24) }
/** A drop on still water: a high tone that slides up a little and is gone, and then the large room gives it back. */
export const plink = (loud: number, pitch = 1240) => {
  if (!ac || !out || !on) return; const t = ac.currentTime; for (const [k, d, l] of [[1, 0, 1], [1.52, 0.05, 0.4]]) { const a = ac.createOscillator(), q = ac.createGain(), s = t + d; a.type = 'sine'; a.frequency.setValueAtTime(pitch * k * 0.82, s); a.frequency.exponentialRampToValueAtTime(pitch * k, s + 0.035); q.gain.setValueAtTime(0, s); q.gain.linearRampToValueAtTime(0.1 * loud * l, s + 0.003); q.gain.exponentialRampToValueAtTime(0.0006, s + 0.32); a.connect(q); q.connect(out); a.start(s); a.stop(s + 0.36) }
}
let fall: GainNode | null = null
/** The falling water, a soft roar: how near it is, 0 to 1. */
export const roar = (near: number) => {
  if (!ac || !out) return
  if (!fall) { if (near < 0.01) return; const r = rng(5), n = ac.sampleRate * 3, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v += (r() * 2 - 1 - v) * 0.12; d[i] = v * 1.6 * Math.min(1, i / 9000, (n - i) / 9000) + (r() - 0.5) * 0.05 } const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 620; fall = ac.createGain(); fall.gain.value = 0; s.connect(f); f.connect(fall); fall.connect(ac.destination); s.start() }
  fall.gain.setTargetAtTime(on ? 0.16 * near * near : 0, ac.currentTime, 0.5)
}
// ---------- what things say when they meet. Nothing here is a recording: hardness, weight and speed make the sound.
let hiss: AudioBuffer | null = null, busy = 0, busyAt = 0
/** Not more than a few at once, or it becomes a noise. */
const room = () => { if (!ac || !out || !on) return false; const t = ac.currentTime; if (t - busyAt > 0.12) { busy = 0; busyAt = t } return busy++ < 5 }
const puff = (hz: number, q: number, len: number, loud: number, o: { type?: BiquadFilterType; to?: number; at?: number; rise?: number } = {}) => { if (!ac || !out || loud < 0.002) return; loud *= 2; if (!hiss) { const r = rng(7), n = ac.sampleRate; hiss = ac.createBuffer(1, n, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1 } const t = ac.currentTime + (o.at ?? 0), b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = hiss; b.loop = true; f.type = o.type ?? 'bandpass'; f.frequency.setValueAtTime(hz, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + len); f.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + (o.rise ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0006, t + len); b.connect(f); f.connect(g); g.connect(out); b.start(t, (busy * 0.137) % 0.8); b.stop(t + len + 0.02) }
const tone = (hz: number, to: number, len: number, loud: number, o: { type?: OscillatorType; at?: number; rise?: number } = {}) => { if (!ac || !out || loud < 0.002) return; loud *= 2; const t = ac.currentTime + (o.at ?? 0), a = ac.createOscillator(), g = ac.createGain(); a.type = o.type ?? 'sine'; a.frequency.setValueAtTime(hz, t); a.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + (o.rise ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0006, t + len); a.connect(g); g.connect(out); a.start(t); a.stop(t + len + 0.02) }
/** Two bodies meet: `v` px/s, `kg` the weight of what was hit, `soft`: grass or a foot has a part in it. A heavy thing sounds deeper, a fast one brighter and louder. */
export const strike = (of: 'stone' | 'wood' | 'nut' | 'fur', v: number, kg: number, soft = false) => {
  if (!room()) return; const l = 0.62 * Math.min(1, v / 170) ** 1.2, deep = Math.max(0.3, kg) ** (-1 / 3)
  if (soft || of === 'fur') { /* a phone's small loudspeaker has no voice below some 250 Hz: the thud has a higher part, too */ tone(230 * deep + 70, 58, 0.13, 0.2 * l); tone(620 * deep + 190, 210, 0.07, (of === 'stone' ? 0.16 : 0.09) * l, { type: 'triangle' }); puff(500 + 700 * l, 0.8, 0.07, 0.16 * l) }
  if (of === 'stone' && !soft) { tone(2300 * deep, 2150 * deep, 0.07, 0.09 * l); tone(3700 * deep, 3500 * deep, 0.045, 0.06 * l); puff(2400, 1.4, 0.03, 0.14 * l) } else if (of === 'wood') { tone(620 * deep + 90, 560 * deep + 80, 0.16, 0.17 * l, { type: 'triangle' }); tone(1500 * deep + 160, 1400 * deep + 150, 0.07, 0.06 * l) } else if (of === 'nut') { tone(1500, 1250, 0.045, 0.1 * Math.max(0.3, l), { type: 'triangle' }); puff(3000, 2, 0.02, 0.05 * l) }
}
/** Into the water: the hole that a thing leaves shuts with a note, the larger the deeper. */
export const plop = (v: number, kg: number) => { if (!room()) return; const l = Math.min(1, v / 160), hz = 620 * Math.max(0.05, kg) ** (-0.22); puff(900 + 700 * l, 0.7, 0.2 + 0.1 * l, 0.12 * l + 0.03, { to: 420, rise: 0.012 }); tone(hz * 0.7, hz * 1.5, 0.12, 0.1 + 0.1 * l, { at: 0.03 }) }
/** One step. */
export const footfall = (on: string, v: number) => { if (!room()) return; const l = 0.35 + Math.min(1, v / 150) * 0.65; if (on === 'ankle' || on === 'knee') puff(700, 0.8, 0.17, 0.09 * l, { to: 1500, rise: 0.03 }); else if (on === 'gravel') { puff(2600, 1.2, 0.05, 0.06 * l); puff(1900, 2, 0.04, 0.05 * l, { at: 0.028 }) } else if (on === 'wet') { tone(320, 190, 0.05, 0.05 * l); puff(1500, 1, 0.04, 0.04 * l) } else if (on === 'rock') { tone(240, 130, 0.07, 0.05 * l); puff(1200, 1.1, 0.06, 0.05 * l) } else if (on === 'sand') puff(1500, 0.7, 0.11, 0.045 * l, { rise: 0.03 }); else if (on === 'path') { tone(300, 150, 0.05, 0.05 * l); puff(900, 0.8, 0.05, 0.06 * l) } else puff(on === 'tall' ? 3200 : 1700, 0.7, on === 'tall' ? 0.12 : 0.07, 0.07 * l, { rise: 0.012 }) }
/** Stalks and blades that are brushed or let go; heels that slide. */
/** Somebody of stone sleeps: a low, slow rumble, and a small clack at the end of it. */
export const snore = (l: number) => { if (!room()) return; tone(62, 74, 0.9, 0.05 * l, { type: 'triangle', rise: 0.4 }); puff(240, 1.4, 0.95, 0.07 * l, { to: 420, rise: 0.5 }); puff(1500, 1.2, 0.05, 0.02 * l, { at: 1.05 }); tone(210, 160, 0.06, 0.03 * l, { at: 1.05 }) }
export const rustle = (v: number) => { if (room()) puff(3600, 0.8, 0.16, 0.05 * Math.min(1, v / 90), { to: 2300, rise: 0.03 }) }
export const whip = (v: number) => { if (room()) puff(900, 1.6, 0.16, 0.11 * Math.min(1, v / 90), { to: 3200, rise: 0.05 }) }
export const slide = (on: string, v: number) => { if (room()) puff(on === 'wet' ? 2400 : on === 'gravel' ? 2000 : 1300, 0.9, 0.28, 0.09 * Math.min(1, v / 150), { to: 700, rise: 0.02 }) }
/** A light hoop that is struck: it rings on. And while it rolls one hears it hum, higher the faster it goes. */
export const hoop = (v: number) => { if (!room()) return; const l = Math.min(1, v / 100); for (const [f, k, n] of [[660, 0.05, 0.9], [1052, 0.035, 0.7], [1790, 0.02, 0.4]]) tone(f, f * 0.995, n, k * l, { rise: 0.004 }) }
export const rolls1 = (v: number) => { if (room()) tone(150 + v * 1.1, 158 + v * 1.15, 0.2, 0.012 + 0.014 * Math.min(1, v / 100), { type: 'triangle', rise: 0.07 }) }
/** Wheelie has no words. Two short notes: up, it is glad; down, it has had enough. */
export const chime = (up: boolean) => { if (!room()) return; tone(up ? 880 : 740, up ? 990 : 560, 0.11, 0.035, { rise: 0.02 }); tone(up ? 1320 : 494, up ? 1480 : 392, 0.16, 0.035, { rise: 0.02, at: 0.15 }) }
/** Fernip says no words here: a squeak, a chirp, a growl through a full mouth, a breath. */
export const fernipSays = (k: string) => { if (!room()) return
  if (k === 'squeak') { tone(980, 1750, 0.07, 0.07, { type: 'triangle' }); tone(1700, 1050, 0.11, 0.06, { type: 'triangle', at: 0.07 }) } else if (k === 'chirp') { tone(1350, 1980, 0.06, 0.05, { type: 'triangle' }); tone(1500, 2150, 0.06, 0.05, { type: 'triangle', at: 0.1 }) } else if (k === 'snap') tone(1250, 1050, 0.05, 0.06, { type: 'triangle' }); else if (k === 'growl') for (let i = 0; i < 6; i++) tone(190 + 12 * (i & 1), 170, 0.075, 0.045, { type: 'triangle', at: i * 0.07 }); else if (k === 'scold') for (let i = 0; i < 4; i++) tone(1500 - 90 * i, 1150, 0.05, 0.055, { type: 'triangle', at: i * 0.085 }); else if (k === 'sighs') { puff(900, 0.9, 0.5, 0.03, { to: 420, rise: 0.12 }); tone(620, 430, 0.4, 0.02, { type: 'triangle', rise: 0.1, at: 0.06 }) } else if (k === 'pant' || k === 'flop') for (let i = 0; i < 3; i++) puff(1300, 1.2, 0.12, 0.035, { at: i * 0.24, rise: 0.05 }) }
/** A gust: air that comes, swells and goes by. */
export const gust = (v: number) => { if (!room()) return; const l = Math.min(1, v / 110); puff(420, 0.7, 1.1, 0.1 * l + 0.02, { to: 1500, rise: 0.4 }); puff(1700, 0.9, 0.8, 0.035 * l, { to: 2900, rise: 0.35, at: 0.12 }) }
/** Four small soft feet, one after the other. And felt that flaps in the wind. */
export const patter = (v: number) => { if (!room()) return; const l = 0.4 + 0.6 * Math.min(1, v / 170); tone(410, 240, 0.04, 0.035 * l, { type: 'triangle' }); puff(1900, 1, 0.03, 0.02 * l) }
export const flap = (k: number) => { if (room()) puff(520 + 300 * k, 0.9, 0.07, 0.05 * k, { to: 300, rise: 0.012 }) }
/** A sneeze under a hat: a breath up, and down in one go. */
/** Somebody small in a hollow, half asleep: two low soft notes, and once more from far inside. */
export const hoo = () => { if (!room()) return; for (const [at, f, l] of [[0.75, 392, 0.03], [1.12, 330, 0.034], [1.75, 392, 0.01], [2.1, 330, 0.011]]) tone(f, f * 0.94, 0.26, l, { rise: 0.06, at }) }
export const sneeze = () => { if (!room()) return; tone(700, 1250, 0.22, 0.03, { type: 'triangle', rise: 0.15 }); puff(2600, 0.7, 0.16, 0.12, { to: 900, at: 0.3, rise: 0.01 }); tone(1500, 620, 0.13, 0.07, { type: 'triangle', at: 0.3 }) }
let rolls: GainNode | null = null, low: BiquadFilterNode | null = null
/** What rolls murmurs all the time: `k` how much of it, 0 to 1. */
export const murmur = (k: number) => { if (!ac || !out) return; if (!rolls) { if (k < 0.02) return; puff(400, 1, 0.01, 0.003); if (!hiss) return; const b = ac.createBufferSource(); low = ac.createBiquadFilter(); rolls = ac.createGain(); b.buffer = hiss; b.loop = true; low.type = 'lowpass'; rolls.gain.value = 0; b.connect(low); low.connect(rolls); rolls.connect(out); b.start() } low!.frequency.setTargetAtTime(220 + 420 * k, ac.currentTime, 0.05); rolls.gain.setTargetAtTime(on ? 0.3 * k : 0, ac.currentTime, 0.06) }
/** Sound on or off, for a page that has its own button for it. */
export const audible = (v?: boolean) => { if (v !== undefined) { on = v; if (v) wake(); if (ac && out) { out.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.02); last?.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, 0.02) } if (!v) { rolls?.gain.setTargetAtTime(0, ac!.currentTime, 0.03); fall?.gain.setTargetAtTime(0, ac!.currentTime, 0.03) } } return on }

const face = () => { if (button) label(button, on ? 'sound-on' : 'sound-off', 'Sound', on) }
export const show = (v: boolean) => {
  if (!button) {
    if (!v) return
    button = item('sound', 'Sound'); button.addEventListener('click', () => { audible(!on); keep({ sound: on }); face() }); face()
  }
  button.hidden = !v
}
