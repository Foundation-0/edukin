// node test-plain.mjs [<rule>|spoil] [from] [to]: what has to be plain without a word on the glass: whose distance it is, who stands where, what one sees first, and that a day begun anew is a new one. Each of it as a rule, without a page.
// `spoil` sets one thing after the other back to what it was, and the rule that watches it has to notice (in parts: spoil 0 6, 6 12 …).
import { es, here } from './build.mjs'
const [part = '', from = '0', to = '99'] = process.argv.slice(2), t = Date.now()
const run = (part, spoil) => { new Function(es.buildSync({ entryPoints: [here + 'src/t-plain.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', define: { SPOIL: JSON.stringify(spoil), PART: JSON.stringify(part) } }).outputFiles[0].text)(); return globalThis.PLAIN }
let bad = 0; if (part !== 'spoil') bad = run(part, '').bad
else for (const [s, who] of Object.entries(run('nothing', '').needs).slice(+from, +to)) { const q = run('', s), ok = q.only.includes(who); if (!ok) bad++; console.log((ok ? 'good ' : 'BLIND') + ' spoilt: ' + s.padEnd(12) + (ok ? `noticed by "${who}"` : `NOT noticed by "${who}"`)) }
console.log(bad ? 'WRONG' : 'all good', ((Date.now() - t) / 1000).toFixed(1) + ' s'); process.exit(bad ? 1 : 0)
