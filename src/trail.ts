export type Trail = { stars: number; dodged: boolean; insight?: boolean }

// A short cut straight to the foe gives neither a boost nor a free dodge.
export function trailEffect(t?: Trail) {
  const stars = t && Number.isInteger(t.stars) && t.stars >= 0 && t.stars <= 3 ? t.stars : 0
  const bonus = stars > 0 && t?.insight === true ? 4 : 0
  return {
    plus: 2 * stars + bonus,
    evade: !!t?.dodged && stars > 0,
    label: t ? stars + '★' + (bonus ? ' +4' : '') + ' · ' : '',
  }
}
