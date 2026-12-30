// For ui-keys, ui-look and ui-seed: the page they look at, from its bare paper on. The game (index.html) unless PAGE=valley says the older page (valley.html): the interface is the same, only what is asked of the page has other names.
import { phone } from './phone.mjs'
import { hand } from './hand.mjs'
const old = process.env.PAGE === 'valley'
const NEW = { shown: () => feel.stat().shown, x: () => feel.hero.x, eve: (v) => feel.eve(v), act: () => feel.kid.act, feet: () => feel.at(feel.hero.x, feel.hero.y - feel.hero.z), head: () => feel.at(feel.hero.x, feel.hero.y - feel.hero.z - 36), begun: () => { const k = JSON.parse(localStorage.getItem('valley') ?? '{}'); return !!(k.met || k.fernip) } }
const OLD = { shown: () => walk.stat().shown, x: () => walk.hero.x, eve: (v) => walk.eve(v), act: () => walk.kid.act, feet: () => { const [x, y, z] = walk.spot(walk.hero), p = walk.seenAt(x, y - z); return [p.x, p.y] }, head: () => { const [x, y, z] = walk.spot(walk.hero), p = walk.seenAt(x, y - z - 36); return [p.x, p.y] }, begun: () => !!(walk.recall().met || walk.recall().fernip) }
export const paper = async ({ how = '', width, height, ms = 58000 } = {}) => {
  const f = old ? await phone({ how: 'title ' + how, width, height, ms }) : await hand({ title: true, desk: how.includes('desk'), rest: how.includes('rest'), width, height, ms }), Q = old ? OLD : NEW
  const code = 'window.ui = {' + Object.entries(Q).map(([k, v]) => k + ': ' + v).join(', ') + '}'; await f.p.addInitScript(code); await f.p.evaluate(code); return f }
