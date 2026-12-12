import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { loadDataset } from './dataset.js'
import './style.css'

try {
  await loadDataset()
  createApp(App).use(createPinia()).mount('#app')
} catch (error) {
  document.getElementById('app').textContent = error.message
}
