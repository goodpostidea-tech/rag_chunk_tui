<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import UiCheckbox from '@/components/ui/UiCheckbox.vue'
import {
  diffLinesAgainstRef,
  diffReferenceLines,
  type DiffDisplayLine,
} from '@/utils/parseTextDiff'

export interface ParseCompareColumn {
  parser: string
  text: string
  charCount: number
  tableCount: number
  headingCount: number
  elapsedMs: number
  completeness?: number
  error?: string | null
  textTruncated?: boolean
}

const props = defineProps<{
  open: boolean
  filePath: string
  columns: ParseCompareColumn[]
}>()

const emit = defineEmits<{ close: [] }>()

const highlightDiff = ref(true)

const colCount = computed(() => props.columns.length)

const refText = computed(() => props.columns[0]?.text ?? '')

const baselineLabel = computed(() => props.columns[0]?.parser ?? '—')

const columnDiffs = computed(() => {
  const cols = props.columns
  if (!cols.length) return [] as DiffDisplayLine[][]
  const ref = refText.value
  const others = cols.slice(1).map((c) => c.text)

  return cols.map((col, idx) => {
    if (col.error) return [] as DiffDisplayLine[]
    if (idx === 0) return diffReferenceLines(ref, others)
    return diffLinesAgainstRef(ref, col.text)
  })
})

const diffStats = computed(() => {
  let changed = 0
  let added = 0
  let removed = 0
  for (const lines of columnDiffs.value) {
    for (const ln of lines) {
      if (ln.kind === 'changed') changed++
      else if (ln.kind === 'added') added++
      else if (ln.kind === 'removed') removed++
    }
  }
  return { changed, added, removed }
})

function pct(n: number | undefined) {
  if (n == null) return '—'
  return `${(n * 100).toFixed(1)}%`
}
</script>

<template>
  <BaseDialog
    :open="open"
    title="细节对比"
    :description="filePath"
    position="center"
    size="xl"
    panel-class="parse-compare-dialog-panel"
    @close="emit('close')"
  >
    <div class="compare-toolbar">
      <div class="compare-toolbar-left">
        <span class="compare-count">{{ colCount }} 个解析器</span>
        <span class="compare-hint">
          文本差异基准：<strong>{{ baselineLabel }}</strong>
        </span>
      </div>
      <div class="compare-toolbar-right">
        <UiCheckbox v-model="highlightDiff" label="突出差异" />
        <span v-if="highlightDiff && columnDiffs.length" class="diff-legend">
          <span class="legend-item legend-changed">修改</span>
          <span class="legend-item legend-added">新增行</span>
          <span class="legend-item legend-removed">缺失行</span>
        </span>
      </div>
    </div>

    <div class="compare-viewport">
      <div class="compare-cols" :style="{ '--compare-cols': String(colCount) }">
        <article v-for="(col, colIdx) in columns" :key="col.parser" class="compare-col">
          <header class="compare-col-head">
            <h3 class="compare-col-title">
              {{ col.parser }}
              <span v-if="colIdx === 0" class="ref-badge">基准</span>
            </h3>
            <div class="compare-col-stats">
              <span>{{ col.charCount.toLocaleString() }} 字</span>
              <span v-if="col.completeness != null">完整性 {{ pct(col.completeness) }}</span>
              <span>{{ col.tableCount }} 表 · {{ col.headingCount }} 标题</span>
              <span>{{ col.elapsedMs.toFixed(0) }} ms</span>
            </div>
            <p v-if="col.textTruncated" class="compare-trunc-warn">全文已截断至 20 万字符</p>
          </header>

          <pre v-if="col.error" class="compare-col-body compare-col-error">{{ col.error }}</pre>
          <div v-else-if="highlightDiff && columnDiffs[colIdx]?.length" class="compare-col-body diff-body">
            <div
              v-for="ln in columnDiffs[colIdx]"
              :key="ln.lineNo"
              class="diff-line"
              :class="`diff-line--${ln.kind}`"
            >
              <span class="diff-gutter">{{ ln.lineNo }}</span>
              <span class="diff-text">{{ ln.text || '\u00a0' }}</span>
            </div>
          </div>
          <pre v-else-if="col.text" class="compare-col-body">{{ col.text }}</pre>
          <pre v-else class="compare-col-body compare-col-empty">（无提取文本）</pre>
        </article>
      </div>
    </div>

    <p v-if="highlightDiff" class="compare-footer-note">
      以第一栏解析结果为基准按行对齐对比。
      <template v-if="diffStats.changed + diffStats.added + diffStats.removed > 0">
        共标记 {{ diffStats.changed }} 处修改、{{ diffStats.added }} 行新增、{{ diffStats.removed }} 行缺失。
      </template>
    </p>
  </BaseDialog>
</template>

<style scoped>
.compare-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  margin-bottom: 0.65rem;
  font-size: 0.8rem;
}

.compare-toolbar-left,
.compare-toolbar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}

.compare-count {
  font-weight: 600;
  color: var(--text-primary);
}

.compare-hint {
  color: var(--text-muted);
}

.compare-hint strong {
  color: var(--accent);
  font-weight: 600;
}

.diff-legend {
  display: inline-flex;
  gap: 0.35rem;
  font-size: 0.68rem;
}

.legend-item {
  padding: 0.12rem 0.4rem;
  border-radius: 3px;
  border: 1px solid transparent;
}

.legend-changed {
  background: color-mix(in srgb, #fbbf24 18%, transparent);
  border-color: color-mix(in srgb, #fbbf24 35%, transparent);
  color: #fcd34d;
}

.legend-added {
  background: color-mix(in srgb, #34d399 14%, transparent);
  border-color: color-mix(in srgb, #34d399 30%, transparent);
  color: #6ee7b7;
}

.legend-removed {
  background: color-mix(in srgb, #f87171 14%, transparent);
  border-color: color-mix(in srgb, #f87171 30%, transparent);
  color: #fca5a5;
}

.compare-viewport {
  overflow: auto;
  max-height: min(68vh, 640px);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--surface-inset);
}

.compare-cols {
  display: grid;
  grid-template-columns: repeat(var(--compare-cols, 2), minmax(240px, 1fr));
  min-width: min(100%, calc(var(--compare-cols, 2) * 280px));
}

.compare-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-right: 1px solid var(--border-subtle);
}

.compare-col:last-child {
  border-right: none;
}

.compare-col-head {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.65rem 0.75rem;
  background: var(--bg-panel, #232d3f);
  border-bottom: 1px solid var(--border-subtle);
}

.compare-col-title {
  margin: 0 0 0.35rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--accent);
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.ref-badge {
  font-size: 0.62rem;
  font-weight: 500;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  background: color-mix(in srgb, var(--accent) 20%, transparent);
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
}

.compare-col-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.65rem;
  font-size: 0.68rem;
  font-family: var(--mono, ui-monospace, monospace);
  color: var(--text-muted);
}

.compare-trunc-warn {
  margin: 0.35rem 0 0;
  font-size: 0.68rem;
  color: var(--danger, #f87171);
}

.compare-col-body {
  margin: 0;
  padding: 0.75rem;
  font-size: 0.72rem;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text-secondary);
  font-family: var(--mono, ui-monospace, monospace);
}

.diff-body {
  padding: 0.35rem 0;
  white-space: normal;
}

.diff-line {
  display: flex;
  align-items: flex-start;
  min-height: 1.55em;
  line-height: 1.55;
  font-size: 0.72rem;
  font-family: var(--mono, ui-monospace, monospace);
  border-left: 2px solid transparent;
}

.diff-line--changed {
  background: color-mix(in srgb, #fbbf24 14%, transparent);
  border-left-color: #fbbf24;
  color: var(--text-primary);
}

.diff-line--added {
  background: color-mix(in srgb, #34d399 12%, transparent);
  border-left-color: #34d399;
  color: #a7f3d0;
}

.diff-line--removed {
  background: color-mix(in srgb, #f87171 10%, transparent);
  border-left-color: #f87171;
  color: var(--text-muted);
}

.diff-line--removed .diff-text {
  opacity: 0.45;
  font-style: italic;
}

.diff-gutter {
  flex-shrink: 0;
  width: 2.5rem;
  padding: 0 0.35rem 0 0.5rem;
  text-align: right;
  color: var(--text-muted);
  opacity: 0.65;
  border-right: 1px solid var(--border-subtle);
  margin-right: 0.35rem;
}

.diff-text {
  flex: 1;
  padding: 0 0.5rem 0 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.compare-col-error {
  color: var(--danger);
}

.compare-col-empty {
  color: var(--text-muted);
  font-style: italic;
}

.compare-footer-note {
  margin: 0.65rem 0 0;
  font-size: 0.72rem;
  line-height: 1.5;
  color: var(--text-muted);
}
</style>

<style>
.parse-compare-dialog-panel.dialog-panel--modal {
  max-width: min(96vw, 1600px) !important;
  max-height: min(92vh, 900px) !important;
  width: 100%;
}

.parse-compare-dialog-panel .dialog-body--modal {
  padding: var(--space-4) var(--space-5) var(--space-5);
}
</style>
