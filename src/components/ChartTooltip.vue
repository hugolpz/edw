<script setup>
import { tooltip } from '../tooltip.js'
</script>

<template>
  <div
    v-if="tooltip.visible"
    class="pointer-events-none fixed z-50 max-w-xs rounded border border-white/10 bg-[#0b0b0b]/95 px-3 py-2 text-sm shadow-lg"
    :style="{ left: `${tooltip.x + 14}px`, top: `${tooltip.y + 14}px` }"
    role="status"
  >
    <p class="font-semibold">{{ tooltip.title }}</p>
    <p v-for="(line, i) in tooltip.lines" :key="i" class="num text-[var(--ink-2)]">{{ line }}</p>
  </div>
</template>
