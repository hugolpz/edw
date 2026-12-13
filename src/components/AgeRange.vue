<script setup>
import { computed } from 'vue'
import { AGE_MIN, AGE_MAX, clampAges } from '../domain/compare.js'

/** Age-at-death range, shared by the dashboard and the Investigator. People whose age is unknown are always kept. */
const props = defineProps({
  min: { type: Number, required: true },
  max: { type: Number, required: true },
  /** Range restored by the toggle after "all ages". */
  defaultMin: { type: Number, default: 18 },
  defaultMax: { type: Number, default: 70 },
})
const emit = defineEmits(['change']) // (min, max), already clamped

const isAll = computed(() => props.min <= AGE_MIN && props.max >= AGE_MAX)
const set = (min, max) => emit('change', ...clampAges(min, max))
const number = (e) => (e.target.value === '' ? NaN : Number(e.target.value))
</script>

<template>
  <div class="flex flex-col gap-1">
    <span class="hud-label" title="People whose age at death is unknown are always kept">Age at death · unknown kept</span>
    <div class="flex items-center gap-2">
      <input class="hud-control num w-16" type="number" :min="AGE_MIN" :max="AGE_MAX" :value="min" aria-label="Youngest age at death" @change="set(number($event), max)" />
      <span class="text-[var(--ink-2)]">to</span>
      <input class="hud-control num w-16" type="number" :min="AGE_MIN" :max="AGE_MAX" :value="max" aria-label="Oldest age at death" @change="set(min, number($event))" />
      <button class="text-xs text-[var(--ink-2)] underline" type="button" @click="isAll ? set(defaultMin, defaultMax) : set(AGE_MIN, AGE_MAX)">
        {{ isAll ? `${defaultMin}–${defaultMax}` : 'all ages' }}
      </button>
    </div>
  </div>
</template>
