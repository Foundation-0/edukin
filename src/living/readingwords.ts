// A reading in plain words: what it came to, where and when. The field book's pages and the child's questions all
// write a reading the same way.
import { region } from '../land'
import { clockText, compassName, dateText, skyAt } from './almanac'
import { FLOWER_LOOK } from './investigations'
import { specimen, specimenName } from './specimens'
import { taxon } from './taxa'
import { DAY, YEAR_DAYS, type Living, type Minutes, type Reading } from './types'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function whenText(t: Minutes, now: Minutes): string {
  const [date, year] = dateText(t).split(', ')
  const sameYear = Math.floor(t / DAY / YEAR_DAYS) === Math.floor(now / DAY / YEAR_DAYS)
  return `${date}${sameYear ? '' : `, ${year}`}, ${clockText(t)}`
}

/** The specimen's name as the player knows it, and the part of the valley it stands in. */
export function placeText(r: Reading, living: Living): string {
  const s = specimen(r.specimen)
  return s ? `${specimenName(living, s)}, ${region(s)}` : taxon(r.taxon).unknown
}

/** A reading in plain words: the value with its unit, and the conditions that make it comparable. */
export function readingText(r: Reading, living: Living): { value: string; note: string } {
  const x = r.extra ?? {},
    name = taxon(r.taxon).common
  switch (r.investigation) {
    case 'tree-girth':
      return {
        value: `${r.value} cm`,
        note: x.estimatedAge === undefined ? '' : `About ${x.estimatedAge} years old by girth`,
      }
    case 'tree-rings':
      return {
        value: plural(r.value, 'ring'),
        note: x.thin ? `Thin rings ${String(x.thin).split(',').join(', ')} years ago` : 'No thin rings',
      }
    case 'tree-leaf':
      return {
        value: name,
        note:
          typeof x.waterDistance === 'number'
            ? `Identified. ${x.waterDistance} m from the water`
            : 'Identified',
      }
    case 'tree-height':
      return {
        value: `${r.value} ${r.unit}`,
        note:
          typeof x.stickShadow === 'number' && typeof x.treeShadow === 'number'
            ? `Stick shadow ${x.stickShadow} m, tree shadow ${x.treeShadow} m`
            : '',
      }
    case 'flower-look':
    case 'fungus-look':
      return { value: name, note: 'Identified' }
    case 'shrub-fruit':
      return { value: `${r.value} ${r.unit}`, note: r.value > 0 ? 'Ripe fruit counted' : 'No ripe fruit' }
    case 'flower-visitors':
      return {
        value: `${r.value} visits in 30 s`,
        note: `${x.temperature} °C, ${x.sunny ? 'in sunshine' : 'no direct Sun'}, ${windText(skyAt(r.t, living.seed).weather.windSpeed)}`,
      }
    case 'rock-look': {
      // A look-alike that has not been tested has no family yet, so there is nothing to name.
      const family = typeof x.family === 'string' && x.family ? capital(x.family) : null
      if (r.value === 1)
        return { value: name, note: family ? `Identified. ${family}, ${x.texture}` : String(x.texture ?? 'Identified') }
      return { value: family ? `${family} rock` : 'Unknown rock', note: String(x.texture ?? '') }
    }
    case 'rock-scratch':
      return { value: `${x.low} to ${x.high} Mohs`, note: 'Hardness bracket' }
    case 'rock-acid':
      return r.value
        ? { value: 'Fizzes', note: 'Holds carbonate' }
        : { value: 'No fizz', note: 'No carbonate found' }
    case 'water-speed':
      return {
        value: `${r.value} m/s`,
        note: `${x.bank === 'straight' ? 'Straight reach' : `${capital(String(x.bank))} bank`}, ${x.rain48} mm of rain in 48 h${typeof x.recent === 'number' ? `, ${x.recent} mm counted with newer rain first` : ''}`,
      }
    case 'air-temp':
      return { value: `${r.value} °C`, note: `In the ${x.inSun ? 'Sun' : 'shade'}, ${x.altitude} m up` }
    case 'shadow-bearing':
      return {
        value: `${r.value}°`,
        note: `Shadow ${x.length} m long at ${clockText(Math.round(Number(x.hour) * 60))}`,
      }
    case 'stone-sight':
      return { value: `${r.value}°`, note: x.moon === 1 ? 'The Moon, at night' : `Sun at ${x.event}` }
    case 'thunder-time':
      return {
        value: `About ${r.value} km away`,
        note: x.seconds === undefined ? '' : `${x.seconds} s from the flash to the bang`,
      }
    case 'wheel-turns':
      return {
        value: `${plural(r.value, 'turn')} in 30 s`,
        note: x.rain48 === undefined ? '' : `${x.rain48} mm of rain in 48 h`,
      }
    case 'log-count':
      return {
        value: plural(r.value, 'animal'),
        note: x.damp === undefined ? '' : `${x.damp} on the damp, shady side, ${x.dry} on the dry side`,
      }
    case 'compass-swing':
      return { value: `The needle swung ${r.value}°`, note: x.far === undefined ? '' : `${x.far}° from twice as far away` }
    case 'moss-squeeze':
      return {
        value: `Holds ${r.value} times its dry weight`,
        note: x.ml === undefined ? '' : `${x.ml} ml of water squeezed out`,
      }
    case 'drip-time':
      return { value: `One drip every ${r.value} s`, note: '' }
    default:
      return { value: `${r.value} ${r.unit}`, note: '' }
  }
}
/** The wind the way the game sees it: calm, a breeze, or strong enough to keep insects down (over 8 m/s). */
const windText = (speed: number) =>
  `${speed < 3 ? 'light wind' : speed <= 8 ? 'breezy' : 'strong wind'}, ${speed.toFixed(1)} m/s`
export const capital = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text)

/**
 * A reading as the child took it: their own result when it was kept, with the finer value beside it when the two are
 * not the same. Everything else reads as it does in the log.
 */
export function ownText(r: Reading, living: Living): { value: string; note: string } {
  const text = readingText(r, living)
  if (!r.mine) return text
  return { value: capital(r.mine), note: r.mine.includes(String(r.value)) ? '' : `A fine tape says ${text.value}` }
}

const EDGE = { smooth: 'a smooth edge', toothed: 'little teeth along the edge', lobed: 'an edge that goes in and out' }
/**
 * A reading as the answer to a question a kin asked: what it says about the question, in words that need no table.
 * Only what the child read, counted or was shown while they took it.
 */
export function foundText(r: Reading, living: Living): string {
  const x = r.extra ?? {},
    { value } = ownText(r, living)
  switch (r.investigation) {
    case 'tree-girth':
      return r.mine || x.estimatedAge === undefined ? value : `${value} round, about ${x.estimatedAge} years old`
    case 'tree-rings':
      return `${value}, one for each year of its life`
    case 'tree-leaf': {
      const tree = taxon(r.taxon).tree
      if (!tree) return value
      return `${value}: ${tree.leaf.startsWith('needle') ? 'thin needles' : EDGE[tree.margin]}`
    }
    case 'shrub-fruit':
      return r.value > 0 ? value : 'No ripe fruit that day'
    case 'flower-visitors':
      return r.value > 0 ? `${plural(r.value, 'insect')} in 30 seconds` : 'No insect in 30 seconds'
    case 'flower-look':
      return FLOWER_LOOK[r.taxon] ?? value
    case 'fungus-look':
      return `It grew from thin threads ${
        r.taxon === 'champignon'
          ? 'that feed on dead grass in the soil'
          : taxon(r.taxon).fungus?.role === 'mycorrhizal'
            ? 'joined to the roots of a living tree'
            : 'inside the wood'
      }`
    case 'rock-scratch':
      return r.value < 2.5
        ? 'Softer than a fingernail'
        : r.value < 3.5
          ? 'Harder than a fingernail, softer than a coin'
          : r.value < 5.5
            ? 'Harder than a coin, softer than a steel nail'
            : 'Harder than a coin, and even than a steel nail'
    case 'water-speed':
      return `${r.value} metres every second. A walk is about 1.2`
    case 'water-temp':
      return `${value} in the water`
    case 'air-temp':
      return `${value} in the ${x.inSun ? 'Sun' : 'shade'}, ${x.altitude} m up`
    case 'shadow-bearing':
      return `Pointing ${compassName(r.value)} at ${clockText(r.t)}`
    case 'stone-sight':
      return x.moon === 1 ? `The Moon, in the ${compassName(r.value)}` : `The Sun at ${x.event}, in the ${compassName(r.value)}`
    case 'thunder-time':
      return x.seconds === undefined ? value : `${x.seconds} s from the flash to the bang`
    case 'compass-swing':
      return `The stone itself. ${value} close to it${x.far === undefined ? '' : `, and ${x.far}° from twice as far away`}`
    case 'log-count':
      return x.damp === undefined
        ? value
        : `Woodlice and beetles: ${x.damp} on the damp, shady side, ${x.dry} on the dry side`
    case 'pond-dip': {
      const young = Number(x.tadpoles ?? 0),
        newts = Number(x.newts ?? 0)
      return `On ${dateText(r.t).split(',')[0]}: ${young ? `${plural(young, 'tadpole')}, ` : ''}${
        newts ? `${plural(newts, 'newt')}, ` : ''
      }pond snails, damselfly nymphs, water beetles and shrimp`
    }
    case 'moss-squeeze':
      return x.ml === undefined ? value : `${x.ml} ml of water, ${r.value} times what the dry moss weighs`
    default:
      return value
  }
}
