/**
 * The field contract. The world owns four fields (air, rising air, water, ground) and every body reads them
 * through this one interface. Bodies never invent their own wind or current.
 */
import type { Vec } from './num'

export type GroundKind = 'grass' | 'path' | 'rock' | 'sand' | 'mud' | 'water' | 'wall'

export interface GroundInfo {
  kind: GroundKind
  /** Uphill gradient, dimensionless (metres of rise per metre along x and y). */
  slope: Vec
  /** Traction ratio 0..1 against dry grass. */
  grip: number
  /** 0 dry .. 1 soaked. */
  wet: number
  /** Frost or snow on this ground, 0 or missing for none .. 1 for a thick coat. */
  white?: number
}

export interface Fields {
  /** Sim seconds. */
  readonly t: number
  /** Air velocity, m/s, at map point (x, y) and z metres above the ground. */
  wind(x: number, y: number, z: number): Vec
  /** The same wind at the same moment with nothing in its way (no shelter, no breath), to compare `wind` with. */
  open?(x: number, y: number, z: number): Vec
  /** Rising air, m/s, never negative. */
  rise(x: number, y: number, z: number): number
  /** Water surface velocity, m/s. Null on land. */
  current(x: number, y: number): Vec | null
  /** Water depth, metres. 0 on land. */
  depth(x: number, y: number): number
  ground(x: number, y: number): GroundInfo
}
