// node test.mjs [name]: all rules of the place, played without a picture: the first friend, the hollow, the singing crystals, the quiet road, Cobblet's story, and that Professor A and Wheelie give way.
import { bundle } from './build.mjs'
let bad = 0; const only = process.argv[2]
for (const f of ['t-fernip', 't-hollow', 't-sing', 't-way', 't-cobblet', 't-order']) {
  if (only && !f.includes(only)) continue; const out = [], log = console.log; let wrong = false, t0 = Date.now(); console.log = (...a) => { const l = a.join(' '); out.push(l); if (/BAD|WRONG|FAIL/.test(l)) wrong = true }
  try { new Function(bundle(f + '.ts'))() } catch (e) { wrong = true; out.push(String(e.stack).slice(0, 500)) } console.log = log
  if (wrong || only) console.log(out.join('\n')); console.log((wrong ? 'WRONG ' : 'good  ') + f, out.length + ' lines, ' + (Date.now() - t0) + ' ms'); if (wrong) bad++
}
process.exit(bad ? 1 : 0)
