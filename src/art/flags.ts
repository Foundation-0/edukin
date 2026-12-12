import { painter, sheet } from './pixel'
import type { projectState } from '../fieldwork'

type State = ReturnType<typeof projectState>
const flags = new Map<State, HTMLCanvasElement>()
// A book, an exclamation mark and a check distinguish the
// three states even when their colors are hard to tell apart.
export function flag(state: State) {
  if (flags.has(state)) return flags.get(state)!
  const ctx = sheet(32, 36)
  const { box, oval, shape, line } = painter(ctx)
  const ink = '#382940'
  oval(16, 32, 14, 3, '#16463e66')
  oval(16, 31, 10, 2, '#2e6347')
  box(9, 3, 4, 29, ink)
  box(10, 4, 2, 27, '#c77c45')
  box(10, 5, 1, 22, '#ffe7a1')
  const main = state === 'done' ? '#26856b' : state === 'locked' ? '#7361ae' : '#eb533a'
  shape(ink, 12, 5, 31, 5, 27, 12, 31, 19, 12, 19)
  shape(main, 13, 6, 29, 6, 25, 12, 29, 18, 13, 18)
  box(13, 6, 16, 2, '#ffffff59')
  box(13, 16, 15, 2, '#39235940')
  oval(11, 4, 3, 3, ink)
  oval(11, 4, 2, 2, '#ffc84b')
  box(10, 3, 2, 1, '#fffde1')
  if (state === 'done') {
    line(16, 12, 18, 14, '#fffbd9', 2)
    line(18, 14, 23, 9, '#fffbd9', 2)
    for (const x of [18, 24]) {
      box(x, 26, 2, 6, '#29593f')
      oval(x, 25, 3, 3, '#fbf9cb')
      oval(x, 25, 1, 1, '#ff994b')
    }
  } else if (state === 'ready') {
    box(18, 8, 3, 5, '#fff6b0')
    box(18, 14, 3, 2, '#fff6b0')
  } else {
    box(16, 9, 7, 6, '#fff0c3')
    box(19, 9, 1, 6, '#c08064')
    box(17, 24, 7, 7, ink)
    box(18, 25, 5, 5, '#ffca78')
    box(20, 25, 1, 5, '#b37358')
  }
  flags.set(state, ctx.canvas)
  return ctx.canvas
}
