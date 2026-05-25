<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  value: number
  size?: number
  strokeWidth?: number
  color?: string
  trackColor?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 32,
  strokeWidth: 3,
  color: 'var(--accent)',
  trackColor: 'var(--bg-hover)',
})

const radius = computed(() => (props.size - props.strokeWidth) / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)
const offset = computed(() => {
  return circumference.value * (1 - props.value)
})
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    class="progress-ring"
    role="img"
    :aria-label="`${Math.round(value * 100)}%`"
  >
    <circle
      cx="12"
      cy="12"
      :r="radius"
      :stroke="trackColor"
      :stroke-width="strokeWidth"
      fill="none"
    />
    <circle
      cx="12"
      cy="12"
      :r="radius"
      :stroke="color"
      :stroke-width="strokeWidth"
      fill="none"
      stroke-linecap="round"
      :stroke-dasharray="circumference"
      :stroke-dashoffset="offset"
      transform="rotate(-90 12 12)"
      class="progress-ring-fill"
    />
  </svg>
</template>

<style scoped>
.progress-ring {
  display: block;
  flex-shrink: 0;
}

.progress-ring-fill {
  transition: stroke-dashoffset 0.5s var(--ease-out-expo);
}
</style>
