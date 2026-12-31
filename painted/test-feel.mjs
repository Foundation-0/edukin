// node test-feel.mjs [seeds]: the rules of the feet without a page. Then each number is spoilt once, and the rule that watches it has to notice.
import { es, here } from './build.mjs'
const run = (spoil, seeds) => { new Function(es.buildSync({ entryPoints: [here + 'src/t-feel.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', define: { SPOIL: JSON.stringify(spoil), SEEDS: String(seeds) } }).outputFiles[0].text)(); return globalThis.FEEL }
const t = Date.now(), r = run('', +(process.argv[2] ?? 60)); let blind = 0
for (const [s, who] of [['push', 'start'], ['brake', 'brakes'], ['wet', 'brakes'], ['tau', 'start'], ['drag', 'energy'], ['free', 'grounds']]) { const q = run(s, 2), ok = q.only.includes(who); if (!ok) blind++; console.log((ok ? 'good ' : 'BLIND') + ' spoilt: ' + s.padEnd(6) + ' noticed by ' + (q.only.join(', ') || 'nobody')) }
console.log(r.bad || blind ? 'WRONG' : 'all good', ((Date.now() - t) / 1000).toFixed(1) + ' s'); process.exit(r.bad || blind ? 1 : 0)
