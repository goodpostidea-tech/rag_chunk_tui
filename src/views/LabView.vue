<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useExperiment } from '@/composables/useExperiment'
import { api } from '@/api/client'
import StatCard from '@/components/ui/StatCard.vue'
import CorpusPanel from '@/components/lab/CorpusPanel.vue'
import StrategyPicker from '@/components/lab/StrategyPicker.vue'
import EvalConfigPanel from '@/components/lab/EvalConfigPanel.vue'
import ResultsMatrix from '@/components/lab/ResultsMatrix.vue'
import ChunkDetailDrawer from '@/components/lab/ChunkDetailDrawer.vue'
import RecallBarChart from '@/components/charts/RecallBarChart.vue'
import MetricsRadarChart from '@/components/charts/MetricsRadarChart.vue'
import RagChatPanel from '@/components/lab/RagChatPanel.vue'
import QaManagePanel from '@/components/lab/QaManagePanel.vue'
import EvalHistoryPanel from '@/components/lab/EvalHistoryPanel.vue'
import IndexManagePanel from '@/components/lab/IndexManagePanel.vue'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import RunStatusBanner from '@/components/lab/RunStatusBanner.vue'
import type { LabSubId } from '@/config/navigation'

const props = defineProps<{ sub: string }>()
const emit = defineEmits<{ navigate: [route: string] }>()

const labTab = computed(() => {
  const allowed: LabSubId[] = ['compare', 'chat', 'qa', 'history', 'indexes']
  return (allowed.includes(props.sub as LabSubId) ? props.sub : 'compare') as LabSubId
})

function goLab(tab: LabSubId) {
  emit('navigate', `lab:${tab}`)
}

const chatIndexId = ref<string | null>(null)

function useIndexForChat(row: { indexId: string | null; strategy: string }) {
  if (!row.indexId) return
  chatIndexId.value = row.indexId
  goLab('chat')
}

function onChatWithIndex(indexId: string, _strategy: string) {
  chatIndexId.value = indexId
  goLab('chat')
}

const {
  state,
  init,
  runCompare,
  runEvalAll,
  openChunkDetail,
  closeChunkDetail,
  corpusSummary,
  hasResults,
  bestRecall,
  isRunActive,
  runStatus,
} = useExperiment()

const chartTab = ref<'recall' | 'radar'>('recall')

// ── Step expansion ──
const expandedStep = ref<1 | 2 | 3 | null>(null)

function toggleStep(step: 1 | 2 | 3) {
  expandedStep.value = expandedStep.value === step ? null : step
}

// ── Run name dialog ──
const showNameDialog = ref(false)
const runNameInput = ref('')
const pendingAction = ref<'eval' | 'full' | null>(null)
const loadingAction = ref<'compare' | 'eval' | 'full' | null>(null)
const preflightResult = ref<Awaited<ReturnType<typeof api.evalPreflight>> | null>(null)
const preflightLoading = ref(false)

async function runCompareAction() {
  loadingAction.value = 'compare'
  await runCompare()
  loadingAction.value = null
  if (!state.error) loadLastRuns()
}

async function promptEval() {
  expandedStep.value = null
  runNameInput.value = ''
  pendingAction.value = 'eval'
  preflightLoading.value = true
  preflightResult.value = null
  try { preflightResult.value = await api.evalPreflight(state.llmJudge) } catch { /* fall through */ }
  preflightLoading.value = false
  showNameDialog.value = true
}

async function promptFull() {
  expandedStep.value = null
  runNameInput.value = ''
  pendingAction.value = 'full'
  preflightLoading.value = true
  preflightResult.value = null
  try { preflightResult.value = await api.evalPreflight(state.llmJudge) } catch { /* fall through */ }
  preflightLoading.value = false
  showNameDialog.value = true
}

async function confirmRunName() {
  const name = runNameInput.value.trim()
  if (!name) return
  showNameDialog.value = false
  loadingAction.value = pendingAction.value
  if (pendingAction.value === 'eval') {
    await runEvalAll(name)
  } else {
    await runCompare()
    if (!state.error) await runEvalAll(name)
  }
  loadingAction.value = null
  pendingAction.value = null
  if (!state.error) loadLastRuns()
}

function cancelNameDialog() {
  showNameDialog.value = false
  pendingAction.value = null
}

onMounted(async () => {
  await init()
  loadLastRuns()
})

const chartToggle = computed(() => chartTab.value)

const avgElapsed = computed(() => {
  const vals = state.rows.filter((r) => r.elapsedMs != null).map((r) => r.elapsedMs!)
  if (!vals.length) return '—'
  return `${Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)} ms`
})

const canRun = computed(() => {
  const hasCorpus = state.corpusMode === 'paste'
    ? state.corpusText.trim().length > 0
    : state.corpusMode === 'local'
      ? (state.localDir.trim().length > 0 || state.localFiles.length > 0)
      : state.selectedPaperIds.length > 0
  const hasStrategies = state.selectedStrategies.length > 0
  return hasCorpus && hasStrategies
})

const readyHint = computed(() => {
  if (state.corpusMode === 'paste' && !state.corpusText.trim()) return '请先输入或粘贴语料'
  if (state.corpusMode === 'papers' && !state.selectedPaperIds.length) return '请先选择论文语料'
  if (state.corpusMode === 'local' && !state.localDir.trim() && !state.localFiles.length) return '请输入目录路径或选择本地文件'
  if (!state.selectedStrategies.length) return '请至少选择一种策略'
  if (state.qaSource === 'custom' && !state.qaPairs.length) return '请配置 QA 测试用例或切换为内置测试集'
  return ''
})

const step1Done = computed(() =>
  state.corpusMode === 'paste'
    ? state.corpusText.trim().length > 0
    : state.corpusMode === 'local'
      ? (state.localDir.trim().length > 0 || state.localFiles.length > 0)
      : state.selectedPaperIds.length > 0
)

/** 严格线性：语料就绪后策略才可完成 */
const step2Done = computed(() => step1Done.value && state.selectedStrategies.length > 0)

const step3Done = computed(
  () =>
    step2Done.value &&
    (state.qaSource !== 'custom' || state.qaPairs.length > 0),
)

const corpusCollapsedSummary = computed(() => {
  if (!step1Done.value) return '未配置语料'
  if (state.corpusMode === 'paste') {
    const n = state.corpusText.trim().length
    const hint =
      state.corpusText.includes('.pdf') || state.corpusText.toLowerCase().includes('pdf')
        ? ' · 文本'
        : ''
    return `已输入 ${n.toLocaleString()} 字符${hint}`
  }
  if (state.corpusMode === 'papers') {
    return `已选 ${state.selectedPaperIds.length} 篇论文`
  }
  if (state.localFiles.length) {
    const exts = [...new Set(state.localFiles.map((f) => {
      const m = f.name.match(/\.[^.]+$/)
      return m ? m[0].toLowerCase() : ''
    }).filter(Boolean))]
    return `${state.localFiles.length} 个文件${exts.length ? ` · ${exts.join(' ')}` : ''}`
  }
  const types = state.localFileTypes.length ? state.localFileTypes.join(' ') : '混合'
  return `目录 · ${types}`
})

const strategyCollapsedSummary = computed(() => {
  if (!step1Done.value) return '请先完成语料'
  const n = state.selectedStrategies.length
  if (!n) return '未选择策略'
  const preview = state.selectedStrategies.slice(0, 3).join('、')
  const suffix = n > 3 ? ` 等 ${n} 种` : ''
  return `已选 ${n} 种：${preview}${suffix}`
})

const evalCollapsedSummary = computed(() => {
  if (!step2Done.value) return '请先完成语料与策略'
  const judge = state.llmJudge ? `开 (${state.judgeMode || 'both'})` : '关'
  const qa =
    state.qaSource === 'custom'
      ? `自定义 ${state.qaPairs.length} 条`
      : state.qaSource === 'builtin'
        ? '内置 QA'
        : '活跃 QA'
  return `Top-K: ${state.topK} · Judge: ${judge} · ${qa}`
})

type RunMode = 'compare' | 'eval' | 'full'
const runMode = ref<RunMode>('compare')

const runModeOptions: { id: RunMode; label: string; hint: string }[] = [
  {
    id: 'compare',
    label: '分块对比',
    hint: '仅统计各策略的分块数量、耗时等指标，不构建向量索引，不涉及 Embedding。',
  },
  {
    id: 'eval',
    label: '检索评测',
    hint: '为每种策略建索引，用 QA 测试集计算 Recall@K；可开启 LLM-as-Judge 与子串匹配对比。',
  },
  {
    id: 'full',
    label: '完整评测',
    hint: '依次执行分块对比与检索评测，适合一次性得到分块指标 + 检索指标的全景报告。',
  },
]

const activeRunModeHint = computed(
  () => runModeOptions.find((o) => o.id === runMode.value)?.hint ?? '',
)

const isRunning = computed(() => Boolean(loadingAction.value) || isRunActive.value)

const runButtonLabel = computed(() => {
  if (!isRunning.value) {
    return runMode.value === 'compare'
      ? '运行分块对比'
      : runMode.value === 'eval'
        ? '运行检索评测'
        : '运行完整评测'
  }
  if (runStatus.value) return runStatus.value.title
  return '运行中…'
})

function executeRunMode() {
  if (runMode.value === 'compare') runCompareAction()
  else if (runMode.value === 'eval') promptEval()
  else promptFull()
}

interface LastRunPreview {
  runName: string
  strategy: string
  recall: number
  createdAt: string
}

const lastRuns = ref<LastRunPreview[]>([])
const lastRunsLoading = ref(false)

async function loadLastRuns() {
  lastRunsLoading.value = true
  try {
    const { runs } = await api.evalHistory({ limit: 8 })
    lastRuns.value = runs.map((r) => ({
      runName: r.run_name || '未命名',
      strategy: r.strategy,
      recall: r.recall_at_k,
      createdAt: r.created_at,
    }))
  } catch {
    lastRuns.value = []
  } finally {
    lastRunsLoading.value = false
  }
}

const pageMeta = computed(() => {
  const map: Record<LabSubId, { eyebrow: string; title: string; desc: string }> = {
    compare: {
      eyebrow: '实验工作台',
      title: '策略对比与评测',
      desc: '选择语料、挑选策略、运行评测。知识库对话和 QA 测试集辅助提升实验效率。',
    },
    chat: {
      eyebrow: '实验工作台',
      title: '知识库对话',
      desc: '基于已构建的向量索引进行检索增强对话，验证分块与检索效果。',
    },
    qa: {
      eyebrow: '实验工作台',
      title: 'QA 测试集',
      desc: '管理自定义问答对，用于 Recall 与 LLM-as-Judge 评测。',
    },
    history: {
      eyebrow: '实验工作台',
      title: '评测历史',
      desc: '查看历史评测批次、对比指标，并可跳转至对话验证。',
    },
    indexes: {
      eyebrow: '实验工作台',
      title: '索引管理',
      desc: '查看与管理各策略对应的向量索引。',
    },
  }
  return map[labTab.value]
})

/** Which step is "active" (highlighted as current). After step1 done, step2 active; after step2 done, step3 active; otherwise step1. */
const activeStep = computed(() => {
  if (!step1Done.value) return 1
  if (!step2Done.value) return 2
  return 3
})
</script>

<template>
  <div class="lab-view page-enter-active">
    <!-- Header LXC -->
    <header class="page-header">
      <div class="page-eyebrow">
        <span class="eyebrow-line" />
        <span>{{ pageMeta.eyebrow }}</span>
      </div>
      <h1>{{ pageMeta.title }}</h1>
      <p>{{ pageMeta.desc }}</p>
    </header>

    <div class="workspace-content panel-glass">

      <!-- TAB -->
      <template v-if="labTab === 'compare'">
        <!-- 顶部配置区：三列折叠 + 运行模式 -->
        <div class="config-strip" :class="{ 'config-strip--running': isRunning }">
          <div class="flow-row">
            <!-- Step 1 语料 -->
            <section
              class="flow-card flow-card--corpus"
              :class="{
                'flow-card--done': step1Done,
                'flow-card--active': activeStep === 1,
                'flow-card--expanded': expandedStep === 1,
                'flow-card--locked': false,
              }"
              style="--step-color: var(--accent)"
            >
              <div class="flow-card-head" role="button" tabindex="0" @click="toggleStep(1)">
                <div
                  class="step-marker"
                  :class="{ 'step-marker--done': step1Done, 'step-marker--active': activeStep === 1 && !step1Done }"
                >
                  <span v-if="step1Done" class="step-marker-check">✓</span>
                  <span v-else class="step-marker-num">1</span>
                </div>
                <div class="step-label">
                  <span :class="['step-title', { 'step-title--active': expandedStep === 1 }]">语料</span>
                  <span class="step-summary" :title="corpusCollapsedSummary">{{ corpusCollapsedSummary }}</span>
                </div>
                <svg class="step-chevron" :class="{ open: expandedStep === 1 }" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6" /></svg>
              </div>
              <div v-show="expandedStep === 1" class="flow-card-body">
                <CorpusPanel @manage="emit('navigate', 'corpus')" />
              </div>
            </section>

            <div class="flow-connector" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </div>

            <!-- Step 2 策略 -->
            <section
              class="flow-card flow-card--strategy"
              :class="{
                'flow-card--done': step2Done,
                'flow-card--active': activeStep === 2,
                'flow-card--expanded': expandedStep === 2,
                'flow-card--locked': !step1Done,
              }"
              style="--step-color: var(--accent-2)"
            >
              <div class="flow-card-head" role="button" tabindex="0" @click="toggleStep(2)">
                <div
                  class="step-marker"
                  :class="{
                    'step-marker--done': step2Done,
                    'step-marker--active': activeStep === 2 && !step2Done,
                    'step-marker--locked': !step1Done,
                  }"
                >
                  <span v-if="step2Done" class="step-marker-check">✓</span>
                  <span v-else class="step-marker-num">2</span>
                </div>
                <div class="step-label">
                  <span :class="['step-title', { 'step-title--active': expandedStep === 2 }]">分块策略</span>
                  <span class="step-summary" :title="strategyCollapsedSummary">{{ strategyCollapsedSummary }}</span>
                </div>
                <svg class="step-chevron" :class="{ open: expandedStep === 2 }" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6" /></svg>
              </div>
              <div v-show="expandedStep === 2" class="flow-card-body">
                <StrategyPicker />
              </div>
            </section>

            <div class="flow-connector" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </div>

            <!-- Step 3 评测 -->
            <section
              class="flow-card flow-card--eval"
              :class="{
                'flow-card--done': step3Done,
                'flow-card--active': activeStep === 3,
                'flow-card--expanded': expandedStep === 3,
                'flow-card--locked': !step2Done,
              }"
              style="--step-color: var(--info)"
            >
              <div class="flow-card-head" role="button" tabindex="0" @click="toggleStep(3)">
                <div
                  class="step-marker"
                  :class="{
                    'step-marker--done': step3Done,
                    'step-marker--active': activeStep === 3 && !step3Done,
                    'step-marker--locked': !step2Done,
                  }"
                >
                  <span v-if="step3Done" class="step-marker-check">✓</span>
                  <span v-else class="step-marker-num">3</span>
                </div>
                <div class="step-label LXH" >
                  <span :class="['step-title', { 'step-title--active': expandedStep === 3 }]">评测</span>
                  <span class="step-summary" :title="evalCollapsedSummary">{{ evalCollapsedSummary }}</span>
                </div>
                <svg class="step-chevron" :class="{ open: expandedStep === 3 }" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6" /></svg>
              </div>
              <div v-show="expandedStep === 3" class="flow-card-body">
                <EvalConfigPanel @open-qa="goLab('qa')" />
              </div>
            </section>
          </div>

          <div class="config-strip-run">
            <div class="run-mode-block">
              <span class="run-mode-label">运行模式</span>
              <div class="run-mode-picker" role="radiogroup" aria-label="运行模式">
                <button
                  v-for="opt in runModeOptions"
                  :key="opt.id"
                  type="button"
                  role="radio"
                  class="run-mode-option"
                  :class="{ active: runMode === opt.id }"
                  :aria-checked="runMode === opt.id"
                  :disabled="isRunning"
                  @click="runMode = opt.id"
                >
                  {{ opt.label }}
                </button>
              </div>
              <p class="run-mode-hint">{{ activeRunModeHint }}</p>
            </div>

            <div class="run-action-block">
              <button
                type="button"
                class="btn-primary run-btn"
                :disabled="!canRun || isRunning"
                @click="executeRunMode"
              >
                <span v-if="isRunning" class="spinner sm" />
                <template v-else>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </template>
                {{ runButtonLabel }}
              </button>
              <span v-if="readyHint" class="hint-text">{{ readyHint }}</span>
              <button type="button" class="btn-ghost settings-link" @click="emit('navigate', 'settings:llm')">
                系统配置
              </button>
            </div>
          </div>
        </div>

        <!-- 主内容区：仅展示结果 -->
        <div class="results-zone" :class="{ 'results-zone--running': isRunning }">
        <!-- Error -->
        <Transition name="fade-slide">
          <p v-if="state.error" class="alert alert-error results-alert" role="alert">{{ state.error }}</p>
        </Transition>

        <RunStatusBanner
          v-if="runStatus"
          :title="runStatus.title"
          :detail="runStatus.detail"
          :progress="runStatus.progress"
          :indeterminate="runStatus.indeterminate"
        />

        <!-- Results（运行中也展示表格进度） -->
        <div v-if="hasResults || isRunning" class="results-section animate-in-up" style="animation-delay: 0.18s">
          <div class="stats-row">
            <StatCard label="选中策略" :value="state.selectedStrategies.length" :mono="false" />
            <StatCard label="语料大小" :value="corpusSummary" :mono="false" />
            <StatCard label="最佳 Recall" :value="bestRecall != null ? `${(bestRecall * 100).toFixed(1)}%` : '—'" :trend="bestRecall != null && bestRecall > 0.8 ? 'up' : 'neutral'" />
            <StatCard label="平均耗时" :value="avgElapsed" />
          </div>

          <section class="panel-glass overflow-hidden results-panel">
            <ResultsMatrix @preview="openChunkDetail" />
          </section>

          <!-- Quick actions: history + use index -->
          <div v-if="state.rows.some(r => r.runId || r.indexId)" class="eval-actions">
            <div class="eval-actions-label">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
              </svg>
              <span>快速操作</span>
            </div>
            <div class="eval-actions-row">
              <button
                type="button"
                class="btn-ghost btn-sm"
                @click="goLab('history')"
              >
                查看评测历史
              </button>
              <template v-for="r in state.rows.filter(r => r.indexId)" :key="r.strategy">
                <button
                  type="button"
                  class="btn-outline btn-sm"
                  @click="useIndexForChat(r)"
                >
                  {{ r.strategy }} → 对话
                </button>
              </template>
            </div>
          </div>

          <section class="panel-glass overflow-hidden results-panel">
            <div class="chart-header">
              <div class="chart-header-left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round">
                  <path d="M3 3v18h18" /><path d="M7 16l4-4 4 4 5-5" />
                </svg>
                <h3>可视化对比</h3>
              </div>
              <div class="chart-tabs">
                <button type="button" :class="['chart-tab', { active: chartToggle === 'recall' }]" @click="chartTab = 'recall'">Recall 对比</button>
                <button type="button" :class="['chart-tab', { active: chartToggle === 'radar' }]" @click="chartTab = 'radar'">多维雷达</button>
              </div>
            </div>
            <div class="chart-body">
              <Transition name="fade" mode="out-in">
                <RecallBarChart v-if="chartToggle === 'recall'" :key="'recall'" :labels="state.rows.map((r) => r.strategy)" :values="state.rows.map((r) => r.recall)" />
                <MetricsRadarChart v-else :key="'radar'" :strategies="(() => {
                  const maxMs = Math.max(...state.rows.map((r) => r.elapsedMs ?? 0), 1)
                  const maxChunks = Math.max(...state.rows.map((r) => r.chunkCount ?? 0), 1)
                  return state.rows.filter((r) => r.recall != null || r.chunkCount != null).map((r) => ({
                    name: r.strategy, recall: r.recall,
                    speed: r.elapsedMs != null ? 1 - r.elapsedMs / maxMs : null,
                    chunkEfficiency: r.chunkCount != null ? 1 - r.chunkCount / maxChunks : null,
                    judgeScore: r.judgePass,
                  }))
                })()" />
              </Transition>
            </div>
          </section>
        </div>

        <!-- Empty state -->
        <div v-else class="empty-panel">
          <div class="empty-layout">
            <section class="empty-guide">
              <h3 class="empty-guide-title">三步完成首次实验</h3>
              <ol class="empty-steps">
                <li :class="{ done: step1Done, active: activeStep === 1 }">
                  <span class="empty-step-num">1</span>
                  <div>
                    <strong>配置语料</strong>
                    <p>粘贴文本、选择论文或指定本地目录</p>
                  </div>
                </li>
                <li :class="{ done: step2Done, active: activeStep === 2 }">
                  <span class="empty-step-num">2</span>
                  <div>
                    <strong>选择分块策略</strong>
                    <p>勾选要对比的策略组合</p>
                  </div>
                </li>
                <li :class="{ done: step3Done, active: activeStep === 3 }">
                  <span class="empty-step-num">3</span>
                  <div>
                    <strong>设置评测参数</strong>
                    <p>Top-K、QA 测试集与 Judge 模式</p>
                  </div>
                </li>
              </ol>
              <button
                type="button"
                class="btn-primary"
                :disabled="!canRun || isRunning"
                @click="executeRunMode"
              >
                {{ runMode === 'compare' ? '开始分块对比' : runMode === 'eval' ? '开始检索评测' : '开始完整评测' }}
              </button>
            </section>

            <section v-if="lastRuns.length || lastRunsLoading" class="empty-history panel-glass">
              <div class="empty-history-head">
                <h3>最近评测</h3>
                <button type="button" class="btn-ghost btn-sm" @click="goLab('history')">查看全部</button>
              </div>
              <div v-if="lastRunsLoading" class="skeleton" style="height: 120px" />
              <ul v-else class="empty-history-list">
                <li v-for="(r, i) in lastRuns.slice(0, 5)" :key="`${r.runName}-${r.strategy}-${i}`">
                  <span class="empty-history-name">{{ r.runName }}</span>
                  <span class="empty-history-strategy">{{ r.strategy }}</span>
                  <span class="empty-history-recall">{{ (r.recall * 100).toFixed(1) }}%</span>
                </li>
              </ul>
            </section>
          </div>
        </div>
        </div><!-- /.results-zone -->
      </template>

      <!-- ═════════════╗
           TAB: 知识库对话 ║
           ═════════════╝ -->
      <div v-else-if="labTab === 'chat'" class="chat-workspace">
        <RagChatPanel :index-id="chatIndexId" />
      </div>

      <!-- ═══════════╗
           TAB: QA测试集 ║
           ═══════════╝ -->
      <QaManagePanel v-else-if="labTab === 'qa'" />

      <!-- ═══════════╗
           TAB: 评测历史 ║
           ═══════════╝ -->
      <EvalHistoryPanel v-else-if="labTab === 'history'" @chat-with-index="onChatWithIndex" />

      <!-- ═══════════╗
           TAB: 索引管理 ║
           ═══════════╝ -->
      <IndexManagePanel
        v-else-if="labTab === 'indexes'"
        @use-index="(id) => { chatIndexId = id; goLab('chat') }"
      />
    </div><!-- /.workspace-content -->

    <!-- Detail drawer (outside workspace) -->
    <ChunkDetailDrawer
      v-if="state.detailStrategy"
      :strategy="state.detailStrategy"
      :chunks="state.detailChunks"
      :loading="state.loadingDetail"
      @close="closeChunkDetail"
    />

    <!-- Run name dialog -->
    <BaseDialog
      :open="showNameDialog"
      title="评测配置确认"
      description="确认环境与参数后开始批量评测，结果将写入评测历史。"
      position="center"
      size="md"
      @close="cancelNameDialog"
    >
      <div v-if="preflightLoading" class="eval-preflight-loading">
        <span class="spinner" />
        <span>正在检查嵌入模型与评测环境…</span>
      </div>

      <template v-else-if="preflightResult">
        <div class="preflight-grid">
          <div class="preflight-row">
            <span class="preflight-label">嵌入模型</span>
            <span class="preflight-value" :title="`${preflightResult.embedding.provider} / ${preflightResult.embedding.model}`">
              {{ preflightResult.embedding.provider }} / {{ preflightResult.embedding.model }}
            </span>
            <span :class="['preflight-status', preflightResult.embedding.status === 'ok' ? 'preflight-ok' : 'preflight-err']">
              {{ preflightResult.embedding.status === 'ok' ? '就绪' : '异常' }}
            </span>
          </div>
          <div class="preflight-row">
            <span class="preflight-label">LLM Judge</span>
            <span class="preflight-value">
              {{ preflightResult.eval.judge_enabled && preflightResult.eval.judge_llm
                ? `${preflightResult.eval.judge_llm} · ${preflightResult.eval.judge_mode}`
                : '未启用' }}
            </span>
            <span class="preflight-status preflight-dim">{{ preflightResult.eval.judge_enabled ? '启用' : '关闭' }}</span>
          </div>
          <div class="preflight-row">
            <span class="preflight-label">向量库</span>
            <span class="preflight-value">{{ preflightResult.vector_store.provider.toUpperCase() }}</span>
            <span class="preflight-status preflight-ok">就绪</span>
          </div>
          <div class="preflight-row">
            <span class="preflight-label">Top-K</span>
            <span class="preflight-value">{{ state.topK }}</span>
            <span class="preflight-status preflight-dim">—</span>
          </div>
          <div class="preflight-row">
            <span class="preflight-label">Judge 模式</span>
            <span class="preflight-value">{{ state.llmJudge ? (state.judgeMode || 'both') : '—' }}</span>
            <span class="preflight-status preflight-dim">{{ state.llmJudge ? '启用' : '子串' }}</span>
          </div>
          <div class="preflight-row">
            <span class="preflight-label">设备</span>
            <span class="preflight-value">{{ preflightResult.embedding.device || 'cpu' }}</span>
            <span class="preflight-status preflight-dim">—</span>
          </div>
        </div>

        <div v-if="preflightResult.embedding.status !== 'ok'" class="preflight-err-banner">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>
          </svg>
          <span>嵌入模型异常：{{ preflightResult.embedding.error || '请检查系统配置' }}，无法执行评测</span>
        </div>
      </template>

      <div class="run-name-field">
        <label class="run-name-label" for="run-name-input">评测名称</label>
        <input
          id="run-name-input"
          v-model="runNameInput"
          type="text"
          class="run-name-input"
          placeholder="例如：baseline-v1、semantic-test-2025"
          maxlength="64"
          @keyup.enter="confirmRunName"
        />
        <p class="run-name-hint">用于在评测历史中区分本次实验批次</p>
      </div>

      <div class="run-name-dialog-actions">
        <button type="button" class="btn-ghost" @click="cancelNameDialog">取消</button>
        <button
          type="button"
          class="btn-primary"
          :disabled="!runNameInput.trim() || preflightLoading || !!(preflightResult && preflightResult.embedding.status !== 'ok')"
          @click="confirmRunName"
        >
          {{ pendingAction === 'full' ? '开始对比 + 评测' : '开始评测' }}
        </button>
      </div>
    </BaseDialog>
  </div>
</template>

<style scoped>
/* ═══════════════════════════════════════════════════
   LAB VIEW — Unified workspace with tabs
   ═══════════════════════════════════════════════════ */

.lab-view {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: none;
}

/* ── Page Header ── */

.page-header {
  margin-bottom: var(--space-4);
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
  line-height: 1.15;
}

.page-header p {
  margin-top: 0.3rem;
  font-size: 0.8125rem;
  color: var(--text-dim);
  line-height: 1.5;
  max-width: 500px;
}

/* ── Workspace container ── */

.workspace-content {
  min-width: 0;
  min-height: 480px;
  border-radius: var(--radius-sm);
  overflow: hidden;
}

/* Chat workspace — flex column to constrain chat scroll area */
.chat-workspace {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* ══════════════════════════════════════
   TAB: COMPARE — three-step flow
   ══════════════════════════════════════ */

/* ── 顶部配置条 ── */

.config-strip {
  border-bottom: 1px solid var(--border-strong);
  background: var(--bg-panel);
  box-shadow: var(--shadow-panel);
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}

.config-strip--running {
  border-bottom-color: rgba(45, 212, 191, 0.35);
  box-shadow: inset 0 -2px 0 rgba(45, 212, 191, 0.25);
}

.results-zone--running {
  position: relative;
}

.results-zone--running::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgba(45, 212, 191, 0.03) 0%,
    transparent 120px
  );
  z-index: 0;
}

.results-zone--running .results-section {
  position: relative;
  z-index: 1;
}

.config-strip-run {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-6);
  padding: var(--space-4) var(--space-5) var(--space-5);
  flex-wrap: wrap;
  border-top: 1px solid var(--border-strong);
  background: var(--bg-inset);
}

.run-mode-block {
  flex: 1;
  min-width: 280px;
}

.run-mode-label {
  display: block;
  font-size: 0.625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-dim);
  margin-bottom: var(--space-2);
}

.run-mode-picker {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border);
}

.run-mode-option {
  padding: 0.45rem 0.85rem;
  font-size: 0.8125rem;
  font-weight: 600;
  min-height: auto;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  transition: background 0.15s ease, color 0.15s ease;
}

.run-mode-option:hover:not(:disabled) {
  color: var(--text);
  background: var(--bg-hover);
}

.run-mode-option.active {
  background: var(--accent-soft);
  color: var(--accent);
  box-shadow: inset 0 0 0 1px rgba(45, 212, 191, 0.25);
}

.run-mode-hint {
  margin: var(--space-3) 0 0;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--text-secondary);
  max-width: 52rem;
}

.run-action-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-2);
  flex-shrink: 0;
}

.run-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 10rem;
}

.results-zone {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.results-alert {
  margin: var(--space-4) var(--space-5) 0;
}

.flow-row {
  display: flex;
  gap: 0;
  /* 勿用 stretch：展开一列会把三列拉到同高，看起来像评测也被展开 */
  align-items: flex-start;
  padding: var(--space-4) var(--space-5) var(--space-4);
}

.flow-card--corpus,
.flow-card--strategy,
.flow-card--eval {
  flex: 1 1 0;
  min-width: 0;
  align-self: flex-start;
  height: auto;
}

@media (max-width: 1100px) {
  .flow-row {
    flex-direction: column;
    gap: var(--space-3);
  }
  .flow-card--corpus,
  .flow-card--strategy,
  .flow-card--eval {
    flex: none;
  }
}

.flow-connector {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  align-self: center;
  width: 40px;
  min-height: 48px;
  color: var(--text-dim);
  opacity: 0.35;
}

@media (max-width: 1100px) {
  .flow-connector { display: none; }
}

/* Card */
.flow-card {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
  box-shadow: var(--shadow-sm);
  position: relative;
  overflow: hidden;
  transition: border-color 0.3s ease, box-shadow 0.3s ease;
}

.flow-card::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 3px;
  background: var(--step-color, var(--accent));
  opacity: 0.3;
  transition: opacity 0.3s ease;
}

.flow-card:hover {
  border-color: var(--border);
}

.flow-card:hover::before {
  opacity: 0.7;
}

.flow-card--done {
  border-color: color-mix(in srgb, var(--accent) 15%, var(--border-subtle));
}

.flow-card--done::before {
  opacity: 0.7;
}

/* ── Active step (current focus) ── */
.flow-card--active {
  border-color: var(--step-color, var(--accent));
  box-shadow: 0 0 0 1px var(--step-color, var(--accent)), 0 2px 12px rgba(45, 212, 191, 0.06);
}

/* 三列卡片统一抬升色，靠边框区分列 */
.flow-card--corpus,
.flow-card--strategy,
.flow-card--eval {
  background: var(--bg-panel);
  border-color: var(--border);
}

.flow-card--strategy {
  border-left: 1px solid var(--border-subtle);
  border-right: 1px solid var(--border-subtle);
}

.flow-card-head {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  margin-bottom: 0;
  flex-shrink: 0;
}

.flow-card--expanded .flow-card-head {
  margin-bottom: var(--space-3);
}

.step-marker {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px; height: 26px;
  border-radius: 50%;
  flex-shrink: 0;
  font-weight: 700;
}

.step-marker-num {
  font-size: 0.75rem;
  color: var(--text-dim);
  background: var(--bg-inset);
  width: 100%; height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1.5px solid var(--border);
  transition: all 0.2s ease;
}

/* 当前待完成步骤：描边高亮 */
.step-marker--active .step-marker-num {
  color: var(--warn);
  border-color: var(--warn);
  background: rgba(251, 191, 36, 0.08);
  box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.15);
}

/* 未解锁步骤 */
.step-marker--locked .step-marker-num {
  color: var(--text-tertiary);
  border-color: var(--border-subtle);
  opacity: 0.5;
}

.flow-card--locked {
  opacity: 0.72;
}

.flow-card--locked:not(.flow-card--active) .step-summary {
  color: var(--text-tertiary);
}

.flow-card--done .step-marker-num { display: none; }

.step-marker-check {
  font-size: 0.7rem;
  color: var(--text-on-accent);
  background: var(--accent);
  width: 100%; height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  animation: fadeInScale 0.25s var(--ease-out-expo);
}

.step-label {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.step-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  line-height: 1.3;
}

.step-summary {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-secondary);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-all;
}

.flow-card--done .step-summary {
  color: var(--text);
}

.flow-card--active .step-summary {
  color: var(--text);
}

.step-badge {
  margin-left: 0;
  flex-shrink: 0;
  font-size: 0.625rem;
  font-weight: 600;
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-full);
  white-space: nowrap;
}

/* ── Chevron toggle ── */

.step-chevron {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--text-dim);
  transition: transform 0.2s ease;
}

.step-chevron.open {
  transform: rotate(180deg);
}

/* ── Clickable head ── */

.flow-card-head {
  cursor: pointer;
  user-select: none;
}

.flow-card-head:hover .step-title {
  color: var(--accent);
}

.step-title--active {
  color: var(--accent) !important;
}

/* ── Expanded card body transition ── */

.flow-card--expanded .flow-card-body {
  animation: slideDown 0.2s ease;
}

.step-badge--ok {
  background: var(--success-soft);
  color: var(--success);
}

.step-badge--count {
  background: var(--accent-soft);
  color: var(--accent);
}

.flow-card-body {
  min-height: 0;
  flex: 0 0 auto;
}

.hint-text {
  font-size: 0.75rem;
  color: var(--warn);
}

.settings-link {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  color: var(--text-dim);
}

.settings-link:hover { color: var(--accent); }

/* ── Results ── */

.results-section {
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-3);
}

@media (max-width: 1000px) {
  .stats-row { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 500px) {
  .stats-row { grid-template-columns: 1fr; }
}

.results-panel {
  border-radius: var(--radius-sm);
}

/* ── Eval quick actions ── */

.eval-actions {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  flex-wrap: wrap;
}

.eval-actions-label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
  flex-shrink: 0;
}

.eval-actions-row {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.btn-outline {
  background: transparent;
  border: 1px solid var(--accent);
  color: var(--accent);
  border-radius: var(--radius-xs);
  cursor: pointer;
  transition: all 0.12s ease;
}

.btn-outline:hover {
  background: var(--accent-soft);
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5) 0;
  flex-wrap: wrap;
}

.chart-header-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.chart-header-left h3 {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text);
}

.chart-tabs {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
}

.chart-tab {
  padding: 0.35rem 0.85rem;
  font-size: 0.75rem;
  font-weight: 500;
  min-height: auto;
  border-radius: 4px;
  background: transparent;
  color: var(--text-dim);
}

.chart-tab:hover { color: var(--text); background: var(--bg-hover); }
.chart-tab.active { background: var(--accent-soft); color: var(--accent); font-weight: 600; }

.chart-body {
  padding: var(--space-4) var(--space-5) var(--space-5);
  min-height: 280px;
}

/* ── Empty / Recommendation ── */

.empty-panel {
  flex: 1;
  padding: var(--space-5);
  min-height: 360px;
}

.empty-layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-5);
  align-items: start;
}

@media (max-width: 900px) {
  .empty-layout {
    grid-template-columns: 1fr;
  }
}

.empty-guide {
  padding: var(--space-6);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--bg-panel);
}

.empty-guide-title {
  margin: 0 0 var(--space-5);
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--text);
}

.empty-steps {
  list-style: none;
  margin: 0 0 var(--space-6);
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.empty-steps li {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

.empty-steps li.active {
  opacity: 1;
}

.empty-steps li.done {
  opacity: 0.85;
}

.empty-steps li.done .empty-step-num {
  background: var(--accent);
  color: var(--text-on-accent);
  border-color: var(--accent);
}

.empty-steps li.active .empty-step-num {
  border-color: var(--warn);
  color: var(--warn);
  background: rgba(251, 191, 36, 0.1);
}

.empty-step-num {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1.5px solid var(--border);
  color: var(--text-dim);
}

.empty-steps li strong {
  display: block;
  font-size: 0.875rem;
  margin-bottom: 0.15rem;
}

.empty-steps li p {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-dim);
  line-height: 1.45;
}

.empty-history {
  padding: var(--space-5);
}

.empty-history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-4);
}

.empty-history-head h3 {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}

.empty-history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.empty-history-list li {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: var(--space-3);
  align-items: center;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-xs);
  background: var(--bg-inset);
  font-size: 0.8125rem;
}

.empty-history-name {
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-history-strategy {
  font-family: var(--mono);
  font-size: 0.6875rem;
  color: var(--text-dim);
}

.empty-history-recall {
  font-family: var(--mono);
  font-weight: 600;
  color: var(--accent);
}

/* ── Utilities ── */

.spinner {
  display: inline-block;
  width: 16px; height: 16px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: rotate 0.6s linear infinite;
}
.spinner.sm { width: 12px; height: 12px; border-width: 1.5px; }

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s var(--ease-out-expo);
}
.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* ── Eval preflight dialog (BaseDialog body) ── */

.eval-preflight-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  min-height: 120px;
  font-size: 0.875rem;
  color: var(--text-secondary);
}

.preflight-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.35rem 1rem;
  margin-bottom: var(--space-5);
  padding: var(--space-4);
  background: var(--bg-inset);
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
}

@media (max-width: 520px) {
  .preflight-grid {
    grid-template-columns: 1fr;
  }
}

.preflight-row {
  display: grid;
  grid-template-columns: 4.5rem 1fr auto;
  align-items: center;
  gap: 0.35rem 0.5rem;
  padding: 0.2rem 0;
  font-size: 0.75rem;
}

.preflight-label {
  color: var(--text-dim);
  font-weight: 500;
}

.preflight-value {
  color: var(--text);
  font-family: var(--mono);
  font-size: 0.6875rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.preflight-status {
  flex-shrink: 0;
  font-size: 0.625rem;
  padding: 0.15rem 0.45rem;
  border-radius: var(--radius-full);
  font-weight: 600;
  white-space: nowrap;
}

.preflight-ok {
  color: var(--success);
  background: var(--success-soft);
}

.preflight-err {
  color: var(--danger);
  background: var(--danger-soft);
}

.preflight-dim {
  color: var(--text-dim);
  background: var(--bg-hover);
}

.preflight-err-banner {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: var(--space-5);
  padding: var(--space-3) var(--space-4);
  background: var(--danger-soft);
  border: 1px solid rgba(248, 113, 113, 0.25);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  color: var(--danger);
  line-height: 1.5;
}

.preflight-err-banner svg {
  flex-shrink: 0;
  margin-top: 0.1rem;
}

.run-name-field {
  margin-bottom: var(--space-5);
}

.run-name-label {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 0.4rem;
}

.run-name-input {
  width: 100%;
  font-size: 0.875rem;
}

.run-name-hint {
  margin: 0.35rem 0 0;
  font-size: 0.75rem;
  color: var(--text-dim);
}

.run-name-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-subtle);
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-6px); max-height: 0; }
  to   { opacity: 1; transform: translateY(0); max-height: 800px; }
}
</style>
