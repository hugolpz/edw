<script setup>
import GapFilters from './components/GapFilters.vue'
import KeywordBar from './components/KeywordBar.vue'
import GapList from './components/GapList.vue'
import SourcePanel from './components/SourcePanel.vue'
import EditLog from './components/EditLog.vue'
import AccountBar from '../auth/AccountBar.vue'
</script>

<template>
  <div id="investigator" class="space-y-4">
    <section id="investigator-intro" class="hud-panel">
      <p class="hud-label">Investigator · computer-assisted</p>
      <p class="mt-1 max-w-3xl text-[var(--ink-2)]">
        About 9 in 10 deaths in this data have no recorded cause, which limits every statistic on the dashboard. Pick a gap, read the biographies, scan them for telling words, then add what a reliable source says to Wikidata, with that source as reference.
      </p>
      <AccountBar class="mt-3" />
    </section>
    <div class="grid gap-4 xl:grid-cols-[2fr_3fr]">
      <div class="space-y-4">
        <GapFilters />
        <KeywordBar />
        <EditLog />
        <GapList />
      </div>
      <SourcePanel class="self-start xl:sticky xl:top-4" />
    </div>
  </div>
</template>
