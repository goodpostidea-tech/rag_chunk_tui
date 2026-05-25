import { reactive, ref } from 'vue'
import { api } from '@/api/client'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: Array<{ index: number; content: string; char_length: number }>
}

export interface SessionState {
  sessionId: string | null
  chunkCount: number
  messages: ChatMessage[]
  indexing: boolean
  chatting: boolean
  error: string | null
  indexId?: string | null
  /** Tab 展示名（从索引加载时为 strategy） */
  strategy?: string
}

function freshSession(): SessionState {
  return {
    sessionId: null,
    chunkCount: 0,
    messages: [],
    indexing: false,
    chatting: false,
    error: null,
  }
}

const sessions = reactive(new Map<string, SessionState>())
const activeStrategy = ref('')
const topK = ref(5)

export function useRagChat() {
  function ensureSession(strategy: string): SessionState {
    if (!sessions.has(strategy)) {
      sessions.set(strategy, freshSession())
    }
    return sessions.get(strategy)!
  }

  function currentSession(): SessionState | null {
    if (!activeStrategy.value) return null
    return sessions.get(activeStrategy.value) ?? null
  }

  const indexedStrategies = () =>
    [...sessions.entries()]
      .filter(([, s]) => s.sessionId)
      .map(([name]) => name)

  function switchStrategy(name: string) {
    activeStrategy.value = name
    ensureSession(name)
  }

  /** Load from existing persistent index — session key = index_id（避免同 strategy 覆盖） */
  function loadExistingIndex(indexId: string, strategy: string, chunkCount: number): void {
    const s = ensureSession(indexId)
    s.error = null
    s.indexing = false
    s.messages = []
    s.strategy = strategy
    s.sessionId = `idx:${indexId}:${strategy}`
    s.chunkCount = chunkCount
    s.indexId = indexId
  }

  async function buildIndex(
    text: string,
    strategy: string,
    docTitle = '',
    indexId?: string,
  ): Promise<void> {
    const key = indexId ?? strategy
    const s = ensureSession(key)
    s.strategy = strategy
    s.error = null
    s.indexing = true
    s.messages = []
    try {
      const body: Record<string, unknown> = indexId
        ? { index_id: indexId, strategy }
        : { text, strategy, doc_title: docTitle }
      const res = await api.ragIndex(body as Parameters<typeof api.ragIndex>[0])
      s.sessionId = res.session_id
      s.chunkCount = res.chunk_count
      s.indexId = indexId ?? null
      activeStrategy.value = key
    } catch (e) {
      s.error = e instanceof Error ? e.message : String(e)
      s.sessionId = null
    } finally {
      s.indexing = false
    }
  }

  async function sendMessage(message: string): Promise<void> {
    const s = currentSession()
    if (!s?.sessionId) {
      if (s) s.error = '请先建立知识库索引'
      return
    }
    const q = message.trim()
    if (!q) return

    s.error = null
    s.messages.push({ role: 'user', content: q })
    s.chatting = true
    try {
      const res = await api.ragChat({
        session_id: s.sessionId,
        message: q,
        top_k: topK.value,
        ...(s.indexId && { index_id: s.indexId }),
      })
      s.messages.push({
        role: 'assistant',
        content: res.answer,
        sources: res.sources,
      })
    } catch (e) {
      s.error = e instanceof Error ? e.message : String(e)
      s.messages.pop()
    } finally {
      s.chatting = false
    }
  }

  function clearSession(strategy?: string) {
    const key = strategy ?? activeStrategy.value
    if (key && sessions.has(key)) {
      sessions.delete(key)
    }
    if (key === activeStrategy.value) {
      const remaining = indexedStrategies()
      activeStrategy.value = remaining[0] ?? ''
    }
  }

  /** Load multiple existing indexes at once (no API call). */
  function loadMultipleIndexes(entries: Array<{ index_id: string; strategy: string; chunk_count: number }>): void {
    for (const e of entries) {
      loadExistingIndex(e.index_id, e.strategy, e.chunk_count)
    }
    if (entries.length > 0 && !activeStrategy.value) {
      activeStrategy.value = entries[0].index_id
    }
  }

  /** Send the same message to all active sessions and return when all done. */
  async function broadcastMessage(message: string): Promise<void> {
    const q = message.trim()
    if (!q) return

    const active = indexedStrategies().map((name) => sessions.get(name)!).filter(Boolean)
    if (!active.length) return

    // Push user message to all sessions first (optimistic)
    for (const s of active) {
      s.error = null
      s.messages.push({ role: 'user', content: q })
      s.chatting = true
    }

    const names = indexedStrategies()
    await Promise.all(
      names.map(async (name) => {
        const s = sessions.get(name)!
        try {
          const res = await api.ragChat({
            session_id: s.sessionId!,
            message: q,
            top_k: topK.value,
            ...(s.indexId && { index_id: s.indexId }),
          })
          s.messages.push({
            role: 'assistant',
            content: res.answer,
            sources: res.sources,
          })
        } catch (e) {
          s.error = e instanceof Error ? e.message : String(e)
          const last = s.messages[s.messages.length - 1]
          if (last?.role === 'user') s.messages.pop()
        } finally {
          s.chatting = false
        }
      }),
    )
  }

  /** Clear all sessions */
  function clearAllSessions() {
    sessions.clear()
    activeStrategy.value = ''
  }

  return {
    sessions,
    activeStrategy,
    topK,
    currentSession,
    indexedStrategies,
    switchStrategy,
    buildIndex,
    loadExistingIndex,
    loadMultipleIndexes,
    sendMessage,
    broadcastMessage,
    clearSession,
    clearAllSessions,
    ensureSession,
  }
}
