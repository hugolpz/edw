<script setup>
import { useAuthStore } from './store.js'

/** What the visitor can do here, depending on the login: shown at the top of the Investigator. */
const auth = useAuthStore()
</script>

<template>
  <div id="account-bar" class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded border px-3 py-2 text-sm" :class="auth.status === 'in' ? 'border-[var(--good)]' : 'border-white/10'">
    <template v-if="auth.status === 'in'">
      <span class="flex items-center gap-2">
        <span class="inline-block h-2.5 w-2.5 rounded-full bg-[var(--good)]" aria-hidden="true"></span>
        <span>Editing as <strong>{{ auth.userName }}</strong>: statements you add on Wikidata and your keyword page on Meta are saved under this account.</span>
      </span>
      <a class="underline" :href="`https://www.wikidata.org/wiki/Special:Contributions/${auth.userName}`" target="_blank" rel="noopener">Your Wikidata contributions ↗</a>
      <button class="hud-button ml-auto" type="button" @click="auth.logout()">Log out</button>
    </template>
    <template v-else-if="auth.status === 'out'">
      <span>Not logged in: you can look for gaps and sources. Log in to add causes and manners of death to Wikidata from here, under your own account.</span>
      <button class="hud-button ml-auto" type="button" @click="auth.login()">Log in with Wikimedia</button>
    </template>
    <span v-else-if="auth.status === 'off'" class="text-[var(--ink-2)]">
      Read-only: no Wikimedia login is configured on this server. You can still find gaps and sources, and edit on Wikidata directly.
    </span>
    <span v-else class="text-[var(--ink-2)]">Checking login…</span>
    <p v-if="auth.error" class="basis-full text-[var(--alert)]" role="alert">{{ auth.error }}</p>
  </div>
</template>
