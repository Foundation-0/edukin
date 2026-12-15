import { painter, sheet } from './pixel'
import { creature } from './creatures'
import type { Mon } from '../game'
import { shownEvolved } from '../game'
export type Icon =
  | 'team'
  | 'bag'
  | 'guide'
  | 'map'
  | 'marker'
  | 'berry'
  | 'orb'
  | 'sun'
  | 'leaf'
  | 'home'
  | 'star'
  | 'lens'
const cache = new Map<string, string>()
const dark = '#27223a'
function makeIcon(id: Icon) {
  const c = sheet(24, 24)
  const { box, oval, line, shape } = painter(c)
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    box(x + 1, y, w - 2, h, color)
    box(x, y + 1, w, h - 2, color)
  }
  if (id === 'team') {
    for (const [x, y, rx, ry] of [
      [4, 10, 3, 4],
      [9, 6, 3, 4],
      [16, 6, 3, 4],
      [21, 10, 2, 3],
      [12, 17, 7, 5],
    ]) {
      oval(x, y, rx, ry, dark)
      oval(x, y - 1, rx - 1, ry - 1, '#db8534')
      oval(x, y - 1, rx - 1, Math.max(1, ry - 2), '#ffc74b')
      box(x - 1, y - ry + 1, 2, 2, '#fff9a1')
    }
    box(9, 12, 7, 6, '#ffca50')
    box(10, 12, 4, 1, '#fff09c')
    box(11, 20, 3, 2, dark)
  } else if (id === 'bag') {
    rect(8, 1, 9, 6, dark)
    box(10, 2, 5, 3, '#f4bb69')
    rect(1, 10, 22, 12, dark)
    rect(2, 11, 20, 9, '#da723c')
    rect(4, 4, 16, 19, dark)
    rect(5, 5, 14, 16, '#9a452e')
    box(6, 9, 12, 11, '#e87538')
    rect(4, 4, 16, 9, dark)
    rect(5, 5, 14, 7, '#dd5531')
    box(6, 5, 10, 3, '#fc8546')
    box(7, 5, 5, 1, '#ffd68b')
    rect(9, 9, 6, 6, dark)
    box(10, 10, 4, 4, '#ffc743')
    box(11, 11, 2, 1, '#9f5331')
    rect(7, 15, 10, 6, '#7f392e')
    box(8, 16, 8, 3, '#ff9953')
    box(8, 16, 8, 1, '#ffd16b')
    box(2, 12, 2, 2, '#ffb457')
    box(20, 12, 2, 2, '#ffb457')
  } else if (id === 'guide') {
    rect(3, 2, 18, 21, dark)
    rect(4, 3, 16, 18, '#4c5088')
    rect(5, 15, 15, 7, '#302c51')
    rect(6, 16, 14, 5, '#d2a46e')
    box(7, 17, 13, 3, '#fff4c1')
    box(7, 18, 11, 1, '#e6c893')
    rect(4, 2, 17, 16, dark)
    rect(5, 3, 15, 14, '#5672ce')
    box(5, 4, 2, 12, '#90d3ff')
    box(8, 3, 1, 14, '#354598')
    box(8, 3, 11, 1, '#b2eafe')
    box(13, 6, 2, 8, '#ffd960')
    box(10, 9, 8, 2, '#ffd960')
    box(12, 8, 4, 4, '#fff4a3')
    box(10, 19, 3, 4, '#e94b4e')
  } else if (id === 'map') {
    shape(dark, 1, 5, 8, 2, 15, 5, 22, 2, 23, 19, 16, 22, 8, 19, 1, 22)
    shape('#e8c070', 2, 6, 8, 3, 15, 6, 21, 4, 22, 18, 16, 20, 8, 17, 2, 20)
    shape('#fff5bc', 3, 6, 8, 4, 8, 17, 3, 19)
    shape('#fff3b8', 16, 7, 20, 5, 21, 17, 16, 19)
    shape('#82b755', 3, 8, 6, 6, 10, 8, 9, 11, 4, 12)
    shape('#a1c852', 14, 14, 20, 10, 20, 16, 16, 18)
    line(5, 17, 11, 12, '#59b9dd', 2)
    line(11, 12, 17, 12, '#47a5cc', 2)
    line(11, 6, 15, 10, '#da462f', 2)
    line(15, 6, 11, 10, '#da462f', 2)
  } else if (id === 'sun') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      line(
        11 + 8 * Math.cos(a),
        11 + 8 * Math.sin(a),
        11 + 10 * Math.cos(a),
        11 + 10 * Math.sin(a),
        '#ffcf4a',
        2,
      )
    }
    oval(12, 12, 7, 7, '#db7631')
    oval(12, 11, 6, 6, '#ffca44')
    oval(11, 10, 4, 4, '#ffea69')
    box(9, 8, 3, 2, '#fffdaa')
  } else if (id === 'marker') {
    shape(dark, 4, 10, 8, 5, 14, 4, 19, 7, 20, 12, 12, 23)
    oval(12, 10, 8, 8, dark)
    oval(12, 10, 7, 7, '#f56540')
    shape('#f56540', 6, 12, 18, 12, 12, 21)
    oval(12, 10, 4, 4, '#a1372d')
    oval(12, 10, 3, 3, '#fff1c7')
    box(8, 5, 4, 1, '#ffbf81')
  } else if (id === 'orb') {
    oval(12, 12, 10, 10, dark)
    oval(12, 12, 9, 9, '#294785')
    oval(12, 11, 8, 8, '#419ee1')
    oval(11, 10, 6, 6, '#61ddeb')
    box(6, 7, 3, 3, '#fffede')
    box(9, 5, 3, 2, '#ffffff')
    box(11, 10, 2, 8, '#fff7aa')
    box(8, 13, 8, 2, '#fff7aa')
    box(10, 12, 4, 4, '#fffbe3')
  } else if (id === 'berry') {
    oval(12, 14, 9, 8, dark)
    oval(12, 14, 8, 7, '#a7304b')
    oval(11, 13, 7, 6, '#f05450')
    oval(9, 11, 3, 2, '#fc8979')
    box(8, 10, 3, 2, '#fff3d6')
    oval(16, 5, 5, 3, dark)
    oval(15, 4, 4, 2, '#8fce43')
    line(11, 7, 8, 3, '#49522f', 2)
  } else if (id === 'home') {
    box(5, 10, 14, 11, '#693d38')
    box(6, 10, 12, 10, '#ffdf91')
    shape(dark, 1, 13, 11, 2, 14, 3, 23, 13)
    shape('#ec7441', 3, 12, 12, 3, 21, 12)
    box(10, 14, 4, 7, '#914a2f')
  } else if (id === 'lens') {
    // A hand lens: a brass rim, pale glass with a glint, and a wooden handle.
    line(14, 14, 21, 21, '#5a3520', 4)
    line(15, 15, 21, 21, '#c08a4c', 2)
    oval(10, 10, 8, 8, dark)
    oval(10, 10, 7, 7, '#e0b04c')
    oval(10, 10, 5, 5, '#bfe8f6')
    box(7, 6, 3, 2, '#ffffff')
    box(6, 8, 2, 2, '#ffffff')
  } else if (id === 'leaf') {
    shape('#28865d', 2, 19, 5, 9, 20, 3, 18, 15, 10, 20)
    shape('#94cf4b', 4, 17, 6, 10, 19, 4, 13, 15)
    line(2, 21, 17, 8, '#295547', 2)
  } else {
    shape('#e99339', 12, 1, 16, 8, 23, 10, 17, 16, 18, 23, 12, 20, 5, 23, 6, 16, 1, 10, 8, 8)
    shape('#ffdf62', 12, 3, 15, 9, 21, 10, 16, 15, 17, 21, 12, 18, 7, 21, 7, 15, 3, 10, 9, 10)
  }
  return c.canvas
}
export function icon(id: Icon, cls = '') {
  if (!cache.has(id)) cache.set(id, makeIcon(id).toDataURL())
  return '<img class="pixel ' + cls + '" src="' + cache.get(id) + '" alt="">'
}
export function portraitSrc(m: Mon | Pick<Mon, 'id'>) {
  const form = shownEvolved(m),
    key = m.id + Number(form)
  if (!cache.has(key)) cache.set(key, creature(m.id, form).toDataURL())
  return cache.get(key)!
}
/** A creature's picture in a chosen form (the evolution card shows both side by side). */
export function formPicture(id: Mon['id'], evolvedForm: boolean, cls = '') {
  const key = id + Number(evolvedForm)
  if (!cache.has(key)) cache.set(key, creature(id, evolvedForm).toDataURL())
  return '<img class="pixel ' + cls + '" src="' + cache.get(key) + '" alt="">'
}
export function portrait(m: Mon | Pick<Mon, 'id'>, cls = '') {
  return '<img class="pixel ' + cls + '" src="' + portraitSrc(m) + '" alt="">'
}
