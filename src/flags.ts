import type { Game } from './game'
/** Origins' creature roster does not match the valley, so its entry points are off. Set true to bring it back. */
export const ORIGINS_ON = false
/** Battles happen in the valley itself (a ring on the ground, a panel at the bottom) and not on a separate screen. */
export const OVERWORLD_BATTLES = true
/**
 * The alpha shows a calm, smaller game: the skill tree, careers, contracts, Origins, the roadmap button and the
 * older field-book tabs are hidden, not removed. Add #full (or &full) to the page address to bring every old part back.
 */
export const ALPHA = !/[#&]full(?:&|$)/.test(globalThis.location?.hash ?? '')
/**
 * Whether the airship is offered yet. In the alpha it waits until the child has linked a first pattern page, so the
 * first steps stay in the valley with one question at a time; the full game offers it with the first friend. Every way
 * aboard asks this: the Skybound button, the K key, the map, the mooring in the world and a #skybound link.
 */
export const airshipOpen = (g: Game) => !ALPHA || ((g as { linked?: unknown[] }).linked?.length ?? 0) > 0 || !!g.sky?.seen?.boarded
