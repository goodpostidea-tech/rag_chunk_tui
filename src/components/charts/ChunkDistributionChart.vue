<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  values: number[]
  maxValue?: number
  color?: string
  height?: number
}

const props = withDefaults(defineProps<Props>(), {
  maxValue: 0,
  color: 'var(--accent)',
  height: 40,
})

const normalizedMax = computed(() => props.maxValue || Math.max(...props.values, 1))
</script>

<template>
  <div
    class="dist-chart"
    :style="{ height: `${height}px` }"
    role="img"
    aria-label="Chunk 大小分布"
  >
    <div
      v-for="(v, i) in props.values"
      :key="i"
      class="dist-bar"
      :style="{
        height: `${(v / normalizedMax) * 100}%`,
        backgroundColor: color,
        opacity: 0.35 + (i / props.values.length) * 0.65,
      }"
    />
  </div>
</template>

<style scoped>
.dist-chart {
  display: flex;
  align-items: flex-end;
  gap: 1px;
  width: 100%;
}

.dist-bar {
  flex: 1;
  min-width: 2px;
  border-radius: 2px 2px 0 0;
  transition: height 0.5s var(--ease-out-expo);
}
</style>
