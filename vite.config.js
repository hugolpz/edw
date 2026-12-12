import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: { target: 'es2022' }, // top-level await in main.js
  // Login and edits go through the Node server (npm run server) during development.
  server: { proxy: { '/auth': 'http://localhost:8787', '/api': 'http://localhost:8787' } },
})
