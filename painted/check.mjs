// node check.mjs rules | page | long [part of a name]: many checks in one go, and at the end what is wrong. Ends with 1 if anything is.
//   rules  the rules of the world, the story and the words, without a page. Some at the same time (JOBS=<n>, else one for each core).
//   page   a few by real touches on the page itself, one after the other. Needs index.html (node make.mjs) or PAGE=<file, seen from here>, and the browser of playwright.
//   long   all that needs no page, whole: two hundred plays of each part of the story, and every fault that is put in on purpose. Many minutes.
// The other checks with a page (STORY.md, last chapter) are for whoever works on that part: `speed` and `slow` in them only mean something on a quiet machine.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { here } from './build.mjs'
const [what = 'rules', only = ''] = process.argv.slice(2), parts = (f, p, ...at) => at.slice(1).map((b, i) => `${f} ${p} ${at[i]} ${b}`), each = (f, ...p) => p.map((q) => f + ' ' + q)
const RULES = ['test-snags', 'test-plain', 'test-wish plays 0 40', 'test-cave hands', 'test-cave small', 'test-gaps', 'test-things', 'test-pool judged', 'test-wish hands', 'test-pool plays 0 50', 'test-cave judged', 'test-feel', 'test-pool hands', 'test-cave plays 0 16', 'test-wish friend', 'test', 'test-man', 'lines']
const PAGE = ['ui-keys', 'test-near touch', 'test-answers river', 'test-seen light']
const LONG = ['lines', 'test', 'test-feel', 'test-things', 'test-man', 'test-snags', ...parts('test-snags', 'spoil', 0, 9, 18, 99), 'test-plain', ...parts('test-plain', 'spoil', 0, 6, 12, 18, 24, 29, 34, 99), 'test-gaps', 'test-gaps spoil', ...each('test-glance', 'when', 'busy', 'lost', 'ends', 'place', 'soft', 'riddle', 'bare', 'straight', 'first', 'clear'), ...parts('test-glance', 'spoil', 0, 5, 10, 99),
  ...parts('test-wish', 'plays', 0, 50, 100, 150, 200), ...each('test-wish', 'waits', 'back', 'same', 'sizes', 'hands', 'friend'), ...parts('test-wish', 'spoil', 0, 5, 10, 15, 20, 99),
  ...parts('test-pool', 'plays', 0, 50, 100, 150, 200), ...parts('test-pool', 'waits', 0, 3, 7), ...each('test-pool', 'back', 'same', 'sizes', 'hands', 'wheel', 'judged'), ...parts('test-pool', 'spoil', 0, 4, 9, 14, 20, 25, 30, 34, 99),
  ...parts('test-cave', 'plays', 0, 50, 100, 150, 200), ...each('test-cave', 'waits', 'back', 'same', 'sizes', 'hands', 'small', 'judged'), ...parts('test-cave', 'early', 0, 5, 10, 15), ...parts('test-cave', 'spoil', 0, 4, 8, 12, 16, 20, 24, 29, 99)]
const LIST = { rules: RULES, page: PAGE, long: LONG }[what]?.filter((l) => l.includes(only)); if (!LIST?.length) { console.log('rules, page or long'); process.exit(1) }
const run = (l) => new Promise((done) => { const [f, ...a] = l.split(' '), t = Date.now(), k = spawn(process.execPath, [here + f + '.mjs', ...a], { cwd: here }); let out = ''; for (const s of [k.stdout, k.stderr]) s.on('data', (d) => (out += d)); k.on('close', (code) => { console.log((code ? 'WRONG ' : 'good  ') + l.padEnd(26) + ((Date.now() - t) / 1000).toFixed(1) + ' s'); if (code) { console.log(out); wrong.push(l) } done() }) })
const wrong = [], wait = [...LIST], t = Date.now(); await Promise.all(Array.from({ length: what === 'page' ? 1 : +(process.env.JOBS ?? availableParallelism()) }, async () => { while (wait.length) await run(wait.shift()) }))
console.log(wrong.length ? 'WRONG: ' + wrong.join(', ') : `all ${LIST.length} good`, ((Date.now() - t) / 1000).toFixed(0) + ' s'); process.exit(wrong.length ? 1 : 0)
