<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useExperiment } from '@/composables/useExperiment'
import { useQaDataset } from '@/composables/useQaDataset'
import type { EvalQAPair } from '@/api/client'

const { state } = useExperiment()
const {
  qaState,
  refreshSummary,
  loadActive,
  loadBuiltin,
  loadCustom,
  saveCustom,
  resetCustom,
  generateFromCorpus,
} = useQaDataset()

/* ── Card editor state ── */

const showJsonEditor = ref(false)

function addEmpty() {
  state.qaPairs = [...state.qaPairs, { question: '', expected_answer: '', expected_in_chunk: '' }]
}

function removeAt(idx: number) {
  const next = [...state.qaPairs]
  next.splice(idx, 1)
  state.qaPairs = next
}

function updateField(idx: number, field: keyof EvalQAPair, val: string) {
  const next = [...state.qaPairs]
  next[idx] = { ...next[idx], [field]: val }
  state.qaPairs = next
}

/* ── JSON bridge (for the advanced mode) ── */

const qaJson = computed({
  get: () => JSON.stringify(state.qaPairs, null, 2),
  set: (raw: string) => {
    try {
      state.qaPairs = JSON.parse(raw)
      qaState.error = null
    } catch {
      qaState.error = 'QA JSON 格式无效，请修正括号或逗号'
    }
  },
})

/* ── AI generate helpers ── */

const canGenerate = computed(() => {
  if (state.corpusMode === 'local') return false
  if (state.corpusMode === 'paste') return state.corpusText.trim().length > 0
  return state.selectedPaperIds.length > 0
})

const tokenEstimate = computed(() => {
  const perPair = 400
  return qaState.generateCount * perPair
})

/* ── Reset confirmation ── */

const showResetConfirm = ref(false)

function doReset() {
  showResetConfirm.value = false
  resetCustom()
}

onMounted(async () => {
  await refreshSummary()
})
</script>

<template>
  <div class="qa-manage">
    <!-- ════════════════════════════════════════
         SECTION 1 — AI 生成（主操作区）
         ════════════════════════════════════════ -->
    <section class="qa-block qa-block--primary">
      <div class="qa-block-head">
        <h3>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z" />
            <path d="M12 14v8M8 22h8" />
          </svg>
          AI 生成测试集
        </h3>
        <span v-if="qaState.summary" class="qa-block-badge qa-block-badge--loaded">
          {{ qaState.summary.active_source }} · {{ qaState.summary.active_count }} 条
        </span>
        <span v-else class="qa-block-badge">基于步骤 1 语料</span>
      </div>

      <p class="qa-block-desc">
        调用 LLM 根据实验台语料自动生成 QA 对，预估约 <strong>{{ tokenEstimate.toLocaleString() }}</strong> tokens
      </p>

      <div class="qa-gen-controls">
        <label class="tool-field">
          <span>生成条数</span>
          <input v-model.number="qaState.generateCount" type="number" min="1" max="20" class="qa-num" />
        </label>

        <label class="tool-check">
          <input v-model="qaState.saveAfterGenerate" type="checkbox" />
          <span>生成后保存为自定义集</span>
        </label>

        <button
          type="button"
          class="btn-primary btn-sm"
          :disabled="qaState.generating || !canGenerate"
          @click="generateFromCorpus"
        >
          <span v-if="qaState.generating" class="spinner sm" />
          {{ qaState.generating ? '生成中…' : '从语料生成' }}
        </button>

        <span v-if="!canGenerate" class="tool-hint">请先在「策略对比」页配置语料</span>
      </div>

      <!-- generation result message -->
      <Transition name="fade-slide">
        <p v-if="qaState.message && qaState.generating === false" class="qa-gen-msg">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          {{ qaState.message }}
        </p>
      </Transition>
    </section>

    <!-- ════════════════════════════════════════
         SECTION 2 — 编辑 QA（卡片编辑器）
         ════════════════════════════════════════ -->
    <section class="qa-block qa-block--editor">
      <div class="qa-block-head">
        <h3>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
          </svg>
          编辑 QA
        </h3>
        <div class="qa-editor-head-right">
          <span class="qa-block-meta">{{ state.qaPairs.length }} 条</span>
          <button type="button" class="btn-ghost btn-xs" @click="showJsonEditor = !showJsonEditor">
            {{ showJsonEditor ? '卡片编辑' : '高级（JSON）' }}
          </button>
        </div>
      </div>

      <!-- Card mode -->
      <template v-if="!showJsonEditor">
        <div v-if="!state.qaPairs.length" class="qa-empty">
          <p>暂无 QA 条目，可通过「AI 生成」或「加载」添加，也可手动创建。</p>
          <button type="button" class="btn-secondary btn-sm" @click="addEmpty">+ 添加一条</button>
        </div>

        <div v-else class="qa-cards">
          <div v-for="(pair, idx) in state.qaPairs" :key="idx" class="qa-card">
            <div class="qa-card-index">{{ idx + 1 }}</div>
            <div class="qa-card-fields">
              <label class="qa-card-field">
                <span class="qa-card-label">Question</span>
                <textarea
                  :value="pair.question"
                  rows="2"
                  class="qa-card-input"
                  placeholder="问题…"
                  @input="updateField(idx, 'question', ($event.target as HTMLTextAreaElement).value)"
                />
              </label>
              <label class="qa-card-field">
                <span class="qa-card-label">Expected Answer</span>
                <textarea
                  :value="pair.expected_answer"
                  rows="2"
                  class="qa-card-input"
                  placeholder="期望答案…"
                  @input="updateField(idx, 'expected_answer', ($event.target as HTMLTextAreaElement).value)"
                />
              </label>
              <label class="qa-card-field qa-card-field--opt">
                <span class="qa-card-label">
                  Expected in Chunk
                  <span class="qa-card-label-opt">(可选)</span>
                </span>
                <input
                  :value="pair.expected_in_chunk ?? ''"
                  type="text"
                  class="qa-card-input qa-card-input--text"
                  placeholder="分块内期望文本…"
                  @input="updateField(idx, 'expected_in_chunk', ($event.target as HTMLInputElement).value)"
                />
              </label>
            </div>
            <button type="button" class="qa-card-del" title="删除此条" @click="removeAt(idx)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <button v-if="state.qaPairs.length" type="button" class="qa-add-btn" @click="addEmpty">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          添加一条
        </button>
      </template>

      <!-- JSON mode (advanced) -->
      <template v-else>
        <textarea
          :value="qaJson"
          class="qa-editor"
          rows="16"
          placeholder='[{"question":"...","expected_answer":"...","expected_in_chunk":"..."}]'
          aria-label="QA JSON 编辑器"
          @input="qaJson = ($event.target as HTMLTextAreaElement).value"
        />
        <p class="qa-editor-hint">
          评测接口未传 qa_pairs 时使用生效集。格式：
          <code>question</code> + <code>expected_answer</code> + <code>expected_in_chunk</code>（可选）
        </p>
      </template>
    </section>

    <!-- ════════════════════════════════════════
         ERROR BANNER
         ════════════════════════════════════════ -->
    <Transition name="fade-slide">
      <p v-if="qaState.error" class="alert alert-error">{{ qaState.error }}</p>
    </Transition>

    <!-- ════════════════════════════════════════
         SECTION 3 — 加载与保存（次级操作）
         ════════════════════════════════════════ -->
    <section class="qa-block qa-block--compact">
      <div class="qa-block-head">
        <h3>加载与保存</h3>
      </div>
      <div class="qa-load-row">
        <div class="qa-load-group">
          <span class="qa-load-group-label">加载</span>
          <button type="button" class="btn-secondary btn-sm" :disabled="qaState.loading" @click="loadActive">生效集</button>
          <button type="button" class="btn-secondary btn-sm" :disabled="qaState.loading" @click="loadBuiltin">内置示例</button>
          <button type="button" class="btn-secondary btn-sm" :disabled="qaState.loading" @click="loadCustom">自定义集</button>
        </div>

        <span class="tool-sep" />

        <div class="qa-load-group">
          <span class="qa-load-group-label">写入</span>
          <button
            type="button"
            class="btn-primary btn-sm"
            :disabled="qaState.saving || !state.qaPairs.length"
            @click="saveCustom()"
          >
            {{ qaState.saving ? '保存中…' : '保存为自定义' }}
          </button>

          <div v-if="!showResetConfirm" class="qa-reset-wrap">
            <button type="button" class="btn-ghost btn-sm btn-danger-text" :disabled="qaState.loading" @click="showResetConfirm = true">
              重置
            </button>
          </div>
          <div v-else class="qa-reset-confirm">
            <span class="qa-reset-confirm-text">确认清空？</span>
            <button type="button" class="btn-secondary btn-sm" @click="showResetConfirm = false">取消</button>
            <button type="button" class="btn-danger btn-sm" :disabled="qaState.loading" @click="doReset">确认重置</button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* ══════════════════════════════════════════
   QA MANAGE — 测试集管理
   ══════════════════════════════════════════ */

.qa-manage {
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

/* ── Block (section) ── */

.qa-block {
  padding: var(--space-4);
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.qa-block--primary {
  border-color: var(--accent-subtle);
  background: linear-gradient(135deg, rgba(45,212,191,0.04), var(--bg-input));
}

.qa-block--editor {
  flex: 1;
  background: var(--bg-panel);
}

.qa-block--compact {
  padding: var(--space-3) var(--space-4);
  opacity: 0.82;
}

.qa-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  flex-wrap: wrap;
}

.qa-block--compact .qa-block-head {
  margin-bottom: var(--space-2);
}

.qa-block-head h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.qa-block-head h3 svg {
  color: var(--text-dim);
  flex-shrink: 0;
}

/* ── Badges ── */

.qa-block-badge {
  font-size: 0.5625rem;
  color: var(--text-dim);
  background: var(--bg-panel);
  padding: 0.1rem 0.45rem;
  border-radius: var(--radius-full);
}

.qa-block-badge--loaded {
  color: var(--accent);
  background: var(--accent-soft);
  font-family: var(--mono);
}

.qa-block-meta {
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-dim);
}

/* ── Description ── */

.qa-block-desc {
  font-size: 0.75rem;
  color: var(--text-dim);
  margin: 0 0 var(--space-3);
  line-height: 1.5;
}

.qa-block-desc strong {
  color: var(--accent);
  font-family: var(--mono);
}

/* ── AI generate controls ── */

.qa-gen-controls {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.tool-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.5625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
}

.qa-num {
  width: 64px;
  min-height: 34px;
  font-size: 0.8125rem;
  text-align: center;
  font-family: var(--mono);
}

.tool-check {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  cursor: pointer;
  user-select: none;
}

.tool-check input[type="checkbox"] {
  appearance: none;
  width: 15px;
  height: 15px;
  min-height: auto;
  border: 1.5px solid #2dd4bf;
  border-radius: 3px;
  background: var(--bg-inset);
  cursor: pointer;
  position: relative;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.tool-check input[type="checkbox"]:checked {
  background: var(--accent);
  border-color: var(--accent);
}

.tool-check input[type="checkbox"]:checked::after {
  content: '';
  position: absolute;
  left: 3.5px;
  top: 1px;
  width: 5px;
  height: 9px;
  border: solid #0f172a;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.tool-sep {
  width: 1px;
  height: 24px;
  background: var(--border-subtle);
  align-self: center;
}

.tool-hint {
  font-size: 0.6875rem;
  color: var(--warn);
  font-style: italic;
}

/* ── Generation result message (subtle) ── */

.qa-gen-msg {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: var(--space-3) 0 0;
  font-size: 0.6875rem;
  color: var(--accent);
  line-height: 1.4;
}

.qa-gen-msg svg {
  flex-shrink: 0;
  opacity: 0.8;
}

/* ── Card editor ── */

.qa-editor-head-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.qa-empty {
  text-align: center;
  padding: var(--space-4) 0;
  color: var(--text-dim);
  font-size: 0.75rem;
}

.qa-empty p {
  margin: 0 0 var(--space-3);
}

.qa-cards {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-height: 520px;
  overflow-y: auto;
}

.qa-card {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xs);
  transition: border-color 0.15s;
}

.qa-card:hover {
  border-color: var(--border);
}

.qa-card-index {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-full);
  background: var(--bg-panel);
  font-size: 0.625rem;
  font-family: var(--mono);
  font-weight: 600;
  color: var(--text-dim);
}

.qa-card-fields {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
}

.qa-card-field {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.qa-card-field--opt {
  opacity: 0.75;
}

.qa-card-label {
  font-size: 0.5625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
}

.qa-card-label-opt {
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  color: var(--text-dim);
  opacity: 0.7;
}

.qa-card-input {
  width: 100%;
  font-size: 0.75rem;
  padding: 0.35rem 0.5rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  background: var(--bg-panel);
  color: var(--text);
  font-family: var(--mono);
  resize: vertical;
  min-height: 36px;
  transition: border-color 0.15s;
}

.qa-card-input:focus {
  border-color: var(--accent);
  outline: none;
}

.qa-card-input--text {
  min-height: auto;
  resize: none;
}

.qa-card-del {
  flex-shrink: 0;
  align-self: flex-start;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
  transition: all 0.15s;
  margin-top: 18px;
}

.qa-card-del:hover {
  background: rgba(248,113,113,0.12);
  color: #f87171;
}

.qa-add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  width: 100%;
  margin-top: var(--space-3);
  padding: 0.5rem;
  border: 1px dashed var(--border);
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text-dim);
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.15s;
}

.qa-add-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

/* ── JSON editor (advanced) ── */

.qa-editor {
  width: 100%;
  min-height: 300px;
  font-size: 0.75rem;
  font-family: var(--mono);
  line-height: 1.55;
  resize: vertical;
  border-radius: var(--radius-xs);
  background: var(--bg-inset);
}

.qa-editor-hint {
  margin-top: var(--space-2);
  font-size: 0.625rem;
  color: var(--text-dim);
  line-height: 1.5;
}

.qa-editor-hint code {
  font-family: var(--mono);
  font-size: 0.5625rem;
  color: var(--accent);
  background: var(--bg-panel);
  padding: 0.05rem 0.3rem;
  border-radius: 3px;
}

/* ── Load / Save row (compact) ── */

.qa-load-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.qa-load-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.qa-load-group-label {
  font-size: 0.5625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
  margin-right: 0.1rem;
}

/* ── Reset confirmation ── */

.qa-reset-wrap {
  display: inline-flex;
}

.qa-reset-confirm {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.qa-reset-confirm-text {
  font-size: 0.75rem;
  color: var(--text-dim);
  white-space: nowrap;
}

/* ── Utilities ── */

.btn-sm {
  min-height: 32px;
  font-size: 0.75rem;
  padding: 0.25rem 0.65rem;
}

.btn-xs {
  min-height: 26px;
  font-size: 0.6875rem;
  padding: 0.15rem 0.5rem;
}

.btn-danger {
  background: rgba(248,113,113,0.15);
  color: #f87171;
  border: 1px solid rgba(248,113,113,0.3);
  font-size: 0.75rem;
  padding: 0.25rem 0.65rem;
  border-radius: var(--radius-xs);
  cursor: pointer;
  min-height: 32px;
}

.btn-danger:hover {
  background: rgba(248,113,113,0.25);
}

.btn-danger-text {
  color: #f87171;
}

.btn-danger-text:hover {
  background: rgba(248,113,113,0.08) !important;
}

.spinner.sm {
  width: 12px; height: 12px;
  border-width: 1.5px;
  display: inline-block;
  vertical-align: middle;
  margin-right: 0.35rem;
}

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
