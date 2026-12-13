import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { loadIndex } from './dataset.js'
import { useDashboardStore } from './stores/dashboard.js'
import { useAuthStore } from './modules/auth/store.js'
import { readCallback } from './modules/auth/status.js'
import './style.css'

try {
  await loadIndex()
  const pinia = createPinia()
  const app = createApp(App).use(pinia)
  // Finish a Wikimedia login redirect (?code=… or ?error=…) before the first render, so the
  // view is read from the restored address; otherwise check the session in the background.
  const auth = useAuthStore(pinia).init()
  if (readCallback(location.search)) await auth
  // The countries named by the link (or the default ones) are loaded before the first render.
  const dashboard = useDashboardStore(pinia)
  await dashboard.ready()
  if (dashboard.loadError) throw new Error(dashboard.loadError)
  app.mount('#app')
} catch (error) {
  console.error(error)
  document.getElementById('app').textContent = error.message
}
