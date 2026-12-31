// node test-gaps.mjs [acorn|holes|hollow|prof|back|kept|call|dry|spoil]: what calls has to answer, what is begun has to end, and what is kept is kept. Without a page.
// `spoil` breaks one thing after the other, and the rule that watches it has to notice. Without a part: all of them (some 40 s); spoil is a part of its own.
import { es, here } from './build.mjs'
const [part = ''] = process.argv.slice(2), t = Date.now()
const run = (p, spoil) => { new Function(es.buildSync({ entryPoints: [here + 'src/t-gaps.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', define: { SPOIL: JSON.stringify(spoil), PART: JSON.stringify(p) } }).outputFiles[0].text)(); return globalThis.GAPS.bad }
let bad = 0; if (part !== 'spoil') bad = run(part, '')
else for (const [s, p] of [['deaf', 'holes'], ['endless', 'acorn'], ['stone', 'prof'], ['dark', 'hollow'], ['late', 'call'], ['twice', 'back'], ['wets', 'dry'], ['loses', 'kept']]) { const log = console.log; console.log = () => {}; let n = 0; try { n = run(p, s) } finally { console.log = log } if (!n) bad++; console.log(n ? 'good ' : 'BAD  ', s.padEnd(8), n ? `is noticed by "${p}"` : `is NOT noticed by "${p}"`) }
console.log(bad ? 'WRONG' : 'all good', ((Date.now() - t) / 1000).toFixed(1) + ' s'); process.exit(bad ? 1 : 0)
