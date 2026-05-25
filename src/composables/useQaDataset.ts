import { reactive } from 'vue'
import { api, type EvalQAPair } from '@/api/client'
import { useExperiment } from '@/composables/useExperiment'

const qaState = reactive({
  source: 'builtin' as string,
  name: null as string | null,
  updatedAt: null as string | null,
  summary: null as {
    active_source: string
    active_count: number
    builtin_count: number
    custom_count: number
  } | null,
  loading: false,
  generating: false,
  saving: false,
  error: null as string | null,
  message: null as string | null,
  generateCount: 5,
  saveAfterGenerate: true,
})

function applyPairsToExperiment(pairs: EvalQAPair[]) {
  const { state } = useExperiment()
  state.qaPairs = pairs.map((p) => ({
    question: p.question,
    expected_answer: p.expected_answer ?? p.expected_in_chunk ?? '',
    expected_in_chunk: p.expected_in_chunk,
  }))
}

export function useQaDataset() {
  async function refreshSummary() {
    try {
      qaState.summary = await api.qaDatasetSummary()
    } catch {
      qaState.summary = null
    }
  }

  async function loadActive() {
    qaState.loading = true
    qaState.error = null
    try {
      const res = await api.qaDataset()
      qaState.source = res.source
      qaState.name = res.name
      qaState.updatedAt = res.updated_at
      applyPairsToExperiment(res.qa_pairs)
      qaState.message = `已加载生效测试集（${res.count} 条）`
      await refreshSummary()
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.loading = false
    }
  }

  async function loadBuiltin() {
    qaState.loading = true
    qaState.error = null
    try {
      const res = await api.qaDatasetBuiltin()
      applyPairsToExperiment(res.qa_pairs)
      qaState.message = `已加载内置集（${res.count} 条），评测前请「保存为自定义」以持久化`
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.loading = false
    }
  }

  async function loadCustom() {
    qaState.loading = true
    qaState.error = null
    try {
      const res = await api.qaDatasetCustom()
      qaState.source = res.source
      qaState.name = res.name
      qaState.updatedAt = res.updated_at
      applyPairsToExperiment(res.qa_pairs)
      qaState.message = `已加载自定义集（${res.count} 条）`
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.loading = false
    }
  }

  async function saveCustom(name = '用户自定义') {
    const { state } = useExperiment()
    if (!state.qaPairs.length) {
      qaState.error = '当前没有可保存的 QA 条目'
      return
    }
    qaState.saving = true
    qaState.error = null
    try {
      const res = await api.qaSaveCustom({ name, qa_pairs: state.qaPairs })
      qaState.source = res.source
      qaState.name = res.name
      qaState.updatedAt = res.updated_at
      qaState.message = `已保存 ${res.count} 条到自定义测试集`
      await refreshSummary()
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.saving = false
    }
  }

  async function resetCustom() {
    qaState.loading = true
    qaState.error = null
    try {
      const res = await api.qaResetCustom()
      qaState.message = res.message
      await loadActive()
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.loading = false
    }
  }

  async function generateFromCorpus() {
    const { resolveCorpus } = useExperiment()
    qaState.generating = true
    qaState.error = null
    try {
      const text = await resolveCorpus()
      const res = await api.qaGenerate({
        text,
        num_pairs: qaState.generateCount,
        save_as_custom: qaState.saveAfterGenerate,
        dataset_name: 'AI 生成测试集',
      })
      applyPairsToExperiment(res.qa_pairs)
      qaState.message = res.saved
        ? `AI 已生成 ${res.count} 条并保存为自定义集`
        : `AI 已生成 ${res.count} 条（未持久化，可点击「保存为自定义」）`
      await refreshSummary()
      await loadActive()
    } catch (e) {
      qaState.error = e instanceof Error ? e.message : String(e)
    } finally {
      qaState.generating = false
    }
  }

  return {
    qaState,
    refreshSummary,
    loadActive,
    loadBuiltin,
    loadCustom,
    saveCustom,
    resetCustom,
    generateFromCorpus,
  }
}
