const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

import { getWorkspace } from './workspaceState'

/**Robin Append ?workspace= to path */
function withWorkspace(path: string): string {
  const ws = getWorkspace()
  const sep = path.includes('?') ? '&' : '?'
  return `${path}${sep}workspace=${encodeURIComponent(ws)}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${withWorkspace(path)}`
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error((err as { detail?: string }).detail || res.statusText)
  }
  return res.json() as Promise<T>
}

export interface Strategy {
  name: string
  category: string
  description: string
}

export interface ChunkResult {
  strategy: string
  category: string
  stats: Record<string, unknown>
  elapsed_ms: number
  chunks: Array<{ content: string; metadata: Record<string, unknown>; char_length: number }>
}

export interface CompareResultItem {
  strategy: string
  category: string
  stats: Record<string, unknown>
  elapsed_ms: number
  chunk_count: number
  preview: Array<{ content: string; char_length: number }>
  error?: boolean
}

export interface EvalQAPair {
  question: string
  expected_answer: string
  expected_in_chunk?: string
}

export interface EvalResult {
  strategy: string
  eval_mode: string
  recall_at_k: number
  hits: number
  total: number
  judge_score?: number | null
  judge_hits?: number | null
  judge_pass_rate?: number | null
  details: Array<Record<string, unknown>>
  run_id?: string
  index_id?: string
}

export interface Paper {
  id: string
  ref_number: number
  title: string
  category: string
  source_type: string
  arxiv_id: string | null
  url: string | null
  related_strategies: string[]
  cached: boolean
}

import type { SettingsResponse, TestConnectionResult } from '@/types/settings'

export const api = {
  health: () => request<Record<string, unknown>>('/health'),
  config: () => request<Record<string, unknown>>('/config'),
  getSettings: () => request<SettingsResponse>('/settings'),
  updateSettings: (values: Record<string, unknown>) =>
    request<{ ok: boolean; values: Record<string, unknown>; message: string }>('/settings', {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }),
  resetSettings: () =>
    request<{ ok: boolean; values: Record<string, unknown> }>('/settings/reset', { method: 'POST' }),
  testConnection: (params: { provider: string; api_base?: string | null; api_key?: string | null; model: string }) =>
    request<TestConnectionResult>('/settings/test-connection', {
      method: 'POST',
      body: JSON.stringify(params),
    }),
  strategies: () => request<{ strategies: Strategy[] }>('/strategies'),

  chunk: (body: {
    text?: string
    local_dir?: string
    local_recursive?: boolean
    local_file_types?: string[]
    strategy: string
    doc_title?: string
    doc_section?: string
  }) =>
    request<ChunkResult>('/chunk', { method: 'POST', body: JSON.stringify(body) }),

  compare: (body: { text?: string; local_dir?: string; local_recursive?: boolean; local_file_types?: string[]; strategies?: string[]; doc_title?: string }) =>
    request<{ results: CompareResultItem[] }>('/compare', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  eval: (body: {
    text?: string
    local_dir?: string
    local_recursive?: boolean
    local_file_types?: string[]
    strategy: string
    qa_pairs?: EvalQAPair[]
    qa_source?: 'active' | 'builtin' | 'custom'
    top_k?: number
    llm_judge?: boolean
    eval_mode?: string
    run_name?: string
  }) =>
    request<EvalResult>('/eval', { method: 'POST', body: JSON.stringify(body) }),

  /** Preflight check — validates embedding/LLM readiness before eval */
  evalPreflight: (llmJudge?: boolean) =>
    request<{
      workspace: string
      llm: { provider: string; model: string; api_base: string; has_api_key: boolean }
      embedding: { provider: string; model: string; api_base: string; device: string; has_api_key: boolean; status: 'ok' | 'error'; error: string | null }
      vector_store: { provider: string; collection_prefix: string }
      eval: {
        top_k: number
        judge_enabled: boolean
        judge_mode: string | null
        judge_llm: string | null
        llm_judge_request?: boolean | null
      }
    }>(`/eval/preflight${llmJudge ? '?llm_judge=true' : ''}`),

  papers: (arxivOnly = false) =>
    request<{ papers: Paper[] }>(`/papers?arxiv_only=${arxivOnly}`),

  // ── Local file system ──

  localFiles: (params: { path: string; recursive?: boolean; file_types?: string[] }) => {
    const q = new URLSearchParams()
    q.set('path', params.path)
    if (params.recursive !== undefined) q.set('recursive', String(params.recursive))
    if (params.file_types?.length) q.set('file_types', params.file_types.join(','))
    return request<{
      path: string
      count: number
      supported_extensions: string[]
      files: Array<{ path: string; name: string; ext: string; size: number }>
    }>(`/local/files?${q}`)
  },

  // ── Papers ──

  papersCorpusText: (paperIds?: string) => {
    const q = new URLSearchParams()
    if (paperIds) q.set('paper_ids', paperIds)
    return request<{ text: string; char_count: number; paper_ids: string[] | null }>(
      `/papers/corpus-text?${q}`
    )
  },

  papersQa: () =>
    request<{ source: string; qa_pairs: Array<EvalQAPair & { paper_id?: string }> }>('/papers/qa'),

  // RAG chat (POST /rag/index — supports both text and index_id modes)
  ragIndex: (body: { text?: string; strategy?: string; doc_title?: string; session_id?: string; index_id?: string }) =>
    request<{
      session_id: string
      strategy: string
      chunk_count: number
      stats: Record<string, unknown>
      doc_title: string
    }>('/rag/index', { method: 'POST', body: JSON.stringify(body) }),

  ragChat: (body: { session_id: string; message: string; top_k?: number; index_id?: string }) =>
    request<{
      session_id: string
      strategy: string
      question: string
      answer: string
      top_k: number
      sources: Array<{ index: number; content: string; char_length: number; metadata: Record<string, unknown> }>
    }>('/rag/chat', { method: 'POST', body: JSON.stringify(body) }),

  ragSessions: () => request<{ sessions: Array<Record<string, unknown>> }>('/rag/sessions'),

  ragDeleteSession: (sessionId: string) =>
    request<{ ok: boolean; session_id: string }>(`/rag/sessions/${sessionId}`, { method: 'DELETE' }),

  // QA datasets
  qaDataset: () =>
    request<{ source: string; name: string | null; updated_at: string | null; qa_pairs: EvalQAPair[]; count: number }>(
      '/qa/dataset'
    ),

  qaDatasetBuiltin: () =>
    request<{ source: string; name: string | null; qa_pairs: EvalQAPair[]; count: number }>('/qa/dataset/builtin'),

  qaDatasetCustom: () =>
    request<{ source: string; name: string | null; updated_at: string | null; qa_pairs: EvalQAPair[]; count: number }>(
      '/qa/dataset/custom'
    ),

  qaSaveCustom: (body: { name?: string; qa_pairs: EvalQAPair[] }) =>
    request<{ source: string; name: string | null; updated_at: string | null; qa_pairs: EvalQAPair[]; count: number }>(
      '/qa/dataset/custom',
      { method: 'PUT', body: JSON.stringify(body) }
    ),

  qaResetCustom: () =>
    request<{ ok: boolean; message: string; active_source: string; active_count: number }>(
      '/qa/dataset/custom/reset',
      { method: 'POST' }
    ),

  qaGenerate: (body: {
    text: string
    num_pairs?: number
    doc_title?: string
    save_as_custom?: boolean
    dataset_name?: string
  }) =>
    request<{ qa_pairs: EvalQAPair[]; count: number; saved: boolean; dataset_name: string | null }>(
      '/qa/generate',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  qaDatasetSummary: () =>
    request<{
      active_source: string
      active_count: number
      builtin_count: number
      custom_count: number
      custom_updated_at: string | null
      custom_name: string | null
    }>('/qa/dataset/summary'),

  papersFetch: (params: {
    paperId?: string
    allArxiv?: boolean
    fullText?: boolean
    force?: boolean
  }) => {
    const q = new URLSearchParams()
    if (params.paperId) q.set('paper_id', params.paperId)
    if (params.allArxiv) q.set('all_arxiv', 'true')
    if (params.fullText) q.set('full_text', 'true')
    if (params.force) q.set('force', 'true')
    return request<{ results: Array<{ id: string; status: string; path?: string; error?: string }> }>(
      `/papers/fetch?${q}`,
      { method: 'POST' }
    )
  },

  papersChunk: (params: { strategy: string; paperIds?: string; fetchIfMissing?: boolean }) => {
    const q = new URLSearchParams({ strategy: params.strategy })
    if (params.paperIds) q.set('paper_ids', params.paperIds)
    if (params.fetchIfMissing === false) q.set('fetch_if_missing', 'false')
    return request<ChunkResult>(`/papers/chunk?${q}`, { method: 'POST' })
  },

  papersEval: (params: {
    strategy: string
    paperIds?: string
    topK?: number
    llmJudge?: boolean
    evalMode?: string
    qaPairs?: EvalQAPair[]
  }) => {
    const q = new URLSearchParams({ strategy: params.strategy })
    if (params.paperIds) q.set('paper_ids', params.paperIds)
    if (params.topK) q.set('top_k', String(params.topK))
    if (params.llmJudge) q.set('llm_judge', 'true')
    if (params.evalMode) q.set('eval_mode', params.evalMode)
    return request<EvalResult>(`/papers/eval?${q}`, {
      method: 'POST',
      body: params.qaPairs ? JSON.stringify(params.qaPairs) : undefined,
    })
  },

  // ── Workspace CRUD ──

  getWorkspaces: () =>
    request<{ workspaces: Array<{ id: string; name: string }> }>('/workspaces'),

  createWorkspace: (body: { id: string; name: string }) =>
    request<{ id: string; name: string }>('/workspaces', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteWorkspace: (id: string) =>
    request<{ ok: boolean }>(`/workspaces/${id}`, { method: 'DELETE' }),

  // ── Eval history ──

  evalHistory: (params?: { strategy?: string; limit?: number; run_name?: string }) => {
    const q = new URLSearchParams()
    if (params?.strategy) q.set('strategy', params.strategy)
    if (params?.limit) q.set('limit', String(params.limit))
    if (params?.run_name) q.set('run_name', params.run_name)
    const qs = q.toString()
    return request<{ runs: Array<EvalHistoryRun> }>(`/eval/history${qs ? `?${qs}` : ''}`)
  },

  evalTasks: () =>
    request<{ tasks: Array<import('./client').EvalTask> }>('/eval/tasks'),

  evalHistoryDetail: (runId: string) => {
    if (!runId) throw new Error('缺少 run_id')
    return request<EvalHistoryRun>(`/eval/history/${runId}`)
  },

  evalHistoryDelete: (runId: string) => {
    if (!runId) throw new Error('缺少 run_id')
    return request<{ ok: boolean }>(`/eval/history/${runId}`, { method: 'DELETE' })
  },

  // ── Vector indexes ──

  getIndexes: async () => {
    const data = await request<{ indexes: Array<Record<string, unknown>>; workspace?: string }>(
      '/indexes',
    )
    return {
      ...data,
      indexes: (data.indexes ?? [])
        .map(normalizeIndexEntry)
        .filter((i) => i.index_id),
    }
  },

  deleteIndex: (indexId: string) => {
    if (!indexId) throw new Error('缺少 index_id')
    return request<{ ok: boolean }>(`/indexes/${indexId}`, { method: 'DELETE' })
  },

  clearIndexes: () =>
    request<{ ok: boolean; deleted: number; workspace: string }>('/indexes', { method: 'DELETE' }),
}

export interface EvalHistoryRun {
  id: string
  workspace: string
  run_name?: string
  strategy: string
  recall_at_k: number
  judge_score?: number | null
  doc_title?: string
  created_at: string
  index_id?: string
}

export interface EvalTask {
  run_name: string
  run_count: number
  best_recall: number | null
  first_run: string
  last_run: string
}

export interface IndexEntry {
  index_id: string
  strategy: string
  chunk_count: number
  embedding_provider?: string
  run_name?: string
  created_at: string
}

/** API/SQLite 返回 `id`，前端统一为 `index_id` */
export function normalizeIndexEntry(raw: Record<string, unknown>): IndexEntry {
  return {
    index_id: String(raw.index_id ?? raw.id ?? '').trim(),
    strategy: String(raw.strategy ?? ''),
    chunk_count: Number(raw.chunk_count ?? 0),
    embedding_provider:
      raw.embedding_provider != null ? String(raw.embedding_provider) : undefined,
    run_name:
      raw.run_name != null ? String(raw.run_name) : undefined,
    created_at: String(raw.created_at ?? ''),
  }
}
