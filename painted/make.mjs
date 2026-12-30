// node make.mjs: puts the game (feel.html, src/feel.ts) into one file, index.html. `node make.mjs valley` puts the older page with the whole first morning together instead, as valley.html: its stories come back one by one.
// --out=<file>: puts it there instead.
// LOOK=<folder> node make.mjs: the same game in another look. What the folder has of tokens.css, signs.json and pics/ is taken from there, all else from src/ui (see src/ui/tokens.css).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { bundle, here } from './build.mjs'
const valley = process.argv.includes('valley'), LOOK = process.env.LOOK && resolve(process.env.LOOK), U = here + 'src/ui/', from = (f) => (LOOK && existsSync(LOOK + '/' + f) ? LOOK + '/' : U) + f, read = (f) => readFileSync(from(f), 'utf8')
const js = bundle(valley ? 'main.ts' : 'feel.ts', true).replace(/<\/script/g, '<\\/script'), [a, b] = readFileSync(here + (valley ? 'page.html' : 'feel.html'), 'utf8').split('/*CODE*/')
const MIME = { png: 'image/png', webp: 'image/webp', woff: 'font/woff', woff2: 'font/woff2' }, data = (f) => `data:${MIME[f.split('.').pop()]};base64,${readFileSync(from(f)).toString('base64')}`, tight = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '\n')
const tokens = tight(read('tokens.css')).replace(/url\((pics\/[^)]+)\)/g, (_, f) => `url(${data(f)})`)
// The look first: its signs, its marks for the tab, its tokens, and then the parts that use them.
const ui = `<meta name="theme-color" content="${tokens.match(/--edge-of-browser:([^;]+);/)[1]}"><link rel="icon" type="image/png" sizes="16x16" href="${data('pics/tab-16.png')}"><link rel="icon" type="image/png" sizes="32x32" href="${data('pics/tab-32.png')}"><link rel="apple-touch-icon" href="${data('pics/home.png')}"><meta name="apple-mobile-web-app-title" content="Edukin">
<style>${tokens}${tight(readFileSync(U + 'parts.css', 'utf8') + readFileSync(U + 'ui.css', 'utf8'))}</style><script type="application/json" id="signs">${JSON.stringify(JSON.parse(read('signs.json'))).replace(/</g, '\\u003c')}</script>`
const front = readFileSync(U + 'front.html', 'utf8').replace(/<!--[\s\S]*?-->\n?/g, ''), sheets = () => [0, 1].map((n) => `<script type="text/plain" class="sheet">${readFileSync(here + `src/wheelie/wheelie-${n}.webp`).toString('base64')}</script>`).join('\n')
// Wheelie's two sheets of pictures come last, so the first picture does not wait for them.
// And at the very end the licence of the letters that everything is read in: it has to go wherever they go.
const all = a.replace('<!--UI-->', () => ui).replace('<!--FRONT-->', () => front) + js + b.replace('<!--SHEETS-->', sheets) + '\n<!--\n' + readFileSync(U + 'pics/NUNITO-LICENSE.txt', 'utf8').replaceAll('-->', '-- >') + '-->\n', out = resolve(process.argv.find((v) => v.startsWith('--out='))?.slice(6) ?? process.env.OUT ?? here + (valley ? 'valley.html' : 'index.html'))
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, all); console.log(basename(out), (Buffer.byteLength(all) / 1024).toFixed(0) + ' kB, ' + (Buffer.byteLength(js) / 1024).toFixed(0) + ' kB of it script')
