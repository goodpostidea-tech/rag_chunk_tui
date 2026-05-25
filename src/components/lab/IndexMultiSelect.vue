<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { IndexEntry } from '@/api/client'

const props = withDefaults(
  defineProps<{
    modelValue: string[]
    indexes: IndexEntry[]
    loading?: boolean
    disabled?: boolean
    placeholder?: string
    max?: number
  }>(),
  {
    loading: false,
    disabled: false,
    placeholder: '选择 chunk 索引…',
    max: 8,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string[]]
}>()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const selectedSet = computed(() => new Set(props.modelValue.filter(Boolean)))

function indexIdOf(idx: IndexEntry): string {
  return idx.index_id || String((idx as IndexEntry & { id?: string }).id ?? '')
}

const selectedEntries = computed(() =>
  props.indexes.filter((i) => selectedSet.value.has(indexIdOf(i))),
)

const triggerLabel = computed(() => {
  const n = props.modelValue.length
  if (!n) return props.placeholder
  if (n === 1) {
    const e = selectedEntries.value[0]
    const name = e?.run_name || e?.strategy || ''
    return e ? `${name} · ${e.chunk_count} chunks` : `已选 1 项`
  }
  return `已选 ${n} 个索引`
})

/** Group indexes by run_name for hierarchical display */
const groupedIndexes = computed(() => {
  const groups: Array<{ label: string; items: IndexEntry[] }> = []
  const seen = new Map<string, number>()
  for (const idx of props.indexes) {
    const key = idx.run_name || '(未命名评测)'
    if (seen.has(key)) {
      groups[seen.get(key)!].items.push(idx)
    } else {
      seen.set(key, groups.length)
      groups.push({ label: key, items: [idx] })
    }
  }
  return groups
})

function emitValue(ids: string[]) {
  emit('update:modelValue', ids.slice(0, props.max))
}

function toggleId(id: string) {
  if (!id) return
  const next = new Set(props.modelValue.filter(Boolean))
  if (next.has(id)) {
    next.delete(id)
  } else if (next.size < props.max) {
    next.add(id)
  }
  emitValue([...next])
}

function selectAll() {
  emitValue(props.indexes.map(indexIdOf).filter(Boolean))
}

function clearAll() {
  emitValue([])
}

function removeChip(id: string, e: Event) {
  e.stopPropagation()
  emitValue(props.modelValue.filter((x) => x !== id))
}

function onDocClick(e: MouseEvent) {
  if (rootRef.value && !rootRef.value.contains(e.target as Node)) {
    open.value = false
  }
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString()
  } catch {
    return ''
  }
}

onMounted(() => document.addEventListener('click', onDocClick))
onUnmounted(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div ref="rootRef" class="index-ms" :class="{ open, disabled }" @click.stop>
    <button
      type="button"
      class="index-ms-trigger"
      :disabled="disabled || loading"
      @click="open = !open"
    >
      <svg class="index-ms-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M4 7h16M4 12h16M4 17h10" />
      </svg>
      <span class="index-ms-label" :class="{ placeholder: !modelValue.length }">{{ triggerLabel }}</span>
      <span v-if="modelValue.length" class="index-ms-badge">{{ modelValue.length }}</span>
      <svg class="index-ms-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>

    <div v-if="selectedEntries.length && !open" class="index-ms-chips">
      <span v-for="e in selectedEntries" :key="e.index_id" class="index-ms-chip">
        <span class="mono">{{ e.run_name || e.strategy }}</span>
        <button type="button" class="index-ms-chip-x" aria-label="移除" @click="removeChip(e.index_id, $event)">×</button>
      </span>
    </div>

    <Transition name="ms-drop">
      <div v-if="open" class="index-ms-panel">
        <div class="index-ms-panel-head">
          <span>Chunk 索引（可多选）</span>
          <div class="index-ms-quick">
            <button type="button" class="btn-ghost btn-xs" :disabled="!indexes.length" @click="selectAll">全选</button>
            <button type="button" class="btn-ghost btn-xs" :disabled="!modelValue.length" @click="clearAll">清空</button>
          </div>
        </div>

        <p v-if="loading" class="index-ms-hint">加载索引中…</p>
        <p v-else-if="!indexes.length" class="index-ms-hint">暂无可用索引</p>

        <ul v-else class="index-ms-list">
          <template v-for="group in groupedIndexes" :key="group.label">
            <li class="index-ms-group-label">{{ group.label }}</li>
            <li v-for="idx in group.items" :key="indexIdOf(idx)">
              <button
                type="button"
                class="index-ms-row"
                :class="{ checked: selectedSet.has(indexIdOf(idx)) }"
                :disabled="!selectedSet.has(indexIdOf(idx)) && modelValue.length >= max"
                @click="toggleId(indexIdOf(idx))"
              >
                <span class="index-ms-check" :class="{ checked: selectedSet.has(indexIdOf(idx)) }" aria-hidden="true">
                  <svg v-if="selectedSet.has(indexIdOf(idx))" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <path d="M5 12l5 5L20 7" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </span>
                <span class="index-ms-row-body">
                  <span class="index-ms-strategy">{{ idx.strategy }}</span>
                  <span class="index-ms-meta mono">
                    {{ idx.chunk_count }} chunks
                    <template v-if="idx.created_at"> · {{ formatDate(idx.created_at) }}</template>
                  </span>
                </span>
              </button>
            </li>
          </template>
        </ul>

        <p v-if="modelValue.length >= max" class="index-ms-limit">最多选择 {{ max }} 个</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.index-ms {
  position: relative;
  width: 100%;
  max-width: 440px;
}

.index-ms.disabled {
  opacity: 0.6;
  pointer-events: none;
}

.index-ms-trigger {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.85rem;
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  color: var(--text);
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.index-ms-trigger:hover:not(:disabled),
.index-ms.open .index-ms-trigger {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.index-ms-trigger:disabled {
  cursor: not-allowed;
}

.index-ms-icon {
  flex-shrink: 0;
  color: var(--text-dim);
}

.index-ms-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.index-ms-label.placeholder {
  color: var(--text-dim);
  font-weight: 400;
}

.index-ms-badge {
  flex-shrink: 0;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.35rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.6875rem;
  font-weight: 700;
  font-family: var(--mono);
  border-radius: var(--radius-full);
  background: var(--accent);
  color: var(--bg-root, #0f1419);
}

.index-ms-chevron {
  flex-shrink: 0;
  color: var(--text-dim);
  transition: transform 0.15s;
}

.index-ms.open .index-ms-chevron {
  transform: rotate(180deg);
}

.index-ms-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.index-ms-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.35rem 0.15rem 0.5rem;
  font-size: 0.6875rem;
  background: var(--accent-soft);
  border: 1px solid rgba(45, 212, 191, 0.2);
  border-radius: var(--radius-full);
  color: var(--accent);
}

.index-ms-chip-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
  border-radius: 50%;
  font-size: 0.875rem;
  line-height: 1;
}

.index-ms-chip-x:hover {
  opacity: 1;
  background: rgba(45, 212, 191, 0.15);
}

.index-ms-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  min-width: 280px;
  z-index: 200;
  max-height: 280px;
  overflow-x: hidden;
  overflow-y: auto;
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35);
}

.index-ms-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--text-secondary);
  position: sticky;
  top: 0;
  background: var(--bg-panel-elevated);
  z-index: 1;
}

.index-ms-quick {
  display: flex;
  gap: 0.2rem;
}

.index-ms-hint {
  margin: 0;
  padding: 1rem 0.75rem;
  font-size: 0.75rem;
  color: var(--text-dim);
  text-align: center;
}

.index-ms-list {
  list-style: none;
  margin: 0;
  padding: 0.35rem;
}

.index-ms-list > li {
  margin: 0;
}

.index-ms-group-label {
  padding: 0.35rem 0.65rem 0.15rem;
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--accent);
  border-top: 1px solid var(--border-subtle);
  margin-top: 0.25rem;
}

.index-ms-group-label:first-child {
  border-top: none;
  margin-top: 0;
}

.index-ms-row {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  width: 100%;
  padding: 0.55rem 0.65rem;
  border: none;
  border-radius: var(--radius-xs);
  background: transparent;
  cursor: pointer;
  transition: background 0.12s;
  color: var(--text);
  text-align: left;
}

.index-ms-row:hover:not(:disabled) {
  background: var(--bg-hover);
}

.index-ms-row.checked {
  background: var(--accent-soft);
}

.index-ms-row:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.index-ms-check {
  flex: 0 0 1rem;
  width: 1rem;
  height: 1rem;
  margin-top: 0.15rem;
  border-radius: 3px;
  border: 1px solid var(--border);
  background: var(--bg-input);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
}

.index-ms-check.checked {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--bg-root, #0c0e12);
}

.index-ms-row-body {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.index-ms-strategy,
.index-ms-meta {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.index-ms-strategy {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
}

.index-ms-meta {
  font-size: 0.6875rem;
  color: var(--text-dim);
}

.index-ms-limit {
  margin: 0;
  padding: 0.4rem 0.75rem;
  font-size: 0.625rem;
  color: var(--warning, #fbbf24);
  border-top: 1px solid var(--border-subtle);
}

.ms-drop-enter-active,
.ms-drop-leave-active {
  transition: opacity 0.12s ease, transform 0.12s ease;
}

.ms-drop-enter-from,
.ms-drop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.btn-xs {
  font-size: 0.6875rem;
  min-height: 26px;
  padding: 0.15rem 0.45rem;
}
</style>
