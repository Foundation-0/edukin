// An eight-bar round. Repaired islands add a plucked bass, a bell and an
// answering voice. Scheduling a little ahead keeps the pulse off the frame clock.
export function score() {
  let audio: AudioContext | undefined
  let output: GainNode | undefined
  let tick = 0,
    time = 0,
    timer = 0,
    layers: number[] = [],
    battle = false
  const roots = [50, 45, 47, 43, 50, 54, 55, 45]
  const melody = [
    74, 0, 78, 81, 0, 78, 76, 0, 73, 0, 76, 0, 71, 0, 69, 0, 71, 74, 78, 0, 81, 0, 83, 0, 79, 0, 78, 0, 74, 0,
    0, 0, 66, 69, 74, 0, 76, 78, 81, 0, 78, 0, 73, 0, 69, 0, 0, 0, 71, 0, 74, 79, 0, 78, 76, 0, 73, 0, 76, 0,
    69, 0, 0, 0,
  ]
  function note(midi: number, at: number, duration: number, volume: number, wave: boolean | OscillatorType = false) {
    if (!midi || !audio || !output) return
    const osc = audio.createOscillator(),
      env = audio.createGain()
    osc.type = wave === true ? 'triangle' : wave === false ? 'sine' : wave
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(volume, at + 0.025)
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    osc.connect(env).connect(output)
    osc.start(at)
    osc.stop(at + duration + 0.02)
  }
  function schedule() {
    if (!audio || audio.state !== 'running' || document.hidden) return
    time = Math.max(time, audio.currentTime + 0.02)
    while (time < audio.currentTime + 0.25) {
      const root = roots[Math.floor(tick / 8)]
      const step = tick % 8
      note(melody[tick], time, 1.15, 0.055, true)
      if (step === 0 || step === 4) note(root + (step === 4 ? 7 : 0), time, 1.6, 0.052)
      if (layers.includes(0) || battle) {
        if (tick % 2 === 0) note(root + 12 + [0, 7, 12, 7][step / 2], time, 0.45, 0.033, true)
      }
      if (layers.includes(1) && step === 3) note(root + 31, time, 1.35, 0.018)
      if (layers.includes(2) && tick % 2 === 1 && melody[tick - 1])
        note(melody[tick - 1] - 12, time, 1, 0.027)
      if (battle && step % 2 === 1) note(root - 12, time, 0.23, 0.06, true)
      if (layers.includes(3) && !step) note(root + 36, time, 2, 0.017)
      tick = (tick + 1) % melody.length
      time += battle ? 0.177 : 0.292
    }
  }
  function stop() {
    clearInterval(timer)
    timer = 0
    const ctx = audio
    if (!ctx) return
    output?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02)
    audio = undefined
    output = undefined
    window.setTimeout(() => void ctx.close().catch(() => {}), 150)
  }
  function play(enabled: boolean, progress: number[], isBattle: boolean) {
    layers = progress
    battle = isBattle
    if (!enabled || document.hidden) return stop()
    try {
      if (!audio) {
        audio = new AudioContext()
        output = audio.createGain()
        output.connect(audio.destination)
        time = audio.currentTime
        timer = window.setInterval(schedule, 85)
      }
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
      schedule()
    } catch {
      stop()
    }
  }
  /**
   * One-off sounds for the big moments, played over the tune. They need the score to be running, which is
   * so whenever sound is on. `i` picks the step for the climbing islands cue.
   */
  function cue(kind: 'horn' | 'swell' | 'fanfare' | 'cheer' | 'island' | 'lamp' | 'bump', i = 0) {
    if (!audio || audio.state !== 'running') return
    const now = audio.currentTime + 0.03
    if (kind === 'horn') {
      note(43, now, 0.9, 0.11, 'sawtooth')
      note(50, now + 0.02, 0.9, 0.08, 'sawtooth')
      note(43, now + 1.0, 0.6, 0.1, 'sawtooth')
    } else if (kind === 'swell') {
      ;[62, 66, 69, 74, 78, 81].forEach((m, k) => {
        note(m, now + k * 0.3, 2.2, 0.03 + k * 0.01, 'triangle')
        note(m - 12, now + k * 0.3, 2.2, 0.02 + k * 0.006)
      })
    } else if (kind === 'fanfare') {
      ;[[74, 0], [74, 0.16], [74, 0.32], [78, 0.5], [81, 0.8], [86, 1.15]].forEach(([m, d], k) => {
        note(m, now + d, k === 5 ? 1.6 : 0.3, 0.07, 'triangle')
        note(m - 12, now + d, k === 5 ? 1.6 : 0.3, 0.05, 'sawtooth')
      })
    } else if (kind === 'cheer') {
      ;[79, 83, 86, 91].forEach((m, k) => note(m, now + k * 0.09, 0.3, 0.045, 'triangle'))
    } else if (kind === 'island') {
      note([74, 78, 81, 86][i % 4], now, 1.4, 0.07, 'triangle')
      note([62, 66, 69, 74][i % 4], now, 1.4, 0.05)
    } else if (kind === 'lamp') {
      note(88, now, 0.8, 0.05)
      note(93, now + 0.1, 0.8, 0.035)
    } else {
      note(40, now, 0.22, 0.09, 'triangle')
    }
  }
  return { play, stop, cue }
}
