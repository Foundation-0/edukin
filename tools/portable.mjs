// The production build of the classic game (dist/valley) has one entry, one stylesheet and two inlined fonts.
// Bundle those exact bytes for play without a server or network connection.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// The page names its script and stylesheet from its own folder.
const read = (path) => readFile(join('dist/valley', path), 'utf8')
const page = await read('index.html')
const entry = page.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/)
const styles = page.match(/<link [^>]*rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/)
if (!entry || !styles) throw new Error('Expected one bundled script and stylesheet.')
const css = await read(styles[1])
const js = await read(entry[1])
if (/url\((?!["']?data:)/.test(css)) throw new Error('Portable CSS contains an external asset.')
// The portable file sits one folder above the page it is made from, beside the roadmap's folder.
const roadmap = 'data-roadmap="../roadmap/"'
if (!page.includes(roadmap)) throw new Error('Expected the page to say where the roadmap is.')
const notices = await Promise.all(
  ['@fontsource/jersey-10', '@fontsource-variable/nunito', 'lucide'].map((name) =>
    readFile(join('node_modules', name, 'LICENSE'), 'utf8'),
  ),
)
const credits = '<!--\n' + notices.join('\n').replaceAll('-->', '-- >') + '\n-->'
const html = page
  .replace(roadmap, 'data-roadmap="./roadmap/"')
  .replace(entry[0], '')
  .replace(styles[0], () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () =>
      '<script type="module">' +
      js.replaceAll('</script', '<\\/script') +
      '</script>\n' +
      credits +
      '\n</body>',
  )
await writeFile('dist/Edumon.html', html)
await writeFile('dist/THIRD-PARTY.txt', notices.join('\n'))
console.log('Standalone game ready in dist/Edumon.html')
