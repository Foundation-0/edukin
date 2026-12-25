/** Who there is. Each family adds two lines here: its import and its name in the list. */
import type { Family } from '../types'
import { hark } from './hark'
import { gale } from './gale'
import { dew } from './dew'
import { volt } from './volt'
import { stone } from './stone'
import { luna } from './luna'
import { ember } from './ember'
import { pip } from './pip'

export type KinId = 'pip' | 'ember' | 'dew' | 'volt' | 'stone' | 'luna' | 'gale' | 'hark'

export const FAMILIES = {
  ember,
  gale,
  hark,
  dew,
  volt,
  stone,
  luna,
  pip,
} as unknown as Record<KinId, Family>
