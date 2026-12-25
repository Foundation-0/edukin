// The character creator: a new player picks how their explorer looks before setting off. Settings opens it again.
import './creator.css'
import { explorer, swatch } from './art/explorer'
import { creature } from './art/creatures'
import { tuftArt } from './art/play'
import { closeIcon } from './hud'
import { choicesFor, randomLook, type Look, type Part } from './look'

type Direction = 'down' | 'right' | 'up' | 'left'
const turns: Direction[] = ['down', 'left', 'up', 'right']

/**
 * The rows. A colour is a dot, a shape is a picture: `shows` is the part of the explorer (left, top, 24 by 24) that a
 * hair style, an outfit or a hat is about, so a child chooses by looking and not by reading.
 */
const groups: { part: Part; title: string; swatches?: boolean; shows?: [number, number] }[] = [
  { part: 'body', title: 'I am a' },
  { part: 'skin', title: 'Skin', swatches: true },
  { part: 'hair', title: 'Hair style', shows: [3, 0] },
  { part: 'hairColor', title: 'Hair colour', swatches: true },
  { part: 'outfit', title: 'Outfit', shows: [3, 14] },
  { part: 'color', title: 'Outfit colour', swatches: true },
  { part: 'hat', title: 'On your head', shows: [3, 0] },
]

export type CreatorOptions = {
  /** A new game: the button reads Start exploring and there is no going back to an old look. */
  first: boolean
  reduced: () => boolean
  /** Every choice makes a small sound: one for a choice, one for a turn, one for a surprise. */
  play?: (sound: 'pick' | 'rustle' | 'catch') => void
  done: (look: Look) => void
}

/** Fills a modal panel with the creator. Returns the look being edited. */
export function renderCreator(panel: HTMLElement, start: Look, opts: CreatorOptions): Look {
  const look: Look = { ...start }
  let facing = 0,
    frame = 0
  let ducked = performance.now()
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
        <canvas class="cc-ears pixel" width="30" height="34" aria-hidden="true"></canvas>
      </div>
      <div class="cc-actions">
        <button type="button" class="action secondary" data-cc-random>Surprise me</button>
        <button type="button" class="action" data-cc-done>${opts.first ? 'Start exploring' : 'Done'}</button>
      </div>
      </div>
      <div class="cc-options">
      ${groups
        .map(
          (g) => `<fieldset class="cc-group${g.swatches ? ' cc-swatches' : ''}${g.shows ? ' cc-pictures' : ''}"><legend>${g.title}</legend>
        ${choicesFor(g.part)
          .map(
            (c) =>
              `<button type="button" class="cc-choice" data-cc="${g.part}:${c.id}" aria-label="${g.title}: ${c.label}" title="${c.label}">${
                g.swatches
                  ? `<span class="cc-dot" style="background:${swatch(g.part as 'skin', c.id)}"></span><span class="cc-name">${c.label}</span>`
                  : g.shows
                    ? `<canvas class="pixel" width="24" height="24" aria-hidden="true"></canvas><span>${c.label}</span>`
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
      const shows = groups.find((g) => g.part === part)?.shows
      if (!shows) continue
      // The picture is this explorer with that one thing changed. Only the hats wear a hat: it would hide the hair.
      const pen = b.querySelector('canvas')!.getContext('2d')!
      pen.clearRect(0, 0, 24, 24)
      pen.drawImage(explorer('down', 0, { ...look, hat: 'none', [part]: id } as Look), -shows[0], -shows[1])
    }
    draw()
  }
  /** The explorer likes it: one small hop on the spot. */
  const hop = (delay = 0) => {
    if (opts.reduced()) return
    preview.animate(
      [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.08, 0.9)', offset: 0.2 },
        { transform: 'translateY(-8px) scale(0.96, 1.05)', offset: 0.55 },
        { transform: 'scale(1.05, 0.94)', offset: 0.88 },
        { transform: 'scale(1, 1)' },
      ],
      { duration: 260, delay, easing: 'ease-out' },
    )
  }
  /** Once round, quickly, and back to where they were facing. */
  const spin = () => {
    if (opts.reduced()) return
    const from = facing
    for (let i = 1; i <= 4; i++)
      window.setTimeout(() => {
        // A turn button pressed meanwhile has the last word.
        if (facing !== (from + i - 1) % 4) return
        facing = (from + i) % 4
        draw()
      }, i * 80)
    hop(330)
  }
  panel.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-cc],[data-cc-turn],[data-cc-random],[data-cc-done]')
    if (!t) return
    ducked = performance.now()
    if (t.dataset.cc) {
      const [part, id] = t.dataset.cc.split(':')
      ;(look as Record<Part, string>)[part as Part] = id
      opts.play?.('pick')
      hop()
    } else if (t.dataset.ccTurn) {
      facing = (facing + Number(t.dataset.ccTurn) + turns.length) % turns.length
      opts.play?.('rustle')
    } else if (t.hasAttribute('data-cc-random')) {
      Object.assign(look, randomLook())
      opts.play?.('catch')
      spin()
    } else {
      opts.done({ ...look })
      return
    }
    sync()
  })
  // Somebody is watching from the grass. Now and then two leaf ears and a pair of eyes come up at the edge of the
  // picture, look, and go down again, and any button sends them down at once. Nothing says who it is: the child will
  // meet those ears again in the meadow.
  const ears = panel.querySelector<HTMLCanvasElement>('.cc-ears')!,
    pen = ears.getContext('2d')!,
    kin = creature('pip')
  let risen = 0,
    drawn = false
  const peek = (now: number) => {
    if (!ears.isConnected) return
    const t = (now - ducked) / 1000
    // Up a little after four seconds of quiet, for two seconds, and again every six. With less movement they stay.
    const want = opts.reduced() ? 1 : t > 4 && (t - 4) % 6 < 2.2 ? 1 : 0
    const next = opts.reduced() ? 1 : risen + (want - risen) * (want ? 0.12 : 0.35)
    if (Math.abs(next - risen) > 0.004 || !drawn) {
      risen = next
      drawn = true
      pen.clearRect(0, 0, 30, 34)
      const show = Math.round(24 * risen)
      if (show > 0) pen.drawImage(kin, 0, 0, kin.width, show, Math.round(15 - kin.width / 2), 29 - show, kin.width, show)
      pen.drawImage(tuftArt(), 2, 19)
    }
    requestAnimationFrame(peek)
  }
  requestAnimationFrame(peek)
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
