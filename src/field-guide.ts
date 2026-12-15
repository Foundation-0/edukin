import './field-guide.css'
import { canEncounter, howToMeet, shownName, species, type Game, type Id } from './game'
import {
  berryHealing,
  guard,
  readyProjects,
  missingNeeds,
  projectState,
  rank,
  skillNames,
  tellRange,
  type Skill,
} from './fieldwork'
import { type Project } from './projects'
import { sites, type Site } from './sites'
import { region, wild } from './land'
import { lessons } from './lessons'
import { icon, portrait, type Icon } from './art/icons'
import { worksite } from './art/worksites'
import { check, forward } from './hud'

const skills: Skill[] = ['observation', 'testing', 'prediction']
const badges: Record<Skill, Icon> = { observation: 'orb', testing: 'star', prediction: 'berry' }
const findMember = (g: Game, id: Id) => g.team.find((m) => m.id === id)
function benefit(g: Game, skill: Skill) {
  if (skill === 'observation') return 'You spot tells ' + (tellRange(g) / 16) + ' tiles away'
  if (skill === 'testing') return 'Shields block ' + guard(g) + ' damage'
  return 'Berries heal up to ' + berryHealing(g) + ' HP'
}
function perk(g: Game, skill: Skill) {
  if (skill === 'observation')
    return 'Spot tells one more tile away · ' + tellRange(g) / 16 + ' → ' + (tellRange(g) / 16 + 1) + ' tiles.'
  if (skill === 'testing') return 'Block 1 more damage with every shield.'
  return 'Restore 4 more HP with each berry.'
}
export function tabs(g: Game, field = false) {
  const count = readyProjects(g).length
  return `<div class="book-tabs"><button data-do="guide" aria-pressed="${!field}">Companions</button>
    <button data-do="fieldwork" aria-pressed="${field}">Fieldwork${count ? ' <i>' + count + ' ready</i>' : ''}</button></div>`
}
function backdrop(g: Game, p: Project, stage: 0 | 1 | 2) {
  return `<div class="worksite" aria-hidden="true"><img class="pixel landscape" alt="" src="${worksite(p.id, stage)}">${p.needs.map((n) => portrait(findMember(g, n.id) ?? n, 'helper')).join('')}</div>`
}
function needCost(g: Game, p: Project) {
  if (projectState(g, p) === 'done') return Infinity
  return missingNeeds(g, p).reduce((cost, n) => {
    const m = findMember(g, n.id)
    return cost + n.lesson - (m?.mastery ?? 0) + (m ? 0 : canEncounter(g, n.id) ? 1 : 4)
  }, 0)
}
export function nextSite(g: Game, id: Id) {
  return sites
    .filter((s) => s.project.needs.some((n) => n.id === id) && projectState(g, s.project) !== 'done')
    .sort((a, b) => needCost(g, a.project) - needCost(g, b.project))[0]
}
function nextHint(g: Game, p: Project) {
  const needs = missingNeeds(g, p)
  const n = needs.find((n) => findMember(g, n.id)) ?? needs[0]
  const partner = findMember(g, n.id)
  if (partner) return 'Learn ' + lessons[n.id][partner.mastery].title
  if (g.curiosity) return 'Notice ' + species[n.id].name + ' first'
  return canEncounter(g, n.id) ? 'Meet ' + species[n.id].name : 'Collect three species'
}
export function projectLink(g: Game, site: Site) {
  const p = site.project
  return `<button class="project-link" data-do="project:${p.id}">${icon(badges[p.skill])}
    <span><strong>${p.title}</strong><small>Fieldwork · ${projectState(g, p) === 'ready' ? 'Ready to visit' : nextHint(g, p)}</small></span>${forward}</button>`
}
export function fieldGuide(g: Game) {
  const sorted = [...sites].sort((a, b) => needCost(g, a.project) - needCost(g, b.project))
  const finished = g.completedProjects.length
  return `${tabs(g, true)}
    <div class="lineup"><b>Team skills</b><span>${finished} / ${sites.length} projects</span></div>
    <div class="skills">${skills
      .map((skill) => {
        const r = rank(g, skill)
        return `<div class="skill skill-${skill}">${icon(badges[skill])}<strong>${skillNames[skill]}</strong>
        <span class="diamonds" role="img" aria-label="Rank ${r} of 2"><i class="${r > 0 ? 'earned' : ''}"></i><i class="${r > 1 ? 'earned' : ''}"></i></span>
        <small>${benefit(g, skill)}</small></div>`
      })
      .join('')}</div>
    <p class="work-intro">${finished === sites.length ? 'All six projects complete! Revisit a flag to see what changed.' : 'Pair two companions at a flag. Each project gives both 3 XP and raises one team skill.'}</p>
    <div class="projects">${sorted
      .map((site) => {
        const p = site.project,
          state = projectState(g, p)
        const hint =
          state === 'ready' ? 'Visit ' + region(site) : state === 'done' ? 'Complete' : nextHint(g, p)
        return `<button class="project-card ${state}" data-do="project:${p.id}">
        ${backdrop(g, p, state === 'done' ? 2 : 0)}
        <span class="skill-mark">${icon(badges[p.skill])}${skillNames[p.skill]}</span>
        <strong>${p.title}</strong><small>${state === 'done' ? check : ''}${hint}</small>
      </button>`
      })
      .join('')}</div>`
}
export function projectBrief(g: Game, site: Site, here: boolean) {
  const p = site.project,
    state = projectState(g, p)
  const partnerRows = p.needs
    .map((n) => {
      const m = findMember(g, n.id),
        s = species[n.id]
      const known = m && m.mastery >= n.lesson
      const needed = lessons[n.id][n.lesson - 1].title
      let cmd = 'prepare:' + n.id + ':' + p.id,
        label = 'Review ' + needed
      if (!m && g.curiosity) {
        cmd = 'fieldbook:companions'
        label = howToMeet(g, n.id)
      } else if (!m) {
        const available = canEncounter(g, n.id)
        cmd = available ? 'find:' + n.id + ':' + p.id : 'guide'
        label = available
          ? 'Find in ' + region(wild.find((w) => w.id === n.id)!)
          : 'Collect three species first'
      } else if (!known) {
        label = 'Learn ' + lessons[n.id][m.mastery].title
      }
      return `<button class="requirement ${known ? 'met' : ''}" data-do="${cmd}">
      ${portrait(m ?? n)}<span><strong>${m ? shownName(m) : s.name}</strong><small>${label}</small>
      ${!known && (!m || m.mastery < n.lesson - 1) ? '<small>Goal · ' + needed + '</small>' : ''}</span>${known ? check : forward}</button>`
    })
    .join('')
  const ready = state === 'ready'
  return `${backdrop(g, p, 0)}
    <div class="project-meta">${icon(badges[p.skill])} ${skillNames[p.skill]} <span>${region(site)}</span></div>
    <p>${p.story}</p>
    <div class="requirements">${partnerRows}</div>
    <div class="work-benefit">${perk(g, p.skill)} <b>+3 XP each</b></div>
    ${ready ? `<button class="action" data-do="${here ? 'begin' : 'visit'}:${p.id}">${here ? 'Start project' : 'Walk to ' + region(site)}</button>` : ''}`
}
export function taskStep(g: Game, p: Project, index: 0 | 1) {
  const step = p.steps[index]
  return `${backdrop(g, p, index)}
    <div class="project-meta">${icon(badges[p.skill])} ${skillNames[p.skill]} <span>Step ${index + 1} of 2</span></div>
    <p class="task-context">${index ? p.steps[0].why : p.story}</p>
    <p class="task-question">${step.question}</p>
    <div class="task-choices">${step.choices.map((choice, i) => `<button data-choice="${i}"><span aria-hidden="true">${'ABC'[i]}</span>${choice}</button>`).join('')}</div>
    <p class="task-hint" role="status"></p>`
}
export function results(g: Game, p: Project, reward?: string) {
  const team = p.needs.map((n) => shownName(findMember(g, n.id)!))
  return `${backdrop(g, p, 2)}
    <div class="project-meta">${icon('star')}${reward ? 'Project complete!' : 'Completed'}<span>${team.join(' & ')}</span></div>
    <p>${p.outcome}</p>
    ${reward ? '<p class="task-context">' + p.steps[1].why + '</p>' : ''}
    <div class="work-benefit earned-perk"><b>${reward || skillNames[p.skill] + ' · Rank ' + rank(g, p.skill)}</b>${benefit(g, p.skill)}</div>
    <details class="moves"><summary>Field notes</summary>${p.steps.map((step) => `<p><b>${step.choices[step.answer]}</b></p><p>${step.why}</p>`).join('')}</details>
    <button class="action" data-do="fieldwork">View team skills</button>`
}
