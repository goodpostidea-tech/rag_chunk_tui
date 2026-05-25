<script setup lang="ts">
interface Props {
  value: string | number
  label: string
  trend?: 'up' | 'down' | 'neutral'
  mono?: boolean
}

withDefaults(defineProps<Props>(), {
  trend: 'neutral',
  mono: true,
})
</script>

<template>
  <div class="stat-card" :class="`trend-${trend}`">
    <div class="stat-glow" />
    <div class="stat-body">
      <div class="stat-header">
        <span class="stat-label">{{ label }}</span>
        <span
          v-if="trend !== 'neutral'"
          :class="['stat-trend', trend]"
        >
          {{ trend === 'up' ? '↑' : '↓' }}
        </span>
      </div>
      <div :class="['stat-value', { mono }]">
        {{ value }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-card {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--bg-panel);
  padding: 1.1rem 1.25rem;
  transition: all 0.2s var(--ease-out-expo);
  box-shadow: var(--shadow-xs);
}

.stat-card:hover {
  border-color: var(--border);
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}

.stat-glow {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(160deg, rgba(255, 255, 255, 0.025) 0%, transparent 50%);
  pointer-events: none;
}

.stat-body {
  position: relative;
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.stat-label {
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
}

.stat-trend {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 0.75rem;
  font-weight: 700;
}

.stat-trend.up {
  background: var(--success-soft);
  color: var(--success);
}

.stat-trend.down {
  background: var(--danger-soft);
  color: var(--danger);
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.15;
}

.stat-value.mono {
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
}

/* ── Trend coloring ── */

.trend-up .stat-value {
  color: var(--success);
}

.trend-down .stat-value {
  color: var(--danger);
}

.trend-neutral .stat-value {
  color: var(--text);
}
</style>
