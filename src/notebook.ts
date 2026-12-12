import type { Game } from './game'
import { practiceDetail } from './practice'

import type { Entry } from './notes-save'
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
  const idea = root.querySelector('.note-idea')!
  idea.textContent = note.idea
  const practice = practiceDetail(g, note.id)
  if (practice?.prompt) {
    const ask = document.createElement('p')
    ask.textContent = `Your companion asks · ${practice.prompt}`
    idea.after(ask)
  }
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
