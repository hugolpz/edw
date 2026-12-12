import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { loadDataset } from './dataset.js'
import { useAuthStore } from './modules/auth/store.js'
import { readCallback } from './modules/auth/status.js'
import './style.css'

try {
  await loadDataset()
  const pinia = createPinia()
  const app = createApp(App).use(pinia)
  // Finish a Wikimedia login redirect (?code=… or ?error=…) before the first render, so the
  // view is read from the restored address; otherwise check the session in the background.
  const auth = useAuthStore(pinia).init()
  if (readCallback(location.search)) await auth
  app.mount('#app')
} catch (error) {
  document.getElementById('app').textContent = error.message
}
