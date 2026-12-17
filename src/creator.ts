// The character creator: a new player picks how their explorer looks before setting off. Settings opens it again.
import './creator.css'
import { explorer, swatch } from './art/explorer'
import { closeIcon } from './hud'
import { choicesFor, randomLook, type Look, type Part } from './look'

type Direction = 'down' | 'right' | 'up' | 'left'
const turns: Direction[] = ['down', 'left', 'up', 'right']

const groups: { part: Part; title: string; swatches?: boolean }[] = [
  { part: 'body', title: 'I am a' },
  { part: 'skin', title: 'Skin', swatches: true },
  { part: 'hair', title: 'Hair style' },
  { part: 'hairColor', title: 'Hair colour', swatches: true },
  { part: 'outfit', title: 'Outfit' },
  { part: 'color', title: 'Outfit colour', swatches: true },
  { part: 'hat', title: 'On your head' },
]

export type CreatorOptions = {
  /** A new game: the button reads Start exploring and there is no going back to an old look. */
  first: boolean
  reduced: () => boolean
  /** Called with every change, so the world can show it at once. */
  changed?: (look: Look) => void
  done: (look: Look) => void
}

/** Fills a modal panel with the creator. Returns the look being edited. */
export function renderCreator(panel: HTMLElement, start: Look, opts: CreatorOptions): Look {
  const look: Look = { ...start }
  let facing = 0,
    frame = 0
  panel.classList.add('creator')
  panel.setAttribute('aria-label', opts.first ? 'Create your explorer' : 'Change your look')
  panel.innerHTML = `<header class="panel-title"><h1>${opts.first ? 'Who is exploring?' : 'Change your look'}</h1>
    ${opts.first ? '' : `<button data-do="close" aria-label="Close">${closeIcon}</button>`}</header>
    <div class="panel-body cc-body">
      ${opts.first ? '<p class="cc-intro">Make an explorer that feels like you. You can change it any time in Settings.</p>' : ''}
      <div class="cc-side">
      <div class="cc-stage">
        <button class="cc-turn" data-cc-turn="-1" aria-label="Turn left">◀</button>
        <canvas class="cc-preview pixel" width="30" height="38" role="img" aria-label="Your explorer"></canvas>
        <button class="cc-turn" data-cc-turn="1" aria-label="Turn right">▶</button>
      </div>
      <div class="cc-actions">
        <button type="button" class="action secondary" data-cc-random>Surprise me</button>
        <button type="button" class="action" data-cc-done>${opts.first ? 'Start exploring' : 'Done'}</button>
      </div>
      </div>
      <div class="cc-options">
      ${groups
        .map(
          (g) => `<fieldset class="cc-group${g.swatches ? ' cc-swatches' : ''}"><legend>${g.title}</legend>
        ${choicesFor(g.part)
          .map(
            (c) =>
              `<button type="button" class="cc-choice" data-cc="${g.part}:${c.id}" aria-label="${g.title}: ${c.label}" title="${c.label}">${
                g.swatches
                  ? `<span class="cc-dot" style="background:${swatch(g.part as 'skin', c.id)}"></span><span class="cc-name">${c.label}</span>`
                  : c.label
              }</button>`,
          )
          .join('')}</fieldset>`,
        )
        .join('')}
      </div>
    </div>`
  const preview = panel.querySelector<HTMLCanvasElement>('.cc-preview')!
  const ctx = preview.getContext('2d')!
  const draw = () => {
    ctx.clearRect(0, 0, 30, 38)
    ctx.drawImage(explorer(turns[facing], frame, look), 0, 0)
  }
  const sync = () => {
    for (const b of panel.querySelectorAll<HTMLButtonElement>('[data-cc]')) {
      const [part, id] = b.dataset.cc!.split(':')
      b.setAttribute('aria-pressed', String(look[part as Part] === id))
    }
    draw()
  }
  panel.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-cc],[data-cc-turn],[data-cc-random],[data-cc-done]')
    if (!t) return
    if (t.dataset.cc) {
      const [part, id] = t.dataset.cc.split(':')
      ;(look as Record<Part, string>)[part as Part] = id
    } else if (t.dataset.ccTurn) {
      facing = (facing + Number(t.dataset.ccTurn) + turns.length) % turns.length
    } else if (t.hasAttribute('data-cc-random')) {
      Object.assign(look, randomLook())
    } else {
      opts.done({ ...look })
      return
    }
    sync()
    opts.changed?.({ ...look })
  })
  // The preview walks on the spot, unless motion is reduced.
  let step = 0
  const timer = window.setInterval(() => {
    if (!preview.isConnected) return window.clearInterval(timer)
    if (opts.reduced()) {
      if (frame) (frame = 0), draw()
      return
    }
    step++
    frame = [1, 0, 2, 0][step % 4]
    draw()
  }, 220)
  sync()
  return look
}
