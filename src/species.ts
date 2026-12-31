/**
 * The kin and what they are called: the one place for their names. It needs nothing else from the game, so that a small
 * page such as Afield can read a name without loading the valley.
 */
import type { Id } from './game'

export const ids: Id[] = ['pip', 'ember', 'dew', 'volt', 'stone', 'luna']
type Species = {
  name: string
  evolution: string
  domain: string
  element: string
  level: number
  moves: [string, string, string, string]
}
export const species: Record<Id, Species> = {
  pip: {
    name: 'Spriglet',
    evolution: 'Canopine',
    domain: 'Botany',
    element: 'Leaf',
    level: 5,
    moves: ['Tail Sweep', 'Sun Sip', 'Twin Leaves', 'Sugar Rush'],
  },
  ember: {
    name: 'Cindrift',
    evolution: 'Pyrocrest',
    domain: 'Heat transfer',
    element: 'Fire',
    level: 5,
    moves: ['Ember Flick', 'Heat Tap', 'Thermal Lift', 'Solar Flare'],
  },
  dew: {
    name: 'Rillip',
    evolution: 'Rainelle',
    domain: 'Water cycle',
    element: 'Water',
    level: 4,
    moves: ['Splash Kick', 'Vapor Veil', 'Cloud Cover', 'Flash Flood'],
  },
  volt: {
    name: 'Zipfinch',
    evolution: 'Voltalon',
    domain: 'Electricity & magnetism',
    element: 'Spark',
    level: 6,
    moves: ['Beak Zap', 'Open Circuit', 'Magnet Lift', 'Coil Surge'],
  },
  stone: {
    name: 'Shardle',
    evolution: 'Geodane',
    domain: 'Rock cycle',
    element: 'Rock',
    level: 6,
    moves: ['Pebble Roll', 'Lava Drop', 'Sand Shield', 'Marble Crush'],
  },
  luna: {
    name: 'Horolune',
    evolution: 'Aeonwing',
    domain: 'Time & gravity',
    element: 'Cosmic',
    level: 8,
    moves: ['Star Dust', 'Peak Pulse', 'Slow Time', 'Orbit Shift'],
  },
}
