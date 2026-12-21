// A reading in plain words: what it came to, where and when. The field book's pages and the child's questions all
// write a reading the same way.
import { region } from '../land'
import { clockText, dateText, skyAt } from './almanac'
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
      return { value: `${r.value}°`, note: `Sun at ${x.event}` }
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
