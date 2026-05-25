<script setup lang="ts">
import { computed } from 'vue'
import { Bar } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from 'chart.js'
import { useChartTheme } from '@/composables/useChartTheme'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

interface Props {
  labels: string[]
  values: (number | null)[]
}

const props = defineProps<Props>()
const { barOptions, chartColors } = useChartTheme()

const chartData = computed(() => {
  const best = Math.max(...props.values.filter((v): v is number => v != null), 0)
  return {
    labels: props.labels,
    datasets: [
      {
        data: props.values.map((v) => v ?? 0),
        backgroundColor: props.values.map((v) =>
          v === best ? chartColors[0] : 'rgba(45, 212, 191, 0.15)'
        ),
        borderColor: props.values.map((v) =>
          v === best ? chartColors[0] : 'rgba(45, 212, 191, 0.25)'
        ),
        borderWidth: 1,
        borderRadius: 6,
        barThickness: 22,
      },
    ],
  }
})
</script>

<template>
  <div class="chart-container">
    <Bar :data="chartData" :options="barOptions" />
  </div>
</template>

<style scoped>
.chart-container {
  height: 100%;
  min-height: 260px;
  width: 100%;
}
</style>
