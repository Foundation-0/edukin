// node test-things.mjs [seeds] [rules,to,play]: the rules of the things, the hands and Fernip without a page. Then numbers are spoilt, and the rule that watches each has to notice.
import { es, here } from './build.mjs'
const names = process.argv[3] ?? '', run = (spoil, seeds, only) => { new Function(es.buildSync({ entryPoints: [here + 'src/t-things.ts'], bundle: true, write: false, format: 'iife', target: "es2022", logLevel: "error", define: { SPOIL: JSON.stringify(spoil), SEEDS: String(seeds), ONLY: JSON.stringify(only) } }).outputFiles[0].text)(); return globalThis.FEEL }
const t = Date.now(), r = run('', +(process.argv[2] ?? 20), names); let blind = 0
if (!names) for (const [s, who] of [['e', 'momentum'], ['arm', 'calm'], ['reach', 'slip'], ['roll', 'energy'], ['breath', 'chase'], ['corner', 'over']]) { const q = run(s, who === 'over' ? 6 : 2, who), ok = q.only.includes(who); if (!ok) blind++; console.log((ok ? 'good ' : 'BLIND') + ' spoilt: ' + s.padEnd(6) + ' noticed by ' + (q.only.join(', ') || 'nobody')) }
console.log(r.bad || blind ? 'WRONG' : 'all good', ((Date.now() - t) / 1000).toFixed(1) + ' s'); process.exit(r.bad || blind ? 1 : 0)
