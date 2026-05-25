<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '@/api/client'
import { retrievalApi, type RetrievalEvalResult, type RetrievalMethodInfo } from '@/api/experimentApi'
import { useLocalCorpus } from '@/composables/useLocalCorpus'
import RecallBarChart from '@/components/charts/RecallBarChart.vue'
import type { RetrievalSubId } from '@/config/navigation'

const props = defineProps<{ sub: string }>()

const tab = computed(() =>
  (['compare', 'eval'].includes(props.sub) ? props.sub : 'compare') as RetrievalSubId
)

const methods = ref<RetrievalMethodInfo[]>([])
const strategies = ref<string[]>([])
const selectedMethods = ref<string[]>([])
const singleMethod = ref('hybrid')
const chunkStrategy = ref('recursive_baseline')
const topK = ref(5)
const qaSource = ref('active')
const { localDir } = useLocalCorpus()
const loading = ref(false)
const error = ref('')
const compareResults = ref<RetrievalEvalResult[]>([])
const evalResult = ref<RetrievalEvalResult | null>(null)
const chartTab = ref<'recall' | 'precision' | 'mrr'>('recall')

onMounted(async () => {
  try {
    const [mRes, sRes] = await Promise.all([retrievalApi.methods(), api.strategies()])
    methods.value = mRes.methods
    selectedMethods.value = mRes.methods.map((m) => m.name)
    singleMethod.value = mRes.methods.find((m) => m.name === 'hybrid')?.name ?? mRes.methods[0]?.name ?? 'hybrid'
    strategies.value = sRes.strategies.map((s) => s.name)
    if (!strategies.value.includes(chunkStrategy.value) && strategies.value[0]) {
      chunkStrategy.value = strategies.value[0]
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
})

function toggleMethod(name: string) {
  const i = selectedMethods.value.indexOf(name)
  if (i >= 0) selectedMethods.value.splice(i, 1)
  else selectedMethods.value.push(name)
}

const activeResults = computed(() =>
  tab.value === 'compare' ? compareResults.value : evalResult.value ? [evalResult.value] : []
)

const chartLabels = computed(() => activeResults.value.map((r) => r.method))

const chartValues = computed(() => {
  const key = chartTab.value
  return activeResults.value.map((r) =>
    key === 'recall' ? r.context_recall : key === 'precision' ? r.context_precision : r.mrr
  )
})

async function runCompare() {
  if (!localDir.value.trim()) {
    error.value = '请填写本地语料目录'
    return
  }
  loading.value = true
  error.value = ''
  compareResults.value = []
  try {
    const res = await retrievalApi.compare({
      local_dir: localDir.value.trim(),
      methods: selectedMethods.value.length ? selectedMethods.value : undefined,
      chunk_strategy: chunkStrategy.value,
      qa_source: qaSource.value,
      top_k: topK.value,
      local_recursive: true,
    })
    compareResults.value = res.results
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function runEval() {
  if (!localDir.value.trim()) {
    error.value = '请填写本地语料目录'
    return
  }
  loading.value = true
  error.value = ''
  evalResult.value = null
  try {
    evalResult.value = await retrievalApi.eval({
      local_dir: localDir.value.trim(),
      retrieval_method: singleMethod.value,
      chunk_strategy: chunkStrategy.value,
      qa_source: qaSource.value,
      top_k: topK.value,
      local_recursive: true,
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`
}

</script>

<template>
  <div class="exp-page">
    <header class="exp-header">
      <div>
        <h1 class="exp-title">检索实验</h1>
        <p class="exp-desc">固定分块策略后对比 Dense / BM25 / Hybrid 的 Context Recall、MRR</p>
      </div>
      <span class="badge-config">/api/retrieval</span>
    </header>

    <section class="config-bar panel-glass">
      <div class="field-row">
        <label class="field-label" for="ret-dir">本地语料目录</label>
        <input id="ret-dir" v-model="localDir" class="input" type="text" placeholder="与分块实验相同的目录路径" />
      </div>

      <div class="field-grid">
        <div class="field-row">
          <label class="field-label" for="ret-chunk">分块策略</label>
          <select id="ret-chunk" v-model="chunkStrategy" class="input">
            <option v-for="s in strategies" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="field-row">
          <label class="field-label" for="ret-topk">Top-K</label>
          <input id="ret-topk" v-model.number="topK" class="input" type="number" min="1" max="50" />
        </div>
        <div class="field-row">
          <label class="field-label" for="ret-qa">QA 来源</label>
          <select id="ret-qa" v-model="qaSource" class="input">
            <option value="active">当前激活 QA 集</option>
            <option value="builtin">内置 QA</option>
            <option value="custom">自定义 QA</option>
          </select>
        </div>
      </div>

      <template v-if="tab === 'compare'">
        <div class="field-row">
          <label class="field-label">检索方法</label>
          <div class="chip-group">
            <button
              v-for="m in methods"
              :key="m.name"
              type="button"
              class="chip"
              :class="{ active: selectedMethods.includes(m.name) }"
              :title="m.description"
              @click="toggleMethod(m.name)"
            >
              {{ m.name }}
            </button>
          </div>
        </div>
        <div class="actions">
          <button type="button" class="btn-primary" :disabled="loading" @click="runCompare">
            {{ loading ? '评测中…' : '对比全部方法' }}
          </button>
        </div>
      </template>

      <template v-else>
        <div class="field-row">
          <label class="field-label" for="ret-method">检索方法</label>
          <select id="ret-method" v-model="singleMethod" class="input">
            <option v-for="m in methods" :key="m.name" :value="m.name">{{ m.name }} — {{ m.description }}</option>
          </select>
        </div>
        <div class="actions">
          <button type="button" class="btn-primary" :disabled="loading" @click="runEval">
            {{ loading ? '评测中…' : '运行评测' }}
          </button>
        </div>
      </template>

      <p v-if="error" class="alert-error">{{ error }}</p>
    </section>

    <section v-if="activeResults.length" class="results panel-glass">
      <div class="results-head">
        <h2 class="section-title">评测结果</h2>
        <div class="seg-tabs">
          <button type="button" :class="{ active: chartTab === 'recall' }" @click="chartTab = 'recall'">Recall</button>
          <button type="button" :class="{ active: chartTab === 'precision' }" @click="chartTab = 'precision'">Precision</button>
          <button type="button" :class="{ active: chartTab === 'mrr' }" @click="chartTab = 'mrr'">MRR</button>
        </div>
      </div>

      <RecallBarChart
        v-if="chartLabels.length"
        :labels="chartLabels"
        :values="chartValues"
      />

      <table class="data-table">
        <thead>
          <tr>
            <th>方法</th>
            <th>Recall</th>
            <th>Precision</th>
            <th>MRR</th>
            <th>命中</th>
            <th>耗时 ms</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in activeResults" :key="r.method">
            <td>{{ r.method }}</td>
            <td>{{ pct(r.context_recall) }}</td>
            <td>{{ pct(r.context_precision) }}</td>
            <td>{{ pct(r.mrr) }}</td>
            <td>{{ r.hits }}/{{ r.total }}</td>
            <td>{{ r.elapsed_ms.toFixed(0) }}</td>
          </tr>
        </tbody>
      </table>

      <details v-for="r in activeResults" :key="'d-' + r.method" class="detail-block">
        <summary>{{ r.method }} — 逐题明细（{{ r.details.length }}）</summary>
        <table class="data-table compact">
          <thead>
            <tr>
              <th>问题</th>
              <th>类型</th>
              <th>Recall</th>
              <th>RR</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(d, i) in r.details" :key="i">
              <td class="q-cell">{{ d.question }}</td>
              <td>{{ d.query_type }}</td>
              <td>{{ d.context_recall ? '✓' : '✗' }}</td>
              <td>{{ d.reciprocal_rank.toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </section>

    <section v-else-if="!loading && !error" class="empty panel-glass">
      <p>配置语料目录与 QA 来源后运行检索评测。QA 可在「分块实验 → QA 测试集」维护。</p>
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

.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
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

.results {
  padding: 1.25rem;
}

.results-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.section-title {
  margin: 0;
  font-size: 1rem;
}

.seg-tabs {
  display: flex;
  gap: 0.25rem;
  padding: 0.2rem;
  background: var(--surface-inset);
  border-radius: var(--radius-sm);
}

.seg-tabs button {
  padding: 0.35rem 0.65rem;
  font-size: 0.8rem;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: calc(var(--radius-sm) - 2px);
  cursor: pointer;
}

.seg-tabs button.active {
  background: var(--surface-panel);
  color: var(--text-primary);
}

.data-table {
  width: 100%;
  margin-top: 1rem;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.data-table th,
.data-table td {
  padding: 0.5rem 0.65rem;
  text-align: left;
  border-bottom: 1px solid var(--border-subtle);
}

.data-table.compact {
  font-size: 0.8rem;
}

.q-cell {
  max-width: 320px;
}

.detail-block {
  margin-top: 1rem;
  font-size: 0.85rem;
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
