export type Entry = { id: string; topic: string; idea: string; plan: string; finding: string }
export function restoreNotes(notes: unknown): Entry[] {
  if (!Array.isArray(notes)) return []
  const seen = new Set<string>()
  return notes
    .filter((n) => {
      if (!n || typeof n.id !== 'string' || !/^[a-z0-9-]{1,48}$/i.test(n.id) || seen.has(n.id)) return false
      if (![n.topic, n.idea, n.plan, n.finding].every((x) => typeof x === 'string' && x.length <= 1200))
        return false
      seen.add(n.id)
      return true
    })
    .slice(0, 100)
}
