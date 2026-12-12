import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: { target: 'es2022' }, // top-level await in main.js
  // http://localhost:8079/, the origin registered with the local OAuth consumer
  // (callback /oauth/wikimedia/success). strictPort: another port would break the login.
  // Login and edits go through the Node server (npm run server) during development.
  server: {
    port: 8079,
    strictPort: true,
    proxy: { '/auth': 'http://localhost:8787', '/api': 'http://localhost:8787' },
  },
  preview: { port: 8079, strictPort: true },
})
