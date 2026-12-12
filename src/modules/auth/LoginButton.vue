<script setup>
import { useAuthStore } from './store.js'

const auth = useAuthStore()
</script>

<template>
  <div v-if="auth.enabled" class="flex items-center gap-2 text-sm">
    <template v-if="auth.loggedIn">
      <a class="text-[var(--ink-2)] underline-offset-2 hover:underline" :href="`https://meta.wikimedia.org/wiki/User:${auth.userName}`" target="_blank" rel="noopener">
        {{ auth.userName }}
      </a>
      <button class="hud-button" type="button" @click="auth.logout()">Log out</button>
    </template>
    <button v-else class="hud-button" type="button" :disabled="!auth.ready" @click="auth.login()">Log in with Wikimedia</button>
    <span v-if="auth.error" class="text-[var(--alert)]" role="alert">{{ auth.error }}</span>
  </div>
</template>
