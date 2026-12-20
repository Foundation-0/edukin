// What is on the screen besides the valley: who is with you, what your hands can do here, what the kin say,
// the talk about a wonder, and the close look. Plain DOM; nothing here knows the rules of the game.
import type { Knack, KinId, Wonder } from './content'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

export interface Chip {
  id: KinId
  name: string
  lead: boolean
  /** 0 to 1, and the words beside it ("31°", "4 cups"). */
  gauge: number
  label: string
  /** It has something it wants to ask. */
  asks: boolean
}
export interface Hands {
  act(down: boolean): void
  up(down: boolean): void
  look(): void
  talk(): void
  swap(id?: KinId): void
  sound(): void
  notes(): void
}
/** One page of the notebook: something that surprised a kin, and, once talked through, its own telling of it. */
export interface Note {
  title: string
  who: string
  /** Missing while the kin is still wondering. */
  told?: string
  knack?: Knack
}

export function createHud(root: HTMLElement, portraits: Record<KinId, HTMLCanvasElement>, hands: Hands) {
  const top = el('div', 'top'),
    chips = el('div', 'chips'),
    tools = el('div', 'tools'),
    clock = el('span', 'clock'),
    home = el('a', 'home', 'Home'),
    sound = el('button', 'sound'),
    tip = el('div', 'tip'),
    book = el('button', 'book', 'Notes'),
    notes = el('div', 'notes'),
    say = el('div', 'say'),
    prompt = el('div', 'prompt'),
    pad = el('div', 'pad'),
    tell = el('div', 'tell'),
    lens = el('div', 'lens'),
    lensView = el('canvas'),
    lensWords = el('p')
  // The way out is its own button. The game saves as the page closes, so leaving loses nothing.
  home.href = '../index.html'
  home.title = 'Back to the front page'
  tip.hidden = true
  say.hidden = tell.hidden = lens.hidden = notes.hidden = true
  say.setAttribute('role', 'status')
  lens.append(lensView, lensWords)
  sound.addEventListener('click', hands.sound)
  book.addEventListener('click', hands.notes)
  book.title = 'What we know so far (N)'
  tools.append(book, sound, home)
  top.append(chips, tools, clock)
  root.append(top, tip, lens, say, prompt, pad, notes, tell)

  const button = (label: string, key: string, cls: string) => {
    const b = el('button', cls)
    b.append(el('span', '', label), el('kbd', '', key))
    pad.append(b)
    return b
  }
  const hold = (b: HTMLButtonElement, fn: (down: boolean) => void) => {
    b.addEventListener('pointerdown', (e) => {
      try {
        b.setPointerCapture(e.pointerId)
      } catch {}
      fn(true)
    })
    for (const type of ['pointerup', 'pointercancel'] as const) b.addEventListener(type, () => fn(false))
    b.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  const talk = button('Talk', 'T', 'small talk'),
    look = button('Look close', 'L', 'small'),
    up = button('Jump', 'Space', 'round'),
    act = button('Hug', 'E', 'round big')
  hold(act, hands.act)
  hold(up, hands.up)
  look.addEventListener('click', hands.look)
  talk.addEventListener('click', hands.talk)
  talk.hidden = true

  let sayTimer = 0,
    chipKey = ''
  return {
    lensView,
    /** What the act button would do here, in a few words; and the same for the button's own label. */
    prompt(text: string, verb: string) {
      if (prompt.textContent !== text) prompt.textContent = text
      prompt.classList.toggle('on', !!text)
      const label = act.firstElementChild!
      if (label.textContent !== verb) label.textContent = verb
    },
    up(label: string) {
      const span = up.firstElementChild!
      if (span.textContent !== label) span.textContent = label
    },
    say(who: string, text: string, seconds = 6) {
      say.replaceChildren(el('b', '', who), el('span', '', text))
      say.hidden = false
      clearTimeout(sayTimer)
      sayTimer = window.setTimeout(() => (say.hidden = true), seconds * 1000)
    },
    hush() {
      clearTimeout(sayTimer)
      say.hidden = true
    },
    /** The little walking tip at the top; it fades out when given nothing. */
    tip(text: string | undefined) {
      if (text) {
        tip.textContent = text
        tip.hidden = false
        tip.classList.remove('gone')
      } else if (!tip.hidden) {
        tip.classList.add('gone')
        setTimeout(() => (tip.hidden = tip.classList.contains('gone')), 900)
      }
    },
    /** `running` is whether the browser has let sound start. Until it has, say how to hear the valley. */
    sound(on: boolean, running = true) {
      const waiting = on && !running,
        key = waiting ? 'wait' : on ? 'on' : 'off'
      if (sound.dataset.shown !== key) {
        sound.dataset.shown = key
        if (waiting) {
          const more = el('span', 'more', ' the valley')
          sound.replaceChildren('Tap to hear', more)
        } else sound.textContent = on ? 'Sound on' : 'Sound off'
      }
      sound.setAttribute('aria-pressed', String(on))
    },
    clock(text: string) {
      if (clock.textContent !== text) clock.textContent = text
    },
    kin(list: Chip[]) {
      // Rebuilt only when who is here changes; the gauges are moved every time.
      const key = list.map((c) => c.id + (c.lead ? '*' : '') + (c.asks ? '?' : '')).join(',')
      if (key !== chipKey) {
        chipKey = key
        chips.replaceChildren(
          ...list.map((c) => {
            const b = el('button', 'chip' + (c.lead ? ' lead' : '')),
              face = el('canvas'),
              art = portraits[c.id]
            face.width = art.width
            face.height = art.height
            face.getContext('2d')!.drawImage(art, 0, 0)
            const words = el('div')
            words.append(el('b', '', c.name), el('i'), el('span'))
            b.append(face, words)
            if (c.asks) b.append(el('em', '', '?'))
            // A tap makes this kin the one that acts. A tap on the one already acting, if it has a question, hears it.
            b.addEventListener('click', () => (c.asks && c.lead ? hands.talk() : hands.swap(c.id)))
            return b
          }),
        )
        talk.hidden = !list.some((c) => c.asks)
      }
      list.forEach((c, i) => {
        const b = chips.children[i] as HTMLElement
        b.querySelector('i')!.style.setProperty('--fill', String(Math.max(0, Math.min(1, c.gauge))))
        b.querySelector('i')!.dataset.kin = c.id
        const span = b.querySelector('span')!
        if (span.textContent !== c.label) span.textContent = c.label
      })
    },
    lens(words: string | undefined) {
      lens.hidden = words === undefined
      if (words !== undefined && lensWords.textContent !== words) lensWords.textContent = words
    },
    get talking() {
      return !tell.hidden
    },
    get reading() {
      return !notes.hidden
    },
    /**
     * The notebook: what the kin have wondered at, and each one's own telling once it has been talked through.
     * It keeps no score. `more` says there are things in the valley nobody has asked about yet.
     */
    notes(list: Note[] | undefined, more = false) {
      notes.hidden = !list
      book.setAttribute('aria-expanded', String(!!list))
      if (!list) return
      const head = el('header'),
        shut = el('button', 'leave', 'Close')
      shut.addEventListener('click', hands.notes)
      head.append(el('b', '', 'What we know'), shut)
      const pages = list.map((n) => {
        const page = el('section', n.told ? '' : 'open')
        page.append(el('h3', '', n.title))
        if (n.told) {
          page.append(el('p', '', n.told), el('i', '', 'as ' + n.who + ' tells it'))
          if (n.knack) {
            const card = el('p', 'knack')
            card.append(el('b', '', n.knack.name), el('span', '', ' ' + n.knack.does))
            page.append(card)
          }
        } else
          page.append(el('p', '', n.who + ' is still wondering about this. Talk it over whenever you like.'))
        return page
      })
      const last = el(
        'p',
        'more',
        !list.length
          ? 'Nothing yet. When something surprises one of the kin, its question lands here.'
          : more
            ? 'There is more out here that nobody has asked about yet.'
            : 'Every why so far has a telling. The valley has not run out, though.',
      )
      notes.replaceChildren(head, ...pages, last)
      notes.scrollTop = 0
    },
    /**
     * The talk about one wonder. The kin asks; each answer is tried out and the kin says how it went. An answer
     * that does not fit is struck through and the others stay. `done` is called once the kin has told it back.
     */
    tell(
      w: Wonder,
      name: string,
      knack: Knack,
      done: (finished: boolean) => void,
      answered?: (fits: boolean) => void,
    ) {
      let at = 0
      const tried = new Set<string>()
      const close = (finished: boolean) => {
        tell.hidden = true
        done(finished)
      }
      const leave = () => {
        const b = el('button', 'leave', 'Later')
        b.addEventListener('click', () => close(false))
        return b
      }
      const face = () => {
        const c = el('canvas', 'face'),
          art = portraits[w.kin]
        c.width = art.width
        c.height = art.height
        c.getContext('2d')!.drawImage(art, 0, 0)
        return c
      }
      const ask = () => {
        const step = w.steps[at],
          head = el('header'),
          list = el('div', 'choices')
        head.append(face(), el('b', '', name), el('p', '', step.ask))
        // The answer that fits is not always in the same place.
        const order = step.choices.map((_, i) => (i + w.id.length * 7 + at * 5 + 1) % step.choices.length)
        for (const i of order) {
          const c = step.choices[i],
            b = el('button', tried.has(c.say) ? 'tried' : '', c.say)
          b.addEventListener('click', () => answer(c))
          list.append(b)
        }
        tell.replaceChildren(head, list, leave())
      }
      const answer = (c: (typeof w.steps)[number]['choices'][number]) => {
        const head = el('header'),
          next = el('button', 'next')
        head.append(face(), el('b', '', name), el('p', '', c.back))
        answered?.(!!c.fits)
        if (c.fits) {
          at++
          tried.clear()
          next.textContent = at < w.steps.length ? 'Go on' : 'So...'
          next.addEventListener('click', at < w.steps.length ? ask : retell)
        } else {
          tried.add(c.say)
          next.textContent = 'Think again'
          next.addEventListener('click', ask)
        }
        tell.replaceChildren(head, next)
        next.focus()
      }
      const retell = () => {
        const head = el('header'),
          card = el('div', 'knack'),
          ok = el('button', 'next', 'Off we go')
        head.append(face(), el('b', '', name), el('p', '', w.retold))
        card.append(el('b', '', name + ' can now do this: ' + knack.name), el('p', '', knack.does))
        ok.addEventListener('click', () => close(true))
        tell.replaceChildren(head, card, ok)
        ok.focus()
      }
      tell.hidden = false
      ask()
    },
  }
}
export type Hud = ReturnType<typeof createHud>
