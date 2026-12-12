import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  // Build the pages separately so shared art and fonts can't split the offline game into chunks.
  const roadmap = mode === 'roadmap'
  return {
    base: './',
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
