// node test-man.mjs: the rules for Professor A as a body, without a page. Then something is spoilt, once each, and the rule that watches it has to notice.
import { es, here } from './build.mjs'
const run = (spoil) => { new Function(es.buildSync({ entryPoints: [here + 'src/t-man.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', define: { SPOIL: JSON.stringify(spoil) } }).outputFiles[0].text)(); return globalThis.FEEL }
const r = run(''); let blind = 0; for (const [s, who] of [['blind', 'round'], ['ghost', 'planted'], ['loose', 'planted']]) { const q = run(s), ok = q.only.includes(who); if (!ok) blind++; console.log((ok ? 'good ' : 'BLIND') + ' spoilt: ' + s.padEnd(6) + ' noticed by ' + (q.only.join(', ') || 'nobody')) }
console.log(r.bad || blind ? 'WRONG' : 'all good'); process.exit(r.bad || blind ? 1 : 0)
