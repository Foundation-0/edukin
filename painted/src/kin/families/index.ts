import type { Family } from '../types'
import { gale } from './gale'
import { dew } from './dew'
import { pip } from './pip'
export type KinId = 'pip' | 'dew' | 'gale'
export const FAMILIES = { gale, dew, pip } as unknown as Record<KinId, Family>
