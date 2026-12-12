import { defineConfig } from 'vite'
import { METAMAP_CATALOG_DATA } from './src/backend/metamap/catalog-data'

export default defineConfig(({ mode }) => {
  // Build the pages separately so shared art and fonts can't split the offline game into chunks.
  const roadmap = mode === 'roadmap'
  return {
    base: './',
    define: {
      __METAMAP_SKILL_NAMES__: JSON.stringify(METAMAP_CATALOG_DATA.skills.map(({ id, name }) => [id, name])),
    },
    build: {
      assetsInlineLimit: 80_000,
      emptyOutDir: !roadmap,
      copyPublicDir: !roadmap,
      rollupOptions: {
        input: roadmap ? 'roadmap/index.html' : 'index.html',
        output: { inlineDynamicImports: true },
      },
    },
  }
})
