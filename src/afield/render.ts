// Draws one frame: sky, land, the figures standing on it, water, then specks of light and mist.
import { halfH, halfW } from '../land'
import { context, mesh, program, texture, type Mesh } from './gl/core'
import { basis, lookAt, multiply, perspective, project, type Mat4, type Vec3 } from './gl/math'
import { CORNER, CUTOUT_LAYOUT, MOTE_LAYOUT, type Figures, type Motes } from './cutouts'
import { bridgePieces, countryPiece, LAND_LAYOUT, mapPieces } from './land'
import type { Heavens } from './sky'
import { WATER_LAYOUT, waterSurfaces } from './water'

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`

const SKY_V = `
attribute vec2 aPos;
varying vec2 vAt;
void main() { vAt = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`
const SKY_F = `
uniform vec3 uRight, uUp, uForward, uZenith, uHorizon, uSun, uSunTint, uMoon, uMoonLit, uPole;
uniform vec2 uLens, uDrift;
uniform float uSunShow, uNight, uCover, uWheel, uTwinkle;
varying vec2 vAt;
${NOISE}
vec3 about(vec3 v, vec3 k, float a) {
  return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
}
void main() {
  vec3 d = normalize(uForward + uRight * vAt.x * uLens.x + uUp * vAt.y * uLens.y);
  float up = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(up, 0.6));
  // Stars turn about the pole. Each lives in its own small patch of sky.
  if (uNight > 0.02 && d.y > -0.05) {
    vec3 s = about(d, uPole, -uWheel);
    vec2 g = vec2(atan(s.x, s.z), asin(clamp(s.y, -1.0, 1.0))) * 46.0;
    vec2 cell = floor(g);
    float seed = hash(cell);
    vec2 at = cell + 0.2 + 0.6 * vec2(hash(cell + 3.7), hash(cell + 9.1));
    float star = step(0.82, seed) * step(length(g - at), 0.09 + 0.1 * step(0.97, seed));
    float blink = 0.7 + 0.3 * sin(uTwinkle * (1.0 + seed * 3.0) + seed * 40.0);
    c += vec3(0.9, 0.95, 1.0) * star * blink * uNight * smoothstep(-0.02, 0.12, d.y) * (1.0 - uCover);
  }
  // The Moon: a ball lit from the Sun's side.
  float size = 0.03;
  vec3 mx = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), my = cross(mx, uMoon);
  vec2 q = vec2(dot(d, mx), dot(d, my)) / size;
  if (dot(d, uMoon) > 0.0 && dot(q, q) < 1.0) {
    vec3 n = q.x * mx + q.y * my - sqrt(1.0 - dot(q, q)) * uMoon;
    float lit = step(0.0, dot(n, uMoonLit));
    float mark = 0.86 + 0.14 * step(0.5, vnoise(q * 2.3 + 5.0));
    c = mix(c + vec3(0.05, 0.06, 0.1), vec3(0.97, 0.96, 0.88) * mark, lit * (0.45 + 0.55 * uNight));
  }
  // The Sun, and the glow round it.
  float s = max(dot(d, uSun), 0.0);
  c += uSunTint * uSunShow * (step(0.9994, s) * 1.6 + pow(s, 48.0) * 0.32 + pow(s, 6.0) * 0.1);
  // Clouds, in flat steps like the rest of the picture.
  if (d.y > 0.01 && uCover > 0.02) {
    vec2 p = d.xz / (d.y + 0.12) * 1.6 + uDrift;
    float n = vnoise(p) * 0.6 + vnoise(p * 2.3 + 7.0) * 0.3 + vnoise(p * 5.1) * 0.1;
    float body = smoothstep(1.0 - uCover * 0.95, 1.08 - uCover * 0.8, n);
    body = floor(body * 3.0 + 0.5) / 3.0;
    vec3 cloud = mix(uHorizon, vec3(1.0), 0.55) * (0.45 + 0.55 * (1.0 - uNight)) * (1.0 - 0.35 * uCover * step(0.67, body));
    c = mix(c, cloud, body * smoothstep(0.01, 0.16, d.y) * 0.92);
  }
  gl_FragColor = vec4(c, 1.0);
}`

// A rainbow is a ring 42 degrees out from the point straight opposite the Sun, seen only where there are drops.
const BOW_F = `
uniform vec3 uRight, uUp, uForward, uSun, uToward;
uniform vec2 uLens;
uniform float uBow, uCos;
varying vec2 vAt;
void main() {
  vec3 d = normalize(uForward + uRight * vAt.x * uLens.x + uUp * vAt.y * uLens.y);
  float mist = smoothstep(uCos, uCos + (1.0 - uCos) * 0.6 + 0.0004, dot(d, uToward));
  float t = (degrees(acos(clamp(dot(d, -uSun), -1.0, 1.0))) - 40.0) / 2.4;
  if (t <= 0.0 || t >= 1.0 || mist <= 0.0) discard;
  // Violet on the inside of the ring, red on the outside.
  vec3 hue = clamp(abs(fract(0.75 * (1.0 - t) + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  gl_FragColor = vec4(hue, uBow * 0.62 * sin(t * 3.14159) * mist);
}`

const FADE = `
uniform vec3 uFog;
uniform float uHaze;
vec3 faded(vec3 c, float dist, float rim) {
  float f = 1.0 - exp(-dist * uHaze);
  return mix(c, uFog, max(f, rim));
}`

const LAND_V = `
attribute vec3 aPos;
attribute float aOut;
attribute vec3 aTint;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec2 uHalf;
varying vec2 vUv;
varying float vOut, vDist, vRim;
varying vec3 vTint;
void main() {
  vUv = (aPos.xz + uHalf) / (2.0 * uHalf);
  vOut = aOut;
  vTint = aTint;
  vDist = distance(aPos, uEye);
  vRim = smoothstep(3900.0, 5000.0, length(aPos.xz));
  gl_Position = uView * vec4(aPos, 1.0);
}`
const LAND_F = `
uniform sampler2D uGround;
uniform vec3 uLight;
varying vec2 vUv;
varying float vOut, vDist, vRim;
varying vec3 vTint;
${FADE}
void main() {
  vec3 c = mix(texture2D(uGround, vUv).rgb, vTint, smoothstep(0.0, 110.0, vOut));
  gl_FragColor = vec4(faded(c * uLight, vDist, vRim), 1.0);
}`

const CUT_V = `
attribute vec3 aBase;
attribute vec2 aOff, aUv, aSway;
attribute vec3 aTone;
attribute float aTall;
uniform mat4 uView;
uniform vec3 uEye, uRight;
uniform vec4 uSee;
uniform vec4 uAlso;
uniform vec3 uKeep;
uniform float uTime, uWind;
varying vec2 vUv;
varying vec3 vTone;
varying float vDist, vSee;
// How much is drawn of a whole figure that stands on the line from the camera to someone who should be seen (their
// place east and south, chest height, and how much they are what the picture is about: 1 while walking, up to 2 in a
// hug or a talk, when even the edge of a leaf is out of the way).
float opened(vec4 who) {
  vec2 toThem = who.xy - uEye.xz;
  float len = max(length(toThem), 0.001);
  vec2 dir = toThem / len;
  vec2 rel = aBase.xz - uEye.xz;
  float along = dot(rel, dir);
  float side = abs(rel.x * dir.y - rel.y * dir.x);
  float wide = abs(aOff.x);
  float sight = uEye.y + (who.z - uEye.y) * clamp(along / len, 0.0, 1.0);
  if (along >= len - 8.0 || along <= -wide - 8.0 || aBase.y + aTall <= sight - 4.0) return 1.0;
  float edge = mix(wide * 0.7 + 2.0, wide + 8.0, who.w - 1.0);
  return smoothstep(edge, edge + 10.0, side);
}
void main() {
  float lean = aSway.x * uWind * (sin(uTime * 1.9 + aSway.y) * 0.6 + sin(uTime * 0.7 + aSway.y * 1.7) + 0.5);
  vec3 p = aBase + uRight * (aOff.x + lean) + vec3(0.0, aOff.y, 0.0);
  vUv = aUv;
  vTone = aTone;
  vDist = distance(p, uEye);
  // A whole figure that stands on the line from the camera to the hero, and is tall enough to hide them, fades
  // out: the nearer the line, the less of it is drawn. uSee is the hero, and uAlso a kin that is hugging or talking.
  float see = 1.0;
  if (uSee.w > 0.0 && aTall > 0.0) {
    see = opened(uSee);
    if (uAlso.w > 0.0) see = min(see, mix(1.0, opened(uAlso), uAlso.w - 1.0));
    // A figure the camera stands beside, or inside, thins out as well: a bush is never a wall of green.
    see = min(see, smoothstep(8.0, 34.0, distance(aBase.xz, uEye.xz) - abs(aOff.x) * 0.6));
    // But never the thing a kin is busy with: that is what is being looked at. uKeep is its place and a switch.
    if (uKeep.z > 0.0 && distance(aBase.xz, uKeep.xy) < 1.0) see = 1.0;
  }
  vSee = see;
  gl_Position = uView * vec4(p, 1.0);
}`
const CUT_F = `
uniform sampler2D uSheet;
uniform vec3 uLight;
varying vec2 vUv;
varying vec3 vTone;
varying float vDist, vSee;
${FADE}
void main() {
  vec4 t = texture2D(uSheet, vUv);
  if (t.a < 0.5) discard;
  // A figure that is fading out of the way is drawn as a pattern of dots: four steps from whole to gone.
  if (vSee < 0.99) {
    float px = mod(floor(gl_FragCoord.x), 2.0), py = mod(floor(gl_FragCoord.y), 2.0);
    float step = abs(px - py) * 0.5 + py * 0.25 + 0.125;
    if (vSee < step) discard;
  }
  // A tone above 1 is a glow: it is added on top of the daylight rather than dimmed by the hour.
  vec3 c = t.rgb / t.a * (uLight * min(vTone, vec3(1.0)) + max(vTone - 1.0, vec3(0.0)));
  gl_FragColor = vec4(faded(c, vDist, 0.0), 1.0);
}`

// A shadow is the same figure laid on the ground, away from the Sun, as long as the Sun is low.
const SHADE_V = `
attribute vec3 aBase, aLie;
attribute vec2 aOff, aUv;
uniform mat4 uView;
uniform vec3 uEye, uShade;
varying vec2 vUv;
varying float vDist;
void main() {
  vec2 across = vec2(-uShade.y, uShade.x);
  vec2 d = across * aOff.x + uShade.xy * ((aOff.y + aLie.z) * uShade.z);
  vec3 p = vec3(aBase.x + d.x, aBase.y - aLie.z + dot(aLie.xy, d) + 0.6, aBase.z + d.y);
  vUv = aUv;
  vDist = distance(p, uEye);
  gl_Position = aLie.z < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : uView * vec4(p, 1.0);
}`
const SHADE_F = `
uniform sampler2D uSheet;
uniform vec3 uDim;
uniform float uHaze;
varying vec2 vUv;
varying float vDist;
void main() {
  if (texture2D(uSheet, vUv).a < 0.5) discard;
  gl_FragColor = vec4(mix(uDim, vec3(1.0), 1.0 - exp(-vDist * uHaze)), 1.0);
}`

const WATER_V = `
attribute vec3 aPos;
attribute vec2 aCoord, aFlow;
attribute float aFoam;
uniform mat4 uView;
uniform vec3 uEye;
varying vec2 vCoord, vFlow;
varying float vFoam, vDist;
varying vec3 vSee;
void main() {
  vCoord = aCoord;
  vFlow = aFlow;
  vFoam = aFoam;
  vSee = uEye - aPos;
  vDist = length(vSee);
  gl_Position = uView * vec4(aPos, 1.0);
}`
const WATER_F = `
uniform vec3 uLight, uSkyTint, uSun, uSunTint;
uniform float uClock, uSunShow;
varying vec2 vCoord, vFlow;
varying float vFoam, vDist;
varying vec3 vSee;
${NOISE}
${FADE}
void main() {
  vec2 p = vCoord * 0.09 - vFlow * uClock;
  float n = vnoise(p) * 0.65 + vnoise(p * 2.7 + 3.0) * 0.35;
  float band = floor(n * 4.0) / 3.0;
  vec3 c = mix(vec3(0.13, 0.42, 0.7), vec3(0.36, 0.78, 0.9), band * 0.75);
  vec3 see = normalize(vSee);
  // Looked at along its surface, water shows the sky.
  float glance = pow(1.0 - clamp(see.y, 0.0, 1.0), 3.0);
  c = mix(c, uSkyTint, glance * 0.55 * (1.0 - vFoam));
  c = mix(c, vec3(0.94, 0.98, 1.0), vFoam * (0.35 + 0.65 * step(0.45, n)));
  vec3 tilt = normalize(vec3((n - 0.5) * 0.5, 1.0, (vnoise(p * 1.9 + 11.0) - 0.5) * 0.5));
  float glint = step(0.985, dot(reflect(-see, tilt), uSun)) * uSunShow;
  c = c * uLight + uSunTint * glint * 0.9;
  gl_FragColor = vec4(faded(c, vDist, smoothstep(3900.0, 5000.0, vDist)), 0.84 + 0.16 * vFoam);
}`

const MOTE_V = `
attribute vec3 aBase;
attribute vec2 aOff, aUv;
attribute vec4 aCol;
uniform mat4 uView;
uniform vec3 uRight, uUp;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vUv = aUv;
  vCol = aCol;
  gl_Position = uView * vec4(aBase + uRight * aOff.x + uUp * aOff.y, 1.0);
}`
const MOTE_F = `
varying vec2 vUv;
varying vec4 vCol;
void main() {
  float d = dot(vUv, vUv);
  if (d > 1.0) discard;
  gl_FragColor = vec4(vCol.rgb, vCol.a * (1.0 - d * d));
}`

export interface Frame {
  eye: Vec3
  target: Vec3
  /** Full vertical angle of view, radians. */
  fov: number
  heavens: Heavens
  /** Seconds, for anything that moves by itself: water, leaves, stars. */
  clock: number
  /** 0 (still air) to about 1.5 (a gale): how far the plants lean. */
  wind: number
  /** Where the clouds have drifted to. */
  drift: readonly [number, number]
  /** A rainbow: how strongly it shows (0 to 1), the direction of the mist it hangs in, and the cosine of how wide that mist looks. */
  bow: { strength: number; toward: Vec3; cos: number }
  /** Where the hero is, so that whatever stands between them and the camera can be opened up. */
  hero: Vec3
  /** A kin that is hugging, pouring or talking: it and the hero are then what the picture is about, 0 to 1. */
  also?: { at: Vec3; much: number }
  /** Where the thing a kin is busy with stands (east and south): it is drawn whole, whatever it is in front of. */
  keep?: readonly [number, number]
  /** The hero, the kin and anything else that moves, written this frame. */
  moving: Figures
  /** Mist, steam and dust (drawn over what is behind them), and light (added to it). */
  soft: Motes
  bright: Motes
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  groundPicture: HTMLCanvasElement,
  sheetPicture: HTMLCanvasElement,
  standing: Figures,
) {
  const made = context(canvas)
  if (!made) return undefined
  const { gl, two } = made
  const sky = program(gl, SKY_V, SKY_F),
    land = program(gl, LAND_V, LAND_F),
    cut = program(gl, CUT_V, CUT_F),
    shade = program(gl, SHADE_V, SHADE_F),
    water = program(gl, WATER_V, WATER_F),
    mote = program(gl, MOTE_V, MOTE_F),
    bow = program(gl, SKY_V, BOW_F)
  const screen = mesh(gl, [['aPos', 2]], new Float32Array([-1, -1, 3, -1, -1, 3]))
  const pieces: Mesh[] = [...mapPieces(), countryPiece(), ...bridgePieces()].map((p) =>
    mesh(gl, LAND_LAYOUT, p.data, p.indices),
  )
  const ground = texture(gl, two, groundPicture),
    sheet = texture(gl, two, sheetPicture)
  const still = mesh(gl, CUTOUT_LAYOUT, standing.data.slice(0, standing.count * CORNER)),
    moving = mesh(gl, CUTOUT_LAYOUT, new Float32Array(0), undefined, true),
    soft = mesh(gl, MOTE_LAYOUT, new Float32Array(0), undefined, true),
    bright = mesh(gl, MOTE_LAYOUT, new Float32Array(0), undefined, true),
    surfaces = mesh(gl, WATER_LAYOUT, waterSurfaces())
  let view: Mat4 = new Float32Array(16)

  return {
    gl,
    /** The last frame's view of the world, for finding where a point lands on the screen. */
    get view() {
      return view
    },
    /** Replaces the figures that stand still (when the season or the light on them changes). */
    restand(next: Figures) {
      still.update(next.data.slice(0, next.count * CORNER), next.count)
    },
    draw(f: Frame) {
      const w = canvas.width,
        h = canvas.height,
        aspect = w / h,
        { right, up, forward } = basis(f.eye, f.target),
        hv = f.heavens
      view = multiply(perspective(f.fov, aspect, 3, 16000), lookAt(f.eye, f.target))
      gl.viewport(0, 0, w, h)
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      gl.disable(gl.BLEND)
      gl.disable(gl.DEPTH_TEST)
      gl.depthMask(false)

      sky.use()
      sky.set('uRight', ...right)
      sky.set('uUp', ...up)
      sky.set('uForward', ...forward)
      sky.set('uLens', Math.tan(f.fov / 2) * aspect, Math.tan(f.fov / 2))
      sky.set('uZenith', ...hv.zenith)
      sky.set('uHorizon', ...hv.horizon)
      sky.set('uSun', ...hv.sun)
      sky.set('uSunTint', ...hv.sunTint)
      sky.set('uSunShow', hv.sunShow)
      sky.set('uMoon', ...hv.moon)
      sky.set('uMoonLit', ...hv.moonLit)
      sky.set('uPole', ...hv.pole)
      sky.set('uWheel', hv.wheel)
      sky.set('uNight', hv.night)
      sky.set('uCover', hv.cover)
      sky.set('uTwinkle', f.clock)
      sky.set('uDrift', ...f.drift)
      screen.draw(sky)

      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(true)
      const common = (p: typeof land) => {
        p.use()
        p.set('uView', view)
        p.set('uEye', ...f.eye)
        p.set('uLight', ...hv.light)
        p.set('uFog', ...hv.horizon)
        p.set('uHaze', hv.haze)
      }
      common(land)
      land.set('uHalf', halfW, halfH)
      land.texture('uGround', 0, ground)
      for (const p of pieces) p.draw(land)

      moving.update(f.moving.data.subarray(0, f.moving.count * CORNER), f.moving.count)
      // Shadows: long when the Sun is low, gone when it is hidden. They darken the ground, they do not paint it.
      const high = hv.sun[1],
        flat = Math.hypot(hv.sun[0], hv.sun[2])
      if (hv.sunShow > 0.05 && high > 0.03) {
        const depth = 0.42 * hv.sunShow * Math.min(1, high * 8)
        shade.use()
        shade.set('uView', view)
        shade.set('uEye', ...f.eye)
        shade.set('uShade', -hv.sun[0] / flat, -hv.sun[2] / flat, Math.min(5, flat / high))
        shade.set('uDim', 1 - depth, 1 - depth * 0.92, 1 - depth * 0.7)
        shade.set('uHaze', hv.haze)
        shade.texture('uSheet', 0, sheet)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ZERO, gl.SRC_COLOR)
        gl.depthMask(false)
        gl.enable(gl.POLYGON_OFFSET_FILL)
        gl.polygonOffset(-2, -6)
        // Each spot of ground is darkened once however many shadows cross it: shade under a wood is even.
        gl.enable(gl.STENCIL_TEST)
        gl.stencilFunc(gl.EQUAL, 0, 0xff)
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR)
        still.draw(shade)
        moving.draw(shade)
        gl.disable(gl.STENCIL_TEST)
        gl.disable(gl.POLYGON_OFFSET_FILL)
        gl.disable(gl.BLEND)
        gl.depthMask(true)
      }

      common(cut)
      cut.set('uRight', right[0], 0, right[2])
      cut.set('uTime', f.clock)
      cut.set('uWind', f.wind)
      cut.texture('uSheet', 0, sheet)
      // Only things that stand still get out of the way of the view of the hero.
      cut.set('uSee', f.hero[0], f.hero[2], f.hero[1] + 18, 1 + (f.also?.much ?? 0))
      if (f.also) cut.set('uAlso', f.also.at[0], f.also.at[2], f.also.at[1] + 9, 1 + f.also.much)
      else cut.set('uAlso', 0, 0, 0, 0)
      cut.set('uKeep', f.keep?.[0] ?? 0, f.keep?.[1] ?? 0, f.keep ? 1 : 0)
      still.draw(cut)
      cut.set('uSee', 0, 0, 0, 0)
      moving.draw(cut)

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      common(water)
      water.set('uSkyTint', ...hv.zenith)
      water.set('uSun', ...hv.sun)
      water.set('uSunTint', ...hv.sunTint)
      water.set('uSunShow', hv.sunShow)
      water.set('uClock', f.clock)
      surfaces.draw(water)

      mote.use()
      mote.set('uView', view)
      mote.set('uRight', ...right)
      mote.set('uUp', ...up)
      soft.update(f.soft.data.subarray(0, f.soft.count * 11), f.soft.count)
      soft.draw(mote)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
      bright.update(f.bright.data.subarray(0, f.bright.count * 11), f.bright.count)
      bright.draw(mote)
      if (f.bow.strength > 0.01) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        gl.disable(gl.DEPTH_TEST)
        bow.use()
        bow.set('uRight', ...right)
        bow.set('uUp', ...up)
        bow.set('uForward', ...forward)
        bow.set('uLens', Math.tan(f.fov / 2) * aspect, Math.tan(f.fov / 2))
        bow.set('uSun', ...hv.sun)
        bow.set('uToward', ...f.bow.toward)
        bow.set('uCos', f.bow.cos)
        bow.set('uBow', f.bow.strength)
        screen.draw(bow)
        gl.enable(gl.DEPTH_TEST)
      }
      gl.depthMask(true)
    },
  }
}
export type Renderer = NonNullable<ReturnType<typeof createRenderer>>
