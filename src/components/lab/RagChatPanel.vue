<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { api, type IndexEntry } from '@/api/client'
import { useExperiment } from '@/composables/useExperiment'
import { useRagChat } from '@/composables/useRagChat'
import type { SessionState, ChatMessage } from '@/composables/useRagChat'
import IndexMultiSelect from '@/components/lab/IndexMultiSelect.vue'
import { renderMarkdown } from '@/utils/markdown'

const props = defineProps<{ indexId?: string | null }>()

const { state, resolveCorpus } = useExperiment()
const {
  sessions,
  activeStrategy,
  topK,
  indexedStrategies,
  buildIndex,
  loadMultipleIndexes,
  broadcastMessage,
  sendMessage,
  clearAllSessions,
  ensureSession,
} = useRagChat()

const input = ref('')
const buildStrategy = ref('recursive_baseline')
const showManualCreate = ref(false)
const starting = ref(false)

const indexes = ref<IndexEntry[]>([])
const indexesLoading = ref(false)
const selectedIds = ref<string[]>([])

const columnKeys = computed(() => indexedStrategies())
const isCompareMode = computed(() => columnKeys.value.length > 1)
const arenaScrollRef = ref<HTMLElement | null>(null)

/** Turn-based view: group messages by round across all columns for row-level height alignment */
interface TurnAnswer {
  key: string
  label: string
  colIdx: number
  message: ChatMessage | null
  chunkCount: number
}

interface Turn {
  question: ChatMessage
  answers: TurnAnswer[]
}

const turns = computed<Turn[]>(() => {
  const totalMessages = Math.max(0, ...columnKeys.value.map((k) => {
    return sessions.get(k)?.messages?.length ?? 0
  }))
  const result: Turn[] = []
  for (let i = 0; i < totalMessages; i += 2) {
    const userMsg = columnKeys.value
      .map((k) => sessions.get(k)?.messages?.[i])
      .find((m) => m?.role === 'user')
    if (!userMsg) continue
    const answers: TurnAnswer[] = columnKeys.value.map((key, colIdx) => {
      const s = sessions.get(key)
      return {
        key,
        label: sessionLabel(key),
        colIdx,
        message: s?.messages?.[i + 1] ?? null,
        chunkCount: s?.chunkCount ?? 0,
      }
    })
    result.push({ question: userMsg, answers })
  }
  return result
})

const latestChattingAnswers = computed(() => {
  return columnKeys.value.map((key, colIdx) => {
    const s = sessions.get(key)
    if (!s?.chatting) return null
    return { key, label: sessionLabel(key), colIdx, chunkCount: s.chunkCount ?? 0 }
  })
})
const hasActiveChatting = computed(() => latestChattingAnswers.value.some(Boolean))
const anyChatting = computed(() =>
  columnKeys.value.some((k) => sessions.get(k)?.chatting),
)

/** Source chunk expansion state */
const expandedSources = ref(new Set<string>())
function toggleSource(srcKey: string) {
  const next = new Set(expandedSources.value)
  if (next.has(srcKey)) next.delete(srcKey)
  else next.add(srcKey)
  expandedSources.value = next
}
function truncateSource(text: string, max = 30): string {
  return text.length > max ? text.slice(0, max) + '…' : text
}

async function fetchIndexes() {
  indexesLoading.value = true
  try {
    const data = await api.getIndexes()
    indexes.value = data.indexes ?? []
  } catch {
    indexes.value = []
  } finally {
    indexesLoading.value = false
  }
}

async function startChat() {
  if (!selectedIds.value.length || starting.value) return
  const entries: Array<{ index_id: string; strategy: string; chunk_count: number }> = []
  for (const id of selectedIds.value) {
    const idx = indexes.value.find((i) => i.index_id === id)
    if (idx) entries.push({ index_id: idx.index_id, strategy: idx.strategy, chunk_count: idx.chunk_count })
  }
  if (!entries.length) return

  starting.value = true
  try {
    await Promise.all(
      entries.map((e) => buildIndex('', e.strategy, '', e.index_id)),
    )
  } finally {
    starting.value = false
  }
}

const strategyOptions = computed(() =>
  state.selectedStrategies.length ? state.selectedStrategies : state.strategies.map((s) => s.name),
)

function sessionLabel(key: string): string {
  return sessions.get(key)?.strategy ?? key
}

function sessionFor(key: string): SessionState | undefined {
  return sessions.get(key)
}

watch(() => props.indexId, async (id) => {
  if (!id) return
  const idx = indexes.value.find((i) => i.index_id === id)
  if (idx) {
    await buildIndex('', idx.strategy, '', idx.index_id)
  } else {
    loadMultipleIndexes([{ index_id: id, strategy: 'from-index', chunk_count: 0 }])
  }
})

async function onIndex() {
  const strategy = buildStrategy.value || state.selectedStrategies[0]
  if (!strategy) return
  ensureSession(strategy)
  const text = await resolveCorpus()
  await buildIndex(text, strategy)
}

async function onSend() {
  const msg = input.value
  input.value = ''
  if (columnKeys.value.length > 1) {
    await broadcastMessage(msg)
  } else if (columnKeys.value[0]) {
    activeStrategy.value = columnKeys.value[0]
    await sendMessage(msg)
  }
  await nextTick()
  scrollAllColumns()
}

function onClear() {
  clearAllSessions()
  selectedIds.value = []
}

function scrollAllColumns() {
  requestAnimationFrame(() => {
    const el = arenaScrollRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

onMounted(() => {
  if (state.selectedStrategies[0]) buildStrategy.value = state.selectedStrategies[0]
  fetchIndexes()
})

watch(() => state.selectedStrategies[0], (s) => { if (s) buildStrategy.value = s })
</script>

<template>
  <div class="rag-chat">
    <header v-if="columnKeys.length" class="rag-toolbar">
      <div class="rag-toolbar-left">
        <span v-if="isCompareMode" class="arena-badge">对比模式 · {{ columnKeys.length }} 路</span>
        <label class="tool-field">
          <span>Top-K</span>
          <input v-model.number="topK" type="number" min="1" max="20" class="topk-input" />
        </label>
      </div>
      <div class="rag-toolbar-right">
        <button type="button" class="btn-ghost btn-sm" @click="onClear">清除全部</button>
      </div>
    </header>

    <div v-if="columnKeys.some((k) => sessions.get(k)?.error)" class="rag-errors">
      <p v-for="key in columnKeys" :key="'err-' + key">
        <span v-if="sessions.get(key)?.error" class="rag-error-item">
          <strong class="mono">{{ sessionLabel(key) }}</strong> — {{ sessions.get(key)!.error }}
        </span>
      </p>
    </div>

    <div class="chat-body">
      <!-- 空状态 -->
      <div v-if="!columnKeys.length" class="chat-empty-state">
        <div class="chat-empty-card">
          <div class="chat-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>

          <template v-if="indexes.length || indexesLoading">
            <h3 class="chat-empty-title">选择 Chunk 索引进行对比</h3>
            <p class="chat-empty-desc">
              勾选 2 个及以上索引，并排对比各策略的检索与回答（类似 Arena 双栏）。
            </p>

            <IndexMultiSelect
              v-model="selectedIds"
              :indexes="indexes"
              :loading="indexesLoading"
              placeholder="点击选择索引（支持多选）"
              :max="6"
            />

            <button
              type="button"
              class="btn-primary chat-start-btn"
              :disabled="!selectedIds.length || indexesLoading || starting"
              @click="startChat"
            >
              {{ starting ? '加载索引中…' : selectedIds.length ? `开始对比 · ${selectedIds.length} 路` : '请先选择索引' }}
            </button>

            <button type="button" class="btn-link btn-xs" @click="showManualCreate = !showManualCreate">
              {{ showManualCreate ? '收起手动创建' : '或从语料手动建立索引' }}
            </button>

            <div v-if="showManualCreate" class="manual-create">
              <div class="manual-create-bar">
                <label class="tool-field">
                  <span>策略</span>
                  <select v-model="buildStrategy" class="select-sm">
                    <option v-for="s in strategyOptions" :key="s" :value="s">{{ s }}</option>
                  </select>
                </label>
                <button type="button" class="btn-primary btn-sm" @click="onIndex">建立索引</button>
              </div>
            </div>
          </template>

          <template v-else>
            <h3 class="chat-empty-title">尚无向量索引</h3>
            <p class="chat-empty-desc">请先在「策略对比」完成评测并保存索引，或在此手动从语料建立。</p>
            <button type="button" class="btn-primary btn-sm" @click="showManualCreate = true">手动创建索引</button>
            <div v-if="showManualCreate" class="manual-create">
              <div class="manual-create-bar">
                <label class="tool-field">
                  <span>策略</span>
                  <select v-model="buildStrategy" class="select-sm">
                    <option v-for="s in strategyOptions" :key="s" :value="s">{{ s }}</option>
                  </select>
                </label>
                <button type="button" class="btn-primary btn-sm" @click="onIndex">建立索引</button>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- Arena 并排对比（行对齐：每轮 Q&A 高度一致） -->
      <div v-else class="arena-wrap">
        <!-- 列头（sticky） -->
        <div class="arena-col-headers" :style="{ gridTemplateColumns: `100px repeat(${columnKeys.length}, 1fr)` }">
          <div class="arena-hdr-spacer" aria-hidden="true">提问</div>
          <div
            v-for="key in columnKeys"
            :key="'hdr-' + key"
            class="arena-hdr-cell"
          >
            <span class="arena-col-dot" />
            <strong>{{ sessionLabel(key) }}</strong>
            <span class="mono arena-hdr-meta">{{ sessionFor(key)?.chunkCount ?? 0 }} chunks</span>
          </div>
        </div>

        <!-- 可滚动的轮次区 -->
        <div class="arena-turns" ref="arenaScrollRef">
          <!-- 空态 -->
          <div v-if="!turns.length && !hasActiveChatting" class="arena-turn-empty">
            <p class="arena-col-hint">发送问题后在此对比各策略回答</p>
          </div>

          <!-- 已完成的轮次 -->
          <div
            v-for="(turn, ti) in turns"
            :key="ti"
            class="arena-turn"
          >
            <div class="arena-turn-q">
              <span class="arena-msg-role">你</span>
              <p class="arena-turn-q-text">{{ turn.question.content }}</p>
            </div>
            <div
              class="arena-turn-a-grid"
              :style="{ gridTemplateColumns: `repeat(${columnKeys.length}, 1fr)` }"
            >
              <div
                v-for="ans in turn.answers"
                :key="ans.key"
                class="arena-turn-a-cell"
              >
                <article class="arena-msg assistant">
                  <span class="arena-msg-role">助手 {{ String.fromCharCode(65 + ans.colIdx) }}</span>
                  <p class="arena-msg-text" v-html="renderMarkdown(ans.message?.content ?? '')"></p>
                  <div v-if="ans.message?.sources?.length" class="chat-sources">
                    <div class="chat-sources-header">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                      <span>检索引用 · {{ ans.message.sources.length }} 条</span>
                    </div>
                    <ul class="chat-sources-list">
                      <li v-for="s in ans.message.sources" :key="s.index">
                        <span class="chat-source-idx">{{ s.index }}</span>
                        <span class="chat-source-text">
                          <span v-if="expandedSources.has(ans.key + '-' + ti + '-' + s.index)">{{ s.content }}</span>
                          <span v-else>{{ truncateSource(s.content) }}</span>
                          <button
                            v-if="s.content.length > 30"
                            type="button"
                            class="source-toggle"
                            @click="toggleSource(ans.key + '-' + ti + '-' + s.index)"
                          >
                            {{ expandedSources.has(ans.key + '-' + ti + '-' + s.index) ? '收起' : '展开' }}
                          </button>
                        </span>
                      </li>
                    </ul>
                  </div>
                </article>
              </div>
            </div>
          </div>

          <!-- 进行中的提问 -->
          <div v-if="hasActiveChatting" class="arena-turn">
            <div class="arena-turn-q">
              <span class="arena-msg-role">你</span>
              <p class="arena-turn-q-text" style="opacity:0.5">{{ input }}</p>
            </div>
            <div
              class="arena-turn-a-grid"
              :style="{ gridTemplateColumns: `repeat(${columnKeys.length}, 1fr)` }"
            >
              <div
                v-for="c in latestChattingAnswers"
                :key="'chat-' + (c?.key ?? 'empty')"
                class="arena-turn-a-cell"
              >
                <article v-if="c" class="arena-msg assistant">
                  <span class="arena-msg-role">助手 {{ String.fromCharCode(65 + c.colIdx) }}</span>
                  <p class="arena-msg-text chat-typing">思考中…</p>
                </article>
                <article v-else class="arena-msg assistant" style="opacity:0.35">
                  <span class="arena-msg-role">助手 —</span>
                  <p class="arena-msg-text">—</p>
                </article>
              </div>
            </div>
          </div>
        </div>
      <form class="chat-input-row" @submit.prevent="onSend">
        <input
          v-model="input"
          type="text"
          class="chat-input"
          :placeholder="isCompareMode ? '输入问题，同时发送到全部策略列…' : '输入问题…'"
          :disabled="anyChatting"
        />
        <button
          type="submit"
          class="btn-primary chat-send-btn"
          :disabled="anyChatting || !input.trim()"
        >
          {{ anyChatting ? '发送中…' : isCompareMode ? '发送到全部' : '发送' }}
        </button>
      </form>
    </div>
  </div>
  </div>
</template>

<style scoped>
.rag-chat {
  padding: var(--space-4) var(--space-5) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1;
  min-height: 0;
  max-height: 100%;
}

.rag-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
  padding: var(--space-3) var(--space-4);
  background: var(--bg-panel);
  border-radius: var(--radius);
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.rag-toolbar-left,
.rag-toolbar-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.arena-badge {
  font-size: 0.6875rem;
  font-weight: 600;
  padding: 0.2rem 0.55rem;
  border-radius: var(--radius-full);
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid rgba(45, 212, 191, 0.2);
}

.tool-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-dim);
}

.topk-input {
  width: 56px;
  min-height: 36px;
  font-size: 0.8125rem;
  text-align: center;
  font-family: var(--mono);
}

.rag-errors {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex-shrink: 0;
}

.rag-error-item {
  margin: 0;
  padding: 0.45rem 0.65rem;
  font-size: 0.75rem;
  color: var(--danger);
  background: rgba(251, 113, 133, 0.08);
  border-radius: var(--radius-xs);
  border: 1px solid rgba(251, 113, 133, 0.15);
}

.chat-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  gap: var(--space-3);
}

/* ── Arena 行对齐 ── */
.arena-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* ── 列头（sticky top） ── */
.arena-col-headers {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3) var(--space-2) 0;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
  align-items: center;
}

.arena-hdr-spacer {
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--text-dim);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding-left: var(--space-3);
}

.arena-hdr-cell {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  overflow: hidden;
}

.arena-hdr-cell strong {
  font-size: 0.8125rem;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arena-hdr-meta {
  font-size: 0.625rem;
  color: var(--text-dim);
  flex-shrink: 0;
}

.arena-col-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 8px rgba(45, 212, 191, 0.45);
  flex-shrink: 0;
}

/* ── 轮次滚动区 ── */
.arena-turns {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3) var(--space-5);
}

.arena-turn-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ── 单轮 ── */
.arena-turn {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--bg-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
}

/* 提问行 */
.arena-turn-q {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: var(--space-2) var(--space-3);
  background: var(--bg-panel);
  border-radius: var(--radius-xs);
  border-left: 3px solid var(--accent);
}

.arena-turn-q-text {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--text);
  flex: 1;
}

/* 回答栅格（各策略并排） */
.arena-turn-a-grid {
  display: grid;
  gap: var(--space-2);
  align-items: stretch;
}

.arena-turn-a-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.arena-turn-a-cell > .arena-msg {
  flex: 1;
}

.arena-col-hint {
  margin: auto;
  text-align: center;
  font-size: 0.75rem;
  color: var(--text-dim);
  line-height: 1.5;
  padding: var(--space-6) var(--space-3);
}

.arena-msg {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  line-height: 1.55;
  flex-shrink: 0;
}

.arena-msg.user {
  background: var(--accent-soft);
  border: 1px solid rgba(45, 212, 191, 0.2);
}

.arena-msg.assistant {
  background: var(--bg-panel-elevated);
  border: 1px solid var(--border-subtle);
}

.arena-msg-role {
  display: block;
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-dim);
  margin-bottom: 0.3rem;
}

.arena-msg-text {
  margin: 0;
  line-height: 1.6;
}

/* Markdown rendered content */
.arena-msg-text :deep(p) {
  margin: 0.25em 0;
}

.arena-msg-text :deep(strong) {
  font-weight: 700;
  color: var(--text);
}

.arena-msg-text :deep(em) {
  font-style: italic;
}

.arena-msg-text :deep(code) {
  font-family: var(--mono);
  font-size: 0.75rem;
  padding: 0.1em 0.35em;
  background: rgba(45, 212, 191, 0.1);
  border: 1px solid rgba(45, 212, 191, 0.15);
  border-radius: 3px;
  color: var(--accent);
}

.arena-msg-text :deep(pre) {
  margin: 0.4em 0;
  padding: 0.6em 0.75em;
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-xs);
  overflow-x: auto;
}

.arena-msg-text :deep(pre code) {
  padding: 0;
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 0.75rem;
  line-height: 1.55;
}

.arena-msg-text :deep(ul),
.arena-msg-text :deep(ol) {
  margin: 0.2em 0;
  padding-left: 1.2em;
}

.arena-msg-text :deep(li) {
  margin: 0.1em 0;
}

.arena-msg-text :deep(h1),
.arena-msg-text :deep(h2),
.arena-msg-text :deep(h3),
.arena-msg-text :deep(h4) {
  margin: 0.4em 0 0.2em;
  color: var(--text);
  font-weight: 700;
  line-height: 1.3;
}

.arena-msg-text :deep(h1) { font-size: 1.05rem; }
.arena-msg-text :deep(h2) { font-size: 0.95rem; }
.arena-msg-text :deep(h3) { font-size: 0.85rem; }

.arena-msg-text :deep(blockquote) {
  margin: 0.3em 0;
  padding: 0.3em 0.6em;
  border-left: 3px solid var(--accent);
  color: var(--text-dim);
  font-style: italic;
}

.arena-msg-text :deep(hr) {
  border: none;
  border-top: 1px solid var(--border-subtle);
  margin: 0.5em 0;
}

.arena-msg-text :deep(a) {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.chat-typing {
  opacity: 0.6;
}

.chat-sources {
  margin-top: var(--space-3);
  padding-top: var(--space-2);
  border-top: 1px solid var(--border-subtle);
}

.chat-sources-header {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--accent);
  margin-bottom: 0.5rem;
}

.chat-sources-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.chat-sources-list li {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  font-size: 0.75rem;
  padding: 0.35rem 0.5rem;
  background: rgba(45, 212, 191, 0.04);
  border-radius: 4px;
  border: 1px solid rgba(45, 212, 191, 0.08);
  line-height: 1.45;
}

.chat-source-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.5625rem;
  font-family: var(--mono);
  font-weight: 700;
  flex-shrink: 0;
}

.chat-source-text {
  color: var(--text-secondary);
  word-break: break-word;
}

.source-toggle {
  display: inline;
  padding: 0;
  margin-left: 0.35rem;
  border: none;
  background: none;
  color: var(--accent);
  font-size: 0.6875rem;
  cursor: pointer;
  white-space: nowrap;
  opacity: 0.8;
  transition: opacity 0.12s;
}

.source-toggle:hover {
  opacity: 1;
  text-decoration: underline;
}

/* Empty state */
.chat-empty-state {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: var(--space-6) var(--space-4);
  overflow: visible;
}

.chat-empty-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-3);
  width: 100%;
  max-width: 440px;
  padding: var(--space-6) var(--space-5);
  text-align: center;
  background: var(--bg-panel);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
  overflow: visible;
}

.chat-empty-card > .chat-empty-icon,
.chat-empty-card > .chat-empty-title,
.chat-empty-card > .chat-empty-desc {
  align-self: center;
}

.chat-empty-icon {
  color: var(--accent);
  opacity: 0.75;
}

.chat-empty-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.chat-empty-desc {
  font-size: 0.8125rem;
  color: var(--text-dim);
  line-height: 1.55;
  margin: 0;
}

.chat-start-btn {
  width: 100%;
  min-height: 44px;
  margin-top: var(--space-1);
}

.manual-create {
  width: 100%;
  margin-top: var(--space-1);
}

.manual-create-bar {
  display: flex;
  align-items: flex-end;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background: var(--bg-inset);
  border: 1px dashed var(--border);
  border-radius: var(--radius-sm);
}

.chat-input-row {
  display: flex;
  gap: var(--space-3);
  flex-shrink: 0;
  padding: var(--space-3);
  background: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius);
}

.chat-input {
  flex: 1;
  min-height: 44px;
  font-size: 0.9375rem;
}

.chat-send-btn {
  min-height: 44px;
  padding-left: 1.1rem;
  padding-right: 1.1rem;
  white-space: nowrap;
}

.btn-sm {
  min-height: 34px;
  font-size: 0.75rem;
  padding: 0.3rem 0.75rem;
}

.btn-link.btn-xs {
  font-size: 0.6875rem;
  padding: 0;
  background: none;
  color: var(--accent);
  min-height: auto;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.btn-link.btn-xs:hover {
  color: var(--accent-2);
}
</style>
