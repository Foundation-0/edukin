/**
 * The explorer: a child of about nine, drawn in the kin engine by the same hand as Professor A.
 *
 *   const kid = makeChild(look?)                one painter; `look` is the game's Look (src/look.ts) and may be changed later with kid.wear(look)
 *   const paper = kid({ yaw, rig, t, wind })    paints the child; the ground under it is at (paper.ox, paper.oy) of paper.art
 *   childOf('stand' | 'blow' | ..., time), goRig(phase, speed), leapRig(u), landRig(t)      poses, see child-acts.ts
 *   newChild(), stepChild(c, dt, wish)          a child that lives: it goes from pose to pose by itself, see child-acts.ts
 *
 * yaw: 0 looks east, PI / 2 to us, -PI / 2 away. All lengths are world px (the child is 42 tall, the professor 62, a young kin 34).
 */
import { snug, type Box, type Frame, type Paper, type Spot } from './kin/paper'
import { Palette } from './kin/palette'
import { aimFrame, frame, setFrame } from './kin/body'
import { joint, clamp, mix, SP, CP } from './kin/math'
import { place } from './kin/strand'
import { FINE } from './kin/fine'

export type V3 = [number, number, number]
/** One hand: where the wrist is (forward, to its right, up, from the ground under it), where the elbow points, where the fingers and the palm look, how open it is. */
export interface Hand { at: V3; el: V3; dir: V3; palm: V3; open: number }
/** One foot: its ankle, toes up (radians), turned out, and where the knee points. */
export interface Foot { at: V3; pitch: number; out: number; knee: V3 }
export interface Face { /** 0 shut, 1 open */ lid: number; /** -1 drawn down, 1 lifted */ brow: number; /** one brow higher */ wry: number; /** -1 sad, 0 calm, 1 glad */ smile: number; /** 0 shut, 1 laughing, below 0 pursed to blow */ mouth: number; gx: number; gy: number }
/** Everything that can move, as plain numbers, so that one pose melts into another. The same as the professor's. */
export interface Rig {
  hip: V3; turn: number; roll: number
  lean: number; bend: number; side: number; twist: number; shrug: number
  head: V3; neck: number
  hands: [Hand, Hand]; feet: [Foot, Foot]
  face: Face
  /** What hangs loose, pushed forward and to its right: how the air goes past a child that runs. */
  sway: [number, number]
  /** 1: the skirt lies on a seat. */
  seat: number
}
export type Held = 'clock' | 'bare' | 'book' | null
export interface Pose { yaw: number; rig: Rig; t?: number; /** to the east, 1 is a fresh breeze */ wind?: number; hold?: Held; plain?: boolean; /** An acorn is in its bag, and the cap peeps out. */ nut?: boolean }

// ---------------------------------------------------------------------------------------------- what a child chooses
/** The game's choices (src/look.ts), and what this painter can do beyond them: a sixth skin, braids, a headscarf. */
export type Skin = 'light' | 'fair' | 'tan' | 'brown' | 'deep' | 'dark'
export type HairStyle = 'short' | 'curly' | 'ponytail' | 'pigtails' | 'long' | 'buns' | 'braids'
export type HairColor = 'brown' | 'black' | 'blonde' | 'ginger' | 'pink' | 'purple' | 'blue' | 'mint'
export type Outfit = 'explorer' | 'sundress' | 'overalls' | 'hoodie' | 'jacket' | 'kite'
export type OutfitColor = 'red' | 'purple' | 'pink' | 'blue' | 'green' | 'yellow'
export type Hat = 'explorer' | 'sunhat' | 'bow' | 'flower' | 'cap' | 'none' | 'scarf'
/** The colours a headscarf can have. Without a choice it goes with the clothes. */
export type Veil = 'navy' | 'teal' | 'plum' | 'red' | 'blue' | 'green'
export interface Look { body?: 'girl' | 'boy'; skin: Skin; hair: HairStyle; hairColor: HairColor; outfit: Outfit; color: OutfitColor; hat: Hat; veil?: Veil }
export const newLook: Look = { body: 'boy', skin: 'tan', hair: 'short', hairColor: 'brown', outfit: 'explorer', color: 'red', hat: 'none' }

const SKIN: Record<Skin, string[]> = {
  light: ['#6e3a34', '#c48a68', '#dca27e', '#eebc94', '#f7d0ac', '#ffe6c8'], fair: ['#5e2e2c', '#b57455', '#d2926c', '#e8b088', '#f6cca6', '#ffe6c8'], tan: ['#52282a', '#9e5f40', '#bd7b50', '#d89a66', '#ebb788', '#f8d6aa'],
  brown: ['#42201f', '#71402c', '#8f5638', '#ae7049', '#c88c60', '#dfab7f'], deep: ['#33191f', '#56302f', '#744431', '#925b3c', '#b27a50', '#d2a070'], dark: ['#26141d', '#402631', '#5a3431', '#764633', '#955f3e', '#bd8656'],
}
const HAIR: Record<HairColor, string[]> = {
  brown: ['#22151c', '#33212a', '#46303a', '#5c3e42', '#7a5550', '#9c7264'], black: ['#15121c', '#1e1a28', '#2a2636', '#3a354a', '#535066', '#7a7a98'], blonde: ['#5a3624', '#94673a', '#b5854a', '#d2a55e', '#e6c27e', '#f6dfa8'], ginger: ['#46201c', '#7a3626', '#9c4a2c', '#bc6236', '#d6824c', '#ecaa74'],
  pink: ['#54203e', '#8e4264', '#ae587c', '#cc7696', '#e29ab0', '#f4c2cc'], purple: ['#2c1e42', '#4a3464', '#624884', '#7e62a0', '#9e84ba', '#c4aed4'], blue: ['#1a2844', '#2e4a72', '#40648e', '#5a82a8', '#7ea4c0', '#aecbd8'], mint: ['#17383a', '#2a5e5a', '#3e7c72', '#5a9a8a', '#82b8a4', '#b4d8c4'],
}
const CLOTH: Record<OutfitColor, string[]> = {
  red: ['#4a1820', '#862a2c', '#a93a30', '#ca5039', '#e07552', '#f2a37e'], purple: ['#2a1c40', '#483262', '#604482', '#7b5c9b', '#9a7eb5', '#c2aad2'], pink: ['#4e1c38', '#8e3e5c', '#b05476', '#d0728e', '#e498ac', '#f4c2cc'],
  blue: ['#16283e', '#264766', '#356286', '#4b80a4', '#70a3be', '#a6cad6'], green: ['#14302c', '#22544a', '#2f705c', '#468e72', '#72b08c', '#acd3b4'], yellow: ['#4c2a14', '#8e5e20', '#b57d2a', '#d69f3e', '#ebc066', '#f9df9c'],
}
/** What a colour is worn with: legs, shirt, and the small thing that is another colour. */
const MATE: Record<OutfitColor, [string[], string[]]> = {
  red: [['#1a1e34', '#2c3552', '#3b4868', '#516080', '#72819c', '#a0acba'], ['#4c2a14', '#96682a', '#bb8836', '#d9a84c', '#edc676', '#fae2a8']],
  purple: [['#22242c', '#3e424c', '#555a62', '#70757a', '#90948f', '#b8b8ac'], ['#4c2a14', '#96682a', '#bb8836', '#d9a84c', '#edc676', '#fae2a8']],
  pink: [['#1c2a3a', '#33506a', '#456a84', '#5f889e', '#86a9b8', '#b6cdd2'], ['#2e1a34', '#54345c', '#6e4a76', '#8a6490', '#a985ac', '#cdb2cc']],
  blue: [['#2c2224', '#4e3c36', '#6a5448', '#887060', '#a89280', '#cab8a2'], ['#4a1820', '#8a2e2c', '#b04432', '#d0603e', '#e6865c', '#f4b088']],
  green: [['#2a2030', '#46384c', '#5e4e62', '#796a7a', '#988c96', '#bcb2b4'], ['#4a2016', '#8e4424', '#b45e2e', '#d47e40', '#e8a262', '#f6c892']],
  yellow: [['#14303a', '#224c56', '#2f6870', '#468688', '#70a6a2', '#a6cac0'], ['#16283e', '#264766', '#356286', '#4b80a4', '#70a3be', '#a6cad6']],
}
const VEIL: Record<Veil, string[]> = { navy: MATE.red[0], teal: MATE.yellow[0], plum: MATE.pink[1], red: CLOTH.red, blue: CLOTH.blue, green: CLOTH.green }
const CREAM = ['#5c4540', '#b09684', '#d0b99c', '#e9d8b8', '#f7ebd3', '#fffaec']

/** How each outfit is cut. `over`: what is worn over the shirt; `sleeve`: how far down the arm it goes (1 elbow, 2 wrist); `hem`: the skirt, px; `tails`: how long the scarf's or the sash's ends are. */
interface Cut { over: 'cape' | 'jacket' | 'bib' | 'hood' | 'dress' | 'tunic'; legs: 'shorts' | 'tights' | 'long'; sleeve: number; hem: number; flare: number; tails: number; sash?: boolean; pack: 'hip' | 'back' }
const CUT: Record<Outfit, Cut> = {
  explorer: { over: 'cape', legs: 'shorts', sleeve: 0.9, hem: 0, flare: 0, tails: 0, pack: 'hip' },
  jacket: { over: 'jacket', legs: 'tights', sleeve: 1.35, hem: 6.6, flare: 1.7, tails: 0, pack: 'back' },
  kite: { over: 'tunic', legs: 'tights', sleeve: 0.7, hem: 4.2, flare: 1.2, tails: 13, pack: 'hip' },
  sundress: { over: 'dress', legs: 'tights', sleeve: 0.55, hem: 6.6, flare: 3, tails: 8.5, sash: true, pack: 'hip' },
  overalls: { over: 'bib', legs: 'long', sleeve: 1.5, hem: 0, flare: 0, tails: 6.5, pack: 'hip' },
  hoodie: { over: 'hood', legs: 'shorts', sleeve: 1.85, hem: 0, flare: 0, tails: 0, pack: 'hip' },
}
/** One colour laid into another. */
const blend = (a: string, b: string, t: number) => { const q = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map((i) => Math.round(mix(q(a, i), q(b, i), t)).toString(16).padStart(2, '0')).join('') }
/** The headscarf never has a colour that could be taken for skin: from afar one must see that it is cloth. */
const inkOf = (l: Look) => {
  const p = new Palette(), [legs, small] = MATE[l.color], night = l.skin === 'dark' || l.skin === 'deep', S6 = SKIN[l.skin]
  return { p, skin: p.ramp(...SKIN[l.skin]), hair: p.ramp(...HAIR[l.hairColor]), cloth: p.ramp(...CLOTH[l.color]), legs: p.ramp(...legs), small: p.ramp(...small), veil: p.ramp(...(l.veil && l.hat === 'scarf' ? VEIL[l.veil] : l.color === 'red' ? legs : l.color === 'purple' ? MATE.yellow[0] : l.color === 'green' ? MATE.pink[1] : l.color === 'blue' ? CLOTH.red : small)), cream: p.ramp(...CREAM),
    leather: p.ramp('#33191a', '#5c3326', '#7d4b33', '#9e6844', '#bd885b', '#d9ab7c'), boots: p.ramp('#2c181a', '#4c2e26', '#693f30', '#87553e', '#a57354', '#c49874'), sock: p.ramp('#4a3a3c', '#8e7c70', '#b3a08c', '#cfbda4', '#e2d4ba', '#f2e8d2'), straw: p.ramp('#5a3c28', '#a07a48', '#bf975a', '#d8b476', '#ead09a', '#f8e8c0'), felt: p.ramp('#2c1e24', '#4e3834', '#6a4d42', '#866452', '#a5826a', '#c6a88c'), brass: p.ramp('#5a3818', '#8f6126', '#b88638', '#d8aa52', '#f0cc7c', '#ffe9b0'), stalk: p.ramp('#2c4430', '#4c6c44', '#688a52', '#86a864', '#a8c482', '#cfe0a8'),
    ink: p.color(night ? '#1a1119' : l.skin === 'light' ? '#3a2830' : '#2a1c24'), iris: p.color(l.skin === 'light' || l.skin === 'fair' ? '#5a6a4e' : night ? '#8a5430' : '#6e4026'), white: p.color(blend('#f3e6d4', S6[4], night ? 0.42 : 0.3)), shine: p.color(blend('#fffaf0', S6[5], 0.2)), lip: p.color(l.skin === 'dark' ? '#b85e66' : night ? '#74283a' : '#a2503f'), mouth: p.color(night ? '#461722' : '#5a2029'), tongue: p.color('#b4544c'), tooth: p.color(blend('#fff8ea', S6[5], 0.35)), plaster: p.color(blend(S6[4], '#ecdcb8', night ? 0.3 : 0.62)), night: p.color(S6[5]) as number, isNight: night, warm: p.color('#c8583c'), fluff: p.color('#fffdf4'), seed: p.color('#b9a58c'), page: p.color('#8a7a68') }
}
type Ink = ReturnType<typeof inkOf>

/** Lengths of the bones, px. */
export const THIGH = 8.7, SHIN = 8.4, UPPER = 7.25, FORE = 6.6, ANKLE = 1.9
const q3 = (): V3 => [0, 0, 0], S = [-1, 1]
const at = (fr: Frame, v: ArrayLike<number>, o: number[] = q3()) => { place(fr, v[0], v[1], v[2], o); return o as V3 }
const along = (fr: Frame, v: ArrayLike<number>): V3 => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [0, 1, 2].map((i) => (v[0] * fr.F[i] + v[1] * fr.L[i] + v[2] * fr.U[i]) / n) as V3 }
const add = (a: ArrayLike<number>, b: ArrayLike<number>, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const lerp3 = (a: ArrayLike<number>, b: ArrayLike<number>, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const sin = Math.sin, cos = Math.cos

/** The air as the child feels it, in its own directions (forward, right), and the time of the picture. */
interface Air { f: number; l: number; t: number }
/**
 * A thing that hangs, from a place of the child (forward, right, up): each piece of it turns from straight down toward where
 * the air goes, the farther from its root the more, and a wave runs down it from root to tip, as in a flag. `n`: it cannot go
 * through what it lies on, whose surface looks that way and leans by `lean`.
 */
function hangs(p: V3, L: number, n: number, light: number, a: Air, ph: number, nrm?: [number, number], lean = 0.04, amp = 1): V3[] {
  const out: V3[] = [p], m0 = Math.hypot(a.f, a.l), beat = (0.05 + 0.2 * Math.min(1.3, m0)) * light * 1.5 * amp; let q = p
  for (let i = 1; i <= n; i++) {
    const s = (i - 0.5) / n, w = beat * (0.25 + s) * sin(a.t * 7.2 - s * (amp > 1 ? 5 : 3.6) + ph), k = light * (0.62 + 0.62 * s)
    let f = a.f * k, l = a.l * k; const side = m0 > 0.05 ? 1 / m0 : 0; f += w * 0.7 * a.f * side - w * 0.55 * a.l * side; l += w * 0.7 * a.l * side + w * 0.55 * a.f * side + (side ? 0 : w)
    if (nrm) { const o = f * nrm[0] + l * nrm[1], e = lean * (nrm[0] < 0 ? -nrm[0] : 0) + 0.05; if (o < e) { f += (e - o) * nrm[0]; l += (e - o) * nrm[1] } }
    const m = Math.hypot(f, l) || 1e-6, g = 1.5 * Math.tanh(m / 1.5), u = cos(g), h = sin(g) / m
    q = [q[0] + f * h * (L / n), q[1] + l * h * (L / n), q[2] - u * (L / n)]; if (q[2] < 0.6) q[2] = 0.6
    out.push(q)
  }
  return out
}

/** `box`: only this part of it is painted (snug in kin/paper.ts). For a face that is seen from very near. */
export type { Box }
export function makeChild(first: Look = newLook, box?: Box) {
  const sheet = () => snug(ink.p, box)
  let look = first, ink = inkOf(look), paper = sheet()
  const kid = (o: Pose) => paint(paper, ink, look, o)
  kid.wear = (l: Look) => { look = l; ink = inkOf(l); paper = sheet() }
  return kid
}

function paint(p: Paper, ink: Ink, look: Look, o: Pose): Paper {
  const r = o.rig, t = o.t ?? 0, wind = o.wind ?? 0.6, cut0 = CUT[look.outfit], cut: Cut = look.hat === 'scarf' ? { ...cut0, legs: cut0.legs === 'shorts' ? 'tights' : cut0.legs, sleeve: cut0.over === 'cape' ? 1.92 : cut0.sleeve } : cut0
  const root = frame(), hips = frame(), chest = frame(), head = frame(), ft = [frame(), frame()]
  aimFrame(root, o.yaw); setFrame(root, 0, 0, 0)
  const put = (fr: Frame, v: ArrayLike<number>) => at(root, v, fr.o), air: Air = { f: cos(o.yaw) * wind + r.sway[0] * 0.55, l: -sin(o.yaw) * wind + r.sway[1] * 0.55, t }
  const go = (v: V3, q: V3): V3 => { const d = add(v, q, -1), f = root; void f; return d } // from one place of the child to another
  void go
  // The spine: the small of the back takes half of the lean, the chest all of it.
  aimFrame(hips, o.yaw + r.turn, -r.lean * 0.4, r.roll); put(hips, r.hip)
  const low = r.lean * 0.55, up = r.lean + r.bend
  const mid: V3 = [r.hip[0] + sin(low) * 4, r.hip[1] + sin(r.side * 0.6) * 4, r.hip[2] + cos(low) * 4]
  const ch: V3 = [mid[0] + sin(up) * 2.9, mid[1] + sin(r.side) * 2.9, mid[2] + cos(up) * 2.9]
  aimFrame(chest, o.yaw + r.twist, -up, r.side); put(chest, ch)
  const nk = up * 0.6 + r.neck, nb: V3 = [ch[0] + sin(up) * 3, ch[1] + sin(r.side) * 3, ch[2] + cos(up) * 3]
  const hc: V3 = [nb[0] + sin(nk) * 6.9 + 0.2, nb[1] + sin(r.side * 0.5 + r.head[2] * 0.5) * 6.9, nb[2] + cos(nk) * 6.9]
  const sy = sin(o.yaw), tw = sy > -0.35 ? 0.3 * cos(o.yaw) * Math.min(1, (sy + 0.35) * 2.5) : 0
  aimFrame(head, o.yaw + r.head[0] + tw, r.head[1], r.head[2]); put(head, hc)
  // Legs and arms find their own knees and elbows.
  const hipJ = S.map((s) => at(hips, [0, s * 1.5, -0.4])), ank = r.feet.map((f) => at(root, f.at))
  const knee = S.map((_, i) => { const k = q3(); joint(hipJ[i], ank[i], THIGH, SHIN, along(root, r.feet[i].knee), k); return k })
  const sho = S.map((s) => at(chest, [-0.15, s * 3.35, 1.5 + r.shrug * 0.6]))
  const wr = r.hands.map((h, i) => { const w = at(root, h.at), a = sho[i], d = Math.hypot(w[0] - a[0], w[1] - a[1], w[2] - a[2]), m = UPPER + FORE - 0.1; return d > m ? lerp3(a, w, m / d) : w })
  const elb = S.map((_, i) => { const e = q3(); joint(sho[i], wr[i], UPPER, FORE, along(root, r.hands[i].el), e); return e })
  const away = head.F[2] < -0.15, back = chest.F[2] < -0.05, plain = !!o.plain
  p.begin(); p.key(r.face.lid * 9 + r.face.mouth * 3 + r.face.smile)
  const tubeOf = (l: V3[], rad: (s: number) => number, cuts = 2) => { const c: number[] = []; l.forEach((v, i) => c.push(...at(root, v), rad(i / (l.length - 1)))); p.tube(c, l.length, cuts) }

  // ---- legs
  for (const i of [0, 1]) {
    const s = S[i], z = s * hips.L[2] * 5 - 58 + (knee[i][2] - hipJ[i][2]) * 0.5, f = ft[i], ff = r.feet[i], H = hipJ[i], K = knee[i], A = ank[i]
    aimFrame(f, o.yaw + r.turn * 0.3 + s * ff.out, ff.pitch, 0); f.o = [A[0], A[1], A[2]]
    const bare = cut.legs === 'shorts', long = cut.legs === 'long', kn = along(root, ff.knee)
    // The leg itself, bare or in tights: a knee that is a knee, and a calf.
    p.part({ z, ramp: bare ? ink.skin : ink.legs, k: 1.2, shade: 1, bias: bare ? 0.04 : 0, after: (pp) => {
      if (plain || long) return; const c = add(K, kn, 1.1); if (kn[2] < 0.1) return
      if (bare) { pp.pen([c[0] - 0.75, c[1] + 0.9, c[0] + 0.1, c[1] + 1.2, c[0] + 0.8, c[1] + 0.8], 3, 0.2, ink.p.of(ink.skin, 1), 1, 0.5, 0.7); if (i === 0) { pp.pen([c[0] - 0.9, c[1] - 0.25, c[0] + 0.95, c[1] + 0.35], 2, 0.55, ink.plaster, 1, 0, 0.92) } }
      else pp.pen([c[0] - 0.8, c[1] + 0.8, c[0] + 0.7, c[1] + 0.9], 2, 0.2, ink.p.of(ink.legs, 0), 1, 0.5, 0.5) } })
    p.limb(...H, 1.9, ...K, 1.3); p.limb(...K, 1.3, ...lerp3(K, A, 0.36), 1.36); p.limb(...lerp3(K, A, 0.36), 1.36, ...A, 0.95); p.limb(...add(K, kn, 0.25), 1.12, ...add(K, kn, 0.27), 1.12)
    // Boots with a rolled sock.
    const sk = lerp3(K, A, long ? 0.72 : 0.56), bt = lerp3(K, A, 0.72)
    if (!long) { p.part({ z: z + 0.4, ramp: ink.sock, k: 0.4, shade: 0.8, thin: true }); p.limb(...sk, 1.5, ...lerp3(K, A, 0.7), 1.42) }
    p.part({ z: z + (s * f.L[2] > 0 ? 2 : 0.5), ramp: ink.boots, k: 0.8, shade: 1, frame: f, tint: (a: Spot) => { if (a.u < -1.45 && a.nu < 0.4) a.t -= 0.24 }, after: (pp) => { if (plain) return; const a = q3(), b = q3(); for (const [x, u] of [[1.15, 0.35], [0.65, 1.2]]) { place(f, x, s * 0.9, u - 0.2, a); place(f, x - 0.15, -s * 0.8, u, b); pp.pen([a[0], a[1], b[0], b[1]], 2, 0.2, ink.p.of(ink.small, 3), 1, 0.4, 0.75) } } })
    p.limb(...bt, 1.42, ...A, 1.35); p.ball(f, -0.25, 0, -0.65, 1.55, 1.28, 1.25); p.ball(f, 1.5, 0, -0.95, 1.85, 1.32, 0.95); p.ball(f, 2.5, 0, -1.0, 1.25, 1.18, 0.85)
    if (bare) { p.part({ z: z + 3, ramp: ink.legs, k: 1.4, shade: 1.1, tint: (a: Spot) => { if (a.along > 0.86) a.t += 0.12; else if (a.along > 0.78) a.t -= 0.15; sewn(a, a.along - 0.915, 0.022, a.x) } }); p.limb(...H, 2.15, ...lerp3(H, K, 0.68), 2.05) }
    if (long) { p.part({ z: z + 3, ramp: ink.cloth, k: 1.6, shade: 1.1, tint: (a: Spot) => { if (a.along > 0.9) { a.ramp = ink.cream; a.t -= 0.02 } else if (a.along > 0.86) a.t -= 0.16; sewn(a, a.along - 0.83, 0.011, a.x) } }); p.limb(...H, 2.1, ...K, 1.85, 0, 0.55); p.limb(...K, 1.85, ...lerp3(K, A, 0.66), 1.75, 0.55, 1) }
  }
  const lower = cut.over === 'bib' ? ink.cloth : ink.legs
  p.part({ z: -40, ramp: lower, k: 1.2, shade: 1, dark: 0.12 }); p.ball(hips, -0.15, 0, 0.1, 2.3, 2.75, 2.1)

  // ---- a skirt, tails of a jacket: strips that hang from the waist, pushed by the thighs and by the air
  if (cut.hem) {
    const open = cut.over === 'jacket', n = open ? 12 : 16, g0 = open ? 0.55 : 0, front: number[][] = [], behind: number[][] = []
    const th = S.map((_, i) => { const d = add(knee[i], hipJ[i], -1), F = root.F, U = root.U; return Math.atan2(d[0] * F[0] + d[1] * F[1] + d[2] * F[2], -(d[0] * U[0] + d[1] * U[1] + d[2] * U[2])) })
    for (let c = 0; c <= n; c++) {
      if (!open && c === n) { break }
      const a = mix(g0, Math.PI * 2 - g0, c / n), ca = cos(a), sa = sin(a), ang = mix(th[0], th[1], clamp(sa * 1.4 * 0.5 + 0.5, 0, 1)), L = cut.hem * (open && ca < 0 ? 1.06 : 1)
      const b0 = [r.hip[0] + ca * 2.5, r.hip[1] + sa * 3, r.hip[2] + 1.9] as V3
      let f = ca * cut.flare / L + air.f * 0.3, l = sa * cut.flare / L + air.l * 0.26; if (ca > -0.2) f = Math.max(f, ang * clamp(ca + 0.5, 0, 1) * (r.seat || ang > 1 ? 1 : 0.8) + 0.05); else if (!r.seat) f = Math.min(f, ang * 0.7 - 0.05)
      f += sin(t * 6 + a * 2) * 0.04 * (1 + Math.abs(air.f)); if (sa * l < 0) l *= 0.3
      const piece = (k: number, from: V3, q: number): V3 => { const x = clamp(f * k, -1.45, 1.6), y = l * k, m = Math.hypot(sin(x), sin(y), cos(x)); return [from[0] + sin(x) / m * q, from[1] + sin(y) / m * q, Math.max(0.8, from[2] - cos(x) / m * q)] }
      const e1 = piece(0.95, b0, L * 0.5), e2 = piece(ang > 0.9 && ca > -0.2 ? 0.5 : 1.15, e1, L * 0.5), p0 = at(root, b0), p1 = at(root, e1), p2 = at(root, e2), nz = ca * root.F[2] + sa * root.L[2]
      ;(nz > -0.12 ? front : behind).push([...p0, 0.95, ...p1, 1.1, ...p2, 1.15, c])
    }
    // Neighbours pull each other straight: a hem is one line, with a few broad folds.
    { const all = [...front, ...behind].sort((a, b) => a[12] - b[12]), m = all.length; for (let q = 0; q < 2; q++) { const old = all.map((v) => v.slice()); all.forEach((v, i) => { const a = old[open ? Math.max(0, i - 1) : (i + m - 1) % m], b = old[open ? Math.min(m - 1, i + 1) : (i + 1) % m]; for (const e of [4, 5, 6, 8, 9, 10]) v[e] = old[i][e] * 0.5 + (a[e] + b[e]) * 0.25 }) } }
    const lay = (list: number[][], z: number, bias: number, inner: boolean) => { if (!list.length) return
      p.part({ z, ramp: ink.cloth, k: 1.3, shade: 1.1, frame: hips, tint: (a: Spot) => { const q = Math.atan2(a.l / 3, a.f / 2.6), c = cos(q), m = sin(q), g = clamp((2 - a.u) / cut.hem, 0, 1); a.t = 0.36 + bias + 0.44 * ((c * hips.F[0] + m * hips.L[0]) * -0.5 + (c * hips.F[1] + m * hips.L[1]) * -0.68 + (c * hips.F[2] + m * hips.L[2]) * 0.5) + sin(q * 5 + r.sway[0] * 0.3) * 0.15 * g - g * 0.05; if (a.along > 0.92 && !inner) a.t += 0.07 } })
      for (let j = 0; j < list.length; j++) { p.tube(list[j], 3, 1); const m = list[(j + 1) % list.length]; if (Math.abs(m[12] - list[j][12]) === 1 || (!open && Math.abs(m[12] - list[j][12]) === n - 1)) p.tube(list[j].map((v, q) => (v + m[q]) / 2), 3, 1) } }
    lay(behind, -74, -0.2, true); lay(front, -14, 0, false)
  }

  // ---- trunk
  const over = cut.over, shirt = ink.cream, cloth = over === 'jacket' || over === 'hood' || over === 'dress' || over === 'tunic'
  p.part({ z: 0, ramp: cloth ? ink.cloth : shirt, k: 1.7, shade: 0, bare: true, frame: chest, grad: 0.08, tint: (a: Spot) => {
    if (over === 'jacket') { const w0 = 1.1 * clamp((a.u + 8) / 9, 0.5, 1.3), e = Math.abs(a.l) - w0; if (a.f > 0.3 && e < 0) { a.ramp = shirt; a.t += 0.02 } else if (a.f > 0.3 && e < 0.55) a.t -= 0.15 }
    else if (over === 'bib') { const d = Math.abs(a.l); if (a.u < -2.6 || (a.f > 0 && a.u < 0.7 && d < 2) || (a.f < 0 && a.u < -0.4 - d * 0.5)) { a.ramp = ink.cloth; a.t -= a.u > 0.25 && a.f > 0 ? -0.06 : 0.02 } else if (d > 1.15 && d < 1.95) { a.ramp = ink.cloth; a.t -= 0.03 } }
  }, after: (pp) => { if (plain) return; const a = q3(), b = q3(), z = chest.F[2] > 0.1
    if (z && over === 'bib') { for (const s of S) { place(chest, 2.6, s * 1.5, 0.3, a); pp.oval(a[0], a[1], 0.42, 0.42, ink.p.of(ink.brass, 4)) } place(chest, 2.7, -1, -1.9, a); place(chest, 2.7, 1, -1.9, b); pp.pen([a[0], a[1], b[0], b[1]], 2, 0.2, ink.p.of(ink.cloth, 1), 1, 0, 0.8) }
    if (z && over === 'hood') { place(chest, 2.6, -1.9, -4.6, a); place(chest, 2.8, -1.1, -2.6, b); pp.pen([a[0], a[1], b[0], b[1]], 2, 0.2, ink.p.of(ink.cloth, 1), 1, 0, 0.7); const c = at(chest, [2.8, 1.1, -2.6]), d = at(chest, [2.6, 1.9, -4.6]); pp.pen([b[0], b[1], c[0], c[1], d[0], d[1]], 3, 0.2, ink.p.of(ink.cloth, 1), 1, 0, 0.7) }
  } })
  p.ball(chest, 0, 0, 0.2, 2.45, 3.25, 2.95); p.ball(chest, -0.05, 0, 1.5, 2.05, 3.55, 1.5)
  const W0 = at(hips, [0, 0, 2.2]); p.limb(...(chest.o as V3), 2.6, ...W0, over === 'hood' ? 2.65 : 2.3); p.ball(hips, 0, 0, 1.7, over === 'hood' ? 2.6 : 2.35, over === 'hood' ? 3.05 : 2.75, over === 'hood' ? 1.7 : 1.45)
  if (over !== 'hood' && over !== 'bib') { // A belt, or a sash.
    const w = cut.sash || over === 'tunic', b = w ? 0.6 : 0.5; p.part({ z: 1, ramp: w ? ink.veil : ink.leather, k: 0.4, shade: 0.6, thin: true, bias: 0.03 })
    let e: V3 | null = null; for (let j = 0; j <= 14; j++) { const a = (j / 14) * Math.PI * 2, nz = cos(a) * hips.F[2] + sin(a) * hips.L[2], v = at(hips, [cos(a) * 2.45, sin(a) * 2.85, 1.4]); if (e && nz > -0.25) p.limb(...e, b, ...v, b); e = v }
  }
  // Ends of a scarf or a sash: two ribbons with the wave of the wind in them.
  const ribbon = (from: V3, L: number, w: number, ramp: number, z: number, ph: number) => {
    // It narrows to its end, it waves, and where it turns its edge to us it is thin and dark.
    const n = 9, l = hangs(from, L, n, 1.02, air, ph, [-1, 0], up, 2.6).map((v) => at(root, v)), A: number[] = [], B: number[] = []
    l.forEach((v, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], m = Math.hypot(x, y) || 1, s = i / n, k = w * (1.05 - 0.62 * s) * (0.66 + 0.34 * cos(t * 7.2 - s * 5.4 + ph)); A.push(v[0] - (y / m) * k, v[1] + (x / m) * k); B.unshift(v[0] + (y / m) * k, v[1] - (x / m) * k) })
    p.part({ z, ramp, k: 0.4, thin: true, shade: 0.9, bias: 0.05, tint: (a: Spot) => { a.t += 0.13 * sin(t * 7.2 - (Math.hypot(a.x - l[0][0], a.y - l[0][1]) / L) * 5.4 + ph) } }); p.flat([...A, ...B], l.length * 2, l[n >> 1][2], w * 0.5) }
  const loc = (fr: Frame, v: V3): V3 => { const w = at(fr, v), d = [w[0], w[1], w[2]]; return [d[0] * root.F[0] + d[1] * root.F[1] + d[2] * root.F[2], d[0] * root.L[0] + d[1] * root.L[1] + d[2] * root.L[2], d[0] * root.U[0] + d[1] * root.U[1] + d[2] * root.U[2]] }
  const zb = (f: number, b: number) => (back ? b : f)
  if (cut.sash) for (const j of [0, 1]) ribbon(loc(hips, [-2.6, j ? 0.5 : -0.4, 1.5]), cut.tails * (j ? 0.74 : 1), 1.05, ink.veil, zb(-60, 20) + j, j * 1.7)

  // ---- the satchel with the field book, and its strap
  if (cut.pack === 'back') {
    p.part({ z: zb(-30, 28), ramp: ink.leather, k: 0.6, shade: 1.2, frame: chest, tint: (a: Spot) => { if (a.u > -1.1 && a.u < -0.6) a.t -= 0.15 }, after: (pp) => { if (!back || plain) return; const a = at(chest, [-5, 0, -1.6]); pp.oval(a[0], a[1], 0.6, 0.6, ink.p.of(ink.brass, 4)) } }); p.ball(chest, -3.7, 0, -1.7, 1.5, 3.1, 3.4); p.ball(chest, -3.8, 0, 0.6, 1.5, 3.2, 1.7)
    if (!back) for (const s of S) { p.part({ z: 5, ramp: ink.leather, k: 0.3, thin: true, shade: 0.7, bias: 0.04 }); const c: number[] = []; for (const v of [[-0.4, s * 2.1, 3], [2, s * 2.1, 2], [2.4, s * 2.3, -0.8], [0.8, s * 3, -2.6]]) c.push(...at(chest, v), 0.45); p.tube(c, 4, 2) }
  } else {
    const sw = r.sway[0] * 0.25, near = -hips.L[2], c = [-0.9 + sw, -4.3, -1.5] as V3, zz = near > -0.25 ? 8 : -20
    p.part({ z: zz - 0.5, ramp: ink.cream, k: 0.2, thin: true, shade: 0.4 }); p.bone(hips, c[0] - 1, c[1], c[2] + 1.9, 0.75, c[0] + 1, c[1], c[2] + 2, 0.75)
    p.part({ z: zz, ramp: ink.leather, k: 0.5, shade: 1, bias: 0.03, frame: hips, tint: (a: Spot) => { const e = a.u - c[2] - 0.1 - Math.abs(a.f - c[0]) * 0.25; if (e > 0) a.t += 0.05; else if (e > -0.45) a.t -= 0.17; sewn(a, e - 0.34, 0.1, a.f) }, after: (pp) => { if (plain || near < 0.1) return; const a = at(hips, [c[0], c[1] - 1, c[2] - 0.1]); pp.oval(a[0], a[1], 0.45, 0.5, ink.p.of(ink.brass, 4)) } }); p.ball(hips, c[0], c[1], c[2] + 0.6, 2.2, 0.95, 1.5); p.ball(hips, c[0], c[1], c[2] - 0.6, 2.2, 0.95, 1.7)
    p.part({ z: back ? 5 : 3, ramp: ink.leather, k: 0.3, thin: true, shade: 0.7, bias: 0.04 }); const v: number[] = []
    for (const q of back ? [[-0.6, 2, 3], [-2.5, 0.6, 1], [-2.6, -1.6, -2], [-1.4, -3.6, -4.2]] : [[0.4, 2.1, 3], [2.3, 0.8, 0.8], [2.6, -1.2, -2], [0.6, -3.6, -4.2]]) v.push(...at(chest, q), 0.45); p.tube(v, 4, 2)
  }

  // An acorn in the bag: its cap peeps out on the side that is turned to us.
  if (o.nut) { const a = cut.pack === 'back', near = -hips.L[2] > -0.25, fr = a ? chest : hips, v: V3 = a ? [-3.7, back ? 3.6 : chest.L[2] > 0 ? 5 : -5, back ? 4 : 2.9] : back ? [-1.6, -7.6, 1.4] : near ? [0.6, -6.7, 3] : [-6.2, -3, 2], z = a ? zb(-29, 31) : 90
    p.part({ z: z - 0.4, ramp: ink.straw, k: 0.5, shade: 0.9, frame: fr }); p.ball(fr, v[0], v[1], v[2] - 1.1, 1.95, 1.95, 1.9); p.part({ z, ramp: ink.leather, k: 0.7, shade: 1.1, bias: -0.06, frame: fr }); p.ball(fr, v[0], v[1], v[2] + 0.6, 2.45, 2.45, 1.5); p.part({ z: z + 0.2, ramp: ink.leather, k: 0.2, thin: true, shade: 0.5, bias: -0.1 }); p.bone(fr, v[0], v[1], v[2] + 1.9, 0.55, v[0] - 0.5, v[1], v[2] + 3.2, 0.45) }

  // ---- arms
  for (const i of [0, 1]) {
    const s = S[i], A = sho[i], E = elb[i], H = wr[i], near = s * chest.L[2], z = (E[2] + H[2]) * 0.5 - chest.o[2], fwd = H[2] - chest.o[2] > 0.9, caped = over === 'cape', open = r.hands[i].open
    // A hand held before the face is in front of it. With the cape the whole arm comes out over it, and only the shoulder is under a wing of red; the far arm stays behind it all.
    const face0 = H[2] > head.o[2] + 2.2 && H[1] < head.o[1] + 5.4 && Math.abs(H[0] - head.o[0]) < 6.4, front = back ? near > 0.42 : near > -0.3, lift = 49 + clamp(z * 0.3, -1, 3)
    const Z = face0 ? 74 : caped ? (front || (!back && fwd) ? lift : back && near > -0.3 ? 12 : -34 + z) : fwd || near > 0.12 ? 36 + z : back && near > -0.3 ? 12 : -34 + z, Zu = caped && !front && near < -0.3 ? -34 + z : Z
    // An arm that is folded has its forearm before the wing.
    const fold = caped && front && !face0 && H[2] > A[2] + 0.2 ? 1.8 : 0, far = Zu < -20 ? -0.13 : 0
    p.part({ z: Z + fold, ramp: ink.skin, k: 0.8, shade: 0.9, thin: true, bias: 0.03 + (Z < -20 ? -0.1 : 0), after: (pp) => { if (plain || open > 0.2) return; const d = along(root, r.hands[i].dir), c = add(H, d, 1.15); pp.pen([c[0] - d[1] * 0.75, c[1] + d[0] * 0.75, c[0] + d[1] * 0.75, c[1] - d[0] * 0.75], 2, 0.17, ink.p.of(ink.skin, 1), 1, 0.4, 0.6) } })
    p.limb(...E, 1.02, ...lerp3(E, H, 0.35), 1.05); p.limb(...lerp3(E, H, 0.35), 1.05, ...H, 0.74); if (Zu === Z && !fold) p.limb(...lerp3(A, E, 0.6), 1.08, ...E, 1.02); hand(p, r.hands[i], H, root, s)
    const sl = cut.sleeve, slv = over === 'jacket' || over === 'hood' || over === 'dress' || over === 'tunic' || (caped && !front) ? ink.cloth : ink.cream, fat = over === 'jacket' ? 1.75 : over === 'hood' ? 1.6 : over === 'dress' ? 1.62 : 1.42, e1 = sl <= 1 ? lerp3(A, E, sl) : lerp3(E, H, sl - 1)
    if (look.hat === 'scarf' && sl < 1.95) { /* the under-sleeve has the colour of the headscarf: cream beside fair skin looked like a bare arm */ p.part({ z: Z + 0.5, ramp: ink.veil, k: 0.6, shade: 0.8, thin: true }); p.limb(...A, 1.24, ...E, 1.14); p.limb(...E, 1.14, ...lerp3(E, H, 0.92), 0.98) }
    const sleeve = (z: number) => p.part({ z, ramp: slv, k: 0.7, shade: 1, bias: 0.02 + (z < -20 ? -0.13 : 0), tint: (a: Spot) => { if (a.along > 0.86) a.t += 0.06; else if (a.along > 0.8) a.t -= 0.17; sewn(a, a.along - 0.915, 0.022, a.x + a.y) } })
    if (sl > 1 && (Zu !== Z || fold)) { sleeve(Z + 1 + fold); p.limb(...E, fat * 0.9, ...e1, fat * 0.88, 0.6, 1) }
    sleeve(Zu + 1); p.ball(chest, -0.15, s * 3.25, 1.45 + r.shrug * 0.6, 1.5, 1.45, 1.45)
    if (sl <= 1) p.limb(...A, fat, ...e1, fat * 0.94); else { p.limb(...A, fat, ...E, fat * 0.9, 0, 0.6); if (Zu === Z && !fold) p.limb(...E, fat * 0.9, ...e1, fat * 0.88, 0.6, 1) }
    if (caped && Zu !== 12) { p.part({ z: Zu + 1.6, ramp: ink.cloth, k: 0.9, shade: 1, bias: 0.06 + far, tint: (a: Spot) => { if (a.along > 0.86 && a.along < 1) a.t += 0.05 } }); p.ball(chest, -0.2, s * 2.9, 1.7 + r.shrug * 0.6, 1.95, 1.9, 1.35); p.limb(...A, 1.7, ...lerp3(A, E, 0.5), 2.1) }
    if (over === 'jacket') { p.part({ z: Z + 1.2, ramp: ink.small, k: 0.5, shade: 0.8, thin: true, bias: 0.04 }); p.limb(...lerp3(E, H, sl - 1.1), 1.68, ...lerp3(E, H, sl - 0.92), 1.62) }
  }

  // ---- neck, and what is round it
  p.part({ z: away ? 38 : 39, ramp: ink.skin, k: 0.6, shade: 0.9, bias: -0.08 }); p.limb(...at(chest, [0.05, 0, 2.2]), 1.4, ...at(head, [-0.5, 0, -2.4]), 1.3)
  if (over === 'cape') cape(p, ink, chest, root, r, air, up, loc, back, plain)
  else if (over === 'hood') { p.part({ z: zb(40, 44), ramp: ink.cloth, k: 1, shade: 1.2, bias: 0.05 }); p.ball(chest, -0.2, 0, 2.15, 2.25, 2.75, 0.9); p.ball(chest, -2.5, 0, 1.4, 1.5, 2.6, 1.6) }
  else if (over === 'jacket' || over === 'dress') for (const s of S) { p.part({ z: zb(40, 41), ramp: over === 'jacket' ? ink.small : ink.cream, k: 0.5, shade: 0.9, thin: true, bias: 0.06 }); p.bone(chest, -1.4, s * 0.8, 2.6, 0.68, 0.4, s * 1.85, 2.3, 0.68); p.bone(chest, 0.4, s * 1.85, 2.3, 0.68, 2.2, s * 1.15, 0.9, 0.4); if (back) p.bone(chest, -1.6, 0, 2.6, 0.7, -1.2, s * 1.2, 2.5, 0.7) }
  if (over === 'tunic' || over === 'bib') { // A scarf round the neck; its ends go with the wind.
    const rr = over === 'tunic' ? ink.veil : ink.small; for (const j of [0, 1]) ribbon(loc(chest, [-1.9, j ? -0.4 : -1.1, 3]), cut.tails * (j ? 0.7 : 1), over === 'tunic' ? 1.25 : 1, rr, zb(-60, 46) + j, j * 1.7)
    p.part({ z: 48, ramp: rr, k: 0.7, shade: 1.2, bias: 0.04 }); p.ball(chest, 0, 0, 2.15, 2.2, 2.5, 0.95); if (!back) p.ball(chest, 1.7, -0.8, 1.4, 1, 1.05, 0.85) }
  drawHead(p, head, r, ink, look, o, air, loc, root, up, chest)
  if (o.hold) held(p, o.hold, wr, root, r, ink)
  p.finish(true); if (!plain) skyEdge(p, r.hip[2]); (p as any).joints = { wr, elb, sho, hc: head.o }
  return p
}

/** The sky on hair and shoulders: a thin light edge above, so that the child is found on dark grass. */
function skyEdge(p: Paper, hip: number) {
  const W = p.W0, a = p.art, y1 = Math.min(p.y1, Math.round(p.oy - (hip + 3) * 1.78))
  for (let y = Math.max(1, p.y0); y < y1; y++) for (let x = Math.max(1, p.x0); x < p.x1; x++) { const i = y * W + x, c = a[i]; if (c >>> 24 < 150) continue
    const n = (a[i - W] >>> 24 < 60 ? 0.24 : 0) + (a[i - W - 1] >>> 24 < 60 ? 0.12 : 0) + (a[i - 1] >>> 24 < 60 ? 0.05 : 0); if (!n) continue
    const q = (s: number, to: number) => { const v = (c >>> s) & 255; return Math.round(v + (to - v) * n) }; a[i] = ((c & 0xff000000) | (q(16, 190) << 16) | (q(8, 226) << 8) | q(0, 246)) >>> 0 }
}
/** Whoever is painted finer than usual has stitches in the hems: `d` how far this place is from the seam, `w` half of the width of it, `v` along it, in steps of the world. */
const sewn = (a: Spot, d: number, w: number, v: number) => { if (FINE.art >= 9 && d < w && d > -w && v / 0.72 - Math.floor(v / 0.72) < 0.56) a.t += a.t > 0.55 ? -0.26 : 0.26 }
/** The short cape: it lies on the shoulders, and behind it falls in two points, like the tail of a swift. */
function cape(p: Paper, ink: Ink, chest: Frame, root: Frame, r: Rig, air: Air, lean: number, loc: (f: Frame, v: V3) => V3, back: boolean, plain: boolean) {
  const N = 16, list: { c: number[]; n: number; j: number }[] = [], E = 0.86, T = 1.02, go = Math.min(1, Math.hypot(air.f, air.l) / 1.7)
  for (let j = 0; j <= N; j++) {
    const a = mix(E, Math.PI * 2 - E, j / N), ca = cos(a), sa = sin(a), d = Math.abs(a - Math.PI), k = Math.abs(d - T) / T, L = d < T ? mix(14, 7, Math.min(1, k * 1.02) ** 0.85) : 4.2 + 9.8 * Math.exp(-k * k * 8)
    const nk = loc(chest, [ca * 1.5 - 0.1, sa * 1.75, 2.1]), sh = loc(chest, [ca * 2.5 - 0.25, sa * 4.15, 1.5 + r.shrug * 0.4]), c = cos(r.twist), s = sin(r.twist), nf = ca * c - sa * s, nl = ca * s + sa * c
    const w = clamp((L - 6) / 6, 0, 1), h = hangs(sh, L, 4, 0.74, { f: air.f, l: air.l * (0.62 - 0.2 * w) + nl * (0.14 + w * (0.24 + 0.8 * go)), t: air.t }, a * 0.35 + 1.1 * Math.tanh((a - Math.PI) * 1.6), [nf, nl], lean, 1 + 1.1 * go), tip = L > 12.6, pts: number[] = [...at(root, nk), 0.6]; h.forEach((v, i) => pts.push(...at(root, v), i === 4 ? (tip ? 0.5 : 0.95) : i === 3 ? (tip ? 0.8 : 0.95) : 0.9))
    list.push({ c: pts, n: nf * root.F[2] + nl * root.L[2], j })
  }
  const lay = (l: typeof list, z: number, dim: number) => { if (!l.length) return
    p.part({ z, ramp: ink.cloth, k: 1.1, shade: 1.5, frame: chest, tint: (a: Spot) => {
      // Light as it hangs: one broad sheet with soft folds that run out into the points.
      const q = Math.atan2(a.l / 3.6, (a.f + 0.3) / 2.6), c = cos(q), m = sin(q), g = clamp((2 - a.u) / 9, 0, 1)
      a.t = a.t * 0.1 + 0.9 * (0.36 + 0.46 * ((c * chest.F[0] + m * chest.L[0]) * -0.5 + (c * chest.F[1] + m * chest.L[1]) * -0.68 + (c * chest.F[2] + m * chest.L[2]) * 0.5)) + sin(q * 5.2 + air.t * 1.3) * 0.17 * g - g * 0.06 + dim } })
    for (let i = 0; i < l.length; i++) { p.tube(l[i].c, 6, 1); const b = l[i + 1]; if (b && b.j === l[i].j + 1) p.tube(l[i].c.map((v, q) => (v + b.c[q]) / 2), 6, 1) } }
  lay(list.filter((q) => q.n <= -0.1), -44, -0.22); lay(list.filter((q) => q.n > -0.1), 45, 0.03)
  // The collar, rolled, and the pin that holds it: a small brass sun.
  p.part({ z: 47, ramp: ink.cloth, k: 0.7, shade: 1.1, bias: 0.07, after: (pp) => { if (back || plain) return; const a = at(chest, [2.45, 0.3, 0.9]); pp.oval(a[0], a[1], 0.85, 0.85, ink.p.of(ink.brass, 4)); pp.oval(a[0] + 0.12, a[1] + 0.12, 0.42, 0.42, ink.p.of(ink.brass, 2)) } })
  p.ball(chest, -0.35, 0, 2, 2, 2.4, 0.8); if (!back) p.ball(chest, 1.6, 0.2, 1.15, 0.85, 1.3, 0.75)
}

/** A hand: palm, four fingers that spread when it opens, and a thumb. The professor's, a third smaller. */
function hand(p: Paper, h: Hand, H: V3, root: Frame, s: number) {
  const K = 0.72, d = along(root, h.dir); let n = along(root, h.palm); const w0 = cross(d, n), g = Math.hypot(...w0) || 1, w = w0.map((v) => v / g) as V3; n = cross(w, d)
  const c = add(H, d, 1.45 * K), op = h.open, len = mix(1.7, 2.5, op) * K, curl = (1 - op) * 1.4 * K
  p.limb(...add(H, d, 0.3), 0.85, ...c, 1.04)
  for (let i = 0; i < 4; i++) { const u = i - 1.5, a = add(add(c, d, 0.6 * K), w, u * 0.42), L = len * (1 - 0.1 * Math.abs(u + 0.3)), b = add(add(add(a, d, L), w, u * 0.5 * op), n, curl); p.limb(...a, 0.56, ...b, 0.44) }
  const k = -s, q = add(add(add(c, w, k * 0.85), d, (0.9 + (1 - op) * 0.7) * K), w, k * 1.1 * op); p.limb(...add(H, w, k * 0.4), 0.6, ...q, 0.46)
}
/** A dandelion clock, what is left of it, or the open field book with a pencil. */
function held(p: Paper, k: Held, wr: V3[], root: Frame, r: Rig, ink: Ink) {
  const up = root.U as V3
  if (k === 'book') {
    const m = add(add(wr[0], along(root, r.hands[0].dir), 1.9), up, 0.7), f = along(root, [0.75, 0, 0.45]), l = along(root, [0, 1, 0]), c = (a: number, b: number) => { const v = add(add(m, f, a), l, b); return [v[0], v[1]] }
    p.part({ z: 78, ramp: ink.leather, k: 0.2, thin: true, shade: 0.6 }); p.flat([...c(-1.9, -2.7), ...c(1.9, -2.7), ...c(1.9, 2.7), ...c(-1.9, 2.7)], 4, m[2], 0.4)
    p.part({ z: 79, ramp: ink.cream, k: 0.2, thin: true, shade: 0, bias: 0.16, after: (pp) => { const q = (a: number, b: number, x: number, y: number, w = 0.2, col = ink.page) => pp.pen([...c(a, b), ...c(x, y)], 2, w, col, 1, 0, 0.8); q(-1.6, 0, 1.6, 0, 0.2); q(0.9, -2, 0.9, -0.7); q(0.2, -2, 0.2, -0.9); q(-0.8, 1.2, 1, 1.4, 0.24, ink.p.of(ink.stalk, 2)); q(0.3, 1.3, 0.9, 0.7, 0.24, ink.p.of(ink.stalk, 2)) } }); p.flat([...c(-1.6, -2.4), ...c(1.6, -2.4), ...c(1.6, 2.4), ...c(-1.6, 2.4)], 4, m[2] + 0.3, 0.3)
    const h = add(wr[1], along(root, r.hands[1].dir), 1.4); p.part({ z: 80, ramp: ink.small, k: 0.1, thin: true, shade: 0.4 }); p.limb(...add(h, up, -1.1), 0.34, ...add(add(h, up, 2), along(root, [-1, 0.4, 0]), 0.8), 0.38)
    return
  }
  const away = (root.F as V3)[2] < -0.3 ? -100 : 0, h = r.hands[1], e = add(add(wr[1], along(root, h.dir), 1.5), along(root, h.palm), 0.5), d = add(up, along(root, [0.3, 0, 0])), t = add(e, d, 4.4)
  p.part({ z: 78 + away, ramp: ink.stalk, k: 0.1, thin: true, shade: 0, bias: 0.1 }); p.limb(...add(e, d, -2.6), 0.36, ...t, 0.32)
  p.part({ z: 90 + away, ramp: k === 'clock' ? ink.cream : ink.stalk, k: 0.2, thin: true, soft: true, shade: 0.3, bias: 0.24, after: (pp) => { if (k !== 'clock') return; for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 2.4 * Math.sqrt((i + 1) / 14); pp.oval(t[0] + cos(a) * q, t[1] + sin(a) * q, 0.4, 0.4, i & 1 ? ink.fluff : ink.p.of(ink.cream, 3), 0.95) } pp.oval(t[0], t[1], 0.55, 0.55, ink.seed, 0.9) } }); const R = k === 'clock' ? 2.5 : 0.7; p.limb(...t, R, ...t, R)
}

// ------------------------------------------------------------------------------------------------------------ the head
/** Size of the head: it is written for a head of 1 and drawn as large as a child's. */
const HS = 0.685, R: V3 = [5.75, 5.6, 6.05]
function drawHead(p0: Paper, head: Frame, r: Rig, ink: Ink, look: Look, o: Pose, air: Air, loc: (f: Frame, v: V3) => V3, root: Frame, lean: number, body: Frame) {
  const ball = (f: number, l: number, u: number, x: number, y: number, z: number) => p0.ball(head, f * HS, l * HS, u * HS, x * HS, y * HS, z * HS), bone = (a: number, b: number, c: number, q0: number, d: number, e: number, g: number, q1: number) => p0.bone(head, a * HS, b * HS, c * HS, q0 * HS, d * HS, e * HS, g * HS, q1 * HS)
  const hz = 60, face = r.face, away = head.F[2] < -0.15, q = q3(), veil = look.hat === 'scarf', style = look.hair, big = veil ? null : look.hat, capped = big === 'explorer' || big === 'sunhat' || big === 'cap', t = air.t
  // The air in the directions of the head, for the tips of the hair.
  const c0 = cos(r.head[0]), s0 = sin(r.head[0]), wf = (air.f * c0 + air.l * s0) * 0.9, wl = (-air.f * s0 + air.l * c0) * 0.9, wave = (ph: number) => 0.45 * Math.min(1.4, Math.hypot(wf, wl)) * sin(t * 6.4 + ph)
  for (const s of S) if (!veil) { p0.part({ z: s * head.L[2] > -0.1 ? hz + 1.4 : hz - 1, ramp: ink.skin, shade: 0.4, bias: -0.02, k: 0.5, group: 2, thin: true, after: (pp) => { if (o.plain || s * head.L[2] < 0.2) return; place(head, -0.5 * HS, s * 6.3 * HS, -1.1 * HS, q); pp.oval(q[0], q[1], 0.4, 0.62, ink.p.of(ink.skin, 1), 0.7) } }); ball(-0.6, s * 5.5, -0.9, 1.1, 0.8, 1.45) }
  const tight = style === 'braids' || style === 'buns'
  p0.part({ z: hz, ramp: ink.skin, ...(veil ? { lineRamp: ink.veil } : {}), k: 2, shade: 1.6, frame: head, group: 1, grad: 0.02, bias: 0.14, tint: (a: Spot) => {
    const f = a.f / HS, u = a.u / HS, d = Math.abs(a.l) / HS
    if (veil) { const e = Math.hypot(d / 5.6, (u + 0.75) / (u > -0.75 ? 5.25 : 4.7)), back = f < 0.9 - Math.max(0, -2.5 - u) * 0.6; if (back || e > 1) { a.ramp = ink.veil; a.t += e < 1.13 && !back ? 0.09 : -0.03; /* Two folds run back from the temples over the crown, and the edge is turned in: cloth, and no cap. */ const w = a.l / HS, k = Math.sin((f * 0.9 - u * 0.55) * 1.5 + Math.abs(w) * 0.8); if (f < 2.6 && u > -3) a.t += 0.1 * Math.max(0, k) - 0.13 * Math.max(0, -k - 0.55); if (u < -4.6) a.t += 0.1 * sin(u * 2.1 + a.l * 0.9) - 0.03 } else { a.t += 0.05; if (e > 0.8) a.t -= 0.11 * (e - 0.8) * 5 * (u > -1 ? 1 : 0.6) } return }
    const line = 4.35 - d * 0.14 - (d > 3.5 ? (d - 3.5) * 1.3 : 0)
    if (f < -1 - (u < -2.4 ? (-2.4 - u) * 0.9 : 0) || u > line) { a.ramp = ink.hair; a.t -= 0.06; if (style === 'braids' && Math.abs(Math.sin(a.l / HS * 1.75)) < 0.3) a.t -= 0.2 } else a.t += ink.isNight && u > line - 1.5 ? 0.16 : 0.04
  }, after: (pp) => { if (!away) features(pp, head, face, ink, look, o.plain) } })
  // A child's head: a high round brow, soft cheeks, a small chin.
  ball(0, 0, 0.35, R[0], R[1], R[2]); ball(1.5, 0, -2.5, 4.2, 4.6, 3.5); ball(2.6, 0, -4.3, 2.3, look.body === 'girl' ? 2.1 : 2.75, 1.6); ball(5.45, 0, -1.55, 0.95, 0.85, 0.8)
  if (veil) { // A headscarf: smooth over the head, close along jaw and throat, two soft folds over the shoulders, one end free.
    ball(0.6, 0, -5.4, 3.5, 3.9, 2.2); ball(-0.6, 0, -7, 3.6, 4, 1.8); ball(-0.9, 0, 0.7, 5.75, 5.8, 6); ball(-2, 0, 2.4, 5.2, 5.6, 5.5); ball(-3.9, 0, -0.9, 3.7, 4.6, 4.4); ball(-3, 0, -5.1, 3.1, 4.1, 3)
    const ch = body, fold = (z: number, c: number[], n: number, bias: number) => { p0.part({ z, ramp: ink.veil, k: 1.2, shade: 1, bias, tint: (a: Spot) => { a.t += 0.1 * sin(a.along * 7 + a.y * 0.8) } }); p0.tube(c, n, 2) }, on = (v: V3, r0: number) => [...at(ch, v), r0]
    p0.part({ z: 58, ramp: ink.veil, k: 1.6, shade: 1.2, bias: 0.01 }); p0.ball(ch, -0.15, 0, 2.2, 2.35, 3.1, 1.2); if (away) return hang2()
    fold(58.3, [...on([-1.6, -2.9, 2.1], 0.8), ...on([1.4, -2.6, 1.6], 1), ...on([2.7, 0, 0.7], 1.05), ...on([1.3, 2.7, 1.5], 0.95), ...on([-1.4, 2.9, 2.2], 0.75)], 5, 0.05)
    hang2()
    return
  }
  /** Its end: over the left shoulder, and with the wind. */
  function hang2() {
    const h = hangs(loc(body, [-1.5, -2.6, 2.4]), 7.4, 5, 0.66, air, 0.6, [-0.8, -0.6], lean, 1.5), c: number[] = []; h.forEach((v, i) => c.push(...at(root, v), [1.1, 1.5, 1.6, 1.5, 1.2, 0.5][i])); const near = away || -body.L[2] > -0.2; p0.part({ z: near ? 57.5 : -43, ramp: ink.veil, k: 1, shade: 1.1, bias: near ? 0.03 : -0.1, tint: (a: Spot) => { a.t += 0.1 * sin(a.along * 8 + air.t * 3) } }); p0.tube(c, 6, 2)
  }
  const flat = capped ? 0.72 : 1
  /** One lock: its root stays, its tip goes with the air. */
  const lock = (f0: number, l0: number, u0: number, r0: number, f1: number, l1: number, u1: number, r1 = 0.35, w = 1) => bone(f0, l0, u0, r0, f1 + (wf + wave(l0 + f0)) * w, l1 + (wl + wave(l0 + 2) * 0.4) * w, u1 + 0.3 * Math.abs(wf) * w, r1)
  const hair = (z: number, bias = 0.02) => p0.part({ z, ramp: ink.hair, k: 1.4, thin: true, shade: 0.8, group: z > hz ? 1 : 3, bias })
  /** A tail, a plait or a braid that hangs from a place of the head. */
  const tail = (f: number, l: number, u: number, L: number, rad: (s: number) => number, z: number, nrm: [number, number], light: number, ph: number, plait = false, ramp = ink.hair, bias = 0) => {
    const h = hangs(loc(head, [f * HS, l * HS, u * HS]), L, 5, light, air, ph, nrm, lean).map((v) => at(root, v)); p0.part({ z, ramp, k: plait ? 0.35 : 0.9, thin: true, shade: 1, group: 0, bias })
    if (plait) { const n = Math.max(4, Math.round(L / 1.5)); for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * 5, a = Math.min(4, Math.floor(s)), v = lerp3(h[a], h[a + 1], s - a), w = lerp3(h[a], h[a + 1], Math.min(1, s - a + 0.25)); p0.limb(...v, rad(i / n), ...w, rad(i / n) * 0.8) } } else { const c: number[] = []; h.forEach((v, i) => c.push(...v, rad(i / 5))); p0.tube(c, 6, 2) }
    return h
  }
  const tie = (v: V3, z: number, rr = 0.95) => { p0.part({ z, ramp: ink.small, k: 0.2, thin: true, shade: 0.4, bias: 0.06 }); p0.limb(...v, rr, ...v, rr) }
  const behind = away ? hz + 1 : hz - 2, nape: [number, number] = [-1, 0]

  if (style === 'curly') { // A cloud of curls of many sizes; on the crown and at the edge one sees the coils themselves.
    const coil: number[][] = []
    for (const [z, front] of [[behind, 0], [hz + (away ? 1.3 : 1.7), 1]] as const) { p0.part({ z, ramp: ink.hair, k: 0.4, thin: true, shade: 0.9, group: z > hz ? 1 : 3, bias: front ? 0.02 : -0.05, after: (pp) => { if (!front || o.plain) return; for (const [x, y, w] of coil) { const c: number[] = []; for (let j = 0; j <= 7; j++) { const a = 2.6 + j * 0.62, q = w * (0.72 - j * 0.045); c.push(x + cos(a) * q, y + sin(a) * q * 0.9) } pp.pen(c, 8, 0.2, ink.p.of(ink.hair, 5), 1, 0.5, 0.9) } } })
      for (let i = 0; i < 38; i++) { const y = 1 - (i + 0.5) / 38 * 1.42, a = i * 2.4, m = Math.sqrt(Math.max(0, 1 - y * y)), f = m * cos(a), l = m * sin(a); if (f > 0.42 && y < 0.62) continue; if (y < 0 && f > -0.05) continue; const v = f * head.F[2] + l * head.L[2] + y * head.U[2] > 0.1; if (v !== !!front) continue
        const e = ((i * 7) % 5) / 4, g = capped && y > 0.45 ? 0.93 : 1.1 + 0.13 * e, w = 0.3 * (y + 1), r0 = 1.45 + 0.7 * (1 - e), F = f * R[0] * g + wf * w - 0.2, L = l * R[1] * g + wl * w, U = y * R[2] * g + 0.5; ball(F, L, U, r0, r0, r0); if (front && e < 0.8 && i % 2 === 0) { const c = at(head, [F * HS, L * HS, U * HS]); coil.push([c[0] - 0.12, c[1] - 0.12, r0 * HS]) } }
      // The loose ones that stand off.
      if (!capped) for (let i = 0; i < 9; i++) { const a = i * 0.72 - 2.9, c = cos(a), n = sin(a), v = c * head.F[2] > -0.2; if (v !== !!front || (c > 0.4)) continue; const u = 3.4 + 1.7 * sin(i * 2.1), F = c * 6.6 + wf * 0.8, L = n * 6.6 + wl * 0.8; bone(c * 5.4, n * 5.4, u - 0.6, 0.8, F, L, u + 1.3, 0.62) } }
  } else if (style === 'braids') { // Rows laid close to the head, and thin braids that swing, with beads at their ends.
    const list = [-4.6, -1.55, 1.55, 4.6]; hair(behind, -0.1); lock(-2, 0, 1.6, 4.4, -1.8, 0, 0.6, 3.6, 0)
    list.forEach((l, i) => { const L = 9.4 - Math.abs(l) * 0.36 + (i & 1) * 0.9, h = tail(-4.4 + Math.abs(l) * 0.36, l, 0.4, L, (s) => 0.8 - s * 0.16, away ? hz + 1.2 + (i & 1) * 0.1 : -47, [nape[0], l * 0.16], 0.78, i * 1.7, true, ink.hair, away ? 0.1 : -0.05); const v = h[5]; p0.part({ z: away ? hz + 1.4 : -46.5, ramp: i & 1 ? ink.small : ink.cloth, k: 0.1, thin: true, shade: 0.3, bias: 0.08 }); p0.limb(...v, 0.7, ...v, 0.7) })
    for (const s of S) if (s * head.L[2] > -0.6) { const near = s * head.L[2] > -0.1; tail(-0.7, s * 5.5, 0.6, 7.2, () => 0.68, near ? hz + 1.6 : hz - 3, [-0.62, s * 0.78], 0.36, s, true, ink.hair, 0.03) }
  } else {
    // Short hair, and what every other style has on the crown: thick locks from the parting over the brow, over the ears, into the neck.
    const short = style === 'short', bun = style === 'buns', pull = style === 'ponytail' || bun || style === 'pigtails'
    hair(behind, away ? 0.02 : -0.06)
    for (const l of [-4, -1.4, 1.5, 4]) { lock(-3.6, l, 1.6, 2.5 * flat + 0.3, -5.9 + Math.abs(l) * 0.4, l * 1.05, -1, 0.9, pull ? 0.1 : 0.4); if (!pull) lock(-4, l, -0.8, 2, -5.4 + Math.abs(l) * 0.32, l * 1.06, short ? -4.9 - (l > 0 ? 0.6 : 0) : -4, 0.5, 0.7); else lock(-3.6, l, -1, 1.8, -4.1 + Math.abs(l) * 0.3, l * 0.8, -3.2, 0.8, 0) }
    for (const s of S) { hair(s * head.L[2] > -0.1 ? hz + 1.2 : hz - 1.5, 0); lock(-1.6, s * 4.8, 2.6, 1.9 * flat + 0.2, -2.6, s * 5.7, -1.4, 0.7, pull ? 0.1 : 0.4); if (!pull) { lock(1.6, s * 4.8, 2.7, 1.3, 1.5, s * 5.9, -1.6 - (s > 0 ? 0.9 : 0), 0.4, 0.55); lock(-0.4, s * 5, 1.6, 1.5, -0.9, s * 6.1, -2.8, 0.45, 0.6); lock(-2.4, s * 4.8, 0.6, 1.8, -3.1, s * 5.9, -4, 0.5, 0.6) } else lock(1.2, s * 4.7, 2.8, 1.1, 0.5, s * 5.5, -0.8, 0.4, 0.5) }
    hair(hz + (away ? 0.9 : 1.6), 0.05)
    if (!capped) for (const [f, l, u, r0, f1, l1, u1] of [[0.6, 1.8, 5.2, 2.2, -4, 2.5, 5.6], [0.4, -1.8, 5.2, 2.2, -4.2, -2.2, 5.3], [-2.6, 0, 4.6, 2.5, -5.9, 0.4, 2.8], [-2, 3.2, 3.8, 2.2, -4.8, 4, 2], [-2, -3.2, 3.8, 2.2, -4.8, -4, 1.8], [3, 0.8, 4.8, 1.7, -0.6, 0.6, 7.1], [-0.4, 0, 5.2, 2.2, -3.4, 0.4, 5.6]]) lock(f, l, u, r0, f1, l1, u1, 1.3, 0.12)
    else if (away) lock(-1.9, 0, 2.6, 4.4, -3, 0, 1, 4.3, 0)
    if (!away) { // Over the brow: parted at the right, swept to the left.
      hair(hz + 1.8, 0.07); const fr: number[][] = pull && !bun ? [[3.4, 2, 5.2, 1.3, 5, 4.4, 2.6], [3.6, 1, 5.3, 1.3, 5.7, -1.8, 3], [3, -1, 5.2, 1.3, 4.6, -4.4, 2.2]] : capped ? [[3.4, 2.8, 4, 1, 4.2, 5.1, 2.6], [3, -2.8, 4, 1, 4, -5.2, 2.4]] : [[3.2, 2.6, 5.3, 1.2, 4.3, 5.1, 2.7], [3.7, 1.9, 5.7, 1.2, 5.5, 3.1, 4.5], [3.8, 1.2, 5.9, 1.35, 5.8, -0.9, 4], [3.4, -0.3, 5.8, 1.35, 5.4, -3.4, 3.2], [2.8, -1.8, 5.4, 1.3, 4.2, -5.2, 2]]
      for (const [f, l, u, r0, f1, l1, u1] of fr) lock(f, l, u, r0, f1, l1, u1, 0.4, 0.4) }
    if (short && !capped) { hair(hz + 1.75, 0.06); for (const [f, l, u, f1, l1, u1] of [[1.8, 0.8, 5.7, 0.2, 2.4, 8.1], [-0.8, -0.6, 6, -2.8, -1.4, 8.2], [-3, 1, 5, -5.6, 1.9, 6.3]]) lock(f, l, u, 1.35, f1, l1, u1, 0.4, 0.7) } // What no comb has ever kept down.
    if (bun) for (const s of S) { p0.part({ z: s * head.L[2] > -0.35 || away ? hz + 1.9 : hz - 1.6, ramp: ink.hair, k: 0.5, thin: true, shade: 1, group: 0, bias: 0.04 }); ball(-1.6, s * 4.9, capped ? 3.4 : 6.5, 2.35, 2.3, 2.3) }
    if (style === 'ponytail') { const f = -5.6, u = capped ? 0.4 : 2.6, h = tail(f, 0, u, 10.5, (s) => 1.05 + 1.0 * sin(Math.PI * Math.min(1, s * 0.86 + 0.1)) - s * 0.75, away ? hz + 2 : -45, nape, 0.68, 0.3); tie(h[0], away ? hz + 2.2 : hz - 2.2, 1.15) }
    if (style === 'pigtails') for (const s of S) { const near = s * head.L[2] > -0.15 || away, h = tail(-2.4, s * 5.4, -2.6, 8.6, (x) => 1.2 - x * 0.45, near ? hz - 3.5 : -45, [-0.35, s * 0.9], 0.42, s, true); tie(h[0], near ? hz - 3.4 : -44.9, 0.95); tie(h[5], near ? hz - 3.3 : -44.8, 0.72) }
    if (style === 'long') { const z = away ? hz + 0.95 : -46; p0.part({ z, ramp: ink.hair, k: 1.1, thin: true, shade: 1.2, group: 0, frame: head, tint: (a: Spot) => { const l = a.l / HS, g = clamp((1 - a.u / HS) / 12, 0, 1); a.t = 0.5 - (away ? 0 : 0.14) - 0.3 * g + 0.05 * (head.L[0] * l * -0.35) + 0.1 * sin(l * 2.3 + g * 2.4 + air.t) } })
      for (let i = 0; i < 7; i++) { const l = (i - 3) * 1.55, h = hangs(loc(head, [(-4.6 + Math.abs(l) * 0.5) * HS, l * HS, -0.6 * HS]), 10.2 - Math.abs(i - 2.6) * 0.5, 4, 0.52, air, i * 0.45, nape, lean), c: number[] = []; h.forEach((v, j) => c.push(...at(root, v), [1.5, 1.35, 1.25, 1.05, 0.45][j])); p0.tube(c, 5, 1) }
      for (const s of S) if (s * head.L[2] > -0.6) { const near = s * head.L[2] > -0.1; tail(-0.5, s * 5.5, 0.4, 7.2, (x) => 1.05 - x * 0.7, near ? hz + 1.3 : hz - 3, [-0.62, s * 0.78], 0.3, s * 0.9, false) } }
  }
  const worn = (a: number): Frame => { const c = cos(a), n = sin(a); return { o: head.o, F: head.F.map((v, i) => v * c + head.U[i] * n) as V3, L: head.L, U: head.U.map((v, i) => v * c - head.F[i] * n) as V3 } }
  if (big === 'explorer' || big === 'sunhat') brimmed(p0, worn(big === 'sunhat' ? 0.1 : 0.12), ink, hz + 3, big === 'sunhat', air)
  if (big === 'cap') { const w = worn(0.14), b = (f: number, l: number, u: number, x: number, y: number, z: number) => p0.ball(w, f * HS, l * HS, u * HS, x * HS, y * HS, z * HS)
    p0.part({ z: hz + 3, ramp: ink.cloth, k: 1, shade: 1, frame: w, bias: 0.05, tint: (a: Spot) => { if (a.u / HS < 3) a.t -= 0.08; if (Math.abs(a.l) < 0.16) a.t -= 0.1 } }); b(-0.4, 0, 4.3, 5.9, 5.8, 3.3); b(-0.4, 0, 7.6, 0.8, 0.8, 0.45)
    p0.part({ z: head.F[2] > -0.1 ? hz + 3.2 : hz - 2, ramp: ink.small, k: 0.5, shade: 1, bias: -0.02 }); b(5.3, 0, 4, 3.2, 4, 0.6) }
  if (big === 'bow') { const z = head.F[2] < -0.5 ? hz + 2.4 : hz + 2.4; p0.part({ z, ramp: ink.cloth, k: 0.4, thin: true, shade: 1.1, bias: 0.05 }); const w = wave(1) * 0.6; for (const s of S) { bone(-0.4, 2.6 + s * 0.7, 6.6, 0.8, -0.6 + w, 2.6 + s * 3.2, 8 + (s > 0 ? -1.6 : 0.6), 1.55) } p0.part({ z: z + 0.1, ramp: ink.cloth, k: 0.2, thin: true, shade: 0.6, bias: 0.12 }); ball(0, 2.6, 6.8, 1, 1, 1) }
  if (big === 'flower') { const v = at(head, [1.4 * HS, 5.3 * HS, 3.2 * HS]); if (head.L[2] > -0.45) { p0.part({ z: hz + 2.4, ramp: ink.cream, k: 0.15, thin: true, shade: 0.8, bias: 0.12, after: (pp) => pp.oval(v[0], v[1], 0.68, 0.68, ink.p.of(ink.brass, 4)) }); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; p0.limb(v[0] + cos(a) * 0.8, v[1] + sin(a) * 0.8, v[2] + 0.5, 0.75, v[0] + cos(a) * 1.35, v[1] + sin(a) * 1.35, v[2] + 0.5, 0.85) } } }
}
/** A hat with a brim: soft brown felt with a band in the outfit's second colour, or straw. The brim is a little wider than the shoulders, and one side of it is turned up. */
function brimmed(p: Paper, fr: Frame, ink: Ink, z: number, straw: boolean, air: Air) {
  const ramp = straw ? ink.straw : ink.felt, k = straw ? 1.07 : 1, u = 3.15, lift = 0.05 * sin(air.t * 5) * Math.min(1, Math.abs(air.f) + Math.abs(air.l))
  p.part({ z, ramp, k: 0.6, shade: 0.8, frame: fr, bias: 0.03, tint: (a: Spot) => { if (a.nu < 0.2) a.t -= 0.18; else if (straw) a.t += 0.03 * Math.sign(sin(Math.hypot(a.f, a.l) * 5)) } })
  p.ball(fr, 0.1, 0, u, 6 * k, 5.7 * k, 0.62); if (!straw) p.bone(fr, -2.4, 4.8, u + 0.7 + lift, 0.6, 2.2, 4.9, u + 0.6 + lift, 0.6)
  p.part({ z: z + 0.5, ramp, k: 1.1, shade: 1, frame: fr, bias: 0.07, tint: (a: Spot) => { const h = a.u - u; if (h < 1.35) { a.ramp = straw ? ink.cloth : ink.small; a.t -= 0.08 } else if (h < 1.65) a.t -= 0.14; else if (straw) a.t += 0.03 * Math.sign(sin(a.u * 5.2)); if (!straw && h > 2.7 && Math.abs(a.l) < 0.75) a.t -= 0.12 } })
  p.ball(fr, -0.1, 0, u + 1.2, 4.25, 4.05, 2.1); if (straw) p.ball(fr, -0.1, 0, u + 2.2, 3.7, 3.5, 1.9); else { p.ball(fr, -0.1, -1.1, u + 2.3, 3.3, 2.3, 1.75); p.ball(fr, -0.1, 1.2, u + 2.2, 3.2, 2.2, 1.7) }
}

/** Eyes, brows, nose, mouth: the professor's few strokes on a child's face: lower, wider set, awake. */
function features(p: Paper, head: Frame, f: Face, ink: Ink, look: Look, plain = false) {
  const q = q3(), turn = head.F[0], line = ink.p.of(ink.skin, 0), first = head.L[2] > 0 ? -1 : 1, girl = look.body === 'girl'
  for (const s of [first, -first]) {
    const nz = 0.86 * head.F[2] + 0.5 * s * head.L[2]; if (nz < 0.3) continue
    place(head, 5 * HS, s * 2.5 * HS, -0.55 * HS, q); let x = q[0]; const y = q[1], big = look.hat === 'scarf' ? 1.08 : 1, w = 0.98 * big * Math.min(1, 0.3 + nz * 0.8), h = 1.16 * big * clamp(f.lid, 0, 1.15), out = s * head.L[0] > 0 ? 1 : -1
    for (let n = 0; n < 8 && !p.mine(x + w - 0.3, y - 0.5); n++) x -= 0.25; for (let n = 0; n < 8 && !p.mine(x - w - 0.7, y - 0.5); n++) x += 0.25
    if (f.lid < 0.28) { const d = f.smile > 0.4 ? -0.75 : 0.45, e: number[] = []; for (let i = 0; i <= 8; i++) { const a = i / 4 - 1; e.push(x + a * w * 1.05, y + 0.35 + d * (1 - a * a)) } p.pen(e, 9, 0.34, ink.ink, 1, 0.5) }
    else {
      p.oval(x, y - 0.12, w * 0.96, h * 0.72, ink.white, 0.72 * clamp((nz - 0.4) * 4, 0, 1)); const gx = x + f.gx * 0.4, gy = y + 0.08 + f.gy * 0.35
      p.oval(gx, gy, Math.min(w * 0.74, 0.74), h * 0.84, ink.ink); p.oval(gx, gy + 0.24, 0.55, h * 0.5, ink.iris, 0.95); p.oval(gx, gy + 0.02, 0.3, 0.4, ink.ink, 0.9); p.oval(gx - 0.26, gy - 0.4, 0.21, 0.21, ink.shine, 0.72)
      // The upper lid is one bowed stroke, heavier towards its outer end; a girl's runs out in a small lifted lash, with a shorter one before it.
      const lid: number[] = [], ends = girl ? 1.4 : 1.14; for (let i = 0; i <= 8; i++) { const u = i / 8, X = mix(-0.98, ends, u); lid.push(x + out * w * X, y - h * (0.95 * Math.sqrt(Math.max(0, 1 - (X * 0.72) ** 2)) - 0.08) - (girl ? 0.5 * u ** 6 : 0)) }
      p.pen(lid, 9, girl ? 0.27 : 0.25, ink.ink, 1, 0.55); if (girl && nz > 0.5) p.pen([x + out * w * 0.82, y - h * 0.68, x + out * w * 1.12, y - h * 0.98 - 0.12, x + out * w * 1.3, y - h * 1.04 - 0.26], 3, 0.17, ink.ink, 1, 0.8)
    }
    const soft = look.hat === 'scarf', lift = f.brow * (soft ? 0.3 : 0.45) + (s > 0 ? f.wry * 0.5 : -f.wry * 0.2), by = y - (soft ? 1.78 : 2.0) - lift
    // The brows: hers thin and bowed, his broad and nearly straight.
    p.pen(girl ? [x - out * w * 0.8, by + 0.16 - Math.min(0, f.brow) * 0.7, x - out * w * 0.1, by - 0.02, x + out * w * 0.65, by + 0.04, x + out * w * (soft ? 1.12 : 1.36), by + (soft ? 0.36 : 0.42)] : [x - out * w * 1.0, by + 0.22 - Math.min(0, f.brow) * 0.5, x - out * w * 0.1, by + 0.02, x + out * w * 0.7, by - 0.08, x + out * w * 1.36, by + 0.12], 4, soft ? 0.17 : (girl ? 0.17 : 0.33) + 0.08 * nz, ink.p.of(ink.hair, soft ? 2 : 1), 1, girl ? 0.6 : 0.3, soft ? 0.72 : 1)
    if (girl && !plain && nz > 0.55) { place(head, 4.9 * HS, s * 3.1 * HS, -2.5 * HS, q); p.oval(q[0], q[1], 1.15, 0.72, ink.lip, 0.2, 1, 0, 1.1) }
  }
  // Sun on the nose and the cheeks, hardly to be seen; the nose is a small shade on the side away from the light.
  if (!plain) { place(head, 6.2 * HS, 0, -1.7 * HS, q); p.oval(q[0], q[1], 2.6, 0.85, ink.warm, 0.13, 1, 0, 1) }
  if (ink.isNight && !plain) { place(head, 6.3 * HS, 0, -1.2 * HS, q); p.oval(q[0] - 0.25, q[1] - 0.2, 0.42, 0.5, ink.night, 0.55) }
  place(head, 6.4 * HS, 0, -1.75 * HS, q); if (head.F[2] > 0.2) p.pen([q[0] + 0.5 + turn * 0.3, q[1] - 0.45, q[0] + 0.55 + turn * 0.3, q[1] + 0.1, q[0] - 0.2 + turn * 0.3, q[1] + 0.35], 3, 0.23, line, 1, 0.4, 0.7)
  place(head, 5.6 * HS, 0, -3.5 * HS, q); const m = 1.26 * (0.55 + 0.45 * Math.max(0, head.F[2])), L = m * (1 + 0.3 * turn), Rr = m * (1 - 0.3 * turn)
  if (f.mouth < -0.05) { p.oval(q[0] + turn * 0.3, q[1] - 0.1, 0.5, 0.5, ink.mouth, 0.95); return }
  if (f.mouth > 0.12 && head.F[2] < 0.35) { // From the side: a small dark open mouth, always inside the edge of the face, and never a tooth.
    const d = turn > 0 ? 1 : -1; let x = q[0] - d * 0.1; for (let n = 0; n < 10 && !p.mine(x + d * 0.35, q[1]); n++) x -= d * 0.2
    p.oval(x - d * 0.35, q[1] - 0.05 + f.mouth * 0.25, 0.62 + 0.3 * f.mouth, 0.3 + 0.5 * f.mouth, ink.mouth, 0.92); p.pen([x - d * 1.05, q[1] - 0.35 - 0.2 * f.smile, x - d * 0.4, q[1] - 0.1], 2, 0.2, ink.lip, 1, 0.3, 0.8) }
  else if (f.mouth > 0.12) { const g = 0.6 + f.mouth * 1.4, wide = f.mouth > 0.4, d = (X: number, Y: number) => { const u = (X - q[0]) / (X < q[0] ? L : Rr), top = q[1] - 0.5 - 0.22 * f.smile * u * u, bot = q[1] - 0.5 + g * Math.sqrt(Math.max(0, 1 - u * u)); return Math.min(Y - top, bot - Y, (1 - Math.abs(u)) * m) }
    p.shapeBy(q[0] - L, q[1] - 1, q[0] + Rr, q[1] + g + 0.5, ink.mouth, 1, 1, d); if (wide) { p.shapeBy(q[0] - L, q[1] - 1, q[0] + Rr, q[1], ink.tooth, 0.62, 1, (X, Y) => Math.min(d(X, Y) - 0.12, q[1] - 0.22 - Y)); p.shapeBy(q[0] - L, q[1], q[0] + Rr, q[1] + g, ink.tongue, 0.8, 1, (X, Y) => Math.min(d(X, Y) - 0.1, Y - q[1] - g * 0.42 + 0.4)) }
    p.pen([q[0] - L * 0.5, q[1] - 0.42 + g, q[0], q[1] - 0.28 + g, q[0] + Rr * 0.5, q[1] - 0.42 + g], 3, 0.2, ink.lip, 1, 0.4, 0.7) }
  else { const e: number[] = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; e.push(q[0] + u * (u < 0 ? L : Rr), q[1] + (1 - u * u) * 1.35 * f.smile - 0.7 * f.smile + u * f.wry * 0.25) } p.pen(e, 9, 0.33, ink.lip, 1, 0.45, 0.82) }
}
void SP; void CP
