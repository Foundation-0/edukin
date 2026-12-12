import type { Id } from '../game'
import { gpsClockBudget } from '../backend/natsci/physics-gravity'
import { observe } from '../bean-model'

// Fractions are positions in a demonstration, not measured physical constants.
// Both lamps are equally bright. The CO₂ dial interpolates between the two
// capacities in the valley beds, so the plateau agrees in both views.
export function sugars(index: number, p: number, brightness: number) {
  const capacity = (extraCO2: boolean) => observe({ light: 3, extraCO2 }, 1).sugar
  const normal = capacity(false)
  if (index === 0) return [0, normal * p]
  if (index === 1) return [normal * (1 - p), normal]
  const light = 3 * brightness
  return [Math.min(light, normal), Math.min(light, normal + p * (capacity(true) - normal))]
}

export function runoff(p: number) {
  const rain = Math.round(10 * p)
  const soaked = Math.min(6, rain)
  return { rain, soaked, soil: rain - soaked, stone: rain }
}

export function waterBalance(p: number) {
  const vapor = Math.round(80 * p)
  return { vapor, liquid: 100 - vapor }
}

export function drift(p: number) {
  const hours = Math.round(p * 24)
  return { hours, gain: (45 * hours) / 24, loss: (7 * hours) / 24 }
}

// After the prediction, unlock a second reading from the backend's
// circular-orbit model alongside the lesson's mental arithmetic.
const orbit = gpsClockBudget()
export function orbitReading(p: number) {
  const { hours } = drift(p)
  const display = (daily: number) => ((daily * hours) / 24).toFixed(1)
  return `Circular orbit · +${display(orbit.gravitationalGainMicroseconds.toNumber())} − ${display(orbit.velocityLossMicroseconds.toNumber())} ≈ ${display(orbit.netMicroseconds.toNumber())} µs`
}

export function coilTurns(p: number) {
  return 6 + Math.round(6 * p)
}

export function hotLength(p: number, metal: boolean) {
  return Math.min(1, Math.sqrt(p) * (metal ? 1.2 : 0.25))
}

export function clips(p: number) {
  return Math.floor(p * 3 + 0.4)
}

export function droplets(p: number) {
  return Math.max(0, Math.round((p - 0.4) * 10))
}

const controls: Record<Id, string[]> = {
  pip: ['Right window', 'Left shade', 'Extra CO₂ on right'],
  ember: ['Time in soup', 'Heater power', 'Sunlight'],
  dew: ['Time in sun', 'Lid cooling', 'Equal rainfall'],
  volt: ['Switch gap', 'Current', 'Right coil'],
  stone: ['Cooling time', 'Burial time', 'Heat and pressure'],
  luna: ['Elapsed time', 'Flight time', 'Time in orbit'],
}

const concise = (n: number) => Number(n.toFixed(1))

export function reading(id: Id, index: number, p: number, brightness: number) {
  const label = controls[id][index]
  let text = ''
  if (id === 'pip') {
    const [a, b] = sugars(index, p, brightness)
    text = `Sugar units · Left ${concise(a)} / Right ${concise(b)}`
  }
  if (id === 'ember') {
    if (index === 0)
      text = `Heat along wood ${Math.round(hotLength(p, false) * 100)}% · metal ${Math.round(hotLength(p, true) * 100)}%`
    if (index === 1)
      text = !p ? 'Air at rest' : p < 0.5 ? 'Warm air spreads and rises' : 'Warm air reaches higher'
    if (index === 2) text = !p ? 'Tile in darkness' : `Light reaching tile · ${Math.round(100 * p)}%`
  }
  if (id === 'dew') {
    const { vapor, liquid } = waterBalance(p)
    const { rain, soil, stone } = runoff(p)
    if (index === 0) text = `Puddle ${liquid}% · Vapor ${vapor}%`
    if (index === 1) text = droplets(p) ? `Drops on the lid · ${droplets(p)}` : 'No drops yet'
    if (index === 2) text = `Rain ${rain} · Runoff from soil ${soil} / stone ${stone}`
  }
  if (id === 'volt') {
    if (index === 0) text = p === 0 ? 'Closed loop · bulb lit' : 'Broken loop · no current'
    if (index === 1) text = `Steel clips lifted · ${clips(p)} of 3`
    if (index === 2) text = `Wire turns · Left 6 / Right ${coilTurns(p)}`
  }
  if (id === 'stone') {
    if (index === 0) text = !p ? 'Molten lava' : p === 1 ? 'Solid rock' : 'A solid crust spreads'
    if (index === 1)
      text = p < 0.25 ? 'Loose sand' : p < 0.65 ? 'Grains pack closer' : 'Minerals bind the grains'
    if (index === 2)
      text = !p ? 'Solid limestone' : p === 1 ? 'Solid marble' : 'Crystals change without melting'
  }
  if (id === 'luna') {
    const { hours, gain, loss } = drift(p)
    if (index === 0) text = hours ? `${hours} h · Peak ahead (gap enlarged)` : 'Clocks start together'
    if (index === 1) text = hours ? `${hours} h · Jet behind (gap enlarged)` : 'Clocks start together'
    if (index === 2) text = `${hours} h · +${concise(gain)} − ${concise(loss)} ≈ ${concise(gain - loss)} µs`
  }
  return { label, text }
}
