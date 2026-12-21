// A damaged save must never cost a child their game. These rules put right what one bad value can spoil (a kin's
// health, a place that is not a number, a kin this version does not know) and close off a save that was cut short.
// Pure, so the rules run in the node tests. src/game.ts calls them on load and keeps a copy of whatever was lost.
import { ids, maxHp, newGame, species, xpNeeded, type Game, type Id, type Mon } from './game'

/** A whole number between two bounds. Anything that is not a number at all becomes `or`. */
const whole = (n: unknown, least: number, most = Number.MAX_SAFE_INTEGER, or = least) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(most, Math.max(least, Math.floor(n))) : or

function mendMon(m: Mon): Mon {
  const out = { ...m }
  out.level = whole(m.level, species[m.id].level, 999)
  out.mastery = whole(m.mastery, 0, 3)
  out.battles = whole(m.battles, 0)
  out.xp = whole(m.xp, 0, xpNeeded(out) - 1)
  if (m.evolved !== undefined && (typeof m.evolved !== 'boolean' || (m.evolved && out.mastery !== 3))) delete out.evolved
  // Health that cannot be read is given back in full: the kin should not pay for the fault.
  out.hp = whole(m.hp, 0, maxHp(out), maxHp(out))
  return out
}

/**
 * Puts the parts every game needs in order, in place. Returns false when something the child would miss had to be
 * left out (a kin), so the caller can keep a copy of the save as it was. The save must have a list for its team.
 */
export function mend(g: Game): boolean {
  const fresh = newGame()
  const seen = new Set<Id>()
  let kept = true
  g.team = g.team.flatMap((m) => {
    if (!m || !ids.includes(m.id)) {
      kept = false
      return []
    }
    // The same kin twice is one kin.
    if (seen.has(m.id)) return []
    seen.add(m.id)
    return [mendMon(m)]
  })
  if (!g.team.length) {
    if (!ids.includes(g.lead)) g.lead = fresh.lead
  } else {
    if (!seen.has(g.lead)) g.lead = (g.team.find((m) => m.hp > 0) ?? g.team[0]).id
    const lead = g.team.find((m) => m.id === g.lead)!
    if (!lead.hp) lead.hp = 1
  }
  if (!Number.isFinite(g.position?.x) || !Number.isFinite(g.position?.y)) g.position = { ...fresh.position }
  g.bag = {
    berries: whole(g.bag?.berries, 0, undefined, fresh.bag.berries),
    orbs: whole(g.bag?.orbs, 0, undefined, fresh.bag.orbs),
  }
  if (typeof g.audio !== 'boolean') g.audio = true
  g.wins = whole(g.wins, 0)
  return kept
}

/**
 * A save whose end is missing: everything up to the last whole value, with the brackets it left open closed again.
 * Undefined when there is nothing to keep.
 */
export function closeOff(raw: string): string | undefined {
  const open: string[] = []
  let quoted = false,
    best: { at: number; tail: string } | undefined
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]
    if (quoted) {
      if (c === '\\') i++
      else if (c === '"') quoted = false
    } else if (c === '"') quoted = true
    else if (c === '{') open.push('}')
    else if (c === '[') open.push(']')
    else if (c === '}' || c === ']') open.pop()
    // Before a comma stands a whole value.
    else if (c === ',') best = { at: i, tail: open.slice().reverse().join('') }
  }
  // Every bracket is closed: whatever is wrong with it, it was not cut short.
  if (!best || !open.length) return undefined
  return raw.slice(0, best.at) + best.tail
}
