// Hear the music without playing the game, and measure it (docs/music.md).
//
//   npm run dev                                  (in another terminal: the takes are rendered by the game's own code)
//   npm run music:preview -- <folder> [take...]  (no take named: all of them)
//
// Each take is a mood, or a walk through several, rendered offline in headless Chromium by src/music/engine.ts and
// written as a WAV file exactly as loud as the game plays it. That is quiet on purpose, so turn the volume up to
// listen. For each take the peak, the average level and the quietest and loudest half second are printed: after
// changing an instrument or a level, the numbers say whether anything now clips, drops out or drowns the chimes
// (a chime peaks near -19 dB).
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const [folder, ...only] = process.argv.slice(2)
if (!folder) {
  console.error('usage: npm run music:preview -- <folder> [take...]')
  process.exit(1)
}
mkdirSync(folder, { recursive: true })

const browser = await chromium.launch()
try {
  const page = await (await browser.newContext()).newPage()
  await page.goto(base)
  const takes = await page.evaluate(async (only) => {
    const engine = await import('/src/music/engine.ts')
    const { moodOf, singer } = await import('/src/music/mood.ts')
    const { LORE } = await import('/src/curiosity/lore.ts')
    const RATE = 44100
    const who = (id, known) => singer(id, LORE[id].sound, known)
    // A spring morning in one valley. Every take changes only what it names.
    const spring = {
      day: 134,
      hour: 10,
      sunrise: 4.7,
      sunset: 19.3,
      season: 'spring',
      cover: 0.25,
      rain: 0,
      fog: false,
      thunder: false,
      wind: 4,
      moon: 0,
      setting: 'open',
      seed: 902022322,
    }
    const still = { moving: 0, tension: 0, hush: 0, urgency: 0, rise: 0 }
    const walking = { ...still, moving: 0.9 }
    const mood = (scene, doing, voices = []) =>
      moodOf({ ...spring, ...scene }, { ...still, ...doing }, voices)
    const held =
      (m, gust = 0.5) =>
      () => ({ mood: m, gust })
    const pip = who('pip')
    const all = {
      'morning-walk': [16, held(mood({}, walking, [pip]))],
      'alone-and-still': [12, held(mood({ hour: 9 }, still), 0.3)],
      'windy-ridge': [
        12,
        (bar) => ({
          mood: mood({ setting: 'high', wind: 9, hour: 15 }, walking, [who('volt')]),
          gust: 0.5 + 0.5 * Math.sin(bar * 1.3),
        }),
      ],
      'rain-in-the-wood': [
        16,
        held(mood({ setting: 'wood', rain: 3, cover: 0.95, hour: 14 }, { moving: 0.6 }, [who('dew'), pip])),
      ],
      'clear-night': [
        12,
        held(mood({ hour: 23.5, cover: 0.05, setting: 'high', wind: 1.5 }, still, [who('luna')]), 0.2),
      ],
      cave: [12, held(mood({ setting: 'cave', hour: 13, wind: 0.5 }, { moving: 0.5 }, [who('stone')]), 0.1)],
      'by-the-river': [12, held(mood({ setting: 'water', hour: 11 }, walking, [who('dew')]))],
      battle: [12, held(mood({}, { moving: 0.3, urgency: 1 }, [who('ember'), pip]))],
      'airship-climbing': [
        16,
        (bar) => ({
          mood: mood(
            { setting: 'sky', height: Math.min(1, 0.2 + bar * 0.06), wind: 7 },
            { moving: 0.8, rise: 0.8 },
            [pip, who('volt')],
          ),
          gust: 0.6,
        }),
      ],
      'winter-dusk': [
        12,
        held(
          mood(
            { season: 'winter', day: 320, hour: 16.6, sunrise: 8, sunset: 16.2, cover: 0.6 },
            { moving: 0.4 },
            [who('stone')],
          ),
        ),
      ],
      // One walk with everything changing under it: before dawn alone and still, walking, a shy kin close by and
      // singing the two notes it trusts you with, it joins, a wonder left open, the wonder answered, rain, dusk,
      // and a clear night.
      'a-walk': [
        58,
        (bar) => {
          if (bar < 4) return { mood: mood({ hour: 4.4 }, still), gust: 0.2 }
          if (bar < 10) return { mood: mood({ hour: 5.2 }, walking), gust: 0.4 + 0.4 * Math.sin(bar) }
          if (bar < 16)
            return {
              mood: mood({ hour: 6 }, { hush: 0.5 }, [who('pip', bar < 13 ? 1 : 2)]),
              gust: 0.3,
              play: bar === 13 ? [{ id: 'call', step: 0, who: who('pip', 2) }] : [],
            }
          if (bar < 26)
            return {
              mood: mood({ hour: 8 }, walking, [pip]),
              gust: 0.6,
              cue: bar === 16 ? { home: true, say: true } : undefined,
              play: bar === 16 ? [{ id: 'friend', step: 0, who: pip }] : [],
            }
          if (bar < 32)
            return {
              mood: mood({ hour: 10 }, { moving: 0.3, tension: 0.85 }, [pip]),
              gust: 0.4,
              play: bar === 26 ? [{ id: 'question', step: 0 }] : [],
            }
          if (bar < 38)
            return {
              mood: mood({ hour: 10.5 }, walking, [pip]),
              gust: 0.5,
              cue: bar === 32 ? { home: true } : undefined,
              play: bar === 32 ? [{ id: 'answer', step: 0 }] : [],
            }
          if (bar < 46)
            return { mood: mood({ hour: 15, rain: 3.5, cover: 0.95 }, { moving: 0.6 }, [pip]), gust: 0.7 }
          if (bar < 52) return { mood: mood({ hour: 19.6, cover: 0.3 }, { moving: 0.4 }, [pip]), gust: 0.3 }
          return { mood: mood({ hour: 23, cover: 0.05, wind: 1.5 }, still, [pip]), gust: 0.15 }
        },
      ],
    }
    const unknown = only.filter((name) => !all[name])
    if (unknown.length)
      return { error: `no take called ${unknown.join(', ')}. There are: ${Object.keys(all).join(', ')}` }
    const db = (x) => (x > 0 ? Math.round(200 * Math.log10(x)) / 10 : -Infinity)
    const out = {}
    for (const [name, [bars, told]] of Object.entries(all)) {
      if (only.length && !only.includes(name)) continue
      const seconds = engine.secondsOf(told, bars)
      const offline = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
      const score = engine.renderInto(offline, told, bars, spring.seed)
      const sound = await offline.startRendering()
      const left = sound.getChannelData(0),
        right = sound.getChannelData(1),
        n = left.length
      let peak = 0,
        sum = 0
      const halves = []
      for (let i = 0, part = 0; i < n; i++) {
        const power = (left[i] * left[i] + right[i] * right[i]) / 2
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
        sum += power
        part += power
        if ((i + 1) % (RATE / 2) === 0) {
          halves.push(Math.sqrt(part / (RATE / 2)))
          part = 0
        }
      }
      // The last notes ring on after the last bar. Silence there is not a gap in the music.
      const body = halves.slice(0, Math.max(1, Math.floor((seconds - 3) * 2)))
      const bytes = new Uint8Array(44 + n * 4),
        view = new DataView(bytes.buffer)
      const text = (at, s) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)))
      text(0, 'RIFF')
      view.setUint32(4, 36 + n * 4, true)
      text(8, 'WAVEfmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 2, true)
      view.setUint32(24, RATE, true)
      view.setUint32(28, RATE * 4, true)
      view.setUint16(32, 4, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, n * 4, true)
      for (let i = 0; i < n; i++) {
        view.setInt16(44 + i * 4, Math.max(-1, Math.min(1, left[i])) * 32767, true)
        view.setInt16(46 + i * 4, Math.max(-1, Math.min(1, right[i])) * 32767, true)
      }
      let wav = ''
      for (let i = 0; i < bytes.length; i += 0x8000)
        wav += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
      out[name] = {
        seconds: Math.round(seconds),
        peak: db(peak),
        average: db(Math.sqrt(sum / n)),
        quietest: db(Math.min(...body)),
        loudest: db(Math.max(...body)),
        keys: [...new Set(score.written.map((w) => `${w.key.tonic} ${w.key.mode}`))].join(', '),
        wav: btoa(wav),
      }
    }
    return { out }
  }, only)
  if (takes.error) throw new Error(takes.error)
  for (const [name, t] of Object.entries(takes.out)) {
    writeFileSync(`${folder}/${name}.wav`, Buffer.from(t.wav, 'base64'))
    console.log(
      `${name.padEnd(18)} ${String(t.seconds).padStart(4)} s   peak ${t.peak} dB   average ${t.average} dB   ` +
        `half seconds from ${t.quietest} to ${t.loudest} dB   key ${t.keys}`,
    )
  }
} finally {
  await browser.close()
}
