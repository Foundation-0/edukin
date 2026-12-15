import { defineConfig } from 'vite'
import { METAMAP_CATALOG_DATA } from './src/backend/metamap/catalog-data'

// The site's pages. `vite build` makes the landing page and empties dist first; `vite build --mode valley` (or afield,
// or roadmap) then adds that page to it. `npm run build` runs all four.
const pages: Record<string, string> = {
  landing: 'index.html',
  valley: 'valley/index.html',
  afield: 'afield/index.html',
  roadmap: 'roadmap/index.html',
}

export default defineConfig(({ command, mode }) => {
  // Build the pages separately so shared art and fonts can't split the offline game into chunks.
  const page = Object.hasOwn(pages, mode) ? mode : 'landing'
  const first = page === 'landing'
  return {
    base: './',
    define: {
      __METAMAP_SKILL_NAMES__: JSON.stringify(METAMAP_CATALOG_DATA.skills.map(({ id, name }) => [id, name])),
    },
    build: {
      assetsInlineLimit: 80_000,
      emptyOutDir: first,
      copyPublicDir: first,
      rollupOptions: {
        // The dev server serves every page, so it looks through all of them for the packages to prepare.
        input: command === 'serve' ? pages : { [page]: pages[page] },
        output: { inlineDynamicImports: true },
      },
    },
  }
})
