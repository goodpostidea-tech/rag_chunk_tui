<script setup lang="ts">
import { computed } from 'vue'
import { Radar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'
import { useChartTheme } from '@/composables/useChartTheme'

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

interface StrategyMetrics {
  name: string
  recall: number | null
  speed: number | null
  chunkEfficiency: number | null
  judgeScore: number | null
}

interface Props {
  strategies: StrategyMetrics[]
}

const props = defineProps<Props>()
const { radarOptions, chartColors } = useChartTheme()

const chartData = computed(() => ({
  labels: ['Recall', '速度', 'Chunk 效率', 'Judge 评分'],
  datasets: props.strategies.slice(0, 6).map((s, i) => ({
    label: s.name,
    data: [
      s.recall ?? 0,
      s.speed ?? 0,
      s.chunkEfficiency ?? 0,
      s.judgeScore ?? 0,
    ],
    borderColor: chartColors[i % chartColors.length],
    backgroundColor: `${chartColors[i % chartColors.length]}15`,
    borderWidth: 2,
    pointRadius: 3,
    pointBackgroundColor: chartColors[i % chartColors.length],
  })),
}))
</script>

<template>
  <div class="chart-container">
    <Radar :data="chartData" :options="radarOptions" />
  </div>
</template>

<style scoped>
.chart-container {
  height: 100%;
  min-height: 300px;
  width: 100%;
}
</style>
