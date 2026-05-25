/** 解析 / 检索 / 向量库实验 API — 与分块共用 chunk_api（/api → 8765） */

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

async function expRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error((err as { detail?: string }).detail || res.statusText)
  }
  return res.json() as Promise<T>
}

// ── Parse ──

export interface ParserInfo {
  name: string
  description: string
  extensions: string[]
  optional?: boolean
  available?: boolean
  install_hint?: string | null
}

export interface ParseMetricRow {
  parser: string
  text_completeness: number
  table_structure_score: number
  heading_detection_score: number
  char_count: number
  table_count: number
  heading_count: number
  elapsed_ms: number
  error?: string | null
}

export interface ParseCompareResult {
  file_path: string
  doc_profile: string
  ranking: Array<{ parser: string; score: number; rank?: number }>
  metrics: ParseMetricRow[]
  previews: Array<{
    parser: string
    char_count: number
    table_count: number
    heading_count: number
    elapsed_ms: number
    error?: string | null
    text_preview: string
    /** 细节对比用全文（服务端可能截断） */
    text?: string
    text_truncated?: boolean
  }>
}

export interface OcrParserStatus {
  available: boolean
  install_hint: string | null
  provider?: string
  model?: string
  has_api_key?: boolean
}

export interface OcrParseStatus {
  ocr_local: OcrParserStatus
  ocr_api: OcrParserStatus
  max_pages: number
  dpi: number
  settings_path: string
}

export interface VlmParseStatus {
  configured: boolean
  provider: string
  model: string
  has_api_key: boolean
  max_pages: number
  settings_path: string
}

export const parseApi = {
  parsers: () => expRequest<{ parsers: ParserInfo[] }>('/parse/parsers'),
  ocrStatus: () => expRequest<OcrParseStatus>('/parse/ocr-status'),
  vlmStatus: () => expRequest<VlmParseStatus>('/parse/vlm-status'),
  run: (body: { file_path: string; parsers?: string[]; doc_profile?: string }) =>
    expRequest<ParseCompareResult>('/parse/run', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  batch: (body: {
    dir_path: string
    parsers?: string[]
    recursive?: boolean
    file_types?: string[]
  }) =>
    expRequest<{ count: number; results: ParseCompareResult[] }>('/parse/batch', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}

// ── Retrieval ──

export interface RetrievalMethodInfo {
  name: string
  description: string
}

export interface RetrievalEvalResult {
  method: string
  chunk_strategy: string
  top_k: number
  context_recall: number
  context_precision: number
  mrr: number
  hits: number
  total: number
  by_query_type: Record<string, Record<string, number>>
  elapsed_ms: number
  details: Array<{
    question: string
    query_type: string
    context_recall: boolean
    context_precision: number
    reciprocal_rank: number
    top_preview: string
  }>
}

export const retrievalApi = {
  methods: () => expRequest<{ methods: RetrievalMethodInfo[] }>('/retrieval/methods'),
  eval: (body: {
    text?: string
    local_dir?: string
    retrieval_method?: string
    chunk_strategy?: string
    qa_source?: string
    top_k?: number
    local_recursive?: boolean
    local_file_types?: string[]
  }) =>
    expRequest<RetrievalEvalResult>('/retrieval/eval', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  compare: (body: {
    text?: string
    local_dir?: string
    methods?: string[]
    chunk_strategy?: string
    qa_source?: string
    top_k?: number
    local_recursive?: boolean
    local_file_types?: string[]
  }) =>
    expRequest<{ results: RetrievalEvalResult[] }>('/retrieval/compare', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}

// ── Vector store ──

export interface VStoreBackendInfo {
  provider: string
  index_type: string
  description: string
}

export interface VStoreBenchRow {
  provider: string
  index_type: string
  vector_count: number
  build_ms: number
  query_p50_ms: number
  query_p99_ms: number
  memory_mb: number | null
  filter_slowdown_ratio: number | null
  error?: string | null
}

export interface VStoreBenchResult {
  vector_counts: number[]
  elapsed_ms: number
  rows: VStoreBenchRow[]
}

export const vstoreApi = {
  backends: () => expRequest<{ backends: VStoreBackendInfo[] }>('/vstore/backends'),
  benchmark: (body: { vector_counts?: number[]; providers?: string[] }) =>
    expRequest<VStoreBenchResult>('/vstore/benchmark', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}
