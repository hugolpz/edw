<script setup>
import { useDashboardStore } from './stores/dashboard.js'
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
</script>

<template>
  <main class="mx-auto max-w-[1400px] space-y-4 p-6">
    <CockpitHeader />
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
    <ChartTooltip />
  </main>
</template>
