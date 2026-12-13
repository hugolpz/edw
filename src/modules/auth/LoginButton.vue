<script setup>
import { useAuthStore } from './store.js'

const auth = useAuthStore()
</script>

<template>
  <div id="login-status" class="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
    <span v-if="auth.status === 'checking'" class="text-[var(--ink-2)]">Checking login…</span>
    <span v-else-if="auth.status === 'off'" class="text-[var(--ink-2)]" title="No Wikimedia login is configured on this server">Read-only</span>
    <template v-else-if="auth.status === 'in'">
      <span class="flex items-center gap-1.5">
        <span class="inline-block h-2 w-2 rounded-full bg-[var(--good)]" aria-hidden="true"></span>
        Logged in as
        <a class="font-semibold underline-offset-2 hover:underline" :href="`https://www.wikidata.org/wiki/Special:Contributions/${auth.userName}`" target="_blank" rel="noopener" title="Your contributions on Wikidata">{{ auth.userName }}</a>
      </span>
      <button class="hud-button" type="button" @click="auth.logout()">Log out</button>
    </template>
    <template v-else>
      <span class="flex items-center gap-1.5 text-[var(--ink-2)]">
        <span class="inline-block h-2 w-2 rounded-full border border-[var(--ink-2)]" aria-hidden="true"></span>
        Not logged in
      </span>
      <button class="hud-button" type="button" @click="auth.login()">Log in with Wikimedia</button>
    </template>
    <span v-if="auth.error" class="basis-full text-right text-[var(--alert)]" role="alert">{{ auth.error }}</span>
  </div>
</template>
