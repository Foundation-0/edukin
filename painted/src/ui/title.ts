/**
 * The first page: the name on bare paper. While the valley is being painted a fern rolls open; then the paint comes up from below, and one touch, anywhere,
 * lets the seed of the i fall and the rest of the paper go. There is nothing else to do here but, for whoever wants to, to choose the child.
 *
 *   const t = makeTitle({ skip, rest, face, who, hand, answer })
 *                   hand(): where the child's hand is on the screen now; answer('gaze' | 'take', secs): it looks up, it holds its hands out
 *   t.painted()     the valley stands behind the paper, and may be seen
 *   t.seen, t.open  it is painted; the child has touched it, and the game begins
 */
import { dress, sheet } from './paper'
export function makeTitle(o: { skip: boolean; rest: () => boolean; face: (c: HTMLCanvasElement, there?: () => void) => void; who: () => void; hand: () => number[]; answer: (a: 'gaze' | 'take', secs: number) => void }) {
  const $ = (s: string) => document.querySelector(s) as HTMLElement, box = $('#title'), paper = $('#t-paper'), seed = $('#t-seed'), D = 66, me = { seen: false, open: o.skip, painted: () => { /* below */ }, leave: () => { /* below */ } }; let early = false
  if (o.skip) box.classList.add('skip'); dress(box)
  const lay = () => { if (!box.isConnected || !paper.isConnected) return; const w = innerWidth, h = innerHeight + D; paper.innerHTML = `<svg width="${w}" height="${h}" aria-hidden="true">${sheet(w, h, 11, 'below', D)}</svg>`; box.style.setProperty('--up', -Math.max(0, innerHeight - $('#t-line').getBoundingClientRect().bottom + $('#t-line').parentElement!.getBoundingClientRect().top - 30) + 'px') }
  lay(); void document.fonts?.ready.then(lay); addEventListener('resize', lay)
  const begin = () => { if (me.open) return; if (!me.seen) { early = true; return } me.open = true; fall() }
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('#t-who')) begin() }); $('#t-who').addEventListener('click', () => { if (me.seen) o.who() })
  me.painted = () => { if (me.seen) return; me.seen = true; if (o.skip) return; box.classList.add('ready'); o.face($('#t-who canvas') as HTMLCanvasElement, () => $('#t-who')?.classList.add('in')); if (early) setTimeout(begin, 900) }
  // Enter or the space bar opens it too, wherever the keys are.
  const key = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === document.body && !e.repeat) { e.preventDefault(); begin() } }; if (!o.skip) addEventListener('keydown', key)
  // The game has begun: the paper goes up and away.
  me.leave = () => { box.classList.add('gone'); removeEventListener('resize', lay); removeEventListener('keydown', key); setTimeout(() => box.remove(), o.rest() || o.skip ? 700 : 3600) }
  /**
   * The seed is a body in the air: its weight pulls, the air holds it back, and it swings as a flat thing does when it falls. The wind takes it along to the child,
   * wherever that stands in the picture, and lays it into its hands. The child sees it come, and holds them out. Behind the seed one line shows its way.
   */
  const fall = () => {
    if (o.rest()) return; const q = seed.getBoundingClientRect(), line = $('#t-way') as unknown as SVGPathElement, trail: number[][] = [], X0 = q.left + q.width / 2, Y0 = q.top + q.height / 2; let x = X0, y = Y0, vx = 0, vy = -70, a = 0, va = 0, t = 0, last = 0, lies = -1, held = false, was = 1e9, at = 0, up = 0; o.answer('gaze', 6); document.body.append($('#t-air'), $('#t-seed-at')) // it is not a part of the page any more, and outlasts it
    const step = (now: number) => {
      const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016), [X, Y] = o.hand(); last = now; if (was < 1e8) up += ((was - Y) / Math.max(0.008, dt) - up) * Math.min(1, dt * 9); // so fast the child itself comes up into the picture, while the eye goes down to it
      // The deeper it is in the valley, the more it goes along with the valley's picture, and its trail with it.
      if (was < 1e8) { const w = lies < 0 ? Math.max(0, Math.min(1, 1 - (Y - y) / Math.max(60, Y - Y0))) ** 1.5 : 1, X1 = (X - at) * w, Y1 = (Y - was) * w; x += X1; y += Y1; for (const c of trail) { c[0] += X1; c[1] += Y1 } }
      was = Y; at = X
      if (lies < 0) for (let i = 0; i < 4; i++) {
        const h = dt / 4, left = Math.max(0, Y - y), near = 1 - Math.min(1, left / Math.max(60, Y - Y0)), secs = left / Math.max(110, vy + Math.max(0, up) * (1 - near) ** 1.5); t += h; if (secs < 0.6 && !held) { held = true; o.answer('take', secs + 0.85) }
        // Up in the air it is blown about; the nearer it comes, the surer the wind has it. Over the hands it is nearly still.
        const wind = Math.max(-300, Math.min(300, (X - x) / Math.max(0.14, secs))) + (1 - near) * 38 * Math.sin(t * 1.1), swing = Math.sin(t * 5.4) * 330 * Math.min(1, t * 1.6) * (1 - near) ** 0.7, thick = 2.05 + 0.5 * Math.abs(Math.sin(t * 5.4)) + 2.4 * near * near
        vx += ((wind - vx) * (1.7 + 12 * near * near) + swing) * h; vy += (520 - vy * thick) * h; va += (-(a - vx * 0.006) * 34 - va * 4) * h; x += vx * h; y += vy * h; a += va * h; if (y > Y - 1) { y = Y - 1; vy = Math.min(vy, 0) } if (t > 7 || (y > Y - 2 && Math.abs(x - X) < 5)) { lies = 0; o.answer('take', 0.8); break }
      }
      else { lies += dt; x += (X - x) * Math.min(1, dt * 14); y += (Y - y) * Math.min(1, dt * 14); a *= 0.9 }
      if (lies < 0) { trail.push([x, y]); if (trail.length > 30) trail.shift() } else { trail.shift(); trail.shift() }
      const n = trail.length; if (n > 3) { const L = trail.map(([U, V], i) => { const [u, v] = trail[Math.min(n - 1, i + 1)], [r, s] = trail[Math.max(0, i - 1)], l = Math.hypot(u - r, v - s) || 1, b = 2.3 * Math.sin((i / (n - 1)) * Math.PI) ** 0.8; return [U - ((v - s) / l) * b, V + ((u - r) / l) * b, U + ((v - s) / l) * b, V - ((u - r) / l) * b] }); line.setAttribute('d', 'M' + L.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'L' + L.reverse().map((p) => p[2].toFixed(1) + ' ' + p[3].toFixed(1)).join('L') + 'Z') } else line.setAttribute('d', '')
      // It goes into the picture, so it grows as small as things are there. In the hands it lies a moment, and then it is the child's.
      const far = Math.min(1, Math.max(0, (y - Y0) / Math.max(60, Y - Y0))), gone = Math.max(0, Math.min(1, (lies - 0.55) / 0.35)); seed.style.transform = `translate(${(x - X0).toFixed(1)}px,${(y - Y0).toFixed(1)}px) rotate(${a.toFixed(3)}rad) scale(${((1 - 0.62 * far) * (1 - 0.5 * gone)).toFixed(3)})`; seed.style.opacity = String(1 - gone); if (gone < 1) requestAnimationFrame(step); else { $('#t-air').remove(); $('#t-seed-at').remove() }
    }; requestAnimationFrame(step)
  }
  return me
}
