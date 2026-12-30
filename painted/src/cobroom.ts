/**
 * Cobblet in the still room: it carries the story (story.ts) out with the body (cobblet.ts) and the round view (cobview.ts,
 * opened by closeup.ts). The room (below.ts) gives it the place, tells it where the child and Fernip are, and hands it the taps.
 *
 *   const cob = makeCobRoom(place, saved, kept)   kept: is called when something is to be remembered
 *   cob.step(dt, { child, pip, still })     in each frame
 *   cob.tread('child' | 'pip', 'stone' | 'sand')  a boot or a paw comes down
 *   cob.tap(x, y)                           a tap: null (not for it), or { walk, sand } where the child goes, and whether by the sand
 *   cob.things()                            what it paints, each with its place, to be sorted among the others
 *   cob.say, cob.pip, cob.lead, cob.news    what is said; what Fernip should do; a road the child is led; dust and sounds
 */
import { G, clamp, glow, sm } from './lib'
import { cobPicture, newCobblet, puff, stepCobblet, type CobWish, type Cobblet } from './cobblet'
import { handStone, holdOut, makeCobView, rimPic, sandStone } from './cobview'
import * as closeup from './closeup'
import { newStory, pass, save, tell, type Saved, type Story } from './story'
export interface Place {
  heap: readonly [number, number]
  /** Is this place soft? Everything else is bare stone. */
  sand: (x: number, y: number) => boolean
  /** The road of sand, from the stair to the heap. Its last place is where one stands before the heap. */
  road: readonly (readonly [number, number])[]
  /** Where the print glows that shows where it is quiet. */
  print: readonly [number, number]
  /** Where one stands before the heap when one has come straight over the stone. */
  before: readonly [number, number]
  /** The half stone; and the beds in the wall: the middle of their foot, how wide and how high. */
  stone: readonly [number, number]; beds: readonly [number, number, number, number]
  /** May a body stand here? */
  free: (x: number, y: number) => boolean
  /** The light of the place on its body. */
  shade?: { col: string; a: number }
}
export interface Around { child: { x: number; y: number; yaw: number }; pip?: { x: number; y: number } | null; still?: boolean }
export type PipWish = { do: 'hop' | 'sole' | 'stare'; at?: readonly [number, number] } | { do: 'walk'; road: readonly (readonly [number, number])[] }
type At = { x: number; y: number }
export type CobRoom = ReturnType<typeof makeCobRoom>
export function makeCobRoom(place: Place, saved: Saved, kept: (s: Saved) => void) {
  const [hx, hy] = place.heap, s: Story = newStory(saved), c: Cobblet = newCobblet({ x: hx, y: hy, face: 2.35, act: s.met ? 'nose' : 'heap' }), v = makeCobView(), end = place.road[place.road.length - 1]
  let open = 0, over = 0, still = false, child: Around['child'] = { x: -999, y: -999, yaw: 0 }, last: At | null = null, mine = false, was = JSON.stringify(save(s)), close = false, far = true, wish: 'heap' | 'stone' | 'wall' | null = null, side = -1, seat = hx, rests = 0, news: string[] = [], lead: readonly (readonly [number, number])[] | null = null, held: Story['view'] = null, pipDid = '', late = 0
  const near = (x: number, y: number) => Math.hypot(child.x - x, child.y - y)
  const reachOf = (w: 'heap' | 'stone' | 'wall') => (w === 'stone' ? 22 : w === 'heap' ? 48 : 66)
  const wanted = () => { if (!wish) return; const [x, y] = wish === 'heap' ? [c.x, c.y] : wish === 'stone' ? place.stone : [place.beds[0], place.beds[1]]; if (near(x, y) < reachOf(wish)) { const on = wish; wish = null; tell(s, { k: 'tap', on }) } }
  /** The round view belongs to the page. This one only says what is to be seen in it, and what the finger did. */
  const show = () => { mine = true; closeup.open((g, t, calm) => v.draw(g, t, calm), (x, y, how) => { if (how === 'down') v.down(x, y); else if (how === 'move') v.move(x, y); else if (how === 'up' && s.view) { const f = v.up(x, y); if (f) tell(s, f) } }, undefined, { from: [c.x, c.y - 14], rim: rimPic(), shut: () => { if (!mine) return; mine = false; if (s.view) tell(s, { k: 'close' }) } }) }
  return {
    story: s, cob: c, get say() { return s.say },
    /** A step or a hop. On bare stone it is a thump. */
    tread(who: 'child' | 'pip', on: 'stone' | 'sand') { tell(s, { k: 'step', who, on }) },
    /** The glowing print, while it is needed; and how much the stone in the sand glints. */
    get print() { return s.print ? place.print : null }, get glint() { return s.stone === 'sand' ? Math.min(1, s.glint) : 0 },
    /** The child holds the stone out to it: then arm and stone are seen against the wall. */
    get holds() { return s.phase === 'shut' && s.stone === 'hand' && s.at < 5 && !s.view && Math.abs(child.y - c.y) < 9 && Math.abs(child.x - c.x) < 40 },
    get lead() { const l = lead; lead = null; return l }, get news() { const n = news; news = []; return n },
    /** What Fernip should do now, or null: then the page moves it as always. */
    get pip(): PipWish | null { switch (s.pip) { case 'hop': return { do: 'hop' }; case 'sole': return { do: 'sole' }; case 'sand': return { do: 'walk', road: [[place.road[place.road.length - 2][0] + 34, place.road[place.road.length - 2][1]]] }; case 'ahead': return { do: 'walk', road: place.road }; case 'stone': return { do: 'stare', at: place.stone }; case 'wall': return { do: 'stare', at: [place.beds[0], place.beds[1]] } }
      // While the two are together it sits beside them, never before a face.
      if (s.phase !== 'quiet' && Math.hypot(child.x - c.x, child.y - c.y) < 80) { const l = Math.min(child.x, c.x) - 42, r = Math.max(child.x, c.x) + 40; return { do: 'walk', road: [[place.free(l, child.y - 4) || !place.free(r, child.y - 4) ? Math.max(l, hx - 140) : r, child.y - 4]] } } return null },
    /** It has come down the stair with the child. */
    follow(x: number, y: number) { c.x = x; c.y = y },
    /** The child has gone up. Whatever was going on, it gets itself home. */
    leave() { far = true; close = false; wish = null; tell(s, { k: 'leave' }); if (s.phase !== 'friend') { c.x = hx; c.y = hy } },
    step(dt: number, a: Around) {
      still = !!a.still; child = a.child
      rests = last && Math.hypot(last.x - a.child.x, last.y - a.child.y) < 0.02 ? rests + dt : 0
      last = { ...a.child }
      if (a.pip) { if (s.pip === 'sand' && place.sand(a.pip.x, a.pip.y) && pipDid === 'sand') tell(s, { k: 'step', who: 'pip', on: 'sand' }); pipDid = s.pip }
      const d = near(hx, hy); if (d < 44 && !close) { close = true; tell(s, { k: 'arrive' }) } if (d > 62) close = false; if (d > 100 && !far) { far = true; wish = null; tell(s, { k: 'leave' }) } if (d < 62) far = false
      wanted()
      // To hold something out to somebody one stands beside it, not before it: it waits for the child, but never for long.
      if (s.phase === 'shut' && s.at < 0.25 && !s.view && late < 2.2 && (Math.abs(child.x - c.x + 33) > 4 || Math.abs(child.y - c.y) > 4) && place.free(c.x - 33, c.y + 0.5)) { if (!late) lead = [[c.x - 33, c.y + 0.5]]; late += dt; s.at = 0 } else if (s.phase !== 'shut') late = 0
      for (over = Math.min(over + dt, 0.25); over >= 1 / 60 - 1e-9; over -= 1 / 60) pass(s, 1 / 60)
      const f = v.step(dt, s, c); if (f) tell(s, f)
      for (const n of s.news.splice(0)) { news.push(n); if (n === 'cough') puff(c, 'cough'); else if (n === 'click') puff(c, 'click'); else if (n === 'sink') puff(c, 'thump'); else if (n === 'grit') v.crumble(v.stone.y < -41 ? 'red' : 'grey'); else if (n === 'lead') lead = place.road; else if (n === 'nudge') v.back(); else if (n === 'poke') v.poke(); else if (n === 'pat') c.bob.v += 20 }
      // ---- the round view opens and shuts ----
      if (s.view) { held = s.view; if (!mine) show() } else if (mine) { mine = false; closeup.close() } open = held ? closeup.amount() : 0; if (!s.view && open === 0) held = null
      { const k = save(s), n = JSON.stringify(k); if (n !== was) { was = n; kept(k) } }
      // ---- where it goes ----
      const q = s.cob, moving = q.to === 'child' && s.phase !== 'part' && near(c.x, c.y) < 400; if (s.phase === 'quiet' || s.phase === 'meet') seat = hx; else if (s.phase === 'let' && rests > 0.25 && Math.abs(child.x - c.x) < 25 && Math.abs(child.x - seat) < 25 && child.y > c.y - 6) seat = clamp(child.x - 33, 80, hx + 20)
      let tx = seat, ty = hy, act: CobWish['act'] = q.act, face: number | undefined
      if (moving) { const gap = s.phase === 'friend' ? 36 : 27, can = (k: number) => place.free(child.x + k * gap, child.y - 2); side = child.x < c.x ? 1 : -1; if (!can(side)) side = -side; tx = child.x + side * gap; ty = child.y - 2; if (s.phase === 'friend' && near(c.x, c.y) < 64 && Math.abs(child.x - c.x) > 24) { tx = c.x; ty = c.y } if (s.phase === 'paw' && near(c.x, c.y) < 31) { tx = c.x; ty = c.y } if (!place.free(tx, ty)) { tx = c.x; ty = c.y } }
      if (!['quiet', 'meet', 'come', 'paw', 'let', 'friend'].includes(s.phase)) { tx = seat = c.x; ty = c.y }
      let x = c.x, y = c.y; const l = Math.hypot(tx - x, ty - y), go = l > 1.5 && !(act === 'shut' && s.phase === 'come'); if (go) { const u = Math.min(1, ((s.phase === 'come' ? 40 : 30) * dt) / l); x += (tx - x) * u; y += (ty - y) * u; if (!['stand', 'listen'].includes(act) || s.phase === 'let' || s.phase === 'quiet') act = 'stand' } else if (s.phase === 'come' && s.beds === 5 && near(c.x, c.y) < 44) tell(s, { k: 'reach' })
      if (s.phase === 'paw' && act === 'paw' && near(c.x, c.y) > 36) act = 'listen'
      const to = Math.atan2((child.y - c.y) / 0.8, child.x - c.x), at: Record<Story['cob']['look'], { x: number; y: number; h: number }> = { child: { x: child.x, y: child.y, h: 26 }, wall: { x: place.beds[0] - 30, y: place.beds[1] - 4, h: 22 }, stone: s.stone === 'sand' ? { x: place.stone[0], y: place.stone[1], h: 2 } : { x: child.x, y: child.y, h: 14 }, own: { x: c.x + 30, y: c.y - 26, h: 20 }, print: { x: place.print[0], y: place.print[1], h: 0 }, ground: { x: c.x - 30, y: c.y + 12, h: 0 }, away: { x: c.x + 40, y: c.y - 30, h: 10 } }
      if (go) face = Math.atan2((ty - c.y) / 0.8, tx - c.x); else if (act === 'back') face = -1.42; else if (act === 'heap') face = s.nod > 0 && s.nodAct === 'back' ? -1.4 : 2.35; else if (s.phase === 'paw') face = side > 0 ? Math.PI - 0.32 : 0.32; else if (act === 'shut' || act === 'gap' || act === 'push') face = 1.72; else face = Math.abs(c.x - seat) < 2 && s.phase !== 'friend' && Math.abs(child.x - c.x) < 20 ? 2.05 : clamp(Math.abs(to), 0.5, 2.7)
      // In the round view its face is what one looks at.
      if (open > 0.3 && held === 'beds' && act !== 'back') face = 1.95
      if (s.phase === 'click' && act !== 'back') face = 1.62
      if (s.phase === 'friend' && !go) face = child.x < c.x ? 1.57 + 0.5 : 1.57 - 0.5
      if (open > 0.3 && held === 'back' && act !== 'back') face = 1.7
      stepCobblet(c, dt, { x, y, act, face, beds: s.beds, mood: q.mood, whole: s.stone === 'shell', gaze: open > 0.3 && act === 'glad' ? { x: c.x - 4, y: c.y + 60, h: 16 } : held === 'beds' && open > 0.3 && q.look === 'child' ? { x: c.x - 22, y: c.y + 46, h: 12 } : at[q.look], paw: act === 'paw' ? { x: child.x + side * 4, y: child.y + 1, h: 3 } : undefined, still })
    },
    tap(x: number, y: number): { walk?: readonly [number, number]; sand?: boolean } | null {
      const hit = Math.hypot(x - c.x, (y - (c.y - 14)) * 0.9) < 24, stone = s.stone === 'sand' && Math.hypot(x - place.stone[0], y - place.stone[1] + 4) < 16, [bx, by, bw, bh] = place.beds, wall = Math.abs(x - bx) < bw / 2 + 6 && y < by + 2 && y > by - bh - 8
      wish = null; if (!hit && !stone && !wall) return null
      const what = stone ? 'stone' : hit ? 'heap' : 'wall', [px, py] = stone ? place.stone : hit ? [c.x, c.y] : [bx, by]
      if (near(px, py) < reachOf(what)) { tell(s, { k: 'tap', on: what }); return {} }
      // From farther off one walks there first. Straight, as one would: what the floor makes of that is the story.
      if (what !== 'heap' || s.phase !== 'quiet') wish = what; if (stone) return { walk: [place.stone[0] - 12, place.stone[1] + 2], sand: true }
      return s.phase === 'quiet' && s.walks < 4 && what === 'heap' ? { walk: place.before } : { walk: end, sand: true } },
    tapPip() { if (s.pip !== 'hop' && s.pip !== 'sole') return false; tell(s, { k: 'tap', on: 'pip' }); return true },
    things(): { x: number; y: number; h: number; draw: (g: G) => void }[] {
      const L = [{ x: c.x, y: c.y, h: 34, draw: (g: G) => { const p = cobPicture(c, place.shade, open === 1); g.drawImage(p.c, c.x - p.ox / 2, c.y - p.oy / 2, p.c.width / 2, p.c.height / 2) } }]
      // In the hands of the child; behind its back when it looks away from us.
      if (s.stone === 'hand' && last) { const { x, y } = last, a = child.yaw, away = Math.sin(a) < -0.35; if (this.holds && Math.abs(Math.cos(a)) > 0.5) { const d = Math.sign(c.x - x) || 1; L.push({ x, y: y + 0.3, h: 0, draw: (g) => holdOut(g, x, y, d) }) } else L.push({ x, y: y + (away ? -0.2 : 0.2), h: 0, draw: (g) => handStone(g, x + 3.4 * sm(-0.2, 1, Math.sin(a)) + 5 * Math.cos(a), y - 12) }) }
      if (s.stone === 'sand') L.push({ x: place.stone[0], y: place.stone[1] - 6, h: 0, draw: (g) => { sandStone(g, place.stone[0], place.stone[1]); const a = Math.min(1, s.glint); if (a > 0) { const u = still ? 0.6 : 0.5 + 0.5 * Math.sin(c.t * 4), [X, Y] = [place.stone[0] + 1, place.stone[1] - 7], k = (3.5 + 4.5 * u) * a; g.globalCompositeOperation = 'screen'; glow(g, X, Y, 15, 12, '#ffe2a0', 0.7 * a); g.globalCompositeOperation = 'source-over'; for (const [p, q] of [[k, 0.7], [0.7, k]]) { g.fillStyle = '#fffdf0'; g.beginPath(); g.moveTo(X - p, Y); g.quadraticCurveTo(X, Y, X, Y - q); g.quadraticCurveTo(X, Y, X + p, Y); g.quadraticCurveTo(X, Y, X, Y + q); g.quadraticCurveTo(X, Y, X - p, Y); g.fill() } } } }); return L },
    /** Where the finger should go to press or pull, in the measure of the view: for tests. */
    probe: v,
  }
}
