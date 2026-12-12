<script setup>
import { ref } from 'vue'
import { useDashboardStore } from './stores/dashboard.js'
import InvestigatorView from './modules/investigator/InvestigatorView.vue'
import CockpitHeader from './components/CockpitHeader.vue'
import BriefingPanel from './components/BriefingPanel.vue'
import ControlBar from './components/ControlBar.vue'
import WorldMap from './components/WorldMap.vue'
import SignalMatrix from './components/SignalMatrix.vue'
import FunnelPlot from './components/FunnelPlot.vue'
import ProfileForest from './components/ProfileForest.vue'
import TimeSeriesChart from './components/TimeSeriesChart.vue'
import DeathMix from './components/DeathMix.vue'
import PeopleTable from './components/PeopleTable.vue'
import DataCaveats from './components/DataCaveats.vue'
import ChartTooltip from './components/ChartTooltip.vue'

const store = useDashboardStore()

// Two views; the choice is kept in the URL (?view=investigator) so it can be shared.
const VIEWS = { dashboard: 'Dashboard', investigator: 'Investigator' }
const view = ref(new URLSearchParams(location.search).get('view') === 'investigator' ? 'investigator' : 'dashboard')
function show(name) {
  view.value = name
  const url = new URL(location.href)
  if (name === 'dashboard') url.searchParams.delete('view')
  else url.searchParams.set('view', name)
  history.replaceState(null, '', url)
}
</script>

<template>
  <main class="mx-auto max-w-[1400px] space-y-4 p-6">
    <CockpitHeader />
    <nav class="flex gap-2" aria-label="Views">
      <button
        v-for="(label, name) in VIEWS"
        :key="name"
        class="hud-button"
        :class="view === name ? 'border-[var(--hud)] text-[var(--ink)]' : ''"
        :aria-current="view === name ? 'page' : undefined"
        type="button"
        @click="show(name)"
      >
        {{ label }}
      </button>
    </nav>
    <InvestigatorView v-if="view === 'investigator'" />
    <template v-else>
    <BriefingPanel />
    <ControlBar />
    <div class="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <WorldMap />
      <SignalMatrix />
    </div>
    <TimeSeriesChart />
    <div class="grid gap-4 xl:grid-cols-2">
      <FunnelPlot />
      <ProfileForest />
    </div>
    <DeathMix />
    <PeopleTable />
    <DataCaveats :fetched-at="store.fetchedAt" />
    </template>
    <ChartTooltip />
  </main>
</template>
