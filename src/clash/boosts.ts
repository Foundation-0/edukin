/**
 * How the place around a companion changes each of the 24 moves. Pure: no DOM.
 * Every boost is a true thing about nature, said in one short sentence a 9-year-old can read. A boost is at least
 * 1.15 (it makes the button glow and fills the Together meter); steady moves stay 1 with an honest line. The old
 * sky factors (curiosity/conditions) are applied separately and multiply with these.
 */
import { LANDMARKS } from '../curiosity/geography'
import type { Id } from '../game'
import { REACH } from './surroundings'
import type { Boost, Element, Point, SourceKind, Surroundings } from './types'

const ELEMENT: Record<Id, Element> = {
  pip: 'leaf',
  ember: 'fire',
  dew: 'water',
  volt: 'spark',
  stone: 'earth',
  luna: 'sky',
}
export const elementOf = (id: Id): Element => ELEMENT[id]

const MIN = 0.7,
  MAX = 1.6
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const round2 = (x: number) => Math.round(x * 100) / 100
const RAD = Math.PI / 180

/** A point 60 world units from a spot toward a compass azimuth (degrees clockwise from north), kept up-screen. */
export function skyPoint(at: Point, azimuth: number, distance = 60): Point {
  const dx = Math.sin(azimuth * RAD),
    up = Math.max(0.35, Math.abs(Math.cos(azimuth * RAD)))
  const len = Math.hypot(dx, up)
  return { x: at.x + (dx / len) * distance, y: at.y - (up / len) * distance }
}
const overhead = (at: Point, up = 70): Point => ({ x: at.x, y: at.y - up })

function make(
  s: Surroundings,
  id: Id,
  factor: number,
  source: Point | null,
  sourceKind: SourceKind,
  why: string,
  label: string,
): Boost {
  const f = round2(clamp(factor, MIN, MAX))
  return { factor: f, element: ELEMENT[id], source, sourceKind, why, label: f === 1 ? '' : label }
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const near = (d: number) => d <= REACH
const waterName = (k: NonNullable<Surroundings['water']['kind']>) =>
  ({ river: 'The river', pond: 'The pond', pool: 'The pool', race: 'The mill race', sea: 'The sea' })[k]
const waterLabel = (k: NonNullable<Surroundings['water']['kind']>) =>
  ({ river: 'River here', pond: 'Pond here', pool: 'Pool here', race: 'Race here', sea: 'Sea here' })[k]

/** The place factor for one move at one spot. `move` is the move's name from game.ts `species`. */
export function boostFor(id: Id, move: string, s: Surroundings): Boost {
  const steady = (why: string, source: Point | null = null, kind: SourceKind = 'none') =>
    make(s, id, 1, source, kind, why, '')
  const sunSource = s.sky.sunElevation > 0 ? skyPoint(s.at, s.sky.sunAzimuth) : null
  const kindOfSun: SourceKind = s.sky.sunElevation > 0 ? 'sun' : 'none'
  const w = s.water
  const waterClose = w.near !== null && near(w.distance)

  switch (move) {
    // Leaf
    case 'Tail Sweep': {
      if (s.plants.trees < 1 || !s.plants.near)
        return steady('No trees are close, so there are few fallen leaves to sweep up.')
      if (s.plants.leafFall)
        return make(s, id, 1.4, s.plants.near, 'leaves', 'Dry fallen leaves lie under the trees here, so there is plenty to sweep.', 'Fallen leaves')
      return make(
        s,
        id,
        s.plants.trees >= 3 ? 1.25 : 1.15,
        s.plants.near,
        'plants',
        'Trees stand close, so there are leaves and twigs to sweep up with the tail.',
        'Trees close',
      )
    }
    case 'Sun Sip':
      return steady('Sun Sip drinks sunlight, so the sky decides it and the ground does not.', sunSource, kindOfSun)
    case 'Twin Leaves': {
      if (s.plants.count < 2 || !s.plants.near) return steady('There are few plants close by to make leaves from.')
      if (s.plants.inFlower > 0)
        return make(s, id, 1.3, s.plants.near, 'flowers', 'Flowers are open close by, so petals join the leaves.', 'Flowers open')
      return make(s, id, 1.15, s.plants.near, 'plants', 'Plants are close, so there are fresh leaves to pick from.', 'Plants close')
    }
    case 'Sugar Rush':
      return steady('Sugar Rush spends sugar the plant stored earlier, so the place does not change it.')

    // Fire
    case 'Ember Flick': {
      const dryAir = s.sky.rain <= 0 && !s.sky.fog && s.sky.dewGap >= 2 && s.ground.kind !== 'snow'
      if (s.plants.count >= 1 && s.plants.near && dryAir)
        return make(
          s,
          id,
          s.plants.count >= 3 ? 1.35 : 1.2,
          s.plants.near,
          'plants',
          'Dry twigs and grass are close and the air is dry, so the little flame has fuel.',
          'Dry fuel',
        )
      return steady(
        s.sky.rain > 0 || s.sky.fog
          ? 'Wet air and wet plants do not burn well, so there is no fuel for the flame.'
          : 'There is not much to burn close by, so the flame stays small.',
      )
    }
    case 'Heat Tap': {
      const sunWarm = s.sky.sunElevation >= 10 && s.sky.cover < 0.6 && s.sky.rain <= 0
      if (s.ground.rocks >= 1 && s.ground.nearRock && sunWarm)
        return make(s, id, 1.3, s.ground.nearRock, 'rock', 'A rock close by has been soaking up the Sun, so it is warm to touch.', 'Sunny rock')
      return steady(
        s.ground.rocks < 1
          ? 'There is no rock close by to soak up the Sun and hold its heat.'
          : 'The Sun is not warming the rock much now, so it has little heat to pass on.',
      )
    }
    case 'Thermal Lift': {
      const groundSun = s.sky.sunny && s.sky.sunElevation >= 20 && s.ground.kind !== 'snow'
      if (s.sky.windSpeed >= 8 && s.sky.sunElevation > 0)
        return make(s, id, 0.75, sunSource, kindOfSun, 'Strong wind breaks rising warm air into pieces, so it cannot lift well.', 'Too windy')
      if (groundSun && s.sky.windSpeed <= 3)
        return make(s, id, 1.3, sunSource, 'sun', 'The Sun has warmed the ground and the air is calm, so warm air rises in a steady column.', 'Warm ground')
      return steady(
        groundSun
          ? 'A light wind stirs the warm air a little, so it lifts about as much as usual.'
          : 'The ground is not hot enough to push the air up in a strong column.',
      )
    }
    case 'Solar Flare':
      return steady('Solar Flare gathers light from the whole sky, so the ground around does not change it.', sunSource, kindOfSun)

    // Water
    case 'Splash Kick': {
      if (waterClose && w.kind && w.near) {
        const f = 1.2 + 0.2 * (1 - w.distance / REACH) + (s.sky.rain > 0 ? 0.1 : 0)
        return make(
          s,
          id,
          f,
          w.near,
          'river',
          w.kind === 'sea'
            ? 'The sea is right here, so there is a whole sea to throw.'
            : `${waterName(w.kind)} is right here, so there is a whole ${w.kind === 'river' ? 'river' : 'pool of water'} to throw.`,
          waterLabel(w.kind),
        )
      }
      if (s.sky.rain > 0)
        return make(s, id, 1.15, overhead(s.at), 'rain', 'Rain is falling, so there are drops all around to gather into a splash.', 'Rain here')
      return steady('There is no water close by, so the splash has only the water Rillip carries.')
    }
    case 'Vapor Veil': {
      if (s.sky.fog)
        return make(s, id, 1.4, s.at, 'mist', 'Fog is already hanging here, so there are drops of water ready to gather.', 'Fog here')
      if (waterClose && w.near && s.sky.dewGap <= 3)
        return make(s, id, 1.25, w.near, 'mist', 'Cool air over water is close to its dew point, so mist forms here easily.', 'Mist here')
      return steady('The air is dry and there is no water close, so mist is hard to make.')
    }
    case 'Cloud Cover':
      return steady('Cloud Cover borrows cloud from the sky, so the ground does not change it.', overhead(s.at, 60), 'none')
    case 'Flash Flood': {
      const river = waterClose && (w.kind === 'river' || w.kind === 'race' || w.kind === 'pool')
      if (river && w.near && w.riverFactor > 1.1)
        return make(
          s,
          id,
          1.2 + 0.4 * clamp((w.riverFactor - 1.1) / 0.6, 0, 1),
          w.near,
          'river',
          'The river is running high after rain, so there is a lot of water to send down at once.',
          'River running high',
        )
      return steady(
        river
          ? 'The river is running low and calm today, so a flood has little water behind it.'
          : 'A flood needs a river close by to rush down.',
      )
    }

    // Spark
    case 'Beak Zap': {
      if (s.sky.rain > 0)
        return make(s, id, 1.25, overhead(s.at, 50), 'rain', 'Rain makes the ground wet, and wet ground carries a shock farther.', 'Wet ground')
      if (w.near && w.distance <= 16)
        return make(s, id, 1.2, w.near, 'river', 'The ground at the water is wet, and wet ground carries a shock farther.', 'Wet ground')
      return steady('Dry ground does not carry a shock far, so the zap stays small.')
    }
    case 'Open Circuit': {
      if (s.metal) {
        const f = 1.25 + 0.25 * (1 - dist(s.at, s.metal) / REACH)
        return make(s, id, f, s.metal, 'metal', 'Iron is close, and iron carries electricity very well, so the circuit closes easily.', 'Iron close')
      }
      return steady('There is no metal close by to close the circuit through.')
    }
    case 'Magnet Lift': {
      if (s.metal) {
        const lodestone = dist(s.metal, LANDMARKS.lodestone) < 5
        return make(
          s,
          id,
          1.3 + 0.2 * (1 - dist(s.at, s.metal) / REACH),
          s.metal,
          'metal',
          lodestone
            ? 'The lodestone is a natural magnet, and it is right here to pull on.'
            : "The mill's iron axle and gears are close by, and a magnet pulls on iron.",
          lodestone ? 'Lodestone' : 'Mill iron',
        )
      }
      return steady('There is no lodestone or iron close by for the magnet to pull on.')
    }
    case 'Coil Surge': {
      if (s.sky.thunder)
        return make(s, id, 1.4, overhead(s.at, 80), 'storm', 'A thunderstorm is overhead, and its clouds are full of charge to draw down.', 'Storm above')
      return steady('There is no thunderstorm overhead, so the coil has only its own charge.')
    }

    // Earth
    case 'Pebble Roll': {
      if (s.ground.slope >= 0.08) {
        const up: Point = { x: s.at.x - s.ground.downhill.x * 40, y: s.at.y - s.ground.downhill.y * 40 }
        return make(
          s,
          id,
          1 + clamp(s.ground.slope * 2.5, 0.15, 0.5),
          up,
          'slope',
          'The ground tilts downhill here, and gravity makes pebbles pick up speed as they roll.',
          'Downhill',
        )
      }
      return steady('The ground is nearly flat here, so the pebbles roll slowly.')
    }
    case 'Lava Drop': {
      if (s.ground.kind === 'rock')
        return make(
          s,
          id,
          s.altitude >= 100 ? 1.45 : 1.35,
          s.ground.nearRock ?? s.at,
          'rock',
          'Rock is under foot, and lava is melted rock, so there is plenty to melt.',
          'Rock ground',
        )
      return steady('The ground here is soft soil, not rock, so there is little to melt into lava.')
    }
    case 'Sand Shield': {
      if (s.ground.kind === 'sand' || s.ground.kind === 'dirt')
        return make(
          s,
          id,
          1.3,
          s.at,
          'sand',
          s.ground.kind === 'sand'
            ? 'Loose sand is under foot, and it piles up into a thick wall.'
            : 'Loose dirt is under foot, and it piles up into a thick wall.',
          s.ground.kind === 'sand' ? 'Sand here' : 'Dirt here',
        )
      return steady('The ground is thick with grass roots or hard rock, so there is little loose sand to pile up.')
    }
    case 'Marble Crush': {
      if (s.ground.rocks >= 1 && s.ground.nearRock)
        return make(
          s,
          id,
          s.ground.rocks >= 3 ? 1.35 : 1.2,
          s.ground.nearRock,
          'rock',
          'Rocks are close by, so there is something hard to crush down.',
          'Rocks close',
        )
      return steady('There are no rocks close by to crush.')
    }

    // Sky
    case 'Star Dust': {
      if (s.sky.night && s.sky.cover < 0.35 && !s.sky.fog && s.sky.rain <= 0)
        return make(s, id, 1.3, overhead(s.at), 'stars', 'The night sky is clear, so a whole sky of stars is out to borrow from.', 'Clear night')
      return steady(
        s.sky.night ? 'Cloud or fog hides the stars, so there is little starlight to borrow.' : 'The stars are hidden by daylight.',
      )
    }
    case 'Peak Pulse': {
      const f = 1 + clamp(s.altitude / 150, 0, 1) * 0.3 + clamp((s.sky.windSpeed - 3) / 9, 0, 1) * 0.35
      if (f >= 1.15)
        return make(
          s,
          id,
          f,
          skyPoint(s.at, s.sky.windFrom),
          'wind',
          s.altitude >= 60
            ? 'Wind blows faster higher up, and this spot is high, so there is a strong wind to ride.'
            : 'The wind is blowing fast here, so there is a strong wind to ride.',
          s.altitude >= 60 ? 'Windy height' : 'Windy',
        )
      return steady('The wind is light down here, since wind gets faster the higher you go.', skyPoint(s.at, s.sky.windFrom), 'wind')
    }
    case 'Slow Time':
      return steady('Slow Time bends time itself, so the ground and the weather do not change it.')
    case 'Orbit Shift': {
      if (s.sky.moonUp && s.sky.moonLit >= 0.4)
        return make(
          s,
          id,
          1.15 + 0.35 * s.sky.moonLit,
          skyPoint(s.at, s.sky.moonAzimuth),
          'moon',
          'The Moon shines by sunlight bouncing off it, and it is up and well lit, so there is more light to work with.',
          'Bright Moon',
        )
      return steady(s.sky.moonUp ? 'The Moon is up but only a sliver is lit, so there is little moonlight.' : 'The Moon is down, so there is no moonlight.')
    }
    default:
      return steady('This move does not depend on the place.')
  }
}
