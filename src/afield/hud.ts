// What is on the screen besides the valley: who is with you, what your hands can do here, what the kin say,
// the talk about a wonder, and the close look. Plain DOM; nothing here knows the rules of the game.
import type { Choice, Knack, KinId, Wonder } from './content'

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
  /** Talks over a question: the tapped kin's own, or with nobody named, the one that comes first. */
  talk(who?: KinId): void
  swap(id?: KinId): void
  sound(): void
  notes(): void
}
/** A place on the screen, in its own pixels from the top left. */
export interface Spot {
  x: number
  y: number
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
    lensNames = el('div', 'names'),
    lensWords = el('p'),
    showView = el('canvas'),
    showNames = el('div', 'names'),
    show = el('div', 'show'),
    ring = el('div', 'stick'),
    knob = el('i')
  // The way out is its own button. The game saves as the page closes, so leaving loses nothing.
  home.href = '../index.html'
  home.title = 'Back to the front page'
  tip.hidden = true
  say.hidden = tell.hidden = lens.hidden = notes.hidden = true
  say.setAttribute('role', 'status')
  tell.setAttribute('role', 'dialog')
  tell.tabIndex = -1
  lens.append(lensView, lensNames, lensWords)
  show.append(showView, showNames)
  ring.hidden = true
  ring.append(knob)
  sound.addEventListener('click', hands.sound)
  book.addEventListener('click', hands.notes)
  book.title = 'What we know so far (N)'
  tools.append(book, sound, home)
  top.append(chips, tools, clock)
  root.append(ring, top, tip, lens, prompt, say, pad, notes, tell)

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
    look = button('Look close', 'L', 'small look'),
    up = button('Jump', 'Space', 'round jump'),
    act = button('Hug', 'E', 'round big')
  hold(act, hands.act)
  hold(up, hands.up)
  look.addEventListener('click', hands.look)
  talk.addEventListener('click', () => hands.talk())
  talk.hidden = true

  // ---- Coming and going. A panel rises in and fades out; it is `hidden` only once it has gone. ----
  const leaving = new Map<HTMLElement, number>()
  const enter = (e: HTMLElement) => {
    clearTimeout(leaving.get(e))
    leaving.delete(e)
    e.classList.remove('out')
    e.inert = false
    e.hidden = false
  }
  const leave = (e: HTMLElement) => {
    if (e.hidden || leaving.has(e)) return
    e.classList.add('out')
    e.inert = true
    leaving.set(
      e,
      window.setTimeout(() => {
        leaving.delete(e)
        e.hidden = true
        e.classList.remove('out')
      }, 130),
    )
  }
  const shown = (e: HTMLElement) => !e.hidden && !leaving.has(e)

  /** Names under the two halves of a close look, or one in the middle. */
  const names = (box: HTMLElement, list: readonly string[]) => {
    if (box.childElementCount !== list.length) box.replaceChildren(...list.map(() => el('span')))
    list.forEach((t, i) => {
      if (box.children[i].textContent !== t) box.children[i].textContent = t
    })
  }

  // ---- Words that belong to a place in the valley stand beside it. ----
  let sayBox = { w: 0, h: 0 },
    promptBox = { w: 0, h: 0 },
    /** Where the top bar ends, and the right and lower edge of the close look: words keep clear of them. */
    under = 0,
    lensEnd = { x: 0, y: 0 }
  // The bar is one row, two or three, with the kin who are along and the width of the screen.
  const measure = new ResizeObserver(() => {
    under = top.offsetTop + top.offsetHeight
    root.style.setProperty('--under', under + 'px')
    lensEnd = { x: lens.offsetLeft + lens.offsetWidth, y: lens.offsetTop + lens.offsetHeight }
  })
  measure.observe(top)
  measure.observe(lens)
  const upright = () => innerWidth <= 560
  /** What the top bar and the round buttons cover, so that words keep clear of them. */
  const roomFor = (w: number, h: number, s: Spot, below: boolean): Spot => {
    const edge = 12 + w / 2,
      close = shown(lens),
      x = Math.max(close && !upright() ? lensEnd.x + 8 + w / 2 : edge, Math.min(innerWidth - edge, s.x)),
      top = !upright() ? 66 : close && x - w / 2 < lensEnd.x + 8 ? lensEnd.y + 8 : Math.max(116, under + 3),
      // The buttons stand in the lower right corner: words that would run into them stop above.
      foot = innerHeight - (upright() ? 206 : x + w / 2 > innerWidth - 220 ? 190 : 20),
      y = below ? Math.max(top, Math.min(foot - h, s.y)) : Math.max(top + h, Math.min(foot, s.y))
    return { x: Math.round(x), y: Math.round(y) }
  }

  let sayTimer = 0,
    chipKey = ''
  return {
    lensView,
    /** What the act button would do here, in a few words; and the same for the button's own label. */
    prompt(text: string, verb: string) {
      // With nothing to say it only fades: the old words stay in it until it has gone.
      if (text && prompt.textContent !== text) {
        prompt.textContent = text
        promptBox = { w: prompt.offsetWidth, h: prompt.offsetHeight }
      }
      prompt.classList.toggle('on', !!text)
      const label = act.firstElementChild!
      if (label.textContent !== verb) label.textContent = verb
    },
    /** Puts the prompt at the foot of the thing it names, or at the bottom of the screen if that is out of sight. */
    promptAt(s: Spot | undefined) {
      // Words that are fading out stay where they were read.
      if (!s && !prompt.classList.contains('on')) return
      prompt.classList.toggle('there', !!s)
      if (!s) return
      const p = roomFor(promptBox.w, promptBox.h, s, true)
      prompt.style.setProperty('--x', p.x + 'px')
      prompt.style.setProperty('--y', p.y + 'px')
    },
    /**
     * The big button: whether it has anything to do here, and, while it is doing it, how far along that is (0 to 1),
     * which fills a ring round it.
     */
    acting(ready: boolean, done: number | undefined) {
      act.classList.toggle('idle', !ready)
      act.classList.toggle('busy', done !== undefined)
      if (done !== undefined) act.style.setProperty('--done', done.toFixed(3))
    },
    /**
     * The walking stick, drawn where the thumb came down: the ring there, the knob under the thumb. With `true` the
     * ring waits at the lower left and shows the push that walks; with nothing it goes.
     */
    stick(at: (Spot & { dx: number; dy: number }) | true | undefined) {
      if (!at) return leave(ring)
      ring.classList.toggle('hint', at === true)
      if (at !== true) {
        ring.style.left = at.x + 'px'
        ring.style.top = at.y + 'px'
        knob.style.translate = `${at.dx}px ${at.dy}px`
      } else {
        ring.style.left = ring.style.top = ''
        knob.style.translate = ''
      }
      enter(ring)
    },
    up(label: string) {
      const span = up.firstElementChild!
      if (span.textContent !== label) span.textContent = label
    },
    say(who: string, text: string, seconds = 6) {
      say.replaceChildren(el('b', '', who), el('span', '', text))
      enter(say)
      sayBox = { w: say.offsetWidth, h: say.offsetHeight }
      clearTimeout(sayTimer)
      sayTimer = window.setTimeout(() => leave(say), seconds * 1000)
    },
    /**
     * Puts the words over the head of whoever is saying them, with a tail to it; at the foot of the screen if unseen.
     * `clear` is the top of the hero's hat: if the words would sit on it they move up, though not far.
     */
    sayAt(s: Spot | undefined, clear?: Spot) {
      // On an upright screen an open close look has the place over their heads.
      if (upright() && shown(lens)) s = undefined
      say.classList.toggle('there', !!s)
      if (!s || say.hidden) return
      const first = roomFor(sayBox.w, sayBox.h, { x: s.x, y: s.y - 10 }, false),
        over = clear && Math.abs(clear.x - first.x) < sayBox.w / 2 + 20 && clear.y < first.y,
        p = over ? roomFor(sayBox.w, sayBox.h, { x: s.x, y: Math.max(first.y - 48, clear.y) }, false) : first
      say.style.setProperty('--x', p.x + 'px')
      say.style.setProperty('--y', p.y + 'px')
      const lean = Math.max(18 - sayBox.w / 2, Math.min(sayBox.w / 2 - 18, s.x - p.x))
      say.style.setProperty('--tail', Math.round(lean) + 'px')
    },
    get saying() {
      return shown(say)
    },
    hush() {
      clearTimeout(sayTimer)
      leave(say)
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
            // A tap on a kin with a question hears it, whoever leads. Otherwise a tap makes it the one that acts.
            b.addEventListener('click', () => (c.asks ? hands.talk(c.id) : hands.swap(c.id)))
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
    /** The close look: a line about it, and names under its halves in the order they are drawn. */
    lens(words: string | undefined, halves: readonly string[] = []) {
      if (words === undefined) return leave(lens)
      enter(lens)
      names(lensNames, halves)
      if (lensWords.textContent !== words) lensWords.textContent = words
    },
    /** The small moving picture in a talk, and the names under it. */
    showView,
    showing(halves: readonly string[]) {
      names(showNames, halves)
    },
    get talking() {
      return shown(tell)
    },
    get reading() {
      return shown(notes)
    },
    /** How much of the screen a talk covers from below, 0 to 1. */
    get covered() {
      return shown(tell) ? tell.offsetHeight / innerHeight : 0
    },
    /**
     * The notebook: what the kin have wondered at, and each one's own telling once it has been talked through.
     * It keeps no score. `more` says there are things in the valley nobody has asked about yet.
     */
    notes(list: Note[] | undefined, more = false) {
      book.setAttribute('aria-expanded', String(!!list))
      if (!list) return leave(notes)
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
      enter(notes)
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
      answered?: (choice: Choice) => void,
    ) {
      let at = 0,
        over = false
      const tried = new Set<string>()
      const close = (finished: boolean) => {
        if (over) return
        over = true
        leave(tell)
        root.classList.remove('talks')
        done(finished)
      }
      const later = () => {
        const b = el('button', 'leave', 'Later')
        b.addEventListener('click', () => close(false))
        return b
      }
      tell.setAttribute('aria-label', name + ' asks')
      tell.onkeydown = (e) => {
        if (e.code === 'Escape') close(false)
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
        tell.replaceChildren(head, list, later())
        tell.focus({ preventScroll: true })
      }
      const answer = (c: Choice) => {
        const head = el('header'),
          next = el('button', 'next')
        head.append(face(), el('b', '', name), el('p', '', c.back))
        if (c.show) {
          head.classList.add('shows')
          head.append(show)
        }
        answered?.(c)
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
      enter(tell)
      // The buttons step aside while two friends talk.
      root.classList.add('talks')
      ask()
    },
  }
}
export type Hud = ReturnType<typeof createHud>
