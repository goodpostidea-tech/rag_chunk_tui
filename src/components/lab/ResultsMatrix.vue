<script setup lang="ts">
import { computed, ref } from 'vue'
import { useExperiment } from '@/composables/useExperiment'
import ProgressRing from '@/components/ui/ProgressRing.vue'

const emit = defineEmits<{ preview: [strategy: string] }>()
const { state, hasResults, bestRecall, isRunActive, strategyRowStatus } = useExperiment()

const statusLabel: Record<string, string> = {
  pending: '等待',
  running: '评测中',
  done: '完成',
  error: '失败',
  idle: '',
}

type SortKey = 'strategy' | 'chunkCount' | 'avgToken' | 'elapsedMs' | 'recall' | 'judgePass'
const sortKey = ref<SortKey>('recall')
const sortDesc = ref(true)

function toggleSort(key: SortKey) {
  if (sortKey.value === key) sortDesc.value = !sortDesc.value
  else {
    sortKey.value = key
    sortDesc.value = key !== 'strategy'
  }
}

const sortedRows = computed(() => {
  const list = [...state.rows]
  const key = sortKey.value
  const dir = sortDesc.value ? -1 : 1
  list.sort((a, b) => {
    if (key === 'strategy') return dir * a.strategy.localeCompare(b.strategy)
    const av = a[key] as number | null
    const bv = b[key] as number | null
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    return dir * (av - bv)
  })
  return list
})

function pct(v: number | null) {
  if (v == null) return '—'
  return `${(v * 100).toFixed(1)}%`
}

function isBest(v: number | null) {
  const best = bestRecall.value
  return v != null && best != null && v === best
}

function sortIcon(key: SortKey) {
  if (sortKey.value !== key) return ''
  return sortDesc.value ? ' ↓' : ' ↑'
}
</script>

<template>
  <div class="matrix">
    <header class="matrix-header">
      <div class="matrix-header-left">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
        </svg>
        <h2>对比结果</h2>
      </div>
      <div class="matrix-header-meta">
        <span class="meta-chip" v-if="state.rows.length">
          {{ state.rows.length }} 种策略
        </span>
        <span v-if="isRunActive" class="meta-chip meta-chip--running">
          <span class="meta-chip-dot" />
          实验进行中
        </span>
        <span class="meta-hint" v-else-if="state.rows.length">点击表头排序 · 最佳 Recall 绿色高亮</span>
      </div>
    </header>

    <!-- Empty -->
    <div v-if="!state.rows.length" class="matrix-empty">
      <div class="empty-icon-solo">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
        </svg>
      </div>
      <p>运行对比后结果将在此处展示</p>
    </div>

    <!-- Table -->
    <div v-else class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th><button type="button" class="th-btn" @click="toggleSort('strategy')">策略{{ sortIcon('strategy') }}</button></th>
            <th>分类</th>
            <th><button type="button" class="th-btn" @click="toggleSort('chunkCount')">Chunks{{ sortIcon('chunkCount') }}</button></th>
            <th><button type="button" class="th-btn" @click="toggleSort('avgToken')">均 Token{{ sortIcon('avgToken') }}</button></th>
            <th><button type="button" class="th-btn" @click="toggleSort('elapsedMs')">耗时{{ sortIcon('elapsedMs') }}</button></th>
            <th class="recall-col"><button type="button" class="th-btn" @click="toggleSort('recall')">Recall@K(子串){{ sortIcon('recall') }}</button></th>
            <th><button type="button" class="th-btn" @click="toggleSort('judgePass')">Judge通过率{{ sortIcon('judgePass') }}</button></th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in sortedRows"
            :key="row.strategy"
            :class="{
              'row-best': isBest(row.recall) && !row.evalError && strategyRowStatus(row.strategy) !== 'running',
              'row-fail': row.compareError || row.evalError,
              'row-running': strategyRowStatus(row.strategy) === 'running',
              'row-pending': strategyRowStatus(row.strategy) === 'pending',
            }"
          >
            <td>
              <div class="strategy-cell">
                <span
                  v-if="strategyRowStatus(row.strategy) === 'running'"
                  class="row-status-spinner"
                  aria-hidden="true"
                />
                <div class="strategy-cell-text">
                  <div class="strategy-name">{{ row.strategy }}</div>
                  <div class="strategy-desc">{{ row.description }}</div>
                </div>
                <span
                  v-if="statusLabel[strategyRowStatus(row.strategy)]"
                  class="row-status-badge"
                  :class="`row-status-badge--${strategyRowStatus(row.strategy)}`"
                >
                  {{ statusLabel[strategyRowStatus(row.strategy)] }}
                </span>
              </div>
            </td>
            <td><span class="category-badge">{{ row.category }}</span></td>
            <td class="cell-num">{{ row.chunkCount ?? '—' }}</td>
            <td class="cell-num">{{ row.avgToken != null ? Math.round(row.avgToken) : '—' }}</td>
            <td>
              <div class="elapsed-cell">
                <span class="cell-num">{{ row.elapsedMs != null ? `${row.elapsedMs.toFixed(0)}ms` : '—' }}</span>
                <div v-if="row.elapsedMs != null" class="elapsed-bar-track">
                  <div class="elapsed-bar-fill" :style="{ width: `${(row.elapsedMs / Math.max(...state.rows.map(r => r.elapsedMs ?? 0), 1)) * 100}%` }" />
                </div>
              </div>
            </td>
            <td class="recall-col">
              <div v-if="strategyRowStatus(row.strategy) === 'running'" class="cell-running">
                <span class="row-status-spinner sm" />
                <span>计算中…</span>
              </div>
              <div v-else-if="strategyRowStatus(row.strategy) === 'pending' && isRunActive" class="cell-pending">—</div>
              <div v-else-if="row.evalError" class="eval-fail">失败</div>
              <div v-else class="recall-cell">
                <ProgressRing
                  v-if="row.recall != null"
                  :value="row.recall"
                  :size="28"
                  :stroke-width="3"
                  :color="isBest(row.recall) ? 'var(--success)' : 'var(--accent)'"
                />
                <span
                  :class="['recall-value', { 'recall-best': isBest(row.recall) }]"
                >
                  {{ pct(row.recall) }}
                </span>
              </div>
            </td>
            <td class="cell-num">{{ pct(row.judgePass) }}</td>
            <td>
              <button
                type="button"
                class="btn-ghost btn-preview"
                :disabled="!!row.compareError"
                @click="emit('preview', row.strategy)"
              >
                预览
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Insight -->
    <div v-if="hasResults && bestRecall != null" class="matrix-insight">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
      <span>
        当前语料下最高 <strong>Recall@K</strong> 为
        <span class="insight-value">{{ (bestRecall * 100).toFixed(1) }}%</span>
        — 可结合 Chunks 数量与耗时综合选型。
      </span>
    </div>
  </div>
</template>

<style scoped>
.matrix {
  display: flex;
  flex-direction: column;
}

/* ── Header ── */

.matrix-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--border);
}

.matrix-header-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.matrix-header-left h2 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
}

.matrix-header-meta {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.1rem 0.5rem;
  border-radius: var(--radius-full);
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.6875rem;
  font-weight: 600;
  font-family: var(--mono);
}

.meta-chip--running {
  background: rgba(45, 212, 191, 0.15);
  animation: metaChipPulse 1.5s ease-in-out infinite;
}

.meta-chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
  animation: spin 0.8s linear infinite;
}

@keyframes metaChipPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.65;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.meta-hint {
  font-size: 0.6875rem;
  color: var(--text-dim);
}

/* ── Empty ── */

.matrix-empty {
  padding: 4rem 2rem;
  text-align: center;
}

.empty-icon-solo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent);
  margin-bottom: 0.75rem;
}

.matrix-empty p {
  font-size: 0.875rem;
  color: var(--text-dim);
}

/* ── Table cells ── */

.strategy-cell {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.strategy-cell-text {
  flex: 1;
  min-width: 0;
}

.row-status-spinner {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border: 2px solid rgba(45, 212, 191, 0.25);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

.row-status-spinner.sm {
  width: 14px;
  height: 14px;
}

.row-status-badge {
  flex-shrink: 0;
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 0.12rem 0.4rem;
  border-radius: var(--radius-full);
}

.row-status-badge--pending {
  color: var(--text-dim);
  background: var(--bg-hover);
}

.row-status-badge--running {
  color: var(--accent);
  background: var(--accent-soft);
}

.row-status-badge--done {
  color: var(--success);
  background: var(--success-soft);
}

.row-status-badge--error {
  color: var(--danger);
  background: var(--danger-soft);
}

.cell-running {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--accent);
}

.cell-pending {
  font-size: 0.75rem;
  color: var(--text-dim);
}

.strategy-name {
  font-weight: 600;
  color: var(--text);
  font-family: var(--mono);
  font-size: 0.8125rem;
}

.strategy-desc {
  font-size: 0.625rem;
  color: var(--text-dim);
  margin-top: 0.15rem;
  max-width: 180px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.category-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.5rem;
  border-radius: var(--radius-full);
  font-size: 0.625rem;
  font-weight: 500;
  background: var(--bg-hover);
  color: var(--text-secondary);
}

.cell-num {
  font-family: var(--mono);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.elapsed-cell {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.elapsed-bar-track {
  width: 50px;
  height: 4px;
  border-radius: 2px;
  background: var(--accent-soft);
  overflow: hidden;
}

.elapsed-bar-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 0.5s var(--ease-out-expo);
}

.recall-col {
  border-left: 1px solid var(--border-subtle);
  padding-left: 1rem !important;
}

.recall-cell {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.recall-value {
  font-family: var(--mono);
  font-size: 0.8125rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}

.recall-best {
  color: var(--success);
}

.eval-fail {
  font-size: 0.75rem;
  color: var(--danger);
  font-weight: 500;
}

.btn-preview {
  font-size: 0.75rem;
  min-height: 32px;
  padding: 0.2rem 0.7rem;
  border-radius: var(--radius-xs);
}

/* ── Row states ── */

.row-best td {
  background: rgba(52, 211, 153, 0.03);
}

.row-best td:first-child {
  box-shadow: inset 3px 0 0 var(--success);
}

.row-fail td {
  background: rgba(240, 68, 68, 0.03);
}

.row-fail td:first-child {
  box-shadow: inset 3px 0 0 var(--danger);
}

.row-running td {
  background: rgba(45, 212, 191, 0.06);
}

.row-running td:first-child {
  box-shadow: inset 3px 0 0 var(--accent);
}

.row-pending td {
  opacity: 0.55;
}

/* ── Insight footer ── */

.matrix-insight {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: var(--space-4) var(--space-6);
  border-top: 1px solid var(--border-subtle);
  font-size: 0.8125rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

.insight-value {
  color: var(--success);
  font-weight: 700;
  font-family: var(--mono);
}
</style>
