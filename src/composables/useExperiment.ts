import { computed, reactive } from 'vue'
import {
  api,
  type CompareResultItem,
  type EvalQAPair,
  type EvalResult,
  type Strategy,
} from '@/api/client'

export type CorpusMode = 'paste' | 'papers' | 'local'

/** True when frontend is served from localhost (dev or local prod) */
export function isLocalHost(): boolean {
  const h = window.location.hostname
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'
}

export interface StrategyRow {
  strategy: string
  category: string
  description: string
  chunkCount: number | null
  avgToken: number | null
  elapsedMs: number | null
  compareError: string | null
  recall: number | null
  judgePass: number | null
  judgeScore: number | null
  evalMode: string | null
  evalError: string | null
  preview: CompareResultItem['preview']
  runId: string | null
  indexId: string | null
}

export type StrategyRunStatus = 'idle' | 'pending' | 'running' | 'done' | 'error'

const state = reactive({
  strategies: [] as Strategy[],
  corpusMode: 'paste' as CorpusMode,
  corpusText: '',
  selectedPaperIds: [] as string[],
  /** Local directory corpus */
  localDir: '',
  localRecursive: false,
  localFileTypes: ['.pdf', '.md', '.docx'] as string[],
  /** Individually selected local files (read client-side, sent as text) */
  localFiles: [] as File[],
  selectedStrategies: [] as string[],
  rows: [] as StrategyRow[],
  qaPairs: [] as EvalQAPair[],
  qaSource: 'custom' as 'active' | 'builtin' | 'custom',
  topK: 5,
  llmJudge: false,
  judgeMode: 'both',
  loadingCompare: false,
  loadingEval: false,
  /** 评测进度：顺序执行时每完成一种策略 +1 */
  evalProgress: { done: 0, total: 0, currentStrategy: '' },
  strategyRunStatus: {} as Record<string, StrategyRunStatus>,
  error: null as string | null,
  detailStrategy: null as string | null,
  detailChunks: null as CompareResultItem['preview'] | null,
  loadingDetail: false,
  initialized: false,
})

let initPromise: Promise<void> | null = null

async function init() {
  if (state.initialized) return
  if (initPromise) return initPromise
  initPromise = (async () => {
    const [stratRes, qaRes] = await Promise.all([
      api.strategies(),
      api.qaDataset().catch(() => api.papersQa().catch(() => null)),
    ])
    state.strategies = stratRes.strategies
    state.selectedStrategies = stratRes.strategies.map((s) => s.name)
    const pairs = qaRes?.qa_pairs
    if (pairs?.length) {
      state.qaPairs = pairs.map((item) => ({
        question: item.question,
        expected_answer: item.expected_answer ?? item.expected_in_chunk ?? '',
        expected_in_chunk: item.expected_in_chunk,
      }))
    }
    syncRowsFromSelection()
    state.initialized = true
  })()
  return initPromise
}

function syncRowsFromSelection() {
  const existing = new Map(state.rows.map((r) => [r.strategy, r]))
  state.rows = state.selectedStrategies.map((name) => {
    const s = state.strategies.find((x) => x.name === name)
    const prev = existing.get(name)
    return (
      prev ?? {
        strategy: name,
        category: s?.category ?? '—',
        description: s?.description ?? '',
        chunkCount: null,
        avgToken: null,
        elapsedMs: null,
        compareError: null,
        recall: null,
        judgePass: null,
        judgeScore: null,
        evalMode: null,
        evalError: null,
        preview: [],
        runId: null,
        indexId: null,
      }
    )
  })
}

function toggleStrategy(name: string) {
  const i = state.selectedStrategies.indexOf(name)
  if (i >= 0) state.selectedStrategies.splice(i, 1)
  else state.selectedStrategies.push(name)
  syncRowsFromSelection()
}

function selectAllStrategies() {
  state.selectedStrategies = state.strategies.map((s) => s.name)
  syncRowsFromSelection()
}

function clearStrategies() {
  state.selectedStrategies = []
  state.rows = []
}

/** Resolve corpus payload based on mode. */
async function resolveCorpusPayload(): Promise<{
  text?: string
  local_dir?: string
  local_recursive?: boolean
  local_file_types?: string[]
}> {
  if (state.corpusMode === 'local') {
    if (!state.localDir.trim() && !state.localFiles.length) throw new Error('请输入本地目录路径或选择本地文件')
    // Individual files selected — read client-side and send as text
    if (state.localFiles.length) {
      const texts = await Promise.all(state.localFiles.map(async (f) => `[${f.name}] ${await f.text()}`))
      return { text: texts.join('\n\n') }
    }
    // Directory path
    if (!state.localFileTypes.length) throw new Error('请至少选择一种文件类型')
    return {
      local_dir: state.localDir,
      local_recursive: state.localRecursive,
      local_file_types: state.localFileTypes,
    }
  }
  if (state.corpusMode === 'paste') {
    if (!state.corpusText.trim()) throw new Error('请粘贴或输入评测语料')
    return { text: state.corpusText }
  }
  // papers mode
  if (!state.selectedPaperIds.length) throw new Error('请至少选择一篇论文')
  const res = await api.papersCorpusText(state.selectedPaperIds.join(','))
  state.corpusText = res.text
  return { text: res.text }
}

async function resolveCorpus(): Promise<string> {
  const p = await resolveCorpusPayload()
  if (p.text) return p.text
  // Local dir — we can't resolve to a single string
  throw new Error('本地目录模式不支持解析为纯文本')
}

function applyCompareResults(results: CompareResultItem[]) {
  const byName = new Map(results.map((r) => [r.strategy, r]))
  state.rows = state.rows.map((row) => {
    const r = byName.get(row.strategy)
    if (!r) return row
    const stats = r.stats as Record<string, number>
    const failed = Boolean(r.error) || row.category === 'error'
    return {
      ...row,
      category: r.category,
      chunkCount: stats?.chunk_count ?? r.chunk_count ?? null,
      avgToken: stats?.avg_token_estimate ?? null,
      elapsedMs: typeof r.elapsed_ms === 'number' ? r.elapsed_ms : null,
      compareError: failed ? '分块失败' : null,
      preview: r.preview ?? [],
    }
  })
}

function applyEvalResult(strategy: string, result: EvalResult | null, err?: string) {
  state.rows = state.rows.map((row) => {
    if (row.strategy !== strategy) return row
    if (err || !result) {
      return { ...row, evalError: err ?? '评测失败', recall: null, judgePass: null, judgeScore: null }
    }
    return {
      ...row,
      evalError: null,
      recall: result.recall_at_k,
      judgePass: result.judge_pass_rate ?? null,
      judgeScore: result.judge_score ?? null,
      evalMode: result.eval_mode,
      runId: result.run_id ?? null,
      indexId: result.index_id ?? null,
    }
  })
}

function setStrategyRunStatus(status: StrategyRunStatus, names = state.selectedStrategies) {
  for (const name of names) {
    state.strategyRunStatus[name] = status
  }
}

function resetEvalProgress() {
  state.evalProgress = { done: 0, total: state.selectedStrategies.length, currentStrategy: '' }
  setStrategyRunStatus('pending')
}

async function runCompare() {
  state.error = null
  state.loadingCompare = true
  state.evalProgress = {
    done: 0,
    total: 1,
    currentStrategy: `共 ${state.selectedStrategies.length} 种策略`,
  }
  setStrategyRunStatus('running')
  try {
    const payload = await resolveCorpusPayload()
    const res = await api.compare({
      ...payload,
      strategies: state.selectedStrategies.length ? state.selectedStrategies : undefined,
    })
    applyCompareResults(res.results)
    setStrategyRunStatus('done')
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e)
    setStrategyRunStatus('error')
  } finally {
    state.loadingCompare = false
    state.evalProgress = { done: 0, total: 0, currentStrategy: '' }
  }
}

async function runEvalAll(runName?: string) {
  state.error = null
  if (!runName?.trim()) {
    state.error = '请提供评测名称'
    return
  }
  if (state.qaSource === 'custom' && !state.qaPairs.length) {
    state.error = '请配置至少一条 QA 测试用例，或切换为内置测试集'
    return
  }
  if (!state.selectedStrategies.length) {
    state.error = '请至少选择一种策略'
    return
  }
  state.loadingEval = true
  resetEvalProgress()
  try {
    const preflight = await api.evalPreflight(state.llmJudge)
    if (preflight.embedding.status === 'error') {
      state.error = `嵌入模型不可用：${preflight.embedding.error || '模型加载失败'}。请检查系统配置中的嵌入模型设置。`
      setStrategyRunStatus('idle')
      return
    }

    const payload = await resolveCorpusPayload()
    const strategies = [...state.selectedStrategies]
    state.evalProgress.total = strategies.length

    for (const strategy of strategies) {
      state.evalProgress.currentStrategy = strategy
      state.strategyRunStatus[strategy] = 'running'
      try {
        const result = await api.eval({
          ...payload,
          strategy,
          ...(state.qaSource === 'custom'
            ? { qa_pairs: state.qaPairs }
            : { qa_source: state.qaSource }),
          top_k: state.topK,
          llm_judge: state.llmJudge,
          eval_mode: state.llmJudge ? (state.judgeMode || 'both') : undefined,
          run_name: runName,
        })
        applyEvalResult(strategy, result)
        state.strategyRunStatus[strategy] = 'done'
      } catch (e) {
        applyEvalResult(strategy, null, e instanceof Error ? e.message : String(e))
        state.strategyRunStatus[strategy] = 'error'
      }
      state.evalProgress.done += 1
    }
    state.evalProgress.currentStrategy = ''
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e)
    setStrategyRunStatus('error')
  } finally {
    state.loadingEval = false
  }
}

async function runFullPipeline() {
  await runCompare()
  if (!state.error) await runEvalAll()
}

async function openChunkDetail(strategy: string) {
  state.detailStrategy = strategy
  const row = state.rows.find((r) => r.strategy === strategy)
  if (row?.preview?.length) {
    state.detailChunks = row.preview
    return
  }
  state.loadingDetail = true
  try {
    const text = await resolveCorpus()
    const res = await api.chunk({ text, strategy })
    state.detailChunks = res.chunks.map((c) => ({
      content: c.content,
      char_length: c.char_length,
    }))
  } catch (e) {
    state.error = e instanceof Error ? e.message : String(e)
  } finally {
    state.loadingDetail = false
  }
}

function closeChunkDetail() {
  state.detailStrategy = null
  state.detailChunks = null
}

const hasResults = computed(() =>
  state.rows.some((r) => r.chunkCount != null || r.recall != null)
)

const bestRecall = computed(() => {
  const vals = state.rows.map((r) => r.recall).filter((v): v is number => v != null)
  return vals.length ? Math.max(...vals) : null
})

const isRunActive = computed(() => state.loadingCompare || state.loadingEval)

const runStatus = computed(() => {
  if (state.loadingCompare) {
    const n = state.selectedStrategies.length
    return {
      title: '分块对比进行中',
      detail: `正在对 ${n} 种策略执行分块与指标统计，请稍候…`,
      progress: null as number | null,
      indeterminate: true,
    }
  }
  if (state.loadingEval) {
    const { done, total, currentStrategy } = state.evalProgress
    const pct = total > 0 ? Math.round((done / total) * 100) : 0
    return {
      title: '检索评测进行中',
      detail: currentStrategy
        ? `正在评测「${currentStrategy}」· 已完成 ${done}/${total}`
        : total > 0
          ? `排队准备中… 共 ${total} 种策略`
          : '正在初始化评测环境…',
      progress: currentStrategy ? Math.max(pct, 8) : pct,
      indeterminate: false,
    }
  }
  return null
})

function strategyRowStatus(strategy: string): StrategyRunStatus {
  if (state.loadingCompare) return 'running'
  return state.strategyRunStatus[strategy] ?? 'idle'
}

const corpusSummary = computed(() => {
  if (state.corpusMode === 'papers') {
    return state.selectedPaperIds.length
      ? `已选 ${state.selectedPaperIds.length} 篇论文`
      : '未选择论文'
  }
  const n = state.corpusText.length
  return n ? `${n.toLocaleString()} 字符` : '未输入语料'
})

export function useExperiment() {
  return {
    state,
    init,
    syncRowsFromSelection,
    toggleStrategy,
    selectAllStrategies,
    clearStrategies,
    resolveCorpus,
    resolveCorpusPayload,
    runCompare,
    runEvalAll,
    runFullPipeline,
    openChunkDetail,
    closeChunkDetail,
    hasResults,
    bestRecall,
    corpusSummary,
    isLocalHost,
    isRunActive,
    runStatus,
    strategyRowStatus,
  }
}
