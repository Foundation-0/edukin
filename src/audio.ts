let ctx: AudioContext | undefined
const notes = {
  tap: [520, 660],
  learn: [440, 660, 880, 1320],
  catch: [392, 494, 587, 784, 988],
  hit: [256, 128, 96],
  miss: [350, 272],
  battle: [392, 523, 659],
  heal: [392, 587, 784, 1175],
  run: [640, 452, 320],
  off: [220],
}
export function chime(sound: keyof typeof notes = 'tap') {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    for (const [i, note] of notes[sound].entries()) {
      const o = ctx.createOscillator(),
        v = ctx.createGain()
      o.type = sound === 'hit' ? 'triangle' : 'sine'
      o.frequency.value = note
      const start = ctx.currentTime + i * (sound === 'hit' ? 0.042 : 0.083)
      v.gain.setValueAtTime(0.0001, start)
      v.gain.exponentialRampToValueAtTime(0.105, start + 0.012)
      v.gain.exponentialRampToValueAtTime(0.0001, start + 0.23)
      o.connect(v)
      v.connect(ctx.destination)
      o.start(start)
      o.stop(start + 0.24)
    }
  } catch {
    /* Play continues if the device has no audio output. */
  }
}
