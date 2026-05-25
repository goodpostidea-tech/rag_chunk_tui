<script setup lang="ts">
import { ref, computed } from 'vue'
import { useExperiment } from '@/composables/useExperiment'

const { state, toggleStrategy, selectAllStrategies, clearStrategies } = useExperiment()

const search = ref('')
const filterCategory = ref('')

const categories = computed(() => [...new Set(state.strategies.map((s) => s.category))])

const displayStrategies = computed(() => {
  let list = state.strategies
  const q = search.value.toLowerCase()
  if (q) list = list.filter((s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
  if (filterCategory.value) list = list.filter((s) => s.category === filterCategory.value)
  return list
})

const categoryMeta: Record<string, { label: string; color: string; bg: string }> = {
  Baseline: { label: '基础方法', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  A: { label: '增强策略', color: 'var(--accent-2)', bg: 'color-mix(in srgb, var(--accent-2) 8%, transparent)' },
  utility: { label: '辅助工具', color: 'var(--text-secondary)', bg: 'var(--bg-hover)' },
}

/** Heuristic hints per strategy name */
function strategyHint(name: string, cat: string): string {
  const n = name.toLowerCase()
  if (n.includes('llm') || n.includes('agent') || n.includes('semantic')) return '需要 LLM 调用'
  if (cat === 'A') return '高级策略'
  if (n.includes('recursive') || n.includes('fixed')) return '零额外延迟'
  if (n.includes('document')) return '按文档结构'
  return ''
}

/** Extract core positioning from description (max ~20 chars) */
function strategyTagline(desc: string): string {
  // Take first sentence or first ~24 chars
  const first = desc.split(/[。.]/)[0] ?? desc
  if (first.length <= 24) return first
  return first.slice(0, 22) + '…'
}

function getCategoryColor(cat: string) {
  return categoryMeta[cat]?.color ?? 'var(--text-dim)'
}

function getCategoryBg(cat: string) {
  return categoryMeta[cat]?.bg ?? 'var(--bg-input)'
}
</script>

<template>
  <div class="strategy-picker">
    <!-- Search & filter -->
    <div class="picker-toolbar">
      <div class="picker-search-wrap">
        <svg class="picker-search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
        </svg>
        <input
          v-model="search"
          type="text"
          placeholder="搜索策略…"
          class="picker-search"
        />
      </div>
      <select
        v-model="filterCategory"
        class="picker-filter"
      >
        <option value="">全部分类</option>
        <option v-for="c in categories" :key="c" :value="c">{{ categoryMeta[c]?.label ?? c }}</option>
      </select>
    </div>

    <!-- Category legend -->
    <div class="picker-meta">
      <div class="picker-legend">
        <span
          v-for="(meta, cat) in categoryMeta"
          :key="cat"
          class="legend-dot"
          :style="{
            '--dot-color': meta.color,
            '--dot-bg': meta.bg,
          }"
        >
          <span class="legend-dot-circle" />
          {{ meta.label }}
        </span>
      </div>
    </div>

    <!-- Strategy grid -->
    <div class="strategy-grid">
      <button
        v-for="s in displayStrategies"
        :key="s.name"
        type="button"
        :class="['strategy-card', { selected: state.selectedStrategies.includes(s.name) }]"
        :style="{ '--cat-color': getCategoryColor(s.category), '--cat-bg': getCategoryBg(s.category) }"
        @click="toggleStrategy(s.name)"
      >
        <div class="card-top">
          <span class="card-name">{{ s.name }}</span>
          <span class="card-badge" :style="{ color: getCategoryColor(s.category), background: getCategoryBg(s.category) }">
            {{ categoryMeta[s.category]?.label ?? s.category }}
          </span>
        </div>
        <p class="card-tagline">{{ strategyTagline(s.description) }}</p>
        <p class="card-hint">{{ strategyHint(s.name, s.category) || '零额外成本 · 无 LLM 调用' }}</p>
      </button>
    </div>

    <!-- Grid footer: full-select / clear / count -->
    <div class="picker-footer">
      <button type="button" class="btn-ghost picker-action-btn" @click="selectAllStrategies">全选</button>
      <button type="button" class="btn-ghost picker-action-btn" @click="clearStrategies">清空</button>
      <span class="picker-count">{{ state.selectedStrategies.length }}/{{ state.strategies.length }}</span>
    </div>
  </div>
</template>

<style scoped>
.strategy-picker {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* ── Toolbar ── */

.picker-toolbar {
  display: flex;
  gap: 0.4rem;
}

.picker-search-wrap {
  position: relative;
  flex: 1;
}

.picker-search-icon {
  position: absolute;
  left: 0.55rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-dim);
  pointer-events: none;
}

.picker-search {
  width: 100%;
  min-height: 34px;
  padding: 0.25rem 0.5rem 0.25rem 1.8rem;
  font-size: 0.75rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  color: var(--text);
}

.picker-search:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.picker-filter {
  width: auto;
  min-height: 34px;
  font-size: 0.75rem;
  padding: 0.25rem 1.8rem 0.25rem 0.5rem;
  border-radius: var(--radius-xs);
}

/* ── Meta row: legend + actions ── */

.picker-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.picker-legend {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.legend-dot {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.625rem;
  color: var(--text-dim);
  font-weight: 500;
}

.legend-dot-circle {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dot-color, var(--text-dim));
}

/* ── Actions ── */

.picker-footer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-top: var(--space-2);
  border-top: 1px solid var(--border-subtle);
}

.picker-action-btn {
  font-size: 0.6875rem;
  min-height: 28px;
  padding: 0.1rem 0.5rem;
  border-radius: 4px;
}

.picker-count {
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-dim);
}

/* ── Grid ── */

.strategy-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  max-height: 320px;
  overflow-y: auto;
  padding-right: 2px;
}

.strategy-card {
  position: relative;
  text-align: left;
  padding: 0.6rem 0.7rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  min-height: auto;
  transition: all 0.15s ease;
  overflow: hidden;
}

.strategy-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.02) 0%, transparent 50%);
  pointer-events: none;
}

.strategy-card:hover {
  border-color: var(--border);
  background: var(--bg-hover);
  transform: translateY(-1px);
}

.strategy-card.selected {
  border-color: var(--accent);
  background: linear-gradient(135deg, var(--accent-soft) 0%, rgba(45, 212, 191, 0.03) 100%);
  box-shadow: 0 0 12px rgba(45, 212, 191, 0.08);
}

.strategy-card.selected::after {
  content: '';
  position: absolute;
  top: 3px;
  right: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 8px rgba(45, 212, 191, 0.5);
  animation: fadeInScale 0.2s var(--ease-out-expo);
}

.card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.25rem;
}

.card-name {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text);
  line-height: 1.3;
  font-family: var(--mono);
}

.strategy-card.selected .card-name {
  color: var(--accent);
}

.card-badge {
  font-size: 0.5rem;
  padding: 0.05rem 0.35rem;
  border-radius: var(--radius-full);
  white-space: nowrap;
  flex-shrink: 0;
  letter-spacing: 0.02em;
}

.card-desc {
  display: none; /* replaced by card-tagline */
}

.card-tagline {
  margin: 0.35rem 0 0;
  font-size: 0.6875rem;
  color: var(--text-secondary);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-hint {
  margin: 0.2rem 0 0;
  font-size: 0.5625rem;
  color: var(--accent);
  font-weight: 500;
  opacity: 0.75;
}

/* ═══════════════════════════════
   ANIMATIONS (shared global)
   ═══════════════════════════════ */

@keyframes fadeInScale {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
