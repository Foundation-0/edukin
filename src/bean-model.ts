// Twin bean beds. A deliberately small limiting-factor model, with water
// plentiful, under identical conditions for seven days. The units represent
// relative sugar production, not grams or real plant growth measurements.
export const sunlight = ['Dark', 'Shade', 'Bright', 'Full sun'] as const
export type Bed = { light: number; extraCO2: boolean }
export type BeanBeds = { left: Bed; right: Bed; grown: boolean; fairTest: boolean }

export function freshBeds(): BeanBeds {
  return {
    left: { light: 2, extraCO2: false },
    right: { light: 2, extraCO2: false },
    grown: false,
    fairTest: false,
  }
}

function validBed(value: unknown): value is Bed {
  if (!value || typeof value !== 'object') return false
  const bed = value as Bed
  return (
    Number.isInteger(bed.light) &&
    bed.light >= 0 &&
    bed.light < sunlight.length &&
    typeof bed.extraCO2 === 'boolean'
  )
}

export function restoreBeds(raw: unknown): BeanBeds | undefined {
  if (!raw || typeof raw !== 'object') return
  const { left, right, grown, fairTest } = raw as BeanBeds
  if (!validBed(left) || !validBed(right) || typeof grown !== 'boolean' || typeof fairTest !== 'boolean')
    return
  const copy = ({ light, extraCO2 }: Bed) => ({ light, extraCO2 })
  return { left: copy(left), right: copy(right), grown, fairTest }
}

export function comparison({ left, right }: BeanBeds) {
  const light = left.light !== right.light
  const gas = left.extraCO2 !== right.extraCO2
  if (light && gas) return 'both'
  return light ? 'light' : gas ? 'carbon dioxide' : 'neither'
}

export function growWeek(beds: BeanBeds): BeanBeds {
  const factor = comparison(beds)
  return {
    ...beds,
    grown: true,
    fairTest: beds.fairTest || factor === 'light' || factor === 'carbon dioxide',
  }
}

export function observe(bed: Bed, days: number) {
  const capacity = bed.extraCO2 ? 3 : 2
  const sugar = Math.min(bed.light, capacity) * days
  const limit = bed.light < capacity ? 'Light' : bed.light > capacity ? 'CO₂' : 'Both'
  return { sugar, limit, newLeaves: Math.floor(sugar / 3) }
}
