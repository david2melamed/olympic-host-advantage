import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // Relative base: the app is a single page at any path.
  // three.js lives in its own lazy chunk; it is large by nature and never blocks first paint.
  build: { chunkSizeWarningLimit: 1200 },
})
