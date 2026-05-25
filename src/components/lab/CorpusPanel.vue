<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api, type Paper } from '@/api/client'
import { useExperiment, isLocalHost } from '@/composables/useExperiment'

const emit = defineEmits<{ manage: [] }>()
const { state } = useExperiment()

const papers = ref<Paper[]>([])
const loadingPapers = ref(false)
const previewFiles = ref<Array<{ path: string; name: string; ext: string; size: number }>>([])
const previewing = ref(false)
const localAvailable = isLocalHost()

const LOCAL_FILE_EXTENSIONS = ['.pdf', '.md', '.docx', '.xlsx', '.xls', '.csv']

const sampleText = `RAG（检索增强生成）通过将外部知识库与大语言模型结合，显著提升了生成内容的准确性和时效性。在 RAG 系统中，文档分块策略直接影响检索质量：过大的 chunk 会引入噪声，过小的 chunk 则丢失上下文。

常见的分块策略包括：固定大小分块（Fixed-size）、递归字符分块（Recursive）、语义分块（Semantic）、文档结构分块（Document-based）等。每种策略在不同类型的文档上表现各异——学术论文适合按章节分块，而对话记录则更适合按语义边界切分。

本工具旨在帮助开发者在同一语料上横向对比不同分块策略的效果，通过 Recall@K、chunk 数量、token 分布等量化指标驱动选型决策。`

function useSample() {
  state.corpusText = sampleText
}

async function loadPapers() {
  if (state.corpusMode !== 'papers') return
  loadingPapers.value = true
  try {
    papers.value = (await api.papers(false)).papers.filter((p) => p.cached)
  } catch { /* ignore */ }
  loadingPapers.value = false
}

function togglePaper(id: string) {
  const i = state.selectedPaperIds.indexOf(id)
  if (i >= 0) state.selectedPaperIds.splice(i, 1)
  else state.selectedPaperIds.push(id)
}

function toggleFileType(ext: string) {
  const i = state.localFileTypes.indexOf(ext)
  if (i >= 0) state.localFileTypes.splice(i, 1)
  else state.localFileTypes.push(ext)
}

const fileInput = ref<HTMLInputElement | null>(null)

function onFilePicked() {
  const input = fileInput.value
  if (!input?.files?.length) return
  state.localFiles = Array.from(input.files)
  // Try to infer directory from first file's webkitRelativePath
  if (!state.localDir && input.files[0].webkitRelativePath) {
    const parts = input.files[0].webkitRelativePath.split('/')
    if (parts.length > 1) state.localDir = parts.slice(0, -1).join('/')
  }
}

function triggerFilePick() {
  fileInput.value?.click()
}

function clearLocalFiles() {
  state.localFiles = []
  if (fileInput.value) fileInput.value.value = ''
}

async function previewLocalFiles() {
  if (!state.localDir.trim()) return
  previewing.value = true
  try {
    const data = await api.localFiles({
      path: state.localDir,
      recursive: state.localRecursive,
      file_types: state.localFileTypes.length ? state.localFileTypes : undefined,
    })
    previewFiles.value = data.files ?? []
  } catch {
    previewFiles.value = []
  } finally {
    previewing.value = false
  }
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const hasLocalDirFiles = computed(() => previewFiles.value.length > 0)

onMounted(() => {
  if (state.corpusMode === 'papers') loadPapers()
})

// Clear preview when local params change
watch([() => state.localDir, () => state.localFileTypes], () => {
  previewFiles.value = []
})
</script>

<template>
  <div class="corpus-panel">
    <!-- Mode tabs -->
    <div class="mode-tabs">
      <button
        type="button"
        :class="['mode-tab', { active: state.corpusMode === 'paste' }]"
        @click="state.corpusMode = 'paste'"
      >
        粘贴文本
      </button>
      <button
        type="button"
        :class="['mode-tab', { active: state.corpusMode === 'papers' }]"
        @click="state.corpusMode = 'papers'; loadPapers()"
      >
        论文语料
      </button>
      <button
        type="button"
        :class="['mode-tab', { active: state.corpusMode === 'local' }]"
        :disabled="!localAvailable"
        :title="localAvailable ? '从本地目录加载文件' : '仅本地运行可用'"
        @click="state.corpusMode = 'local'"
      >
        本地目录
        <span v-if="!localAvailable" class="mode-tab-badge">仅本地</span>
      </button>
    </div>

    <!-- Paste mode -->
    <div v-if="state.corpusMode === 'paste'" class="paste-area">
      <div class="paste-input-wrap">
        <textarea
          v-model="state.corpusText"
          placeholder="粘贴或输入评测语料…"
          class="paste-input"
        />
        <div class="paste-status">
          <span class="paste-charcount">
            {{ state.corpusText.length.toLocaleString() }} 字符
          </span>
          <span v-if="state.corpusText.length > 0" class="paste-ready">
            <span class="paste-ready-dot" />
            {{ state.corpusText.length >= 100 ? '语料已就绪' : '建议至少 100 字符' }}
          </span>
        </div>
      </div>
      <div class="paste-actions">
        <button type="button" class="btn-ghost paste-action-btn" @click="useSample">
          使用示例
        </button>
        <button type="button" class="btn-ghost paste-action-btn" @click="emit('manage')">
          管理语料库
        </button>
      </div>
    </div>

    <!-- Papers mode -->
    <div v-else-if="state.corpusMode === 'papers'" class="papers-area">
      <div v-if="loadingPapers" class="papers-skeleton">
        <div class="skeleton" style="height: 36px" />
        <div class="skeleton" style="height: 36px" />
      </div>
      <div v-else-if="!papers.length" class="papers-empty">
        暂无已缓存论文
        <button type="button" class="btn-ghost papers-link" @click="emit('manage')">
          去抓取 →
        </button>
      </div>
      <div v-else class="papers-list">
        <button
          v-for="p in papers"
          :key="p.id"
          type="button"
          :class="['paper-option', { selected: state.selectedPaperIds.includes(p.id) }]"
          @click="togglePaper(p.id)"
        >
          <span class="paper-option-title">{{ p.title }}</span>
          <span class="paper-option-meta">{{ p.category }}</span>
        </button>
      </div>
      <div class="papers-footer">
        <span class="papers-selected">
          已选 {{ state.selectedPaperIds.length }} 篇
        </span>
        <button type="button" class="btn-ghost papers-link" @click="emit('manage')">
          管理语料库 →
        </button>
      </div>
    </div>

    <!-- Local dir mode -->
    <div v-else class="local-area">
      <!-- Path input + file picker -->
      <div class="local-field">
        <label class="local-label">目录路径</label>
        <div class="local-path-row">
          <input
            v-model="state.localDir"
            type="text"
            class="local-path-input"
            placeholder="例如：D:\docs\my-corpus"
          />
          <button
            type="button"
            class="btn-ghost btn-sm"
            :disabled="!state.localDir.trim() || previewing"
            @click="previewLocalFiles"
          >
            {{ previewing ? '扫描中…' : '预览文件' }}
          </button>
        </div>
      </div>

      <!-- File picker -->
      <div class="local-field">
        <div class="local-picker-row">
          <input
            ref="fileInput"
            type="file"
            multiple
            class="local-file-input-hidden"
            accept=".pdf,.md,.docx,.xlsx,.xls,.csv,.txt"
            @change="onFilePicked"
          />
          <button type="button" class="btn-ghost btn-sm" @click="triggerFilePick">
            {{ state.localFiles.length ? '重新选择' : '选择文件' }}
          </button>
          <button v-if="state.localFiles.length" type="button" class="btn-ghost btn-sm" @click="clearLocalFiles">
            清空
          </button>
          <span v-if="state.localFiles.length" class="local-file-picked-count">
            已选 {{ state.localFiles.length }} 个文件
          </span>
        </div>
        <div v-if="state.localFiles.length" class="local-file-picked-list">
          <span v-for="f in state.localFiles" :key="f.name" class="local-file-picked-chip">
            {{ f.name }}
          </span>
        </div>
      </div>

      <!-- Divider hint: either path or files, not both -->
      <p v-if="state.localDir && state.localFiles.length" class="local-hint">
        ⚠ 已同时提供目录路径和本地文件，将优先使用选择的文件
      </p>

      <!-- File type filters (only when using directory path, no files selected) -->
      <div v-if="!state.localFiles.length" class="local-file-types">
        <span class="local-label">文件类型</span>
        <div class="local-type-chips">
          <button
            v-for="ext in LOCAL_FILE_EXTENSIONS"
            :key="ext"
            type="button"
            :class="['local-type-chip', { active: state.localFileTypes.includes(ext) }]"
            @click="toggleFileType(ext)"
          >
            {{ ext }}
          </button>
        </div>
      </div>

      <!-- Preview -->
      <div v-if="previewing" class="local-preview">
        <div class="skeleton" style="height: 28px; margin-bottom: 4px" />
        <div class="skeleton" style="height: 28px" />
      </div>
      <div v-else-if="hasLocalDirFiles" class="local-preview">
        <div class="local-preview-header">
          <span class="local-preview-count">共 {{ previewFiles.length }} 个文件</span>
        </div>
        <ul class="local-file-list">
          <li v-for="f in previewFiles" :key="f.path" class="local-file-item">
            <span class="local-file-icon">{{ f.ext === '.pdf' ? '📄' : f.ext === '.md' ? '📝' : f.ext === '.docx' ? '📃' : '📊' }}</span>
            <span class="local-file-name">{{ f.name }}</span>
            <span class="local-file-size">{{ fmtSize(f.size) }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.corpus-panel {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

/* ── Mode tabs ── */
.mode-tabs {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: var(--radius-xs);
  background: var(--bg-input);
}

.mode-tab {
  flex: 1;
  font-size: 0.6875rem;
  font-weight: 500;
  min-height: 30px;
  padding: 0.3rem 0.5rem;
  border-radius: calc(var(--radius-xs) - 1px);
  background: transparent;
  color: var(--text-dim);
  transition: all 0.15s ease;
  position: relative;
}

.mode-tab:hover:not(:disabled) {
  color: var(--text);
}

.mode-tab.active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.mode-tab:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.mode-tab-badge {
  font-size: 0.5rem;
  background: var(--bg-panel-elevated);
  color: var(--text-dim);
  padding: 0 3px;
  border-radius: 3px;
  margin-left: 2px;
}

/* ── Paste ── */
.paste-area {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.paste-input-wrap {
  position: relative;
}

.paste-input {
  width: 100%;
  min-height: 100px;
  font-size: 0.75rem;
  line-height: 1.5;
  resize: vertical;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  color: var(--text);
  padding: 0.6rem;
}

.paste-input:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.paste-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.2rem 0.1rem 0;
}

.paste-charcount {
  font-size: 0.6875rem;
  font-family: var(--mono);
  color: var(--text);
  font-weight: 500;
}

.paste-ready {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.625rem;
  color: var(--text-dim);
}

.paste-ready-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--success);
  opacity: 0.7;
}

.paste-actions {
  display: flex;
  gap: 0.25rem;
}

.paste-action-btn {
  font-size: 0.6875rem;
  min-height: 28px;
  padding: 0.1rem 0.5rem;
  border-radius: 4px;
}

/* ── Papers ── */
.papers-area {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.papers-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.papers-empty {
  font-size: 0.75rem;
  color: var(--text-dim);
  text-align: center;
  padding: 1rem 0;
}

.papers-link {
  font-size: 0.6875rem;
  padding: 0;
  min-height: auto;
  color: var(--accent);
  display: inline;
}

.papers-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-height: 180px;
  overflow-y: auto;
}

.paper-option {
  text-align: left;
  width: 100%;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  min-height: auto;
  transition: all 0.15s ease;
}

.paper-option:hover {
  border-color: var(--border);
  background: var(--bg-hover);
}

.paper-option.selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.paper-option-title {
  display: block;
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--text);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.paper-option-meta {
  font-size: 0.5625rem;
  color: var(--text-dim);
  margin-top: 0.1rem;
}

.papers-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.papers-selected {
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-dim);
}

/* ── Local dir ── */
.local-area {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.local-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.local-label {
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-dim);
}

.local-path-row {
  display: flex;
  gap: 0.4rem;
}

.local-path-input {
  flex: 1;
  font-size: 0.75rem;
  font-family: var(--mono);
}

.local-options {
  display: none; /* recursive removed */
}

/* ── File picker ── */

.local-picker-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.local-file-input-hidden {
  display: none;
}

.local-file-picked-count {
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--accent);
}

.local-file-picked-list {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 0.3rem;
  max-height: 72px;
  overflow-y: auto;
}

.local-file-picked-chip {
  font-size: 0.5625rem;
  font-family: var(--mono);
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid rgba(45, 212, 191, 0.15);
}

.local-hint {
  font-size: 0.625rem;
  color: #fbbf24;
  margin: 0;
  padding: 0.3rem 0.5rem;
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.2);
  border-radius: var(--radius-xs);
}

.local-file-types {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.local-type-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.local-type-chip {
  font-size: 0.625rem;
  font-family: var(--mono);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-input);
  color: var(--text-dim);
  cursor: pointer;
  transition: all 0.12s ease;
}

.local-type-chip:hover {
  border-color: var(--border);
  color: var(--text);
}

.local-type-chip.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

/* ── File preview ── */
.local-preview {
  max-height: 150px;
  overflow-y: auto;
}

.local-preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.3rem;
}

.local-preview-count {
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-dim);
}

.local-file-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.local-file-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.4rem;
  border-radius: 4px;
  background: var(--bg-input);
  font-size: 0.6875rem;
}

.local-file-icon {
  font-size: 0.75rem;
}

.local-file-name {
  flex: 1;
  color: var(--text);
  font-family: var(--mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.local-file-size {
  font-size: 0.5625rem;
  color: var(--text-dim);
  font-family: var(--mono);
}

/* ── Shared ── */
.btn-sm {
  min-height: 34px;
  font-size: 0.75rem;
  padding: 0.3rem 0.75rem;
}
</style>
