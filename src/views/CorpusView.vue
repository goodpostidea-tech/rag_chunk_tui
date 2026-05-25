<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { api, type Paper } from '@/api/client'
import { useExperiment } from '@/composables/useExperiment'

const emit = defineEmits<{ navigate: [id: string] }>()

const papers = ref<Paper[]>([])
const arxivOnly = ref(false)
const fetchLog = ref<string[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const search = ref('')
const { state } = useExperiment()

const filteredPapers = computed(() => {
  const q = search.value.toLowerCase()
  if (!q) return papers.value
  return papers.value.filter(
    (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
  )
})

async function loadPapers() {
  loading.value = true
  error.value = null
  try {
    papers.value = (await api.papers(arxivOnly.value)).papers
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
  loading.value = false
}

onMounted(loadPapers)

async function fetchOne(id: string) {
  loading.value = true
  try {
    const res = await api.papersFetch({ paperId: id })
    fetchLog.value.unshift(`${id}: ${res.results[0]?.status}`)
    if (fetchLog.value.length > 20) fetchLog.value.length = 20
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
  loading.value = false
  await loadPapers()
}

async function fetchAllArxiv() {
  loading.value = true
  try {
    const res = await api.papersFetch({ allArxiv: true })
    const ok = res.results.filter((r) => r.status === 'ok').length
    fetchLog.value.unshift(`批量抓取: ${ok}/${res.results.length} 成功`)
    if (fetchLog.value.length > 20) fetchLog.value.length = 20
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
  loading.value = false
  await loadPapers()
}

function openInLab(ids: string[]) {
  state.corpusMode = 'papers'
  state.selectedPaperIds = [...ids]
  emit('navigate', 'lab:compare')
}
</script>

<template>
  <div class="corpus-view">
    <!-- Header LXC-->
    <header class="page-header">
      <div class="page-header-text">
        <div class="page-eyebrow">
          <span class="eyebrow-line" />
          <span>文献资源</span>
        </div>
        <h1>参考文献语料库</h1>
        <p>这里的论文对应不同的chunk策略，作为默认内置语料，感谢大佬们的研究和贡献。</p>
      </div>
      <button type="button" class="btn-primary" @click="emit('navigate', 'lab:compare')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
        返回实验台
      </button>
    </header>

    <!-- Toolbar panel -->
    <div class="panel-glass toolbar-panel">
      <div class="toolbar-row">
        <div class="toolbar-left">
          <div class="search-wrap">
            <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input
              v-model="search"
              type="text"
              placeholder="搜索论文标题或分类…"
              class="input-search"
            />
          </div>
          <label class="filter-check">
            <input
              v-model="arxivOnly"
              type="checkbox"
              @change="loadPapers"
            />
            <span>仅显示 arXiv</span>
          </label>
        </div>
        <div class="toolbar-right">
          <button
            type="button"
            class="btn-secondary btn-sm"
            :disabled="loading"
            @click="fetchAllArxiv"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.66 0 3-4.03 3-9s-1.34-9-3-9m0 18c-1.66 0-3-4.03-3-9s1.34-9 3-9" />
            </svg>
            {{ loading ? '抓取中…' : '抓取全部 arXiv' }}
          </button>
          <span class="paper-count">{{ papers.length }} 篇论文</span>
        </div>
      </div>

      <!-- Fetch log -->
      <Transition name="fade-slide">
        <div v-if="fetchLog.length" class="fetch-log">
          <div class="fetch-log-header">抓取日志</div>
          <div class="fetch-log-body">
            <div v-for="(l, i) in fetchLog.slice(0, 8)" :key="i" class="fetch-log-item">{{ l }}</div>
          </div>
        </div>
      </Transition>
    </div>

    <!-- Error -->
    <Transition name="fade-slide">
      <p v-if="error" class="alert alert-error mt-4" role="alert">{{ error }}</p>
    </Transition>

    <!-- Paper grid -->
    <div class="paper-grid mt-4">
      <!-- Loading skeletons -->
      <template v-if="loading && !papers.length">
        <div v-for="i in 6" :key="i" class="paper-card-skeleton">
          <div class="skeleton" style="height: 16px; width: 60px" />
          <div class="skeleton mt-3" style="height: 12px; width: 80%" />
          <div class="skeleton mt-2" style="height: 12px; width: 50%" />
          <div class="skeleton mt-4" style="height: 28px; width: 100px" />
        </div>
      </template>

      <!-- Empty -->
      <template v-else-if="!filteredPapers.length">
        <div class="empty-grid">
          <p>未找到匹配的论文</p>
        </div>
      </template>

      <!-- Cards -->
      <article
        v-for="p in filteredPapers"
        :key="p.id"
        class="paper-card"
      >
        <div class="paper-card-top">
          <span class="paper-id">{{ p.id }}</span>
          <span
            :class="['cache-badge', p.cached ? 'cached' : 'uncached']"
          >
            <span class="cache-dot" />
            {{ p.cached ? '已缓存' : '未缓存' }}
          </span>
        </div>
        <h3 class="paper-title">{{ p.title }}</h3>
        <p class="paper-meta">
          <span v-if="p.arxiv_id">{{ p.arxiv_id }} · </span>
          {{ p.category }}
        </p>
        <div class="paper-actions">
          <button
            type="button"
            class="btn-ghost btn-xs"
            @click="fetchOne(p.id)"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M21 12a9 9 0 1 1-9-9" /><path d="M12 3v9h9" />
            </svg>
            抓取
          </button>
          <button
            type="button"
            class="btn-secondary btn-xs"
            :disabled="!p.cached"
            @click="openInLab([p.id])"
          >
            用于实验
          </button>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* ═══════════════════════════════════════════════════
   CORPUS VIEW — Refined grid
   ═══════════════════════════════════════════════════ */

.corpus-view {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: none;
}

/* ── Header ── */

.page-header {
  margin-bottom: var(--space-5);
}

.page-header-text {
  flex: 1;
}

.page-eyebrow {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.5rem;
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-dim);
}

.eyebrow-line {
  display: block;
  width: 24px;
  height: 2px;
  background: var(--accent);
  border-radius: 1px;
}

.page-header h1 {
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text);
}

.page-header p {
  margin-top: 0.3rem;
  font-size: 0.8125rem;
  color: var(--text-dim);
  line-height: 1.5;
  max-width: 420px;
}

/* ── Toolbar ── */

.toolbar-panel {
  padding: var(--space-4) var(--space-5);
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
}

.search-icon {
  position: absolute;
  left: 0.7rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-dim);
  pointer-events: none;
}

.input-search {
  width: 220px;
  min-height: 38px;
  padding-left: 2.2rem;
  font-size: 0.8125rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-inset);
  color: var(--text);
}

.input-search:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.filter-check {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  font-size: 0.75rem;
  color: var(--text-secondary);
  user-select: none;
}

.filter-check input[type="checkbox"] {
  width: 16px;
  height: 16px;
  min-height: auto;
  accent-color: var(--accent);
  border-radius: 3px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.btn-sm {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 36px;
  font-size: 0.8125rem;
  padding: 0.35rem 0.9rem;
}

.btn-xs {
  min-height: 32px;
  font-size: 0.75rem;
  padding: 0.25rem 0.75rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.paper-count {
  font-size: 0.6875rem;
  font-family: var(--mono);
  color: var(--text-dim);
  white-space: nowrap;
}

/* ── Fetch log ── */

.fetch-log {
  margin-top: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-xs);
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
}

.fetch-log-header {
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-dim);
  margin-bottom: 0.25rem;
}

.fetch-log-body {
  font-family: var(--mono);
  font-size: 0.6875rem;
  color: var(--text-secondary);
  max-height: 80px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.fetch-log-item {
  padding: 1px 0;
}

/* ── Paper Grid ── */

.paper-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-3);
}

@media (max-width: 1100px) {
  .paper-grid { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 640px) {
  .paper-grid { grid-template-columns: 1fr; }
}

/* Tablet between breakpoints: narrower gap + tighter cards */
@media (min-width: 641px) and (max-width: 900px) {
  .paper-card { padding: var(--space-3); }
  .paper-title { font-size: 0.75rem; }
}

.paper-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
  transition: all 0.2s var(--ease-out-expo);
  box-shadow: var(--shadow-xs);
}

.paper-card:hover {
  border-color: var(--border);
  transform: translateY(-2px);
  box-shadow: var(--shadow);
}

.paper-card-skeleton {
  padding: var(--space-4);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--bg-panel);
}

.paper-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: 0.6rem;
}

.paper-id {
  font-size: 0.625rem;
  font-family: var(--mono);
  font-weight: 500;
  color: var(--accent-2);
}

.cache-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.625rem;
  font-weight: 500;
  padding: 0.1rem 0.5rem;
  border-radius: var(--radius-full);
}

.cache-badge.cached {
  background: var(--success-soft);
  color: var(--success);
}

.cache-badge.uncached {
  background: var(--bg-hover);
  color: var(--text-dim);
}

.cache-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.cache-badge.cached .cache-dot {
  background: var(--success);
  box-shadow: 0 0 6px rgba(52, 211, 153, 0.5);
}

.cache-badge.uncached .cache-dot {
  background: var(--text-dim);
}

.paper-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 0.35rem;
}

.paper-meta {
  font-size: 0.625rem;
  color: var(--text-dim);
  margin-bottom: auto;
  padding-bottom: var(--space-3);
}

.paper-actions {
  display: flex;
  gap: 0.5rem;
}

.empty-grid {
  grid-column: 1 / -1;
  text-align: center;
  padding: 4rem 2rem;
  color: var(--text-dim);
  font-size: 0.875rem;
}

/* ── Transitions ── */

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
