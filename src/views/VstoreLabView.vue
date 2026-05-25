<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { vstoreApi, type VStoreBackendInfo, type VStoreBenchResult } from '@/api/experimentApi'

const backends = ref<VStoreBackendInfo[]>([])
const selectedProviders = ref<string[]>([])
const sizesInput = ref('1000,10000')
const loading = ref(false)
const error = ref('')
const result = ref<VStoreBenchResult | null>(null)

onMounted(async () => {
  try {
    const res = await vstoreApi.backends()
    backends.value = res.backends
    selectedProviders.value = res.backends.map((b) => b.provider)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
})

function toggleProvider(p: string) {
  const i = selectedProviders.value.indexOf(p)
  if (i >= 0) selectedProviders.value.splice(i, 1)
  else selectedProviders.value.push(p)
}

function parseSizes(): number[] {
  return sizesInput.value
    .split(/[,，\s]+/)
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n > 0)
}

async function runBench() {
  const counts = parseSizes()
  if (!counts.length) {
    error.value = '请填写有效的向量规模（如 1000,10000）'
    return
  }
  loading.value = true
  error.value = ''
  result.value = null
  try {
    result.value = await vstoreApi.benchmark({
      vector_counts: counts,
      providers: selectedProviders.value.length ? selectedProviders.value : undefined,
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

function formatMs(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(2)}s` : `${n.toFixed(1)}ms`
}
</script>

<template>
  <div class="exp-page">
    <header class="exp-header">
      <div>
        <h1 class="exp-title">向量库压测</h1>
        <p class="exp-desc">合成向量规模下对比构建耗时、P50/P99 查询延迟与内存占用</p>
      </div>
      <span class="badge-config">/api/vstore</span>
    </header>

    <section class="config-bar panel-glass">
      <div class="field-row">
        <label class="field-label" for="vs-sizes">向量规模</label>
        <input
          id="vs-sizes"
          v-model="sizesInput"
          class="input"
          type="text"
          placeholder="逗号分隔，如 1000,10000,50000"
        />
      </div>

      <div class="field-row">
        <label class="field-label">后端</label>
        <div class="chip-group">
          <button
            v-for="b in backends"
            :key="`${b.provider}-${b.index_type}`"
            type="button"
            class="chip"
            :class="{ active: selectedProviders.includes(b.provider) }"
            :title="b.description"
            @click="toggleProvider(b.provider)"
          >
            {{ b.provider }}<span v-if="b.index_type !== 'default'" class="chip-sub">/{{ b.index_type }}</span>
          </button>
        </div>
      </div>

      <div class="actions">
        <button type="button" class="btn-primary" :disabled="loading" @click="runBench">
          {{ loading ? '压测运行中…' : '开始压测' }}
        </button>
      </div>

      <p v-if="error" class="alert-error">{{ error }}</p>
      <p v-if="loading" class="alert-info">大规模压测可能耗时数分钟，请保持服务运行…</p>
    </section>

    <section v-if="result" class="results panel-glass">
      <h2 class="section-title">
        压测结果 · {{ result.rows.length }} 条 · 总耗时 {{ formatMs(result.elapsed_ms) }}
      </h2>
      <p class="meta">规模 {{ result.vector_counts.join(', ') }}</p>

      <table class="data-table">
        <thead>
          <tr>
            <th>Provider</th>
            <th>索引</th>
            <th>向量数</th>
            <th>构建</th>
            <th>P50</th>
            <th>P99</th>
            <th>内存 MB</th>
            <th>过滤减速</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in result.rows" :key="i" :class="{ 'row-error': row.error }">
            <td>{{ row.provider }}</td>
            <td>{{ row.index_type }}</td>
            <td>{{ row.vector_count.toLocaleString() }}</td>
            <td>{{ row.error ? '—' : formatMs(row.build_ms) }}</td>
            <td>{{ row.error ? '—' : formatMs(row.query_p50_ms) }}</td>
            <td>{{ row.error ? '—' : formatMs(row.query_p99_ms) }}</td>
            <td>{{ row.memory_mb != null ? row.memory_mb.toFixed(1) : '—' }}</td>
            <td>{{ row.filter_slowdown_ratio != null ? row.filter_slowdown_ratio.toFixed(2) + '×' : '—' }}</td>
          </tr>
        </tbody>
      </table>

      <p v-for="(row, i) in result.rows.filter((r) => r.error)" :key="'err-' + i" class="row-err-msg">
        {{ row.provider }}/{{ row.index_type }} @ {{ row.vector_count }}: {{ row.error }}
      </p>
    </section>

    <section v-else-if="!loading && !error" class="empty panel-glass">
      <p>选择向量规模与后端后运行工程压测。</p>
      <p class="hint">与分块实验共用 <code>chunk_api :8765</code></p>
    </section>
  </div>
</template>

<style scoped>
.exp-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0 0 2rem;
}

.exp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.exp-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
}

.exp-desc {
  margin: 0.25rem 0 0;
  color: var(--text-muted);
  font-size: 0.875rem;
}

.config-bar {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.field-label {
  font-size: 0.75rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.input {
  max-width: 24rem;
  padding: 0.5rem 0.75rem;
  background: var(--surface-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
}

.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.chip {
  padding: 0.35rem 0.65rem;
  font-size: 0.8rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  color: var(--text-secondary);
  cursor: pointer;
}

.chip.active {
  border-color: var(--accent);
  color: var(--accent);
}

.chip-sub {
  opacity: 0.7;
  font-size: 0.75em;
}

.actions {
  display: flex;
  gap: 0.75rem;
}

.btn-primary {
  padding: 0.55rem 1.25rem;
  background: var(--accent);
  color: var(--on-accent);
  border: none;
  border-radius: var(--radius-sm);
  font-weight: 500;
  cursor: pointer;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: wait;
}

.alert-error {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}

.alert-info {
  margin: 0;
  color: var(--info, var(--accent));
  font-size: 0.875rem;
}

.results {
  padding: 1.25rem;
  overflow: auto;
}

.section-title {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}

.meta {
  margin: 0 0 1rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.data-table th,
.data-table td {
  padding: 0.5rem 0.65rem;
  text-align: left;
  border-bottom: 1px solid var(--border-subtle);
}

.row-error td {
  color: var(--danger);
}

.row-err-msg {
  margin: 0.5rem 0 0;
  font-size: 0.8rem;
  color: var(--danger);
}

.empty {
  padding: 2rem;
  text-align: center;
  color: var(--text-muted);
}

.empty .hint {
  margin-top: 0.75rem;
  font-size: 0.8rem;
}
</style>
