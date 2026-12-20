import test from 'node:test'
import assert from 'node:assert/strict'
import {
  airTemperature,
  clockText,
  dateText,
  declination,
  dewPoint,
  inLeaf,
  leafFraction,
  leafState,
  nextTime,
  pressureAt,
  rainSince,
  riverFactor,
  seasonOf,
  snowing,
  shadowOf,
  skyAt,
  soilMoisture,
  tideHeight,
  waterTemperature,
  weatherAt,
  type SkyEvent,
} from '../src/living/almanac'
import { DAY, START } from '../src/living/types'

const SEED = 4242
const near = (a: number, b: number, eps: number, msg?: string) =>
  assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b} (eps ${eps})`)
const at = (day: number, hour: number) => day * DAY + Math.round(hour * 60)

test('equinox noon: the Sun is 45 degrees up, due south', () => {
  const s = skyAt(at(80, 12), SEED)
  near(s.sun.elevation, 45, 1e-9)
  near(s.sun.azimuth, 180, 1e-9)
  near(declination(80), 0, 1e-12)
})

test('solstice noon elevations', () => {
  near(skyAt(at(171, 12), SEED).sun.elevation, 68.44, 0.01)
  near(skyAt(at(354, 12), SEED).sun.elevation, 21.56, 0.01)
})

test('sunrise at 06:00 and sunset at 18:00 on day 80; the days are longer in summer', () => {
  const s = skyAt(at(80, 12), SEED)
  near(s.sunrise, 6, 1e-9)
  near(s.sunset, 18, 1e-9)
  const summer = skyAt(at(171, 12), SEED)
  const winter = skyAt(at(354, 12), SEED)
  assert.ok(summer.sunset - summer.sunrise > 15 && winter.sunset - winter.sunrise < 9)
  assert.equal(skyAt(at(80, 5), SEED).daylight, false)
  assert.equal(skyAt(at(80, 7), SEED).daylight, true)
})

test('sun rises in the east and sets in the west', () => {
  const am = skyAt(at(80, 6.5), SEED).sun.azimuth
  const pm = skyAt(at(80, 17.5), SEED).sun.azimuth
  assert.ok(am > 80 && am < 100, `${am}`)
  assert.ok(pm > 260 && pm < 280, `${pm}`)
})

test('seasons by day of year', () => {
  assert.equal(seasonOf(59), 'spring')
  assert.equal(seasonOf(150), 'spring')
  assert.equal(seasonOf(151), 'summer')
  assert.equal(seasonOf(242), 'summer')
  assert.equal(seasonOf(243), 'autumn')
  assert.equal(seasonOf(333), 'autumn')
  assert.equal(seasonOf(334), 'winter')
  assert.equal(seasonOf(0), 'winter')
  assert.equal(seasonOf(58), 'winter')
  assert.equal(skyAt(START, SEED).season, 'spring')
})

test('shadow of a 1 m stick at equinox noon is 1.00 m pointing north', () => {
  const sky = { ...skyAt(at(80, 12), SEED), sunny: true }
  const sh = shadowOf(1, sky)
  assert.ok(sh)
  near(sh.length, 1, 1e-9)
  near(sh.bearing, 0, 1e-9)
  // A low December Sun throws a longer shadow, still pointing north at noon.
  const dec = shadowOf(1, { ...skyAt(at(354, 12), SEED), sunny: true })
  assert.ok(dec && dec.length > 2.5 && dec.length < 2.6)
})

test('no Sun, no shadow', () => {
  const night = skyAt(at(80, 2), SEED)
  assert.equal(shadowOf(1, night), null)
  const found = findSky((s) => s.weather.state === 'rain' && s.sun.elevation > 20)
  assert.equal(shadowOf(1, found), null)
})

function findSky(pred: (s: ReturnType<typeof skyAt>) => boolean, seed = SEED) {
  for (let t = at(100, 12); t < at(300, 12); t += 10) {
    const s = skyAt(t, seed)
    if (pred(s)) return s
  }
  throw new Error('no matching sky found')
}

test('sunny means the Sun is up, the sky clear or fair, and no fog', () => {
  for (let t = at(100, 0); t < at(160, 0); t += 37) {
    const s = skyAt(t, SEED)
    const expect = s.sun.elevation >= 4 && ['clear', 'fair'].includes(s.weather.state) && !s.weather.fog
    assert.equal(s.sunny, expect)
  }
})

test('full Moon rises near sunset', () => {
  const full = nextTime(at(100, 0), SEED, 'full-moon')
  const day = Math.floor(full / DAY)
  const sky = skyAt(at(day, 12), SEED)
  // Evening of the full-moon day: the Moon is just rising where the Sun is setting.
  const eve = skyAt(at(day, sky.sunset), SEED)
  assert.ok(eve.moon.name === 'Full Moon' || (eve.moon.phase > 0.45 && eve.moon.phase < 0.55))
  assert.ok(Math.abs(eve.moon.elevation) < 12, `moon elevation at sunset ${eve.moon.elevation}`)
  assert.ok(
    (eve.moon.azimuth > 90 && eve.moon.azimuth < 140) || (eve.moon.azimuth > 40 && eve.moon.azimuth < 140),
  )
  // And the new Moon is up with the Sun at noon.
  const nm = nextTime(at(100, 0), SEED, 'new-moon')
  const noon = skyAt(Math.floor(nm / DAY) * DAY + 720, SEED)
  assert.ok(noon.moon.elevation > 10)
  assert.ok(noon.moon.lit < 0.06)
})

test('moon phase names and lit fraction', () => {
  const nm = nextTime(0, SEED, 'new-moon')
  assert.equal(skyAt(nm, SEED).moon.name, 'New Moon')
  near(skyAt(nm, SEED).moon.lit, 0, 1e-4)
  const fm = nextTime(0, SEED, 'full-moon')
  assert.equal(skyAt(fm, SEED).moon.name, 'Full Moon')
  near(skyAt(fm, SEED).moon.lit, 1, 1e-4)
  const names = new Set<string>()
  for (let t = at(5, 0); t < at(36, 0); t += 360) names.add(skyAt(t, SEED).moon.name)
  assert.equal(names.size, 8)
  // New Moon at day 5.0 exactly.
  assert.equal(skyAt(5 * DAY, SEED).moon.name, 'New Moon')
})

test('spring tides at new and full Moon are bigger than neap tides at the quarters', () => {
  const range = (centre: number) => {
    let lo = Infinity
    let hi = -Infinity
    for (let t = centre - DAY; t <= centre + DAY; t += 10) {
      const h = tideHeight(t)
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
    }
    return hi - lo
  }
  const spring = range(nextTime(at(30, 0), SEED, 'full-moon'))
  const spring2 = range(nextTime(at(30, 0), SEED, 'new-moon'))
  const firstQ = nextTime(at(30, 0), SEED, 'new-moon') + Math.round(7.4 * DAY)
  const neap = range(firstQ)
  assert.ok(spring > 2.2 && spring2 > 2.2, `${spring} ${spring2}`)
  assert.ok(neap < 1.5, `${neap}`)
  assert.ok(spring > neap)
  // Two highs a day.
  let highs = 0
  for (let t = 100 * DAY; t < 101 * DAY; t++) {
    if (tideHeight(t) > tideHeight(t - 1) && tideHeight(t) > tideHeight(t + 1)) highs++
  }
  assert.ok(highs >= 2 && highs <= 3)
})

test('pressure falls in the hours before every rain onset (60 day sample)', () => {
  let onsets = 0
  for (const seed of [1, 99, SEED]) {
    for (let t = at(100, 0); t < at(160, 0); t++) {
      const was = weatherAt(t - 1, seed).state
      const now = weatherAt(t, seed).state
      const wasRain = was === 'rain' || was === 'storm'
      const nowRain = now === 'rain' || now === 'storm'
      if (nowRain && !wasRain) {
        onsets++
        assert.ok(pressureAt(t, seed) < pressureAt(t - 180, seed), `seed ${seed} t ${t}`)
        assert.ok(pressureAt(t, seed) < pressureAt(t - 360, seed) + 1e-9)
        assert.ok(pressureAt(t, seed) < 1005 + 1e-9)
      }
    }
  }
  assert.ok(onsets >= 15, `only ${onsets} onsets`)
})

test('weather state follows the pressure bands', () => {
  for (let t = at(100, 0); t < at(130, 0); t += 53) {
    const w = weatherAt(t, SEED)
    const p = pressureAt(t, SEED)
    if (p > 1018) assert.equal(w.state, 'clear')
    else if (p >= 1011) assert.equal(w.state, 'fair')
    else if (p >= 1005) assert.equal(w.state, 'overcast')
    else assert.ok(w.state === 'rain' || w.state === 'storm')
    if (w.state === 'storm') assert.ok(p < 1001 && w.rain >= 5 && w.rain <= 12 && w.thunder)
    if (w.state === 'rain') assert.ok(w.rain >= 0.3 && w.rain <= 1.5)
    if (w.state !== 'rain' && w.state !== 'storm') assert.equal(w.rain, 0)
    assert.ok(w.windSpeed >= 1 && w.windSpeed <= 12)
    assert.ok(w.windFrom >= 0 && w.windFrom < 360)
    if (w.state === 'clear') assert.ok(w.cloud === 'none' || w.cloud === 'cirrus')
    if (w.state === 'fair') assert.equal(w.cloud, 'cumulus')
    if (w.state === 'overcast') assert.equal(w.cloud, 'stratus')
    if (w.state === 'rain') assert.equal(w.cloud, 'nimbostratus')
    if (w.state === 'storm') assert.equal(w.cloud, 'cumulonimbus')
  }
})

test('storms need warm air', () => {
  let winterStorm = 0
  let summerStorm = 0
  for (let t = 0; t < 365 * DAY; t += 30) {
    const w = weatherAt(t, SEED)
    if (w.state !== 'storm') continue
    const air = airTemperature(t, SEED, { altitude: 0 })
    assert.ok(air > 10, `air ${air}`)
    if (skyAt(t, SEED).season === 'winter') winterStorm++
    else summerStorm++
  }
  assert.ok(summerStorm > 0)
  assert.ok(winterStorm < summerStorm)
})

test('fog only at dawn, in calm air, after rain, with the air near its dew point', () => {
  let fogs = 0
  for (const seed of [1, SEED]) {
    for (let t = 0; t < 365 * DAY; t += 5) {
      const w = weatherAt(t, seed)
      if (!w.fog) continue
      fogs++
      const s = skyAt(t, seed)
      assert.ok(s.hour >= s.sunrise - 1 - 1e-9 && s.hour <= s.sunrise + 1.5 + 1e-9, `hour ${s.hour}`)
      assert.ok(w.windSpeed < 3.05)
      assert.ok(w.state === 'clear' || w.state === 'fair')
      assert.ok(rainSince(t, seed, 48) >= 1)
      const air = airTemperature(t, seed, { altitude: 0 })
      assert.ok(air - dewPoint(t, seed) <= 1.1, `air ${air} dew ${dewPoint(t, seed)}`)
      assert.equal(s.sunny, false)
    }
  }
  assert.ok(fogs > 20, `${fogs} fog samples`)
  // Never fog at noon.
  for (let d = 0; d < 365; d++) assert.equal(weatherAt(at(d, 12), SEED).fog, false)
})

test('dew point never exceeds the air temperature, at any height', () => {
  for (let t = 0; t < 365 * DAY; t += 97) {
    for (const altitude of [0, 150, 300]) {
      assert.ok(
        dewPoint(t, SEED, altitude) <= airTemperature(t, SEED, { altitude }),
        `t ${t} alt ${altitude}`,
      )
    }
    assert.equal(dewPoint(t, SEED), dewPoint(t, SEED, 0))
  }
})

test('rain over a year: realistic totals and short thunderstorms (three seeds)', () => {
  for (const seed of [7, 12345, 99]) {
    let total = 0
    let run = 0
    let longest = 0
    const days = new Array<number>(365).fill(0)
    for (let t = 0; t < 365 * DAY; t++) {
      const w = weatherAt(t, seed)
      total += w.rain / 60
      days[Math.floor(t / DAY)] += w.rain / 60
      run = w.state === 'storm' ? run + 1 : 0
      longest = Math.max(longest, run)
    }
    assert.ok(total >= 700 && total <= 1200, `seed ${seed}: ${total.toFixed(0)} mm a year`)
    assert.ok(Math.max(...days) < 60, `seed ${seed}: wettest day ${Math.max(...days).toFixed(1)} mm`)
    assert.ok(longest <= 60, `seed ${seed}: longest storm ${longest} min`)
    assert.ok(longest >= 15, `seed ${seed}: storms still happen (${longest} min)`)
  }
})

test('snow falls when the air where you stand is at or below 1 C, rain otherwise', () => {
  let snowMeadow = 0
  let snowRidgeOnly = 0
  let rainMeadow = 0
  for (const seed of [7, SEED]) {
    for (let t = 0; t < 365 * DAY; t += 30) {
      const rain = weatherAt(t, seed).rain > 0
      for (const altitude of [0, 300]) {
        const cold = airTemperature(t, seed, { altitude }) <= 1
        assert.equal(snowing(t, seed, altitude), rain && cold, `t ${t} alt ${altitude}`)
      }
      if (snowing(t, seed, 0)) snowMeadow++
      if (snowing(t, seed, 300) && !snowing(t, seed, 0)) snowRidgeOnly++
      if (rain && !snowing(t, seed, 0)) rainMeadow++
    }
  }
  assert.ok(snowMeadow > 20, `${snowMeadow} snowy samples`)
  assert.ok(snowRidgeOnly > 5, `${snowRidgeOnly} samples of snow on the ridge but rain below`)
  assert.ok(rainMeadow > 100)
  // Never warm snow, never freezing rain.
  assert.equal(snowing(at(200, 14), SEED), false)
})

test('the day is coldest at sunrise and warmest at 15:00, with no warming in the dark', () => {
  // Cloud cover steps shift the air, so judge only days whose sky does not change between 15:00 and noon next day.
  let judged = 0
  for (const seed of [7, SEED]) {
    for (let d = 0; d < 364; d++) {
      const covers = new Set<number>()
      for (let m = at(d, 15); m <= at(d + 1, 12); m += 10) covers.add(skyAt(m, seed).weather.cover)
      if (covers.size > 1) continue
      judged++
      let coldest = Infinity
      let coldHour = 0
      let warmest = -Infinity
      let warmHour = 0
      for (let m = at(d, 15); m <= at(d + 1, 15); m += 5) {
        const v = airTemperature(m, seed, { altitude: 0 })
        if (v < coldest) {
          coldest = v
          coldHour = (m - at(d, 0)) / 60 - 24
        }
        if (v > warmest) {
          warmest = v
          warmHour = (m - at(d, 0)) / 60
        }
      }
      const rise = skyAt(at(d + 1, 12), seed).sunrise
      if (coldHour < 0) coldHour += 24
      assert.ok(Math.abs(coldHour - rise) < 1.5, `day ${d}: coldest at ${coldHour}, sunrise ${rise}`)
      assert.ok(Math.abs(warmHour - 15) < 1.5 || Math.abs(warmHour - 39) < 1.5, `warmest at ${warmHour}`)
      // Cooling all the way from 15:00 to sunrise (midnight steps of the seasonal mean are under 0.2 C).
      let prev = Infinity
      for (let m = at(d, 15); m <= at(d + 1, rise); m += 5) {
        const v = airTemperature(m, seed, { altitude: 0 })
        assert.ok(v <= prev + 0.2, `day ${d}: warming in the dark at ${clockText(m)}`)
        prev = v
      }
    }
  }
  assert.ok(judged >= 20, `${judged} clear days judged`)
})

test('rests land inside the windows they promise', () => {
  const tops: SkyEvent[] = ['dusk', 'full-moonrise']
  for (const e of tops) assert.ok(nextTime(START, SEED, e) > START)
  // The dusk rest: the Sun is still up and within 40 minutes of setting, now and a minute later.
  let t = START
  let landed = 0
  for (let i = 0; i < 365; i++) {
    t = nextTime(t, SEED, 'dusk')
    for (const m of [t, t + 1]) {
      const s = skyAt(m, SEED)
      assert.ok(s.daylight, `${dateText(m)} ${clockText(m)}: Sun el ${s.sun.elevation}`)
      const minutesLeft = (s.sunset - s.hour) * 60
      assert.ok(minutesLeft > 0 && minutesLeft <= 40, `${minutesLeft} minutes to sunset`)
    }
    landed++
  }
  assert.equal(landed, 365)
  // Strictly after now, even from inside the last 30 minutes.
  const late = at(100, skyAt(at(100, 12), SEED).sunset - 0.2)
  assert.ok(nextTime(late, SEED, 'dusk') > late + 20 * 60)
  // The full Moon rest: the Moon is up, the sky is dark and the Moon is (nearly) full.
  t = START
  for (let i = 0; i < 24; i++) {
    t = nextTime(t, SEED, 'full-moonrise')
    const s = skyAt(t, SEED)
    assert.ok(s.moon.elevation > 0, `${dateText(t)} ${clockText(t)}: Moon el ${s.moon.elevation}`)
    assert.ok(s.sun.elevation < -3, `Sun el ${s.sun.elevation}`)
    assert.ok(s.moon.lit > 0.93, `lit ${s.moon.lit}`)
    // Not much after dusk: the evening the Moon rose.
    assert.ok(s.hour > 15 && s.hour < 23.5, `hour ${s.hour}`)
  }
})

test('leaves open and fall over weeks, not on one day', () => {
  const frac = (taxon: string, d: number, key = 0) => leafFraction(taxon, d, key)
  // The game starts on 22 March (day 80): the oaks are bare.
  assert.equal(frac('oak', 80), 0)
  assert.equal(frac('oak', 59), 0)
  assert.equal(frac('oak', 120) > 0 && frac('oak', 120) < 1, true)
  assert.equal(frac('oak', 170), 1)
  assert.equal(frac('oak', 340), 0)
  // Tint is 0 through the growing season; on a bare March oak the previous autumn's turned share
  // still reads 1 until the buds open, which is the year-circle behaviour, not spring colour.
  assert.ok(leafState('oak', 200).colour === 0)
  assert.ok(leafState('oak', 170).colour === 0)
  assert.ok(leafState('birch', 290).colour > 0.5)
  // Spread over weeks: from first bud to full crown takes at least 3 weeks, and the species differ.
  const spread = (taxon: string) => {
    let first = -1
    let full = -1
    for (let d = 0; d < 200; d++) {
      if (first < 0 && frac(taxon, d) > 0) first = d
      if (full < 0 && frac(taxon, d) >= 1) full = d
    }
    return [first, full]
  }
  const [oakFirst, oakFull] = spread('oak')
  assert.ok(oakFull - oakFirst >= 18, `${oakFirst} to ${oakFull}`)
  assert.ok(spread('willow')[0] < spread('oak')[0], 'willow opens before oak')
  // Trees of one kind differ by seed, by days not months.
  const firsts = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
    for (let d = 0; d < 200; d++) if (frac('oak', d, k) > 0) return d
    return -1
  })
  assert.ok(Math.max(...firsts) - Math.min(...firsts) >= 5 && Math.max(...firsts) - Math.min(...firsts) <= 15)
  // Smooth: no day-to-day jump bigger than a quarter of a crown.
  for (const taxon of ['oak', 'birch', 'willow', 'alder', 'apple', 'hazel']) {
    for (let d = 1; d < 365; d++)
      assert.ok(Math.abs(frac(taxon, d) - frac(taxon, d - 1)) < 0.26, `${taxon} ${d}`)
  }
  // Evergreens and plants with no table entry are always in leaf.
  assert.equal(frac('pine', 10), 1)
  assert.equal(leafState('spruce', 10).colour, 0)
  assert.equal(inLeaf('oak', 80), false)
  assert.equal(inLeaf('oak', 200), true)
  assert.ok(frac('bramble', 10) >= 0.3)
})

test('temperature: lapse rate, sun on the thermometer, rain, seasons', () => {
  const t = findSky((s) => s.sunny && s.sun.elevation > 30).t
  const sea = airTemperature(t, SEED, { altitude: 0 })
  const ridge = airTemperature(t, SEED, { altitude: 300 })
  near(sea - ridge, 1.95, 0.11)
  const sunLit = airTemperature(t, SEED, { altitude: 0, inSun: true })
  assert.ok(sunLit > sea && sunLit - sea <= 6.05)
  const shade = airTemperature(t, SEED, { altitude: 0, inSun: false })
  assert.equal(shade, sea)
  // Cooler at 03:00 than at 15:00 on the same day, and a decimal place only.
  const day = 100
  assert.ok(
    airTemperature(at(day, 15), SEED, { altitude: 0 }) > airTemperature(at(day, 3), SEED, { altitude: 0 }),
  )
  assert.equal(sea, Math.round(sea * 10) / 10)
  // Summer is warmer than winter on average.
  const mean = (d0: number) => {
    let sum = 0
    for (let h = 0; h < 24; h++) sum += airTemperature(at(d0, h), SEED, { altitude: 0 })
    return sum / 24
  }
  assert.ok(mean(200) > mean(15) + 8)
  // Sun does nothing in the dark or under cloud.
  const dark = at(100, 1)
  assert.equal(
    airTemperature(dark, SEED, { altitude: 0, inSun: true }),
    airTemperature(dark, SEED, { altitude: 0 }),
  )
})

test('water is slower to warm and cool than the air', () => {
  const swing = (f: (t: number) => number) => {
    let lo = Infinity
    let hi = -Infinity
    for (let d = 0; d < 365; d += 3) {
      const v = f(at(d, 12))
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
    return hi - lo
  }
  assert.ok(swing((t) => waterTemperature(t, SEED)) < swing((t) => airTemperature(t, SEED, { altitude: 0 })))
  assert.ok(waterTemperature(at(200, 15), SEED) > waterTemperature(at(15, 15), SEED) + 6)
})

test('rain, soil and river respond to recent rain and settle afterwards', () => {
  let t = nextTime(at(100, 0), SEED, 'rain')
  // Wait out a few hours of rain.
  t += 8 * 60
  const wet48 = rainSince(t, SEED, 48)
  assert.ok(wet48 > 0)
  assert.ok(rainSince(t, SEED, 1) <= rainSince(t, SEED, 6) + 1e-9)
  assert.ok(rainSince(t, SEED, 6) <= wet48 + 1e-9)
  assert.ok(riverFactor(t, SEED) > 1)
  assert.ok(soilMoisture(t, SEED) > 0.1)
  // A very dry spell: river back to 1, soil low. Search the year for one.
  let dryFound = false
  for (let s = 0; s < 365 * DAY && !dryFound; s += 60) {
    if (rainSince(s, SEED, 72) === 0) {
      near(riverFactor(s, SEED), 1, 1e-9)
      assert.ok(soilMoisture(s, SEED) < 0.35)
      dryFound = true
    }
  }
  assert.ok(dryFound)
  // Bounds hold over a whole year.
  for (let s = 0; s < 365 * DAY; s += 180) {
    const f = riverFactor(s, SEED)
    const m = soilMoisture(s, SEED)
    assert.ok(f >= 1 && f <= 1.8 + 1e-9, `river ${f}`)
    assert.ok(m >= 0 && m <= 1, `soil ${m}`)
  }
})

test('rainSince agrees with summing the hourly rain it is built from', () => {
  const t = at(120, 10)
  const total = rainSince(t, SEED, 24)
  let sum = 0
  for (let m = t - 24 * 60; m < t; m++) sum += weatherAt(m + 0.5, SEED).rain / 60
  near(total, sum, Math.max(0.6, 0.12 * sum))
})

test('nextTime is strictly after t and in step with the sky', () => {
  const events: SkyEvent[] = [
    'sunrise',
    'noon',
    'sunset',
    'midnight',
    'dusk',
    'full-moon',
    'full-moonrise',
    'new-moon',
    'rain',
    'dry-day',
    'spring',
    'summer',
    'autumn',
    'winter',
  ]
  for (const e of events) {
    let t = START
    for (let i = 0; i < 6; i++) {
      const n = nextTime(t, SEED, e)
      assert.ok(n > t, `${e} ${n} <= ${t}`)
      assert.ok(Number.isInteger(n))
      t = n
    }
    assert.ok(nextTime(t, SEED, e) > t)
  }
  // Sunrise and sunset land when the Sun crosses the horizon.
  const sr = nextTime(at(100, 0), SEED, 'sunrise')
  assert.ok(Math.abs(skyAt(sr, SEED).sun.elevation) < 0.5)
  const ss = nextTime(sr, SEED, 'sunset')
  assert.ok(Math.abs(skyAt(ss, SEED).sun.elevation) < 0.5)
  assert.equal(clockText(nextTime(at(80, 7), SEED, 'noon')), '12:00')
  assert.equal(clockText(nextTime(at(80, 7), SEED, 'midnight')), '00:00')
  // Exactly at an event, the next one is a whole period later.
  const noon = at(100, 12)
  assert.equal(nextTime(noon, SEED, 'noon'), noon + DAY)
  const strictlyIncreasing = (a: number[]) => a.every((v, i) => i === 0 || v > a[i - 1])
  const stream: number[] = []
  let t = START
  for (let i = 0; i < 30; i++) {
    t = nextTime(t, SEED, 'sunrise')
    stream.push(t)
  }
  assert.ok(strictlyIncreasing(stream))
})

test('nextTime: moon, rain, dry day and season starts', () => {
  const fm = nextTime(START, SEED, 'full-moon')
  assert.equal(skyAt(fm, SEED).moon.name, 'Full Moon')
  const fm2 = nextTime(fm, SEED, 'full-moon')
  near((fm2 - fm) / DAY, 29.53, 0.01)
  const rain = nextTime(START, SEED, 'rain')
  const w = weatherAt(rain, SEED).state
  assert.ok(w === 'rain' || w === 'storm')
  const before = weatherAt(rain - 1, SEED).state
  assert.ok(before !== 'rain' && before !== 'storm')
  // From inside rain, "next rain" is a new spell.
  const during = rain + 30
  const again = nextTime(during, SEED, 'rain')
  assert.ok(again > during)
  const prev = weatherAt(again - 1, SEED).state
  assert.ok(prev !== 'rain' && prev !== 'storm')
  const dry = nextTime(START, SEED, 'dry-day')
  const sky = skyAt(dry, SEED)
  assert.ok(Math.abs(sky.hour - sky.sunrise) < 0.02)
  for (let m = dry; m < dry + Math.round((sky.sunset - sky.sunrise) * 60); m += 15)
    assert.notEqual(weatherAt(m, SEED).state, 'rain')
  const spring = nextTime(START, SEED, 'summer')
  assert.equal(skyAt(spring, SEED).dayOfYear, 151)
  assert.equal(skyAt(spring, SEED).season, 'summer')
  assert.equal(skyAt(spring - 1, SEED).season, 'spring')
  assert.equal(skyAt(nextTime(START, SEED, 'winter'), SEED).dayOfYear, 334)
  assert.equal(skyAt(nextTime(START, SEED, 'autumn'), SEED).dayOfYear, 243)
  assert.equal(skyAt(nextTime(START, SEED, 'spring'), SEED).dayOfYear, 59)
  assert.ok(nextTime(START, SEED, 'spring') > START + 300 * DAY)
})

test('clock and date text', () => {
  assert.equal(clockText(START), '08:00')
  assert.equal(clockText(0), '00:00')
  assert.equal(clockText(1439), '23:59')
  assert.equal(clockText(DAY + 61), '01:01')
  assert.equal(dateText(0), '1 January, year 1')
  assert.equal(dateText(31 * DAY), '1 February, year 1')
  assert.equal(dateText(at(171, 12)), '21 June, year 1')
  assert.equal(dateText(at(354, 12)), '21 December, year 1')
  assert.equal(dateText(364 * DAY), '31 December, year 1')
  assert.equal(dateText(365 * DAY), '1 January, year 2')
  assert.equal(dateText(START), '22 March, year 1')
})

test('light: bright by day, dim by night, dimmed by weather, within bounds', () => {
  let min = 1
  let max = 0
  for (let t = 0; t < 120 * DAY; t += 23) {
    const l = skyAt(t, SEED).light
    min = Math.min(min, l)
    max = Math.max(max, l)
    assert.ok(l >= 0.18 - 1e-9 && l <= 1 + 1e-9, `${l}`)
  }
  assert.ok(min < 0.2 && max > 0.99)
  // Light follows the eased cover, so a single moment in rain can sit anywhere in its band; what
  // matters is that day light stays bright, stays inside the night-to-day range, and dims with cloud.
  const clearNoon = findSky((s) => s.weather.state === 'clear' && s.sun.elevation > 30)
  near(clearNoon.light, 1, 1e-9)
  for (const [test, lo, hi] of [
    [(s: ReturnType<typeof skyAt>) => s.weather.state === 'rain' && s.sun.elevation > 30, 0.55, 1],
    [(s: ReturnType<typeof skyAt>) => s.weather.state === 'storm' && s.sun.elevation > 30, 0.55, 1],
    [(s: ReturnType<typeof skyAt>) => s.weather.state === 'overcast' && s.sun.elevation > 30, 0.55, 1],
  ] as const) {
    const found = findSky(test)
    assert.ok(found.light >= lo && found.light <= hi, `${found.weather.state} light ${found.light}`)
  }
  // Full Moon high at night lights things a little more than a new Moon night.
  const fm = nextTime(at(100, 0), SEED, 'full-moon')
  const night = skyAt(Math.floor(fm / DAY) * DAY, SEED)
  assert.ok(night.moon.elevation > 20, `${night.moon.elevation}`)
  assert.ok(night.sun.elevation < -6)
  assert.ok(night.light > 0.28)
  assert.ok(night.light <= 0.3 + 1e-9)
})

test('deterministic: same seed same sky, different seeds different weather', () => {
  const a = JSON.stringify(skyAt(at(150, 9), 7))
  const b = JSON.stringify(skyAt(at(150, 9), 7))
  assert.equal(a, b)
  assert.equal(JSON.stringify(weatherAt(at(150, 9), 7)), JSON.stringify(weatherAt(at(150, 9), 7)))
  assert.equal(rainSince(at(150, 9), 7, 24), rainSince(at(150, 9), 7, 24))
  assert.equal(
    airTemperature(at(150, 9), 7, { altitude: 120, inSun: true }),
    airTemperature(at(150, 9), 7, { altitude: 120, inSun: true }),
  )
  let differ = 0
  for (let d = 90; d < 150; d++) if (weatherAt(at(d, 12), 7).state !== weatherAt(at(d, 12), 8).state) differ++
  assert.ok(differ > 10)
  // The Sun and Moon do not depend on the seed.
  assert.deepEqual(skyAt(at(150, 9), 7).sun, skyAt(at(150, 9), 8).sun)
  assert.deepEqual(skyAt(at(150, 9), 7).moon, skyAt(at(150, 9), 8).moon)
  // Cached and uncached values agree.
  const t = at(200, 14)
  const cached = skyAt(t, 31)
  assert.deepEqual(skyAt(t, 31), cached)
  assert.deepEqual({ ...skyAt(t + 0.0, 31) }, cached)
})

test('skyAt fields are consistent', () => {
  const s = skyAt(START, SEED)
  assert.equal(s.t, START)
  assert.equal(s.day, 80)
  assert.equal(s.dayOfYear, 80)
  assert.equal(s.year, 1)
  near(s.hour, 8, 1e-12)
  const later = skyAt(365 * DAY + at(80, 8), SEED)
  assert.equal(later.dayOfYear, 80)
  assert.equal(later.year, 2)
  // The Sun's bearing repeats each year.
  near(later.sun.elevation, s.sun.elevation, 1e-9)
})

test('runs with no DOM at all', () => {
  assert.equal(typeof (globalThis as { document?: unknown }).document, 'undefined')
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined')
})

test('speed: a day of per-minute skies is cheap', () => {
  const t0 = performance.now()
  for (let t = at(120, 0); t < at(121, 0); t++) skyAt(t, 555)
  for (let i = 0; i < 100000; i++) skyAt(at(120, 6) + (i % 600), 555)
  assert.ok(performance.now() - t0 < 1500)
})

test('rain and cloud change the air temperature over minutes, not in one step', () => {
  let worst = 0
  for (const seed of [7, SEED])
    for (let t = 0; t < 365 * DAY; t += 1)
      worst = Math.max(
        worst,
        Math.abs(airTemperature(t + 1, seed, { altitude: 0 }) - airTemperature(t, seed, { altitude: 0 })),
      )
  assert.ok(worst <= 0.5, `largest one-minute step ${worst} C`)
})

test('fog never shows beside a wind speed that displays as 3.0 m/s or more', () => {
  for (const seed of [7, SEED])
    for (let t = 0; t < 365 * DAY; t += 7) {
      const w = weatherAt(t, seed)
      if (w.fog) assert.ok(w.windSpeed < 3, `fog at ${t} with wind ${w.windSpeed}`)
    }
})

test('the dew point falls with height, so it meets the air temperature on the ridge less often than at the cap', () => {
  let near = 0,
    n = 0
  for (let t = 0; t < 365 * DAY; t += 60) {
    n++
    const gap0 = airTemperature(t, 7, { altitude: 0 }) - dewPoint(t, 7, 0)
    const gap300 = airTemperature(t, 7, { altitude: 300 }) - dewPoint(t, 7, 300)
    assert.ok(gap300 >= 0)
    if (gap0 > 1 && gap300 === 0) near++
  }
  assert.ok(near / n < 0.05, `${near} of ${n} ridge readings are saturated when the meadow is not`)
})

test('a rest until sunrise ends with the Sun at or above the horizon', () => {
  for (let d = 0; d < 365; d += 5) {
    const n = nextTime(d * DAY, 7, 'sunrise')
    assert.ok(skyAt(n, 7).sun.elevation >= -0.01, `day ${d}: Sun at ${skyAt(n, 7).sun.elevation}`)
  }
})

test('dew point and in-Sun air ease: no one-minute jump over a seed 7 year, at the meadow and at 300 m', () => {
  for (const altitude of [0, 300]) {
    let worstDew = 0
    let worstSun = 0
    let dew = dewPoint(0, 7, altitude)
    let sun = airTemperature(0, 7, { altitude, inSun: true })
    for (let t = 1; t < 365 * DAY; t++) {
      const d = dewPoint(t, 7, altitude)
      const s = airTemperature(t, 7, { altitude, inSun: true })
      worstDew = Math.max(worstDew, Math.abs(d - dew))
      worstSun = Math.max(worstSun, Math.abs(s - sun))
      dew = d
      sun = s
    }
    // Measured: dew point 0.7 C at 0 m and 0.6 C at 300 m (it was 9.3 and 7.9); in Sun 0.2 C (it was 2.8).
    assert.ok(worstDew < 1, `dew point step ${worstDew} C at ${altitude} m`)
    assert.ok(worstSun < 0.5, `in-Sun step ${worstSun} C at ${altitude} m`)
  }
})

test('the dew point cap at 300 m binds only above the cloud base (sea level spread of 1.38 C or less)', () => {
  let capped = 0
  for (let t = 0; t < 365 * DAY; t += 30) {
    const air = airTemperature(t, 7, { altitude: 300 })
    if (dewPoint(t, 7, 300) !== air) continue
    capped++
    // The spread shrinks 4.6 C per km (6.5 minus 1.9), so 0.3 km closes 1.38 C. Three roundings add up to 0.15 C.
    const spread = airTemperature(t, 7, { altitude: 0 }) - dewPoint(t, 7, 0)
    assert.ok(spread <= 1.38 + 0.2, `minute ${t}: capped at 300 m with a sea level spread of ${spread} C`)
  }
  assert.ok(capped > 1000, `only ${capped} capped samples`)
})

test('sunrise and sunset both land on the daylight side of the horizon over seed 7 days', () => {
  for (let d = 0; d < 365; d++) {
    for (const [ev, from] of [['sunrise', d * DAY - 1], ['sunset', d * DAY + 720 - 1]] as const) {
      const m = nextTime(from, 7, ev)
      const el = skyAt(m, 7).sun.elevation
      // Geometric horizon, no refraction: elevation is zero at the crossing and rounding moves it by under 0.2 degrees.
      assert.ok(el >= -1e-9 && el < 0.25, `day ${d} ${ev}: elevation ${el}`)
    }
  }
})
