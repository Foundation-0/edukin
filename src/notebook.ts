import type { Game } from './game'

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

export function notebook(root: HTMLElement, g: Game, note: Entry | undefined, save: () => void) {
  if (!note) {
    root.innerHTML =
      '<p>Pick a skill and open its field notebook to plan something you can try. Your notes stay in this browser.</p>'
    for (const entry of g.notes ?? []) {
      const row = document.createElement('button')
      row.className = 'note-entry'
      row.dataset.do = 'note:' + entry.id
      const heading = document.createElement('strong')
      heading.textContent = entry.topic
      row.append(heading, document.createTextNode((entry.finding || entry.plan).slice(0, 90)))
      root.append(row)
    }
    root.insertAdjacentHTML('beforeend', '<button class="action" data-do="skills">Explore skills</button>')
    return
  }
  root.innerHTML = `<h2></h2><p class="note-idea"></p>
    <label>What will you try? <textarea maxlength="1200" rows="3" placeholder="My prediction and what I’ll change"></textarea></label>
    <label>What happened? <textarea maxlength="1200" rows="4" placeholder="Measurements, things I noticed and my next question"></textarea></label>
    <p>This notebook stays in this browser. Personal notes don’t grant levels or credentials.</p>
    <button class="action" data-do="notes">All notes</button>`
  root.querySelector('h2')!.textContent = note.topic
  root.querySelector('.note-idea')!.textContent = note.idea
  const [plan, finding] = root.querySelectorAll('textarea')
  plan.value = note.plan
  finding.value = note.finding
  root.oninput = () => {
    const list = (g.notes ?? []).filter((n) => n.id !== note.id)
    if (plan.value.trim() || finding.value.trim())
      list.unshift({ ...note, plan: plan.value, finding: finding.value })
    g.notes = list
    save()
  }
}
