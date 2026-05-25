<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useSettings } from '@/composables/useSettings'
import { api } from '@/api/client'
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue'
import type { SettingGroup, TestConnectionResult } from '@/types/settings'
import providerData from '@/types/llm_providers_models.json'

/* ── Provider/model JSON types ── */

interface ModelInfo {
  model_id: string
  model_name: string
  type: string
  tags: string[]
  context_window?: number
  dimensions?: number
  note: string
}

interface ProviderInfo {
  provider_id: string
  provider_name: string
  provider_logo: string
  base_url: string
  website: string
  models: ModelInfo[]
}

const providers = providerData as ProviderInfo[]

/* ROBIN Backend provider value → JSON provider_id */
const PROVIDER_MAP: Record<string, string> = {
  openai: 'openai',
  anthropic: 'anthropic',
  deepseek: 'deepseek',
  mistral: 'mistral',
  qwen: 'qwen',
  dashscope: 'qwen',
}

function getJsonProvider(backendProvider: string): ProviderInfo | undefined {
  const jsonId = PROVIDER_MAP[backendProvider] ?? backendProvider
  return providers.find((p) => p.provider_id === jsonId)
}

function getModelsForProvider(backendProvider: string): ModelInfo[] {
  const provider = getJsonProvider(backendProvider)
  if (!provider) return []
  return provider.models
}

function getBaseUrl(backendProvider: string): string | null {
  return getJsonProvider(backendProvider)?.base_url ?? null
}

/* LXC ── Settings composable ── */

import type { SettingsSubId } from '@/config/navigation'

const props = defineProps<{ sub: string }>()
const emit = defineEmits<{ navigate: [route: string] }>()

const { settings, loading, error, saveMessage, load, save, reset } = useSettings()

const allowedGroups: SettingsSubId[] = [
  'llm',
  'vision',
  'ocr',
  'embedding',
  'vectorstore',
  'observability',
  'chunk',
  'eval',
]
const activeGroup = computed(() =>
  allowedGroups.includes(props.sub as SettingsSubId) ? props.sub : 'llm'
)
const form = reactive<Record<string, unknown>>({})
const showSecrets = reactive<Record<string, boolean>>({})
const testResults = reactive<Record<string, TestConnectionResult | null>>({})
const testing = reactive<Record<string, boolean>>({})

onMounted(load)

watch(
  () => settings.value?.values,
  (vals) => {
    if (!vals) return
    for (const [k, v] of Object.entries(vals)) {
      if (!k.endsWith('_set')) form[k] = v
    }
    // Auto-fill empty model defaults after settings load
    for (const modelKey of [
      'chunk_llm_model',
      'parse_vlm_model',
      'parse_ocr_api_model',
      'chunk_embedding_model',
      'eval_judge_llm_model',
    ]) {
      if (!form[modelKey]) {
        const available = availableModels(modelKey)
        if (available.length > 0) form[modelKey] = available[0].model_id
      }
    }
  },
  { immediate: true, deep: true }
)

/* Auto-fill API base when provider changes, but never overwrite custom proxies */
function isKnownBaseUrl(url: string): boolean {
  return providers.some((p) => p.base_url === url)
}

watch(
  () => form,
  () => {
    // LLM
    const llmProv = String(form.chunk_llm_provider ?? '')
    const llmBase = getBaseUrl(llmProv)
    const curLlmBase = String(form.chunk_llm_api_base ?? '')
    if (llmBase && curLlmBase !== llmBase && (!curLlmBase || isKnownBaseUrl(curLlmBase))) {
      form.chunk_llm_api_base = llmBase
    }
    // Embedding
    const embProv = String(form.chunk_embedding_provider ?? '')
    const embBase = getBaseUrl(embProv)
    const curEmbBase = String(form.chunk_embedding_api_base ?? '')
    if (embBase && curEmbBase !== embBase && (!curEmbBase || isKnownBaseUrl(curEmbBase))) {
      form.chunk_embedding_api_base = embBase
    }
    const vlmProv = String(form.parse_vlm_provider ?? '')
    const vlmBase = getBaseUrl(vlmProv)
    const curVlmBase = String(form.parse_vlm_api_base ?? '')
    if (vlmBase && curVlmBase !== vlmBase && (!curVlmBase || isKnownBaseUrl(curVlmBase))) {
      form.parse_vlm_api_base = vlmBase
    }
    const ocrProv = String(form.parse_ocr_api_provider ?? '')
    const ocrBase = getBaseUrl(ocrProv)
    const curOcrBase = String(form.parse_ocr_api_base ?? '')
    if (ocrBase && curOcrBase !== ocrBase && (!curOcrBase || isKnownBaseUrl(curOcrBase))) {
      form.parse_ocr_api_base = ocrBase
    }
  },
  { deep: true }
)

/* Clear model when provider changes and current model is invalid for the new provider */
watch(
  () => [
    form.chunk_llm_provider,
    form.parse_vlm_provider,
    form.parse_ocr_api_provider,
    form.chunk_embedding_provider,
    form.eval_judge_llm_provider,
  ],
  () => {
    for (const modelKey of [
      'chunk_llm_model',
      'parse_vlm_model',
      'parse_ocr_api_model',
      'chunk_embedding_model',
      'eval_judge_llm_model',
    ]) {
      const available = availableModels(modelKey)
      const current = String(form[modelKey] ?? '')
      const isValid = current && available.length > 0 && available.some((m) => m.model_id === current)
      if (!isValid) {
        // Auto-select first available model as default
        form[modelKey] = available.length > 0 ? available[0].model_id : ''
      }
    }
  }
)

const groups = computed(() => settings.value?.groups ?? [])

const currentGroup = computed(
  () => groups.value.find((g) => g.id === activeGroup.value) ?? groups.value[0]
)

/* ── Provider & model helpers per field ── */

/** Backend-only providers not in JSON */
const BACKEND_ONLY: ProviderInfo[] = []

function providerKeyForModel(fieldKey: string): string {
  return fieldKey.replace('_model', '_provider')
}

function isJsonProvider(fieldKey: string): boolean {
  return (
    fieldKey.includes('llm')
    || fieldKey.includes('parse_vlm')
    || fieldKey.includes('parse_ocr_api')
    || fieldKey.includes('embedding')
    || fieldKey.includes('eval_judge')
  )
}

function isAzureOcrApi(): boolean {
  return String(form.parse_ocr_api_provider ?? '').toLowerCase() === 'azure'
}

function isMultimodalOcrApi(): boolean {
  const p = String(form.parse_ocr_api_provider ?? '').toLowerCase()
  return ['alibaba', 'dashscope', 'qwen', 'openai', 'google', 'openai_compatible'].includes(p)
}

function isVisionField(fieldKey: string): boolean {
  return fieldKey.includes('parse_vlm')
}

function isJudgeField(fieldKey: string): boolean {
  return fieldKey.includes('eval_judge')
}

/** JSON-backed providers for LLM / Embedding / Judge fields */
function providerOptionsFor(fieldKey: string): ProviderInfo[] {
  const isEmbedding = fieldKey.includes('embedding')
  const isJudge = isJudgeField(fieldKey)
  const isVision = isVisionField(fieldKey)
  const jsonProviders = isEmbedding
    ? providers.filter((p) => p.models.some((m) => m.type === 'embedding'))
    : isVision
      ? providers.filter((p) =>
          p.models.some((m) => m.type === 'multimodal' || m.tags?.includes('vision'))
        )
      : isJudge
        ? providers.filter((p) => p.models.some((m) => m.type === 'language' || m.type === 'multimodal'))
        : providers.filter((p) => p.models.some((m) => m.type === 'language' || m.type === 'multimodal'))
  // Add backend-only providers
  const extra = BACKEND_ONLY.filter((bp) => {
    if (isEmbedding) return bp.provider_id === 'huggingface'
    return false
  })
  return [...jsonProviders, ...extra]
}

function availableModels(fieldKey: string): ModelInfo[] {
  const pKey = providerKeyForModel(fieldKey)
  const backendProvider = String(form[pKey] ?? '')
  const allModels = getModelsForProvider(backendProvider)
  // Filter by type for embedding vs language
  if (pKey.includes('embedding')) {
    return allModels.filter((m) => m.type === 'embedding')
  }
  if (pKey.includes('parse_vlm') || (pKey.includes('parse_ocr_api') && isMultimodalOcrApi())) {
    return allModels.filter((m) => m.type === 'multimodal' || m.tags?.includes('vision'))
  }
  // LLM / Judge: language + multimodal
  return allModels.filter((m) => m.type === 'language' || m.type === 'multimodal')
}

function selectedModelInfo(fieldKey: string): ModelInfo | undefined {
  return availableModels(fieldKey).find((m) => m.model_id === String(form[fieldKey] ?? ''))
}

function hasModelDropdown(fieldKey: string): boolean {
  if (fieldKey === 'parse_ocr_api_model' && isAzureOcrApi()) return false
  const pKey = providerKeyForModel(fieldKey)
  if (!(pKey in form)) return false
  if (!isJsonProvider(pKey)) return false
  return !!getJsonProvider(String(form[pKey] ?? ''))
}

/* ── Other logic ── */

function visibleFields(group: SettingGroup) {
  return group.fields.filter((f) => {
    if (!f.showWhen) return true
    for (const [k, expected] of Object.entries(f.showWhen)) {
      if (String(form[k]) !== expected) return false
    }
    return true
  })
}

async function onSave() {
  const payload: Record<string, unknown> = {}
  for (const g of groups.value) {
    for (const f of g.fields) {
      if (f.key in form) payload[f.key] = form[f.key]
    }
  }
  await save(payload)
}

const showResetConfirm = ref(false)

async function onReset() {
  showResetConfirm.value = false
  await reset()
}

async function onTestConnection(groupId: string) {
  testing[groupId] = true
  testResults[groupId] = null
  try {
    const fields = groups.value.find((g) => g.id === groupId)?.fields ?? []
    const getVal = (key: string) => String(form[key] ?? '')
    const providerKey =
      groupId === 'ocr'
        ? 'parse_ocr_api_provider'
        : fields.find((f) => f.key.endsWith('provider'))?.key ?? ''
    const modelKey =
      groupId === 'ocr'
        ? 'parse_ocr_api_model'
        : fields.find((f) => f.key.endsWith('model'))?.key ?? ''
    const provider = getVal(providerKey)
    const model = getVal(modelKey)
    const apiBase = getVal(fields.find((f) => f.key.endsWith('api_base'))?.key ?? '') || null
    const apiKey = getVal(fields.find((f) => f.key.endsWith('api_key'))?.key ?? '') || null
    testResults[groupId] = await api.testConnection({ provider, model, api_base: apiBase, api_key: apiKey })
  } catch (e) {
    testResults[groupId] = { ok: false, message: `请求失败: ${e instanceof Error ? e.message : String(e)}` }
  } finally {
    testing[groupId] = false
  }
}

function modelGroups(fieldKey: string): [string, ModelInfo[]][] {
  const models = availableModels(fieldKey)
  const groups: Record<string, ModelInfo[]> = {}
  for (const m of models) {
    const category =
      m.type === 'embedding' ? '嵌入模型'
      : m.tags.includes('flagship') ? '旗舰'
      : m.tags.includes('fast') || m.tags.includes('cost-effective') ? '高速 / 性价比'
      : m.tags.includes('reasoning') ? '推理'
      : '通用'
    if (!groups[category]) groups[category] = []
    groups[category].push(m)
  }
  return Object.entries(groups)
}

const summary = computed(() => settings.value?.summary)
</script>

<template>
  <div class="settings-view">
    <!-- Header -->
    <header class="page-header">
      <div class="page-header-text">
        <div class="page-eyebrow">
          <span class="eyebrow-line" />
          <span>系统管理</span>
        </div>
        <h1>系统配置</h1>
        <p>配置 LLM、嵌入模型、向量库、可观测性与分块参数。已持久化保存，重启后无需重新配置。</p>
      </div>
    </header>

    <!-- Summary badges -->
    <div v-if="summary" class="summary-row">
      <span class="badge badge-config">LLM: {{ summary.llm }}</span>
      <span class="badge badge-config">Embedding: {{ summary.embedding }}</span>
      <span
        v-if="summary.vision"
        class="badge badge-config"
        tabindex="0"
        role="button"
        @click="emit('navigate', 'settings:vision')"
        @keydown.enter="emit('navigate', 'settings:vision')"
      >
        Vision: {{ summary.vision }}
      </span>
      <span
        v-if="summary.ocr_api"
        class="badge badge-config"
        tabindex="0"
        role="button"
        @click="emit('navigate', 'settings:ocr')"
        @keydown.enter="emit('navigate', 'settings:ocr')"
      >
        OCR API: {{ summary.ocr_api }}
      </span>
      <span class="badge badge-config">Vector: {{ summary.vector_store }}</span>
      <span
        v-if="summary.langsmith"
        class="badge badge-ok"
        tabindex="0"
        role="button"
        @click="emit('navigate', 'settings:observability')"
        @keydown.enter="emit('navigate', 'settings:observability')"
      >
        LangSmith
      </span>
      <span
        v-if="summary.langfuse"
        class="badge badge-ok"
        tabindex="0"
        role="button"
        @click="emit('navigate', 'settings:observability')"
        @keydown.enter="emit('navigate', 'settings:observability')"
      >
        Langfuse
      </span>
      <span
        v-if="!summary.langsmith && !summary.langfuse"
        class="badge badge-off"
        tabindex="0"
        role="button"
        @click="emit('navigate', 'settings:observability')"
        @keydown.enter="emit('navigate', 'settings:observability')"
      >
        可观测性: 关闭
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" class="badge-arrow">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </span>
    </div>

    <!-- Messages -->
    <Transition name="fade-slide">
      <p v-if="error" class="alert alert-error mt-4" role="alert">{{ error }}</p>
    </Transition>
    <Transition name="fade-slide">
      <p v-if="saveMessage" class="alert alert-success mt-4" role="status">{{ saveMessage }}</p>
    </Transition>
    <Transition name="fade-slide">
      <p v-if="settings?.overlay_active" class="alert alert-warning mt-4" role="status">
        当前存在运行时覆盖配置（未写回 .env 文件）
      </p>
    </Transition>

    <!-- Loading -->
    <div v-if="!settings && loading" class="panel-glass p-6 mt-4">
      <div class="skeleton" style="height: 400px" aria-busy="true" aria-label="加载配置" />
    </div>

    <!-- Settings layout -->
    <div v-else-if="settings" class="settings-layout panel-glass overflow-hidden mt-4">
      <section v-if="currentGroup" class="settings-form">
        <header class="settings-form-header">
          <h2>{{ currentGroup.title }}</h2>
          <p>{{ currentGroup.description }}</p>
          <!-- Extended description based on group -->
          <p v-if="currentGroup.id === 'llm'" class="form-header-note">
            用于分块增强（contextual / proposition）及检索评测（LLM-as-Judge）。两台任务可配置不同模型——详见「评测」页。
          </p>
          <p v-if="currentGroup.id === 'eval'" class="form-header-note">
            Judge 模型独立于分块 LLM，可在下方单独配置。留空则复用分块 LLM 的配置。
          </p>
          <p v-if="currentGroup.id === 'ocr'" class="form-header-note">
            此处仅配置 <strong>ocr_api</strong> 在线服务商凭证。本地 OCR 请在解析实验中勾选
            <strong>ocr_local</strong>（RapidOCR / Tesseract，无需在此配置）。
          </p>
        </header>

        <div class="settings-fields">
          <template v-for="field in visibleFields(currentGroup)" :key="field.key">
            <div :class="['field-row', field.type === 'secret' && 'field-full']">
              <label
                class="field-label"
                :for="`field-${field.key}`"
              >
                {{ field.label }}
                <!-- Tooltip icon for fields needing explanation -->
                <span
                  v-if="field.key === 'chunk_llm_temperature' || field.key === 'chunk_llm_api_base' || field.key === 'chunk_llm_max_tokens'"
                  class="field-tooltip"
                  tabindex="0"
                  role="tooltip"
                  :aria-label="field.key === 'chunk_llm_temperature' ? '分块和评测任务建议保持 0，提高结果可复现性' : field.key === 'chunk_llm_api_base' ? '使用官方 API 可留空；本地部署或代理中转时填写完整 URL' : '全局上限，各策略可在分块参数页单独覆盖'"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
                  </svg>
                </span>
              </label>

              <!-- Boolean -->
              <ToggleSwitch
                v-if="field.type === 'boolean'"
                :model-value="!!form[field.key]"
                :label="form[field.key] ? '已启用' : '已关闭'"
                size="sm"
                @update:model-value="form[field.key] = $event"
              />

              <!-- Provider dropdown from JSON (LLM / Embedding / Judge) -->
              <select
                v-else-if="(field.type === 'select' || (field.type === 'text' && isJudgeField(field.key))) && field.key.endsWith('_provider') && isJsonProvider(field.key)"
                :id="`field-${field.key}`"
                v-model="form[field.key]"
              >
                <option value="">— 选择提供商 —</option>
                <option
                  v-for="p in providerOptionsFor(field.key)"
                  :key="p.provider_id"
                  :value="p.provider_id"
                >
                  {{ p.provider_name }}
                </option>
              </select>

              <!-- Other select -->
              <select
                v-else-if="field.type === 'select'"
                :id="`field-${field.key}`"
                v-model="form[field.key]"
              >
                <option v-for="opt in field.options" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>

              <!-- Number -->
              <div v-else-if="field.type === 'number'" class="number-field">
                <input
                  :id="`field-${field.key}`"
                  v-model.number="form[field.key]"
                  type="number"
                  :min="field.min"
                  :max="field.max"
                  :step="field.step ?? 1"
                  class="font-mono"
                />
                <!-- Inline hint for temperature -->
                <span v-if="field.key === 'chunk_llm_temperature'" class="number-hint">
                  分块与评测建议保持 0 以确保可复现
                </span>
                <span v-if="field.key === 'chunk_llm_max_tokens'" class="number-hint">
                  全局上限；contextual 任务通常只需 200 tokens
                </span>
              </div>

              <!-- Model field: dropdown if provider is in JSON, otherwise text -->
              <div v-else-if="field.type === 'text' && field.key.endsWith('_model')" class="model-field">
                <template v-if="hasModelDropdown(field.key)">
                  <select
                    :id="`field-${field.key}`"
                    v-model="form[field.key]"
                    class="model-select"
                  >
                    <option value="">— 选择模型 —</option>
                    <optgroup
                      v-for="(group, gIdx) in modelGroups(field.key)"
                      :key="gIdx"
                      :label="group[0]"
                    >
                      <option
                        v-for="m in group[1]"
                        :key="m.model_id"
                        :value="m.model_id"
                      >
                        {{ m.model_name }}
                      </option>
                    </optgroup>
                  </select>
                  <!-- Model detail card -->
                  <div v-if="selectedModelInfo(field.key)" class="model-detail">
                    <span class="model-detail-type" :class="selectedModelInfo(field.key)!.type">
                      {{ selectedModelInfo(field.key)!.type === 'embedding' ? '嵌入' : selectedModelInfo(field.key)!.type === 'multimodal' ? '多模态' : '语言' }}
                    </span>
                    <span v-if="selectedModelInfo(field.key)!.context_window" class="model-detail-ctx">
                      {{ (selectedModelInfo(field.key)!.context_window! / 1000).toFixed(selectedModelInfo(field.key)!.context_window! >= 1000000 ? 1 : 0) }}{{ selectedModelInfo(field.key)!.context_window! >= 1000000 ? 'M' : 'K' }} ctx
                    </span>
                    <span v-if="selectedModelInfo(field.key)!.dimensions" class="model-detail-dim">
                      {{ selectedModelInfo(field.key)!.dimensions }} dims
                    </span>
                    <span class="model-detail-note">{{ selectedModelInfo(field.key)!.note }}</span>
                    <div class="model-detail-tags">
                      <span v-for="t in selectedModelInfo(field.key)!.tags" :key="t" class="model-tag">{{ t }}</span>
                    </div>
                  </div>
                  <!-- HuggingFace first-load warning -->
                  <div v-if="field.key === 'chunk_embedding_model' && form.chunk_embedding_provider === 'huggingface'" class="hf-loading-notice">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                      <path d="M12 9v4"/><path d="M12 17h.01"/>
                    </svg>
                    <span>首次加载需从 HuggingFace 下载模型权重，预计耗时 3–5 分钟</span>
                  </div>
                </template>
                <!-- Fallback: plain text input for unrecognized providers -->
                <input
                  v-else
                  :id="`field-${field.key}`"
                  v-model="form[field.key]"
                  type="text"
                  :placeholder="field.placeholder"
                  autocomplete="off"
                />
              </div>

              <!-- Secret -->
              <div v-else-if="field.type === 'secret'" class="secret-wrap">
                <div class="secret-input">
                  <input
                    :id="`field-${field.key}`"
                    v-model="form[field.key]"
                    :type="showSecrets[field.key] ? 'text' : 'password'"
                    :placeholder="field.placeholder || '留空保持现有密钥'"
                    autocomplete="off"
                    class="font-mono"
                  />
                  <button
                    type="button"
                    class="secret-toggle"
                    @click="showSecrets[field.key] = !showSecrets[field.key]"
                    :aria-label="showSecrets[field.key] ? '隐藏密钥' : '显示密钥'"
                  >
                    <svg v-if="!showSecrets[field.key]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                    <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                <span
                  v-if="settings.values[`${field.key}_set`]"
                  class="secret-hint"
                >
                  已配置密钥；留空则不修改
                </span>
              </div>

              <!-- Text (API Base and other plain text) -->
              <div v-else class="text-field-with-hint">
                <input
                  :id="`field-${field.key}`"
                  v-model="form[field.key]"
                  type="text"
                  :placeholder="field.placeholder"
                />
                <span v-if="field.key.endsWith('_api_base')" class="text-hint">
                  使用官方 API 可留空；本地部署或代理中转时填写完整 URL
                </span>
              </div>
            </div>
          </template>
        </div>

        <!-- Test connection button (for provider groups) -->
        <div
          v-if="['llm', 'embedding', 'vectorstore'].includes(currentGroup.id)"
          class="test-connection-row"
        >
          <button
            type="button"
            class="btn-secondary btn-sm"
            :disabled="testing[currentGroup.id]"
            @click="onTestConnection(currentGroup.id)"
          >
            <span v-if="testing[currentGroup.id]" class="spinner sm" />
            <svg v-else width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            {{ testing[currentGroup.id] ? '测试中…' : '测试连接' }}
          </button>
          <Transition name="fade">
            <span
              v-if="testResults[currentGroup.id]"
              :class="['test-result', testResults[currentGroup.id]!.ok ? 'test-result--ok' : 'test-result--err']"
            >
              <svg v-if="testResults[currentGroup.id]!.ok" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <svg v-else width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              {{ testResults[currentGroup.id]!.message }}
            </span>
          </Transition>
        </div>

        <!-- Bottom action bar -->
        <div class="settings-actions-bar">
          <div class="reset-wrap">
            <button
              type="button"
              class="btn-danger-ghost"
              :disabled="loading"
              @click="showResetConfirm = true"
            >
              恢复默认
            </button>
            <Transition name="fade">
              <div v-if="showResetConfirm" class="reset-confirm">
                <p>确定恢复为 .env 默认配置？</p>
                <div class="reset-confirm-actions">
                  <button type="button" class="btn-ghost btn-xs" @click="showResetConfirm = false">
                    取消
                  </button>
                  <button type="button" class="btn-danger btn-xs" @click="onReset">
                    确认恢复
                  </button>
                </div>
              </div>
            </Transition>
          </div>
          <button
            type="button"
            class="btn-primary"
            :disabled="loading"
            @click="onSave"
          >
            <span v-if="loading" class="spinner" />
            {{ loading ? '保存中…' : '保存并应用' }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* ═══════════════════════════════════════════════════
   SETTINGS VIEW
   ═══════════════════════════════════════════════════ */

.settings-view {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: none;
}

/* ── Header ── */

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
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
}

.page-header p {
  margin-top: 0.3rem;
  font-size: 0.8125rem;
  color: var(--text-secondary);
  line-height: 1.5;
  max-width: 480px;
}

.page-actions {
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
  align-items: center;
}

/* ── Reset confirm dialog (inline) ── */

.reset-wrap {
  position: relative;
}

.reset-confirm {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 0.35rem;
  width: 320px;
  background: var(--bg-panel-elevated);
  border: 1px solid var(--danger-soft);
  border-radius: var(--radius-sm);
  padding: var(--space-3);
  box-shadow: var(--shadow-lg);
  z-index: var(--z-overlay);
}

.reset-confirm p {
  font-size: 0.75rem;
  color: var(--text);
  line-height: 1.4;
  margin-bottom: var(--space-2);
}

.reset-confirm-actions {
  display: flex;
  gap: 0.4rem;
  justify-content: flex-end;
}

/* ── Summary ── */

.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.badge[tabindex] {
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.badge[tabindex]:hover {
  opacity: 0.8;
}

.badge-arrow {
  margin-left: 0.1rem;
}

/* ── Settings Layout ── */

.settings-layout {
  min-height: 500px;
  background: var(--bg-panel-elevated);
}

.settings-form {
  padding: var(--space-5) var(--space-6);
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border-top: 1px solid var(--border-subtle);
}

.settings-form-header {
  margin-bottom: var(--space-5);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--border-subtle);
}

.settings-form-header h2 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--text);
}

.settings-form-header p {
  margin-top: 0.2rem;
  font-size: 0.8125rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

.form-header-note {
  margin-top: 0.35rem !important;
  font-size: 0.75rem !important;
  color: var(--text-secondary) !important;
  padding: 0.5rem 0.75rem;
  background: var(--bg-input);
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--info);
}

.settings-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3) var(--space-4);
}

.field-full {
  grid-column: 1 / -1;
}

/* ── Field label with tooltip icon ── */

.field-label {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.field-tooltip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-dim);
  cursor: help;
  position: relative;
}

.field-tooltip:hover {
  color: var(--accent);
}

/* ── Number field with inline hint ── */

.number-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.number-hint {
  font-size: 0.5625rem;
  color: var(--text-dim);
  line-height: 1.3;
  opacity: 0.8;
}

/* ── Model dropdown from JSON ── */

.model-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.model-select {
  width: 100%;
}

/* Model detail card (below dropdown) */

.model-detail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.5rem;
  font-size: 0.625rem;
  color: var(--text-dim);
  padding: 0.4rem 0.6rem;
  background: var(--bg-input);
  border-radius: var(--radius-xs);
  border: 1px solid var(--border);
  line-height: 1.4;
}

.model-detail-type {
  display: inline-block;
  font-size: 0.5625rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  flex-shrink: 0;
}

.model-detail-type.language {
  background: var(--chip-bg);
  color: var(--text-secondary);
  border: 1px solid var(--chip-border);
}

.model-detail-type.multimodal {
  background: color-mix(in srgb, var(--accent-2) 15%, transparent);
  color: var(--accent-2);
}

.model-detail-type.embedding {
  background: var(--info-soft);
  color: var(--info);
}

.model-detail-ctx,
.model-detail-dim {
  font-family: var(--mono);
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.model-detail-note {
  color: var(--text-dim);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
}

.model-tag {
  font-size: 0.5rem;
  padding: 0.08rem 0.3rem;
  border-radius: 3px;
  background: var(--bg-panel);
  color: var(--text-dim);
  border: 1px solid var(--border-subtle);
  white-space: nowrap;
}

/* ── HuggingFace first-load notice ── */

.hf-loading-notice {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  margin-top: 0.4rem;
  padding: 0.4rem 0.5rem;
  background: rgba(250, 204, 21, 0.08);
  border: 1px solid rgba(250, 204, 21, 0.2);
  border-radius: var(--radius-xs);
  font-size: 0.625rem;
  color: #facc15;
  line-height: 1.45;
}

.hf-loading-notice svg {
  flex-shrink: 0;
  margin-top: 0.07rem;
  opacity: 0.85;
}

/* ── Text field with hint ── */

.text-field-with-hint {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.text-hint {
  font-size: 0.5625rem;
  color: var(--text-dim);
  opacity: 0.8;
}

/* ── Secret ── */

.secret-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.secret-input {
  position: relative;
}

.secret-input input {
  padding-right: 2.5rem;
}

.secret-toggle {
  position: absolute;
  right: 0.4rem;
  top: 50%;
  transform: translateY(-50%);
  min-height: auto;
  padding: 0.3rem;
  background: transparent;
  color: var(--text-dim);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.secret-toggle:hover {
  color: var(--text);
  background: var(--bg-hover);
}

.secret-hint {
  font-size: 0.625rem;
  color: var(--text-dim);
}

/* ── Test connection ── */

.test-connection-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-5);
  padding-top: var(--space-4);
  border-top: 1px solid var(--border-subtle);
}

.test-result {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  font-weight: 500;
  padding: 0.25rem 0.65rem;
  border-radius: var(--radius-xs);
}

.test-result--ok {
  color: var(--success);
  background: var(--success-soft);
}

.test-result--err {
  color: var(--danger);
  background: var(--danger-soft);
}

@media (max-width: 768px) {
  .settings-fields {
    grid-template-columns: 1fr;
  }
}

/* ── Spinner ── */

.spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: rotate 0.6s linear infinite;
}

.spinner.sm {
  width: 11px;
  height: 11px;
  border-width: 1.5px;
}

/* ── Transitions ── */

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ── Bottom action bar ── */

.settings-actions-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-5);
  border-top: 1px solid var(--border-strong);
  background: var(--bg-inset);
  margin-top: var(--space-2);
}
</style>
