// Battle move factors from the real sky. Each move's power is scaled by a factor from 0.6 to 1.4 that comes
// from the almanac at the place and minute of the battle, with one plain sentence naming the cause.
// Pure and deterministic. Rocks and steady moves return exactly 1.
//
// Simplifications (for docs/science.md):
// - "Light" is the Sun's height times the clear fraction of the sky; the real figure also depends on haze.
// - "Ground warmth" for Thermal Lift is the same light measure: the Sun heats the ground, the ground heats the air.
// - Dry air adds static: the drier the air (the further the air temperature is above its dew point),
//   the easier charge builds up. Sources: NOAA National Weather Service, Lightning safety and
//   https://www.weather.gov/safety/lightning-science-overview ; USGS, Water vapor and the dew point
//   https://www.usgs.gov/special-topics/water-science-school/science/humidity-and-water
import type { Id } from '../game'
import { airTemperature, dewPoint, rainSince, riverFactor, skyAt } from '../living/almanac'
import type { Minutes } from '../living/types'
import { LANDMARKS } from './geography'
import type { MoveFactor, Place } from './types'

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const RAD = Math.PI / 180
const make = (factor: number, why: string): MoveFactor => ({
  factor: Math.round(clamp(factor, 0.6, 1.4) * 100) / 100,
  why,
})
/** 0 gives the weakest factor, 1 the strongest. */
const scale = (x: number) => 0.6 + 0.8 * clamp(x, 0, 1)
const STEADY = (why: string) => make(1, why)
const deg = (x: number) => `${Math.round(x)} degrees`

/** How much of the Sun's light reaches the ground: 0 at night, 1 for a high Sun in a clear sky. */
function light(t: Minutes, seed: number) {
  const sky = skyAt(t, seed)
  if (sky.sun.elevation <= 0) return { sky, g: 0 }
  const high = clamp(Math.sin(sky.sun.elevation * RAD) / Math.sin(60 * RAD), 0, 1)
  return { sky, g: high * (1 - 0.6 * sky.weather.cover) }
}

const near = (at: Place, p: { x: number; y: number }) => Math.hypot(at.x - p.x, at.y - p.y)

function lightMove(t: Minutes, seed: number, fire: boolean): MoveFactor {
  const { sky, g } = light(t, seed)
  let f = scale(g)
  let why: string
  if (sky.sun.elevation <= 0) {
    why = fire ? 'The Sun is down, so there is no sunlight to gather.' : 'Plants make sugar from light. No light, no sugar.'
  } else if (sky.weather.cover >= 0.7 && make(f, '').factor < 1) {
    // Only when the move really is weaker, so the reason follows the factor.
    why = `Thick cloud hides the Sun, which is ${deg(sky.sun.elevation)} up, so little light gets through.`
  } else if (sky.weather.cover >= 0.7) {
    why = `The Sun is ${deg(sky.sun.elevation)} up, and some light still gets through the cloud.`
  } else if (g >= 0.75) {
    why = `The Sun is ${deg(sky.sun.elevation)} up in a bright sky, so there is plenty of light.`
  } else {
    why = `The Sun is only ${deg(sky.sun.elevation)} up, so the light is gentle.`
  }
  // Rain is damped once, by the caller (see Solar Flare), not here.
  return make(f, why)
}

/** Rain takes heat away from fire moves: heavier now, lighter if it only just stopped. */
function rainDamp(t: Minutes, seed: number): { mul: number; wet: boolean } {
  const rain = skyAt(t, seed).weather.rain
  if (rain > 0) return { mul: 1 - 0.3 * clamp(rain / 1.5, 0.4, 1), wet: true }
  if (rainSince(t, seed, 1) >= 0.1) return { mul: 0.9, wet: true }
  return { mul: 1, wet: false }
}
const WET = 'Water carries heat away fast, and it is wet here.'

function nightWeight(t: Minutes, seed: number) {
  const sky = skyAt(t, seed)
  const dark = clamp(-sky.sun.elevation / 12, 0, 1) // full dark by 12 degrees below the horizon
  // The Moon's term counts only when the sky is dark; in daylight the factor sits at the floor its reason names.
  const moon = dark > 0 && sky.moon.elevation > 0 ? sky.moon.lit * clamp(sky.moon.elevation / 25, 0, 1) : 0
  return { sky, dark, moon }
}

const WEIGHTS: Record<string, [dark: number, moon: number]> = {
  'Star Dust': [0.6, -0.2], // a bright Moon washes the faint stars out
  'Peak Pulse': [0.4, 0.4],
  'Slow Time': [0.5, 0.3],
  'Orbit Shift': [0.3, 0.5],
}

/** Air temperature in C at which the ground is warm enough to boost Heat Tap. */
export const HEAT_TAP_WARM = 12

const ROCKS = 'Rocks change over thousands of years, not hours.'

export function moveFactor(species: Id, move: string, t: Minutes, seed: number, at: Place): MoveFactor {
  if (species === 'stone') return STEADY(ROCKS)
  switch (move) {
    // Leaf
    case 'Sun Sip':
      return lightMove(t, seed, false)
    case 'Tail Sweep':
    case 'Twin Leaves':
      return STEADY('A swish and a swing need no special weather.')
    case 'Sugar Rush':
      return STEADY('Sugar Rush spends sugar made earlier, so only Sun Sip feels today\'s light.')
    // Fire
    case 'Ember Flick': {
      const r = rainDamp(t, seed)
      return r.wet ? make(r.mul, WET) : STEADY('A small spark burns the same in any dry weather.')
    }
    case 'Heat Tap': {
      const r = rainDamp(t, seed)
      const sky = skyAt(t, seed)
      // The rock is warm only when the Sun has been on it and the air is warm too.
      const warm = airTemperature(t, seed, { altitude: at.altitude }) >= HEAT_TAP_WARM
      const sunny = sky.sun.elevation > 0 && sky.weather.cover < 0.6 && warm
      if (r.wet) return make(0.9 * r.mul, WET)
      return make(sunny ? 1.15 : 1, sunny ? 'Warm rock passes heat on fast when it touches something.' : 'Touch carries heat only as fast as the things touching are warm.')
    }
    case 'Thermal Lift': {
      const { sky, g } = light(t, seed)
      const r = rainDamp(t, seed)
      if (r.wet) return make(scale(g) * r.mul, WET)
      if (sky.sun.elevation <= 0) return make(scale(0), 'At night the ground has cooled, so the air has no warm push to rise on.')
      return make(scale(g), `The Sun warms the ground, and warm ground heats the air above it, which rises. Today the Sun is ${deg(sky.sun.elevation)} up.`)
    }
    case 'Solar Flare': {
      const r = rainDamp(t, seed)
      const m = lightMove(t, seed, true)
      return r.wet ? make(m.factor * r.mul, WET) : m // the rain damp is applied here once
    }
    // Water
    case 'Splash Kick':
      return STEADY('There is always enough water for a splash.')
    case 'Vapor Veil': {
      const air = airTemperature(t, seed, { altitude: at.altitude })
      const dew = dewPoint(t, seed, at.altitude)
      const gap = Math.max(0, air - dew)
      const why =
        gap <= 1.5
          ? `The air is only ${gap.toFixed(1)} degrees from its dew point, so mist forms easily.`
          : `The air is ${gap.toFixed(1)} degrees above its dew point, so it can hold more water before mist forms.`
      return make(scale(1 - gap / 6), why)
    }
    case 'Cloud Cover': {
      const c = skyAt(t, seed).weather.cover
      return make(scale(c), c >= 0.7 ? `Cloud covers ${Math.round(c * 100)} out of 100 of the sky, so there is plenty to hide behind.` : `Only ${Math.round(c * 100)} out of 100 of the sky has cloud, so there is little to hide behind.`)
    }
    case 'Flash Flood': {
      const f = riverFactor(t, seed)
      const x = (f - 1) / 0.8
      return make(
        scale(x),
        f > 1.05
          ? `Rain has run off the land, so the river is flowing ${f.toFixed(1)} times its usual amount.`
          : 'The river is at its usual flow, so a flood has little water behind it.',
      )
    }
    // Spark
    case 'Beak Zap':
    case 'Open Circuit':
      return STEADY('A small shock works the same in any weather.')
    case 'Magnet Lift': {
      const d = near(at, LANDMARKS.lodestone)
      const metres = Math.round(d * 0.5)
      return make(
        scale(1 - d / 400),
        d < 400 ? `The lodestone is about ${metres} metres away, and its pull fades with distance.` : `The lodestone is far away, about ${metres} metres, so its pull is faint.`,
      )
    }
    case 'Coil Surge': {
      const sky = skyAt(t, seed)
      let storm = 0
      if (sky.weather.thunder) storm = 1
      else {
        for (let k = 10; k <= 60; k += 10) if (skyAt(t - k, seed).weather.thunder) storm = Math.max(storm, 0.6)
        if (!storm && sky.weather.state === 'rain') storm = 0.2
      }
      const gap = Math.max(0, airTemperature(t, seed, { altitude: at.altitude }) - dewPoint(t, seed, at.altitude))
      const dry = clamp(gap / 8, 0, 1)
      const why =
        storm >= 1
          ? 'A thunderstorm is overhead, and storm clouds are full of charge.'
          : storm > 0.2
            ? 'A storm has just passed, and charge is still in the air.'
            : dry > 0.5
              ? 'Dry air lets static build up, but there is no storm to feed it.'
              : 'The air is damp and calm, so charge leaks away before it builds.'
      return make(0.6 + 0.6 * storm + 0.2 * dry, why)
    }
    // Cosmic
    case 'Star Dust':
    case 'Peak Pulse':
    case 'Slow Time':
    case 'Orbit Shift': {
      const { sky, dark, moon } = nightWeight(t, seed)
      const [wd, wm] = WEIGHTS[move]
      const f = 0.6 + 0.8 * (wd * dark + wm * moon) / 0.8
      const why =
        dark === 0
          ? 'Its light is the light of the night sky, and the Sun is up.'
          : move === 'Star Dust' && moon > 0.2
            ? `It is night, but the Moon is ${Math.round(sky.moon.lit * 100)} out of 100 lit and ${deg(sky.moon.elevation)} up, and its glow washes out the faint stars Star Dust needs.`
            : move === 'Star Dust'
              ? sky.moon.elevation > 0
                ? 'It is night and the Moon is thin or low, so the faint stars shine bright.'
                : 'It is night and the Moon is down, so the sky is full of faint stars.'
              : moon > 0.2
            ? `It is night and the Moon is ${Math.round(sky.moon.lit * 100)} out of 100 lit and ${deg(sky.moon.elevation)} up, so there is moonlight to draw on.`
            : sky.moon.elevation > 0
              ? 'It is night, but the Moon is thin or low, so there is little moonlight.'
              : 'It is night and the Moon is down, so only starlight is left.'
      return make(f, why)
    }
    default:
      return STEADY('This move does not depend on the weather.')
  }
}
