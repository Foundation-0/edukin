/** Water, the frog with a belly to look into: what its belly shows is true. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calmSense, kinPixels, newKin, stepKin, type Intent, type Kin, type KinSense, type Stage } from '../src/kin'
import { FULL_MM, breathCloud, levelOf, readBelly } from '../src/kin/families/dew'

const STAGES: Stage[] = ['small', 'young', 'grown']
const H = Math.PI / 2
const DT = 1 / 60
const rgb = (hex: string) => (0xff000000 | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0
const WATER = new Set(['#17418c', '#1c55a8', '#226cc4', '#2b86dc', '#43a3ec', '#7fd8f6', '#a8e2fa', '#f4ffff'].map(rgb))
const LINE = rgb('#f4ffff')
const FISH = new Set(['#f07a24', '#ffb648', '#c8501c'].map(rgb))
const DEW = rgb('#1f7f9c')

const at = (stage: Stage, facing: number, sense: KinSense, own?: unknown, seed = 3) => newKin('dew', stage, seed, own, { facing }, sense)
function run(k: Kin, secs: number, sense: KinSense, want: Partial<Intent> = {}, seen?: (t: number) => void) {
  for (let i = 0; i < Math.round(secs * 60); i++) {
    stepKin(k, DT, { x: k.x + (want.vx ?? 0) * DT, y: k.y + (want.vy ?? 0) * DT, vx: 0, vy: 0, ...want }, sense)
    seen?.((i + 1) * DT)
  }
}
/** How many pixels of a picture have one of these colours, how high up they begin, and how the line of the water runs. */
function look(k: Kin) {
  const p = kinPixels(k)
  // The slope is taken at the middle of the belly: toward its sides the line bends round it, and an arm may hide one.
  const mid = p.ox + k.frames.chest.o[0]
  const near = k.stage === 'grown' ? 7 : 6
  let water = 0
  let fish = 0
  let dew = 0
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  let n = 0
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const c = p.px[y * p.w + x] >>> 0
      if (FISH.has(c)) fish++
      if (c === DEW) dew++
      if (!WATER.has(c)) continue
      water++
      if (c !== LINE || Math.abs(x + 0.5 - mid) > near) continue
      n++
      sx += x
      sy += y
      sxx += x * x
      sxy += x * y
    }
  return { water, fish, dew, n, line: n ? p.oy - sy / n : NaN, slope: n ? -(sxy - (sx * sy) / n) / Math.max(1e-6, sxx - (sx * sx) / n) : NaN }
}
const rained = (mm: number) => calmSense({ rainWeek: mm })

test('dew: the water stands as high as the rain of seven days', () => {
  for (const stage of STAGES) {
    const level = (mm: number) => {
      const s = rained(mm)
      const k = at(stage, H, s)
      run(k, 1, s, { facing: H })
      return readBelly(k).level
    }
    const low = level(0)
    const step = level(6) - low
    assert.ok(step > 0.5)
    for (let mm = 6; mm <= FULL_MM; mm += 6) assert.ok(Math.abs(level(mm) - low - (step * mm) / 6) < 1e-6, `${stage}: ${mm} mm is not in proportion`)
    assert.equal(level(80), level(FULL_MM), 'it does not run over')
    assert.equal(level(18), levelOf(stage, 0.5))
  }
})

test('dew: the picture shows it, from every side', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const facing = (h * Math.PI) / 4
      const seen = [2, 12, 24, 36].map((mm) => {
        const s = rained(mm)
        const k = at(stage, facing, s)
        run(k, 0.5, s, { facing, still: true })
        return look(k)
      })
      // From behind, its thighs hide the lowest of the water: there a dry week shows as an empty belly.
      for (let i = 1; i < 4; i++) assert.ok(h < 5 ? seen[i].water > seen[i - 1].water : seen[i].water >= seen[i - 1].water, `${stage} at heading ${h}: ${seen.map((a) => a.water)} pixels of water`)
      const more = seen[3].water - seen[0].water
      assert.ok(more > { small: 8, young: 25, grown: 60 }[stage], `${stage} at heading ${h}: a wet week is hardly told from a dry one, ${more} pixels`)
    }
  // From before, the line rises as the level does.
  const y = [6, 12, 18, 24].map((mm) => {
    const s = rained(mm)
    const k = at('grown', H, s)
    run(k, 0.5, s, { facing: H, still: true })
    return { line: look(k).line, level: readBelly(k).level }
  })
  for (let i = 1; i < 4; i++) {
    const up = y[i].line - y[i - 1].line
    assert.ok(up > 0.8 && up < 5, `6 mm more lift the line by ${up.toFixed(1)} px`)
  }
})

test('dew: there is always enough for the fish', () => {
  for (const stage of STAGES)
    for (const facing of [0.7, H, 2.4]) {
      const s = rained(0)
      const k = at(stage, facing, s)
      let seen = 0
      run(k, 12, s, { facing }, (t) => {
        if (Math.round(t * 60) % 20 === 0 && look(k).fish > 0) seen++
      })
      assert.ok(seen > 36 * 0.6, `${stage} at ${facing.toFixed(1)}: the fish is seen in ${seen} of 36 pictures of the driest week`)
    }
})

test('dew: it drinks through its skin in the river, and dries slowly', () => {
  const dry = rained(6)
  const river = calmSense({ rainWeek: 6, water: { depth: 0.12 } })
  const level = (k: Kin) => readBelly(k).level
  const a = at('young', H, dry)
  const low = level(a)
  run(a, 6, river, { facing: H })
  assert.ok(level(a) > low + 2, 'sitting in the river fills it')
  run(a, 30, river, { facing: H })
  assert.ok(level(a) <= levelOf('young', 1) + 1e-9, 'it is full and no more')
  const full = level(a)
  run(a, 60, dry, { facing: H })
  assert.ok(level(a) < full && level(a) > low + 3, 'in a minute it has lost a little only')
})

test('dew: rain counts once, as the millimetres that fell', () => {
  // Three minutes of heavy rain: the week has 0.6 mm more, and the belly shows that and no more.
  const k = at('grown', H, rained(6))
  const a = readBelly(k).level
  run(k, 180, calmSense({ rainWeek: 6, rain: 12 }), { facing: H })
  assert.equal(readBelly(k).level, a, 'rain that is not in the week yet is not in the belly')
  run(k, 6, calmSense({ rainWeek: 6.6, rain: 12 }), { facing: H })
  assert.ok(Math.abs(readBelly(k).level - levelOf('grown', 6.6 / FULL_MM)) < 0.05)
})

test('dew: glad, it squirts a fountain, and only the right Sun puts a bow in it', () => {
  const BOW = new Set(['#a77bff', '#5aa2ff', '#4fe0c0', '#c8f25a', '#ffd84a', '#ff9a4a', '#ff6a6e'].map(rgb))
  const seen = (bearing: number, height: number, lit = 1, still = false) => {
    const s = calmSense({ sun: { ...calmSense().sun, bearing, height, lit, beam: 700 } })
    const k = at('grown', 1.2, s)
    let bow = 0
    let top = 0
    run(k, 2.3, s, { facing: 1.2, act: 'glad', still }, (t) => {
      if (t < 1.5 || Math.round(t * 60) % 6) return
      const p = kinPixels(k)
      let n = 0
      for (let i = 0; i < p.px.length; i++) {
        if (!p.px[i]) continue
        top = Math.max(top, p.oy - Math.floor(i / p.w))
        if (BOW.has(p.px[i] >>> 0)) n++
      }
      bow = Math.max(bow, n)
    })
    return { bow, top }
  }
  const morning = seen(136, 40)
  assert.ok(morning.bow > 60, `${morning.bow} pixels of colour with the Sun behind the one who looks`)
  assert.ok(morning.top > 58, 'the water goes up over its head')
  assert.ok(seen(224, 40).bow > 60, 'and so it is in the afternoon')
  // The angle between Sun, drop and eye is then far from 42 degrees.
  assert.equal(seen(180, 60).bow, 0, 'none at a high noon')
  assert.equal(seen(95, 12).bow, 0, 'none early')
  assert.equal(seen(300, 30).bow, 0, 'none against the light')
  assert.equal(seen(136, 40, 0).bow, 0, 'none in the shade')
  assert.equal(seen(136, 40, 1, true).bow, 0, 'no fountain when less motion is wished for')
})

test('dew: it sings in the rain, and only then', () => {
  const most = (rain: number, still = false) => {
    const s = calmSense({ rain })
    const k = at('grown', H, s)
    let bag = 0
    run(k, 6, s, { facing: H, still }, () => (bag = Math.max(bag, (k.o as { sac: number }).sac)))
    return bag
  }
  assert.equal(most(0), 0)
  assert.ok(most(2) > 0.8 && most(2, true) > 0.3)
})

test('dew: the frog leans, the water does not', () => {
  for (const stage of ['young', 'grown'] as Stage[])
    for (const slope of [-0.28, 0.28]) {
      // It faces us on a bank that falls to one side.
      const s = calmSense({ rainWeek: 20, ground: { ...calmSense().ground, slope: { x: slope, y: 0 } } })
      const k = at(stage, H, s)
      run(k, 1.5, s, { facing: H, still: true })
      const p = k.p as { tilt: { x: number } }
      assert.ok(Math.abs(p.tilt.x) > 0.2, 'it leans with the ground')
      const { slope: drawn, n } = look(k)
      assert.ok(n > 5)
      assert.ok(Math.abs(drawn) < 0.07, `${stage}: the line of the water is drawn at a slope of ${drawn.toFixed(2)}`)
    }
  const s = rained(20)
  const k = at('grown', H, s)
  run(k, 1.2, s, { facing: H, act: 'ask', still: true })
  assert.ok(Math.abs((k.p as { tilt: { x: number } }).tilt.x) > 0.15 && Math.abs(look(k).slope) < 0.05)
})

test('dew: it stops, and its water comes to rest a moment later', () => {
  for (const stage of STAGES) {
    const s = rained(20)
    const k = at(stage, 0, s)
    let most = 0
    run(k, 2.2, s, { vx: 100 }, () => (most = Math.max(most, Math.abs(readBelly(k).east))))
    assert.ok(most > 0.12, `${stage}: it hardly moves as the frog hops, ${most.toFixed(2)}`)
    let late = 0
    // Not so long that a hiccup comes between.
    run(k, 6, s, {}, (t) => {
      if (Math.abs(readBelly(k).east) > 0.03) late = t
    })
    assert.ok(late > 0.4 && late < 5, `${stage}: quiet after ${late.toFixed(2)} s`)
  }
})

test('dew: the big bowl swings slower than the small one', () => {
  const period = (stage: Stage) => {
    const s = rained(20)
    const k = at(stage, H, s)
    run(k, 0.5, s, { facing: H })
    const w = (k.o as { water: { x: { x: number; v: number } } }).water.x
    w.x = 0.3
    w.v = 0
    const zero: number[] = []
    let was = w.x
    run(k, 3, s, { facing: H }, (t) => {
      if (was * w.x < 0) zero.push(t)
      was = w.x
    })
    assert.ok(zero.length >= 3)
    return zero[2] - zero[0]
  }
  const [a, b, c] = STAGES.map(period)
  assert.ok(a * 1.1 < b && b * 1.1 < c, `one swing: ${[a, b, c].map((v) => v.toFixed(2))} s`)
})

test('dew: with less motion it is flat, true and quiet at once', () => {
  const s = calmSense({ rainWeek: 30, airC: 8, dewPointC: 7.8, dew: 0.8 })
  const k = at('grown', H, rained(2))
  const w = (k.o as { water: { x: { x: number } } }).water
  w.x.x = 0.3
  run(k, DT, s, { facing: H, still: true })
  const r = readBelly(k)
  assert.equal(r.level, levelOf('grown', 30 / FULL_MM))
  assert.equal(r.east, 0)
  assert.equal(r.south, 0)
  assert.equal(r.dew, 0.8)
  assert.ok(r.cloud > 0)
})

test('dew: its breath makes a cloud only where damp breath would', () => {
  // Damper or colder air: never less of a cloud.
  for (let t = -10; t <= 30; t += 2)
    for (let d = -14; d < t; d += 2) {
      assert.ok(breathCloud(t, d + 1 > t ? t : d + 1) >= breathCloud(t, d) - 1e-9, `air ${t}, dew point ${d}`)
      assert.ok(breathCloud(t, d) >= 0 && breathCloud(t, d) <= 1)
    }
  assert.equal(breathCloud(22, 9), 0, 'none on a mild dry noon')
  assert.equal(breathCloud(34, 22), 0, 'none on a hot day')
  assert.equal(breathCloud(12, 11), 0, 'none on a mild damp day')
  assert.ok(breathCloud(6, 5) > 0.2 && breathCloud(-4, -8) > 0.3, 'one on a cold morning')
  const cold = calmSense({ airC: 6, dewPointC: 5.5 })
  const k = at('grown', H, cold)
  run(k, 14, cold, { facing: H })
  assert.ok(readBelly(k).cloud > 0.4)
  run(k, 4, calmSense(), { facing: H })
  assert.ok(readBelly(k).cloud < 0.05, 'in warm dry air it is gone')
})

test('dew: beads stand on its skin when there is dew, and only then', () => {
  for (const stage of STAGES) {
    const beads = (dew: number) => {
      const s = calmSense({ dew })
      const k = at(stage, 0.8, s)
      run(k, 0.2, s, { facing: 0.8, still: true })
      return look(k).dew
    }
    assert.equal(beads(0), 0)
    assert.ok(beads(1) >= 4 && beads(1) >= beads(0.4), `${stage}: ${beads(1)} pixels`)
  }
})

test('dew: it hops on land, walks when slow, and swims where it is deep', () => {
  for (const stage of STAGES) {
    const gait = (v: number, depth: number) => {
      const s = calmSense({ water: { depth } })
      const k = at(stage, 0, s)
      const all = new Set<string>()
      run(k, 1.5, s, { vx: v }, (t) => t > 0.5 && all.add((k.p as { gait: string }).gait))
      return [...all].join()
    }
    assert.equal(gait(25, 0), 'walk')
    assert.equal(gait(90, 0), 'hop')
    assert.equal(gait(60, 0.9), 'swim')
    assert.equal(gait(0, 0.9), 'swim')
  }
})

test('dew: its hiccup comes by itself, twice, and the fish has to hold on', () => {
  const s = calmSense()
  const k = at('grown', H, s)
  let hops = 0
  let was = false
  let up = -99
  const o = k.o as { fu: { x: number } }
  run(k, 30, s, { facing: H }, () => {
    if (k.air && !was) hops++
    was = k.air
    up = Math.max(up, o.fu.x)
  })
  assert.ok(hops >= 2 && hops <= 4, `${hops} hiccups in half a minute`)
  assert.ok(up > readBelly(k).level - 13.8, 'the fish is thrown out of the water')
  const quiet = at('grown', H, s)
  run(quiet, 30, s, { facing: H, still: true }, () => assert.ok(!quiet.air, 'none when less motion is wished for'))
})
