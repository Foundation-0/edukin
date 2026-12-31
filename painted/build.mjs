import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
export const here = fileURLToPath(new URL('.', import.meta.url))
// esbuild and playwright come from the repository this folder lies in. A copy that lies somewhere else can have a file painted.local.json, beside this one or in a folder above it, that git never sees: { "modules": "<the folder with node_modules>", "browsers": "<where playwright has its browsers>" }.
const local = (() => { for (let d = resolve(here); ; d = dirname(d)) { if (existsSync(d + '/painted.local.json')) return JSON.parse(readFileSync(d + '/painted.local.json', 'utf8')); if (d === dirname(d)) return {} } })()
const rq = createRequire(local.modules ? resolve(local.modules, 'package.json') : import.meta.url)
export const es = rq('esbuild'), pw = () => { if (local.browsers) process.env.PLAYWRIGHT_BROWSERS_PATH = local.browsers; return rq('playwright').chromium }
export const bundle = (entry, min = false) => es.buildSync({ entryPoints: [here + 'src/' + entry], bundle: true, write: false, format: 'iife', minify: min && !process.env.PLAIN, target: 'es2020', legalComments: 'none' }).outputFiles[0].text
