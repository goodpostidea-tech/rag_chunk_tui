<script setup lang="ts">
import { computed, ref } from 'vue'
import { useExperiment } from '@/composables/useExperiment'
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue'
import BaseDialog from '@/components/ui/BaseDialog.vue'

const emit = defineEmits<{ openQa: [] }>()
const { state } = useExperiment()

const qaCount = computed(() => state.qaPairs.length)

const qaJson = computed({
  get: () => JSON.stringify(state.qaPairs, null, 2),
  set: (val: string) => {
    try {
      const parsed = JSON.parse(val)
      if (Array.isArray(parsed)) {
        state.qaPairs = parsed
        state.error = null
      }
    } catch {
      state.error = 'QA JSON 格式无效'
    }
  },
})

const showQaDialog = ref(false)
const dialogJson = ref('')

function openQaDialog() {
  dialogJson.value = JSON.stringify(state.qaPairs, null, 2)
  showQaDialog.value = true
}

function applyDialogJson() {
  qaJson.value = dialogJson.value
  showQaDialog.value = false
}

const qaPresets = [
  {
    label: '通用问答（3 条）',
    data: [
      { question: '什么是 RAG？', expected_answer: '检索增强生成，结合外部知识库与大语言模型的技术' },
      { question: '为什么需要分块？', expected_answer: '将文档切分为合适粒度的片段，平衡检索召回率和上下文完整性' },
      { question: '常见的分块策略有哪些？', expected_answer: '固定大小、递归字符、语义分块、文档结构分块等' },
    ],
  },
  {
    label: '学术评测（5 条）',
    data: [
      { question: '最大分块大小如何影响检索质量？', expected_answer: '过大的 chunk 引入噪声，过小的 chunk 丢失上下文' },
      { question: '语义分块与固定分块的区别？', expected_answer: '语义分块按语义边界切分，固定分块按字符数切分' },
      { question: 'chunk 重叠率对检索的影响？', expected_answer: '适当重叠可降低边界信息丢失风险，但增加 token 消耗' },
      { question: '递归分块的主要优点？', expected_answer: '递归尝试多种分隔符，自适应文本结构' },
      { question: '如何评估分块策略？', expected_answer: '通常使用 Recall@K、精确率、chunk 数量和检索速度等指标' },
    ],
  },
]

function applyPreset(preset: typeof qaPresets[number]) {
  state.qaPairs = preset.data as typeof state.qaPairs
}
</script>

<template>
  <div class="eval-config">
    <!-- ━━ 第一层：Top-K + LLM Judge 紧凑一行 ━━ -->
    <div class="eval-compact-row">
      <label class="eval-inline-label">
        <span class="eval-label-cap">Top-K</span>
        <input
          v-model.number="state.topK"
          type="number"
          min="1"
          max="50"
          class="eval-topk-input"
          aria-label="Top-K"
        />
      </label>

      <span class="eval-row-sep" aria-hidden="true" />

      <label class="eval-inline-label">
        <span class="eval-label-cap">LLM&nbsp;Judge</span>
        <ToggleSwitch v-model="state.llmJudge" size="xs" />
      </label>
    </div>

    <!-- ━━ 第二层：评测类型 ━━ -->
    <div class="eval-source-row">
      <span class="eval-label-cap">评测类型</span>
      <select v-model="state.qaSource" class="eval-source-select">
        <option value="custom">自定义 QA</option>
        <option value="builtin">内置测试集</option>
        <option value="active">自动（自定义优先）</option>
      </select>
    </div>

    <!-- Custom QA: presets + count + actions -->
    <template v-if="state.qaSource === 'custom'">
      <div v-if="state.corpusMode !== 'local'" class="eval-presets">
        <button
          v-for="(preset, i) in qaPresets"
          :key="i"
          type="button"
          class="eval-preset-btn"
          @click="applyPreset(preset)"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
          {{ preset.label }}
        </button>
      </div>

      <div class="eval-qa-footer">
        <span class="eval-qa-stat">
          <span v-if="qaCount">{{ qaCount }} 条</span>
          <span v-else class="eval-qa-empty">无测试对</span>
        </span>

        <span class="eval-action-sep" aria-hidden="true" />

        <button
          v-if="state.corpusMode !== 'local'"
          type="button"
          class="eval-action-btn"
          @click="emit('openQa')"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 12h6M9 8h6M9 16h4"/></svg>
          管理
        </button>
        <button
          type="button"
          class="eval-action-btn"
          @click="openQaDialog"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          编辑 JSON
        </button>
      </div>
    </template>

    <!-- Builtin / Active: info only -->
    <div v-else class="eval-builtin-info">
      <p class="eval-builtin-text">
        {{ state.qaSource === 'builtin' ? '使用服务端内置通用测试集评估检索召回率' : '优先使用自定义 QA，若无则回退到内置测试集' }}
      </p>
    </div>

    <!-- ━━ JSON 编辑弹窗 ━━ -->
    <BaseDialog
      :open="showQaDialog"
      title="编辑 QA 测试集"
      description="JSON 数组，每项需包含 question 与 expected_answer 字段。"
      position="center"
      size="lg"
      @close="showQaDialog = false"
    >
      <div class="eval-dialog-body">
        <textarea
          v-model="dialogJson"
          class="eval-dialog-textarea"
          placeholder='[{"question":"...","expected_answer":"..."}]'
          spellcheck="false"
        />
        <p class="eval-dialog-hint">支持 expected_in_chunk、query_type（factual / semantic / keyword）等可选字段</p>
        <div class="eval-dialog-actions">
          <button type="button" class="btn-ghost" @click="showQaDialog = false">取消</button>
          <button type="button" class="btn-primary" @click="applyDialogJson">应用</button>
        </div>
      </div>
    </BaseDialog>
  </div>
</template>

<style scoped>
.eval-config {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* ═══ CAP LABEL ═══ */
.eval-label-cap {
  font-size: 0.5625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
  flex-shrink: 0;
}

/* ═══ FIRST ROW: Top-K + Judge ═══ */
.eval-compact-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.eval-inline-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.eval-topk-input {
  width: 38px;
  min-height: 28px;
  text-align: center;
  font-family: var(--mono);
  font-size: 0.8125rem;
  font-weight: 700;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--bg-input);
  color: var(--text);
  padding: 0 0.15rem;
  transition: border-color 0.15s;
}

.eval-topk-input:hover {
  border-color: var(--border-strong);
}

.eval-topk-input:focus {
  border-color: var(--accent);
  outline: none;
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.eval-row-sep {
  width: 1px;
  height: 18px;
  background: var(--border);
  flex-shrink: 0;
}

/* ═══ SECOND ROW: source selector ═══ */
.eval-source-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.eval-source-select {
  font-size: 0.6875rem;
  font-weight: 500;
  min-height: 28px;
  padding: 0 1.6rem 0 0.45rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--bg-input);
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.15s;
}

.eval-source-select:hover {
  border-color: var(--border-strong);
}

.eval-source-select:focus {
  border-color: var(--accent);
  outline: none;
  box-shadow: 0 0 0 2px var(--accent-soft);
}

/* ═══ PRESETS ═══ */
.eval-presets {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
}

.eval-preset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.625rem;
  padding: 0.2rem 0.5rem;
  min-height: 26px;
  border-radius: var(--radius-xs);
  background: var(--bg-input);
  color: var(--text-secondary);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: all 0.15s;
}

.eval-preset-btn svg {
  flex-shrink: 0;
  opacity: 0.5;
  transition: opacity 0.15s;
}

.eval-preset-btn:hover {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent-soft);
}

.eval-preset-btn:hover svg {
  opacity: 1;
}

.eval-preset-btn:active {
  transform: scale(0.97);
}

/* ═══ FOOTER ═══ */
.eval-qa-footer {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.eval-qa-stat {
  display: inline-flex;
  align-items: center;
  font-size: 0.625rem;
  font-family: var(--mono);
  color: var(--text-secondary);
  font-weight: 600;
  padding: 0.1rem 0.35rem;
  background: var(--chip-bg);
  border: 1px solid var(--chip-border);
  border-radius: var(--radius-xs);
  user-select: none;
}

.eval-qa-empty {
  color: var(--text-dim);
  font-weight: 400;
}

.eval-action-sep {
  width: 1px;
  height: 14px;
  background: var(--border);
  flex-shrink: 0;
}

.eval-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.625rem;
  padding: 0.15rem 0.45rem;
  min-height: 24px;
  border-radius: var(--radius-xs);
  background: var(--bg-inset);
  color: var(--text-secondary);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
  transition: all 0.12s;
}

.eval-action-btn svg {
  flex-shrink: 0;
  opacity: 0.55;
  transition: opacity 0.12s;
}

.eval-action-btn:hover {
  background: var(--bg-hover);
  color: var(--text);
  border-color: var(--border);
}

.eval-action-btn:hover svg {
  opacity: 0.85;
}

.eval-action-btn:active {
  background: var(--bg-panel);
  transform: scale(0.97);
}

.eval-builtin-info {
  padding: 0.2rem 0;
}

.eval-builtin-text {
  margin: 0;
  font-size: 0.625rem;
  color: var(--text-dim);
  line-height: 1.4;
}

/* ═══ JSON DIALOG (BaseDialog body) ═══ */
.eval-dialog-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.eval-dialog-textarea {
  width: 100%;
  min-height: 280px;
  max-height: 50vh;
  font-size: 0.8125rem;
  font-family: var(--mono);
  line-height: 1.6;
  resize: vertical;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  color: var(--text);
  padding: var(--space-4);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.eval-dialog-textarea:focus {
  border-color: var(--border-focus);
  outline: none;
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.eval-dialog-hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-dim);
  line-height: 1.45;
}

.eval-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-subtle);
}
</style>
