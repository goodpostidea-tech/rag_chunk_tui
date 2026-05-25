<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, type EvalHistoryRun, type EvalTask } from '@/api/client'

const emit = defineEmits<{ chatWithIndex: [indexId: string, strategy: string] }>()

const tasks = ref<EvalTask[]>([])
const taskLoading = ref(false)

const selectedTask = ref<string | null>(null)
const runs = ref<EvalHistoryRun[]>([])
const runLoading = ref(false)

const detail = ref<EvalHistoryRun | null>(null)
const detailLoading = ref(false)

onMounted(() => fetchTasks())

async function fetchTasks() {
  taskLoading.value = true
  try {
    const data = await api.evalTasks()
    tasks.value = data.tasks ?? []
  } catch {
    tasks.value = []
  } finally {
    taskLoading.value = false
  }
}

async function selectTask(runName: string) {
  selectedTask.value = runName
  runLoading.value = true
  try {
    const data = await api.evalHistory({ run_name: runName, limit: 50 })
    runs.value = data.runs ?? []
  } catch {
    runs.value = []
  } finally {
    runLoading.value = false
  }
}

function backToTasks() {
  selectedTask.value = null
  runs.value = []
}

async function showDetail(runId: string) {
  if (!runId) return
  detailLoading.value = true
  try {
    detail.value = await api.evalHistoryDetail(runId)
  } catch {
    detail.value = null
  } finally {
    detailLoading.value = false
  }
}

async function removeRun(runId: string) {
  try {
    await api.evalHistoryDelete(runId)
    runs.value = runs.value.filter((r) => r.id !== runId)
    if (detail.value?.id === runId) detail.value = null
    // Refresh task counts
    fetchTasks()
  } catch { /* ignore */ }
}

function fmtTime(t: string) {
  return new Date(t).toLocaleString()
}

function fmtDate(t: string) {
  return new Date(t).toLocaleDateString()
}

const currentTask = computed(() =>
  selectedTask.value ? tasks.value.find((t) => t.run_name === selectedTask.value) : null,
)
</script>

<template>
  <div class="history-panel">
    <!-- Toolbar -->
    <div class="history-toolbar">
      <h3 v-if="!selectedTask">评测任务</h3>
      <div v-else class="history-toolbar-back">
        <button type="button" class="btn-ghost btn-sm" @click="backToTasks">
          ← 返回任务列表
        </button>
        <h3 class="history-toolbar-task-name">{{ selectedTask }}</h3>
      </div>
      <button type="button" class="btn-ghost btn-sm" :disabled="taskLoading" @click="fetchTasks">
        {{ taskLoading ? '加载中…' : '刷新' }}
      </button>
    </div>

    <!-- ── Task list ── -->
    <template v-if="!selectedTask">
      <div v-if="!tasks.length && !taskLoading" class="panel-empty">
        <p>暂无评测任务</p>
        <p class="text-dim">运行评测时将自动按任务名称分组</p>
      </div>

      <div v-else class="task-list">
        <button
          v-for="t in tasks"
          :key="t.run_name"
          type="button"
          class="task-card"
          @click="selectTask(t.run_name)"
        >
          <div class="task-card-main">
            <span class="task-card-name">{{ t.run_name || '(未命名)' }}</span>
            <span class="task-card-meta">
              {{ t.run_count }} 次运行
            </span>
          </div>
          <div class="task-card-stats">
            <div class="task-card-stat">
              <span class="task-card-stat-label">最佳 Recall</span>
              <span class="task-card-stat-value recall">
                {{ t.best_recall != null ? (t.best_recall * 100).toFixed(1) + '%' : '—' }}
              </span>
            </div>
            <div class="task-card-stat">
              <span class="task-card-stat-label">首次运行</span>
              <span class="task-card-stat-value">{{ fmtDate(t.first_run) }}</span>
            </div>
            <div class="task-card-stat">
              <span class="task-card-stat-label">最近运行</span>
              <span class="task-card-stat-value">{{ fmtDate(t.last_run) }}</span>
            </div>
          </div>
          <svg class="task-card-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>
    </template>

    <!-- ── Runs for selected task ── -->
    <template v-else>
      <div v-if="currentTask" class="task-summary-banner">
        <span class="task-summary-item">
          {{ currentTask.run_count }} 次运行
        </span>
        <span class="task-summary-divider">·</span>
        <span class="task-summary-item recall">
          最佳 Recall {{ currentTask.best_recall != null ? (currentTask.best_recall * 100).toFixed(1) + '%' : '—' }}
        </span>
        <span class="task-summary-divider">·</span>
        <span class="task-summary-item">
          {{ fmtDate(currentTask.first_run) }} → {{ fmtDate(currentTask.last_run) }}
        </span>
      </div>

      <div v-if="!runs.length && !runLoading" class="panel-empty">
        <p>该任务下暂无评测记录</p>
      </div>

      <table v-else class="history-table">
        <thead>
          <tr>
            <th>策略</th>
            <th>Recall</th>
            <th>Judge</th>
            <th>文档</th>
            <th>时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in runs" :key="r.id">
            <td class="font-mono">{{ r.strategy }}</td>
            <td>{{ r.recall_at_k != null ? (r.recall_at_k * 100).toFixed(1) + '%' : '—' }}</td>
            <td>{{ r.judge_score != null ? r.judge_score.toFixed(2) : '—' }}</td>
            <td class="text-dim">{{ r.doc_title || '—' }}</td>
            <td class="text-dim">{{ fmtTime(r.created_at) }}</td>
            <td class="history-actions">
              <button v-if="r.id" type="button" class="btn-link btn-xs" @click="showDetail(r.id)">详情</button>
              <button v-if="r.index_id" type="button" class="btn-link btn-xs accent" @click="emit('chatWithIndex', r.index_id!, r.strategy)">对话</button>
              <button v-if="r.id" type="button" class="btn-link btn-xs danger" @click="removeRun(r.id)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Detail panel -->
      <div v-if="detail" class="history-detail">
        <div class="history-detail-header">
          <h4>{{ detail.strategy }} · {{ detail.id }}</h4>
          <button type="button" class="btn-ghost btn-xs" @click="detail = null">关闭</button>
        </div>
        <div v-if="detailLoading" class="skeleton" style="height: 80px" />
        <dl v-else class="history-detail-grid">
          <div><dt>Recall@K</dt><dd>{{ detail.recall_at_k != null ? (detail.recall_at_k * 100).toFixed(1) + '%' : '—' }}</dd></div>
          <div><dt>Judge Score</dt><dd>{{ detail.judge_score?.toFixed(2) ?? '—' }}</dd></div>
          <div><dt>文档</dt><dd>{{ detail.doc_title || '—' }}</dd></div>
          <div><dt>时间</dt><dd>{{ fmtTime(detail.created_at) }}</dd></div>
          <div><dt>Index ID</dt><dd class="font-mono">{{ detail.index_id || '—' }}</dd></div>
        </dl>
      </div>
    </template>
  </div>
</template>

<style scoped>
.history-panel {
  padding: var(--space-5);
}

.history-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
  gap: var(--space-3);
}

.history-toolbar h3 {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.history-toolbar-back {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.history-toolbar-task-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--accent);
  font-family: var(--mono);
}

/* ── Task list ── */

.task-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.task-card {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-4);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  text-align: left;
  width: 100%;
  cursor: pointer;
  transition: all 0.12s ease;
}

.task-card:hover {
  border-color: var(--border);
  background: var(--bg-hover);
}

.task-card-main {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 180px;
}

.task-card-name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  font-family: var(--mono);
}

.task-card-meta {
  font-size: 0.625rem;
  color: var(--text-dim);
}

.task-card-stats {
  display: flex;
  gap: var(--space-5);
  flex: 1;
}

.task-card-stat {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.task-card-stat-label {
  font-size: 0.5625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-dim);
}

.task-card-stat-value {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-secondary);
  font-family: var(--mono);
}

.task-card-stat-value.recall {
  color: var(--accent);
}

.task-card-arrow {
  flex-shrink: 0;
  color: var(--text-dim);
}

/* ── Task summary banner ── */

.task-summary-banner {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.75rem;
  margin-bottom: var(--space-3);
  background: var(--accent-soft);
  border: 1px solid rgba(45, 212, 191, 0.15);
  border-radius: var(--radius-xs);
  font-size: 0.6875rem;
}

.task-summary-item {
  color: var(--text-secondary);
}

.task-summary-item.recall {
  color: var(--accent);
  font-weight: 600;
}

.task-summary-divider {
  color: var(--text-dim);
  opacity: 0.5;
}

/* ── Table ── */

.history-table {
  width: 100%;
  font-size: 0.75rem;
  border-collapse: collapse;
}

.history-table th {
  text-align: left;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
  padding: 0.5rem 0.7rem;
  border-bottom: 1px solid var(--border-subtle);
}

.history-table td {
  padding: 0.5rem 0.7rem;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}

.history-table tr:hover td {
  background: var(--bg-hover);
}

.history-actions {
  display: flex;
  gap: 0.5rem;
}

.btn-link.btn-xs {
  font-size: 0.625rem;
  padding: 0;
  background: none;
  color: var(--accent);
  min-height: auto;
}

.btn-link.accent {
  color: var(--accent);
}

.btn-link.danger {
  color: var(--danger);
}

/* ── Detail ── */

.history-detail {
  margin-top: var(--space-4);
  padding: var(--space-4);
  background: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.history-detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
}

.history-detail-header h4 {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.history-detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);
  font-size: 0.6875rem;
}

.history-detail-grid dt {
  color: var(--text-dim);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-bottom: 0.1rem;
}

.history-detail-grid dd {
  color: var(--text);
  font-family: var(--mono);
  margin: 0;
}

/* ── Shared ── */

.panel-empty {
  text-align: center;
  padding: var(--space-6);
}

.panel-empty p {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--text-secondary);
}

.panel-empty .text-dim {
  font-size: 0.6875rem;
  color: var(--text-dim);
  margin-top: 0.3rem;
}

.btn-sm {
  min-height: 32px;
  font-size: 0.75rem;
  padding: 0.3rem 0.7rem;
}

.skeleton {
  background: var(--bg-input);
  border-radius: var(--radius-xs);
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.7; }
}

.font-mono { font-family: var(--mono); }
.text-dim { color: var(--text-dim); }
</style>
