<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, type IndexEntry } from '@/api/client'

const emit = defineEmits<{ useIndex: [indexId: string] }>()

const indexes = ref<IndexEntry[]>([])
const loading = ref(false)

onMounted(() => fetchList())

async function fetchList() {
  loading.value = true
  try {
    const data = await api.getIndexes()
    indexes.value = data.indexes ?? []
  } catch {
    indexes.value = []
  } finally {
    loading.value = false
  }
}

async function remove(indexId: string) {
  try {
    await api.deleteIndex(indexId)
    indexes.value = indexes.value.filter((i) => i.index_id !== indexId)
  } catch { /* ignore */ }
}

const clearing = ref(false)
async function clearAll() {
  if (indexes.value.length === 0) return
  clearing.value = true
  try {
    const res = await api.clearIndexes()
    alert(`已清空 ${res.deleted} 条索引（workspace: ${res.workspace}）`)
    indexes.value = []
  } catch { /* ignore */ }
  finally { clearing.value = false }
}

function fmtTime(t: string) {
  return new Date(t).toLocaleString()
}
</script>

<template>
  <div class="index-panel">
    <div class="index-toolbar">
      <h3>向量索引</h3>
      <div class="index-toolbar-actions">
        <button type="button" class="btn-ghost btn-sm" :disabled="loading || clearing" @click="fetchList">
          {{ loading ? '加载中…' : '刷新' }}
        </button>
        <button type="button" class="btn-ghost btn-sm btn-danger-text" :disabled="clearing || !indexes.length" @click="clearAll">
          {{ clearing ? '清空中…' : '清空全部' }}
        </button>
      </div>
    </div>

    <div v-if="!indexes.length && !loading" class="panel-empty">
      <p>暂无索引</p>
      <p class="text-dim">运行评测后将自动创建索引，可在此管理</p>
    </div>

    <div v-else class="index-grid">
      <article v-for="idx in indexes" :key="idx.index_id" class="index-card">
        <div class="index-card-head">
          <span class="index-strategy font-mono">{{ idx.strategy }}</span>
          <span class="index-chunks">{{ idx.chunk_count }} chunks</span>
        </div>
        <div class="index-card-meta">
          <span v-if="idx.embedding_provider">嵌入: {{ idx.embedding_provider }}</span>
          <span class="text-dim">{{ fmtTime(idx.created_at) }}</span>
        </div>
        <div class="index-card-actions">
          <button type="button" class="btn-primary btn-sm" @click="emit('useIndex', idx.index_id)">
            创建对话
          </button>
          <button type="button" class="btn-ghost btn-sm" @click="remove(idx.index_id)">
            删除
          </button>
        </div>
        <code class="index-id">{{ idx.index_id }}</code>
      </article>
    </div>
  </div>
</template>

<style scoped>
.index-panel {
  padding: var(--space-5);
}

.index-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.index-toolbar h3 {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.index-toolbar-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.btn-danger-text {
  color: var(--danger, #ef4444);
}

.btn-danger-text:hover:not(:disabled) {
  background: color-mix(in srgb, var(--danger, #ef4444) 8%, transparent);
}

.index-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--space-3);
}

.index-card {
  padding: var(--space-4);
  background: var(--bg-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.index-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.index-strategy {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--accent);
}

.index-chunks {
  font-size: 0.6875rem;
  font-family: var(--mono);
  color: var(--text-dim);
  background: var(--bg-panel);
  padding: 0.15rem 0.4rem;
  border-radius: 3px;
}

.index-card-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.625rem;
  color: var(--text-secondary);
}

.index-card-actions {
  display: flex;
  gap: 0.5rem;
}

.index-id {
  font-size: 0.5625rem;
  font-family: var(--mono);
  color: var(--text-dim);
  opacity: 0.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-empty {
  text-align: center;
  padding: var(--space-8) var(--space-4);
  color: var(--text-secondary);
}

.panel-empty .text-dim {
  font-size: 0.75rem;
}
</style>
