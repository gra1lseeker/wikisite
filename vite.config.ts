import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'yaml-parser': ['yaml'],
          'markdown-parser': ['unified', 'remark-parse', 'remark-gfm', 'remark-math', 'unist-util-visit'],
          katex: ['rehype-katex'],
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
