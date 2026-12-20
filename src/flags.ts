/** Origins' creature roster does not match the valley, so its entry points are off. Set true to bring it back. */
export const ORIGINS_ON = false
/** Battles happen in the valley itself (a ring on the ground, a panel at the bottom) and not on a separate screen. */
export const OVERWORLD_BATTLES = true
/**
 * The alpha shows a calm, smaller game: the skill tree, careers, contracts, Origins, the roadmap button and the
 * older field-book tabs are hidden, not removed. Add #full (or &full) to the page address to bring every old part back.
 */
export const ALPHA = !/[#&]full(?:&|$)/.test(globalThis.location?.hash ?? '')
