<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '@/api/client'
import {
  parseApi,
  type OcrParseStatus,
  type ParseCompareResult,
  type ParserInfo,
  type VlmParseStatus,
} from '@/api/experimentApi'
import { useLocalCorpus } from '@/composables/useLocalCorpus'
import BaseDialog from '@/components/ui/BaseDialog.vue'
import ParseMetricsGuide from '@/components/lab/ParseMetricsGuide.vue'
import ParseTextCompareDialog, {
  type ParseCompareColumn,
} from '@/components/lab/ParseTextCompareDialog.vue'
import UiCheckbox from '@/components/ui/UiCheckbox.vue'
import { PARSE_METRIC_COLUMN_TIPS } from '@/config/parseMetricsHelp'
import type { ParseSubId } from '@/config/navigation'

const columnTip = (label: string) => PARSE_METRIC_COLUMN_TIPS[label] ?? ''

const props = defineProps<{ sub: string }>()
const emit = defineEmits<{ navigate: [route: string] }>()

const tab = computed(() =>
  (['run', 'batch'].includes(props.sub) ? props.sub : 'run') as ParseSubId
)

const parsers = ref<ParserInfo[]>([])
const selectedParsers = ref<string[]>([])
const vlmStatus = ref<VlmParseStatus | null>(null)
const ocrStatus = ref<OcrParseStatus | null>(null)
const filePath = ref('')
const dirPath = ref('')
const recursive = ref(false)
const docProfile = ref('')
const loading = ref(false)
const error = ref('')
const result = ref<ParseCompareResult | null>(null)
const batchResults = ref<ParseCompareResult[]>([])
/** 当前用于细节对比的结果（单文件或批量中选中的文件） */
const activeCompareResult = ref<ParseCompareResult | null>(null)
const compareSelected = ref<string[]>([])
const compareDialogOpen = ref(false)

/** 单文件结果或批量中选中的文件，用于指标表与细节对比 */
const detailResult = computed(() =>
  tab.value === 'run' ? result.value : activeCompareResult.value
)

const filePickerOpen = ref(false)
const pickerMode = ref<'file' | 'dir'>('file')
const browseRoot = ref('')
const fileList = ref<Array<{ path: string; name: string; ext: string; size?: number }>>([])
const fileListLoading = ref(false)
const pickerHint = ref('')
const { localDir } = useLocalCorpus()

const useVlmParser = computed(() => selectedParsers.value.includes('vlm_pdf'))
const useOcrLocal = computed(() =>
  selectedParsers.value.some((n) => n === 'ocr_local' || n === 'tesseract_ocr')
)
const useOcrApi = computed(() =>
  selectedParsers.value.some((n) => n === 'ocr_api' || n === 'ocr')
)

const vlmReady = computed(() => vlmStatus.value?.configured === true)
const ocrLocalReady = computed(() => ocrStatus.value?.ocr_local?.available === true)
const ocrApiReady = computed(() => ocrStatus.value?.ocr_api?.available === true)

function goVisionSettings() {
  emit('navigate', 'settings:vision')
}

function goOcrSettings() {
  emit('navigate', 'settings:ocr')
}

function parentDir(filePath: string): string {
  const p = filePath.trim()
  if (!p) return ''
  const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'))
  return i > 0 ? p.slice(0, i) : ''
}

function openFilePicker() {
  pickerMode.value = 'file'
  browseRoot.value = localDir.value.trim() || parentDir(filePath.value) || ''
  filePickerOpen.value = true
  pickerHint.value = browseRoot.value
    ? ''
    : '请输入服务器可访问的目录绝对路径（与 chunk_api 同机，如 D:\\data\\docs）'
  if (browseRoot.value) void refreshFileList()
}

function openDirPicker() {
  pickerMode.value = 'dir'
  browseRoot.value = dirPath.value.trim() || localDir.value.trim() || ''
  filePickerOpen.value = true
  pickerHint.value = browseRoot.value
    ? '确认目录后点击「使用此目录」，或从列表中选一个文件以定位目录'
    : '请输入批量扫描的目录绝对路径'
  if (browseRoot.value) void refreshFileList()
}

function useBrowseDir() {
  const root = browseRoot.value.trim()
  if (!root) {
    pickerHint.value = '请先输入目录路径'
    return
  }
  dirPath.value = root
  localDir.value = root
  closeFilePicker()
}

function closeFilePicker() {
  filePickerOpen.value = false
}

async function refreshFileList() {
  const root = browseRoot.value.trim()
  if (!root) {
    pickerHint.value = '请先输入目录路径'
    fileList.value = []
    return
  }
  localDir.value = root
  fileListLoading.value = true
  pickerHint.value = ''
  try {
    const res = await api.localFiles({
      path: root,
      recursive: true,
      file_types: ['.pdf', '.docx'],
    })
    fileList.value = res.files ?? []
    if (!fileList.value.length) {
      pickerHint.value = '该路径下没有 PDF / docx 文件，请换目录或检查路径'
    }
  } catch (e) {
    fileList.value = []
    pickerHint.value = e instanceof Error ? e.message : String(e)
  } finally {
    fileListLoading.value = false
  }
}

onMounted(async () => {
  try {
    const [res, vlmSt, ocrSt] = await Promise.all([
      parseApi.parsers(),
      parseApi.vlmStatus().catch(() => null),
      parseApi.ocrStatus().catch(() => null),
    ])
    parsers.value = res.parsers.map((p) => ({
      ...p,
      extensions: p.extensions ?? (p as ParserInfo & { file_types?: string[] }).file_types ?? [],
    }))
    selectedParsers.value = res.parsers
      .filter(
        (p) =>
          p.available !== false &&
          p.name !== 'vlm_pdf' &&
          p.name !== 'ocr_local' &&
          p.name !== 'ocr_api' &&
          p.name !== 'tesseract_ocr' &&
          p.name !== 'ocr'
      )
      .map((p) => p.name)
    vlmStatus.value = vlmSt
    ocrStatus.value = ocrSt
    if (localDir.value) dirPath.value = localDir.value
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
})

function toggleParser(name: string) {
  const i = selectedParsers.value.indexOf(name)
  if (i >= 0) selectedParsers.value.splice(i, 1)
  else selectedParsers.value.push(name)
}

function pickFile(path: string) {
  if (pickerMode.value === 'dir') {
    dirPath.value = parentDir(path) || browseRoot.value.trim()
    localDir.value = dirPath.value
  } else {
    filePath.value = path
    localDir.value = parentDir(path) || localDir.value
  }
  closeFilePicker()
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function runSingle() {
  if (!filePath.value.trim()) {
    error.value = '请填写文件路径'
    return
  }
  if (useVlmParser.value && !vlmReady.value) {
    error.value = '请先在「系统配置 → 视觉模型」中配置多模态模型与 API Key'
    return
  }
  if (useOcrLocal.value && !ocrLocalReady.value) {
    error.value =
      ocrStatus.value?.ocr_local?.install_hint ?? 'ocr_local 不可用：请安装 rapidocr 或 Tesseract'
    return
  }
  if (useOcrApi.value && !ocrApiReady.value) {
    error.value =
      ocrStatus.value?.ocr_api?.install_hint ?? 'ocr_api 未配置：请先在「系统配置 → OCR API」填写服务商'
    return
  }
  loading.value = true
  error.value = ''
  result.value = null
  try {
    result.value = await parseApi.run({
      file_path: filePath.value.trim(),
      parsers: selectedParsers.value.length ? selectedParsers.value : undefined,
      doc_profile: docProfile.value.trim() || undefined,
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

async function runBatch() {
  const d = dirPath.value.trim() || localDir.value.trim()
  if (!d) {
    error.value = '请填写目录路径'
    return
  }
  if (useVlmParser.value && !vlmReady.value) {
    error.value = '请先在「系统配置 → 视觉模型」中配置多模态模型与 API Key'
    return
  }
  if (useOcrLocal.value && !ocrLocalReady.value) {
    error.value = ocrStatus.value?.ocr_local?.install_hint ?? 'ocr_local 不可用'
    return
  }
  if (useOcrApi.value && !ocrApiReady.value) {
    error.value = ocrStatus.value?.ocr_api?.install_hint ?? 'ocr_api 未配置'
    return
  }
  loading.value = true
  error.value = ''
  batchResults.value = []
  try {
    const res = await parseApi.batch({
      dir_path: d,
      parsers: selectedParsers.value.length ? selectedParsers.value : undefined,
      recursive: recursive.value,
    })
    batchResults.value = res.results
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`
}

function initCompareSelection(r: ParseCompareResult) {
  activeCompareResult.value = r
  const ok = r.previews.filter((p) => !p.error)
  const ranked = [...r.ranking].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const picks: string[] = []
  for (const row of ranked) {
    if (ok.some((p) => p.parser === row.parser)) picks.push(row.parser)
    if (picks.length >= 2) break
  }
  if (picks.length < 2) {
    for (const p of ok) {
      if (!picks.includes(p.parser)) picks.push(p.parser)
      if (picks.length >= 2) break
    }
  }
  compareSelected.value = picks.length ? picks : ok.map((p) => p.parser)
}

watch(result, (r) => {
  if (r && tab.value === 'run') initCompareSelection(r)
})

watch(
  () => props.sub,
  () => {
    if (tab.value === 'run' && result.value) initCompareSelection(result.value)
    if (tab.value === 'batch') activeCompareResult.value = null
  }
)

function selectableParsers(r: ParseCompareResult) {
  return r.previews.filter((p) => !p.error || p.text || p.text_preview)
}

function isCompareChecked(parser: string) {
  return compareSelected.value.includes(parser)
}

function setCompareSelect(parser: string, checked: boolean) {
  const i = compareSelected.value.indexOf(parser)
  if (checked && i < 0) compareSelected.value.push(parser)
  else if (!checked && i >= 0) compareSelected.value.splice(i, 1)
}

function selectAllForCompare() {
  const r = activeCompareResult.value
  if (!r) return
  compareSelected.value = selectableParsers(r).map((p) => p.parser)
}

function clearCompareSelect() {
  compareSelected.value = []
}

const canOpenCompare = computed(
  () => compareSelected.value.length >= 2 && activeCompareResult.value != null
)

const compareColumns = computed((): ParseCompareColumn[] => {
  const r = activeCompareResult.value
  if (!r) return []
  const metricMap = new Map(r.metrics.map((m) => [m.parser, m]))
  return compareSelected.value
    .map((name) => {
      const preview = r.previews.find((p) => p.parser === name)
      const metric = metricMap.get(name)
      if (!preview) return null
      return {
        parser: name,
        text: preview.text ?? preview.text_preview ?? '',
        charCount: preview.char_count,
        tableCount: preview.table_count,
        headingCount: preview.heading_count,
        elapsedMs: preview.elapsed_ms,
        completeness: metric?.text_completeness,
        error: preview.error,
        textTruncated: preview.text_truncated,
      }
    })
    .filter((c): c is ParseCompareColumn => c != null)
})

function openCompareDialog() {
  if (!canOpenCompare.value) return
  compareDialogOpen.value = true
}

function openBatchFileCompare(r: ParseCompareResult) {
  initCompareSelection(r)
  if (compareSelected.value.length >= 2) {
    compareDialogOpen.value = true
  }
}
</script>

<template>
  <div class="exp-page">
    <header class="exp-header">
      <div>
        <h1 class="exp-title">解析实验</h1>
        <p class="exp-desc">
          对比 PDF / docx 多解析器：完整性、表格结构、标题检测。
          <span class="exp-desc-link">下方可点击展开「评测指标说明」。</span>
        </p>
      </div>
      <span class="badge-config">/api/parse</span>
    </header>

    <section class="config-bar panel-glass">
      <div class="field-row">
        <label class="field-label">解析器</label>
        <div class="chip-group">
          <button
            v-for="p in parsers"
            :key="p.name"
            type="button"
            class="chip"
            :class="{ active: selectedParsers.includes(p.name), disabled: p.available === false }"
            :disabled="p.available === false"
            :title="p.install_hint ?? p.description"
            @click="toggleParser(p.name)"
          >
            {{ p.name }}
          </button>
        </div>
      </div>

      <p v-if="useVlmParser" class="vlm-hint" :class="{ 'vlm-hint--warn': !vlmReady }">
        <template v-if="vlmReady && vlmStatus">
          视觉解析将使用
          <code>{{ vlmStatus.provider }}:{{ vlmStatus.model }}</code>
          （最多 {{ vlmStatus.max_pages || '全部' }} 页/文件）。
        </template>
        <template v-else>
          已勾选 vlm_pdf，请先在系统配置中填写视觉模型与 API Key。
        </template>
        <button type="button" class="link-btn" @click="goVisionSettings">打开视觉模型配置</button>
      </p>

      <p v-if="useOcrLocal" class="vlm-hint" :class="{ 'vlm-hint--warn': !ocrLocalReady }">
        <template v-if="ocrLocalReady">本地 OCR（ocr_local）：RapidOCR 或 Tesseract，无需 API。</template>
        <template v-else>ocr_local 不可用：{{ ocrStatus?.ocr_local?.install_hint }}</template>
      </p>
      <p v-if="useOcrApi" class="vlm-hint" :class="{ 'vlm-hint--warn': !ocrApiReady }">
        <template v-if="ocrApiReady && ocrStatus">
          OCR API（ocr_api）：<code>{{ ocrStatus.ocr_api.provider }}:{{ ocrStatus.ocr_api.model || '—' }}</code>
          · 最多 {{ ocrStatus.max_pages === 0 ? '全部' : ocrStatus.max_pages }} 页
        </template>
        <template v-else>ocr_api 未就绪：{{ ocrStatus?.ocr_api?.install_hint }}</template>
        <button type="button" class="link-btn" @click="goOcrSettings">配置 OCR API</button>
      </p>

      <template v-if="tab === 'run'">
        <div class="field-row">
          <label class="field-label" for="parse-file">文件路径</label>
          <div class="input-row">
            <input
              id="parse-file"
              v-model="filePath"
              class="input"
              type="text"
              placeholder="绝对路径，如 D:\data\sample.pdf"
            />
            <button type="button" class="btn-secondary" @click="openFilePicker">浏览…</button>
          </div>
          <p v-if="localDir" class="field-hint">语料目录：{{ localDir }}</p>
        </div>
        <div class="field-row">
          <label class="field-label" for="parse-profile">文档画像（可选）</label>
          <input id="parse-profile" v-model="docProfile" class="input" type="text" placeholder="如 academic_pdf" />
        </div>
        <div class="actions">
          <button type="button" class="btn-primary" :disabled="loading" @click="runSingle">
            {{ loading ? '解析中…' : '运行对比' }}
          </button>
        </div>
      </template>

      <template v-else>
        <div class="field-row">
          <label class="field-label" for="parse-dir">目录路径</label>
          <div class="input-row">
            <input id="parse-dir" v-model="dirPath" class="input" type="text" placeholder="含 PDF/docx 的目录" />
            <button type="button" class="btn-secondary" @click="openDirPicker">浏览…</button>
          </div>
        </div>
        <UiCheckbox v-model="recursive" label="递归子目录" class="check-row" />
        <div class="actions">
          <button
            type="button"
            class="btn-primary"
            :disabled="loading"
            :title="useVlmParser || useOcrApi ? '含 vlm_pdf / ocr_api 将较慢并可能产生 API 费用' : ''"
            @click="runBatch"
          >
            {{ loading ? '批量解析中…' : '批量对比' }}
          </button>
          <p v-if="(useVlmParser || useOcrApi) && tab === 'batch'" class="field-hint vlm-warn">
            批量模式含 API 解析（vlm_pdf / ocr_api），请控制目录规模。
          </p>
        </div>
      </template>

      <p v-if="error" class="alert-error">{{ error }}</p>
    </section>

    <ParseMetricsGuide />

    <BaseDialog
      :open="filePickerOpen"
      :title="pickerMode === 'file' ? '选择文件' : '选择目录'"
      description="列出 API 所在机器上目录内的 PDF / docx（需填写本机绝对路径，与分块实验「本地目录」相同）"
      position="center"
      size="lg"
      @close="closeFilePicker"
    >
      <div class="picker-body">
        <label class="field-label" for="parse-browse-root">目录路径</label>
        <div class="picker-toolbar">
          <input
            id="parse-browse-root"
            v-model="browseRoot"
            class="input"
            type="text"
            placeholder="例如 D:\pi_space\rag_space\rag_chunk_strategy\data"
            @keydown.enter="refreshFileList"
          />
          <button
            type="button"
            class="btn-secondary"
            :disabled="fileListLoading || !browseRoot.trim()"
            @click="refreshFileList"
          >
            {{ fileListLoading ? '扫描中…' : '刷新列表' }}
          </button>
        </div>

        <p v-if="pickerHint" class="picker-hint">{{ pickerHint }}</p>

        <div v-if="fileListLoading" class="picker-loading">
          <div class="skeleton" style="height: 32px; margin-bottom: 6px" />
          <div class="skeleton" style="height: 32px; margin-bottom: 6px" />
          <div class="skeleton" style="height: 32px" />
        </div>
        <ul v-else-if="fileList.length" class="picker-file-list">
          <li v-for="f in fileList" :key="f.path">
            <button type="button" class="picker-file-item" @click="pickFile(f.path)">
              <span class="picker-file-name">{{ f.name }}</span>
              <span v-if="f.size != null" class="picker-file-meta">{{ fmtSize(f.size) }}</span>
              <span class="picker-file-path">{{ f.path }}</span>
            </button>
          </li>
        </ul>

        <div class="picker-footer">
          <button type="button" class="btn-ghost" @click="closeFilePicker">取消</button>
          <button
            v-if="pickerMode === 'dir'"
            type="button"
            class="btn-primary"
            :disabled="!browseRoot.trim()"
            @click="useBrowseDir"
          >
            使用此目录
          </button>
        </div>
      </div>
    </BaseDialog>

    <section v-if="detailResult" class="results panel-glass">
      <div class="results-head">
        <div>
          <h2 class="section-title">对比结果 · {{ detailResult.file_path }}</h2>
          <p class="meta">
            文档画像 <code>{{ detailResult.doc_profile }}</code>
            <span class="meta-sep">·</span>
            排名按综合分（完整性 50% + 表格 25% + 标题 25%）
          </p>
        </div>
        <div class="results-actions">
          <button type="button" class="btn-ghost btn-sm" @click="selectAllForCompare">全选</button>
          <button type="button" class="btn-ghost btn-sm" @click="clearCompareSelect">清空</button>
          <button
            type="button"
            class="btn-primary btn-sm"
            :disabled="!canOpenCompare"
            :title="canOpenCompare ? '' : '请至少勾选 2 个解析器'"
            @click="openCompareDialog"
          >
            细节对比（{{ compareSelected.length }}）
          </button>
        </div>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th class="col-check" title="勾选后加入细节对比">对比</th>
            <th :title="columnTip('排名')">排名</th>
            <th :title="columnTip('解析器')">解析器</th>
            <th :title="columnTip('完整性')">完整性</th>
            <th :title="columnTip('表格')">表格</th>
            <th :title="columnTip('标题')">标题</th>
            <th :title="columnTip('字符')">字符</th>
            <th :title="columnTip('耗时 ms')">耗时 ms</th>
            <th title="加权综合分">综合分</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(m, idx) in detailResult.metrics"
            :key="m.parser"
            :class="{ 'row-selected': isCompareChecked(m.parser) }"
          >
            <td class="col-check">
              <UiCheckbox
                :model-value="isCompareChecked(m.parser)"
                :disabled="!!m.error && !detailResult.previews.find((p) => p.parser === m.parser)?.text"
                @update:model-value="(v) => setCompareSelect(m.parser, v)"
              />
            </td>
            <td>{{ detailResult.ranking.findIndex((r) => r.parser === m.parser) + 1 || idx + 1 }}</td>
            <td>{{ m.parser }}</td>
            <td :title="`字符 ${m.char_count} · ${columnTip('完整性')}`">{{ pct(m.text_completeness) }}</td>
            <td :title="`表格 ${m.table_count} 个 · ${columnTip('表格')}`">{{ pct(m.table_structure_score) }}</td>
            <td :title="`标题 ${m.heading_count} 条 · ${columnTip('标题')}`">{{ pct(m.heading_detection_score) }}</td>
            <td>{{ m.char_count.toLocaleString() }}</td>
            <td>{{ m.elapsed_ms.toFixed(0) }}</td>
            <td class="score-cell">
              {{ (detailResult.ranking.find((r) => r.parser === m.parser)?.score ?? 0).toFixed(3) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="compare-select-hint">勾选至少 2 个解析器，点击「细节对比」在多栏弹窗中并排查看全文。</p>
    </section>

    <section v-if="batchResults.length && tab === 'batch'" class="results panel-glass batch-list">
      <h2 class="section-title">批量结果（{{ batchResults.length }} 个文件）</h2>
      <p class="compare-select-hint">点击「细节对比」进入该文件的解析器勾选与多栏比对。</p>
      <table class="data-table">
        <thead>
          <tr>
            <th>文件</th>
            <th>最佳解析器</th>
            <th>完整性</th>
            <th>耗时 ms</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in batchResults" :key="r.file_path">
            <td class="path-cell">{{ r.file_path }}</td>
            <td>{{ r.ranking[0]?.parser ?? '—' }}</td>
            <td>
              {{
                r.metrics[0]
                  ? pct(r.metrics.find((m) => m.parser === r.ranking[0]?.parser)?.text_completeness ?? 0)
                  : '—'
              }}
            </td>
            <td>{{ r.metrics[0]?.elapsed_ms?.toFixed(0) ?? '—' }}</td>
            <td>
              <button type="button" class="btn-ghost btn-sm" @click="openBatchFileCompare(r)">
                细节对比
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <ParseTextCompareDialog
      :open="compareDialogOpen"
      :file-path="activeCompareResult?.file_path ?? ''"
      :columns="compareColumns"
      @close="compareDialogOpen = false"
    />

    <section
      v-if="!detailResult && !batchResults.length && !loading && !error"
      class="empty panel-glass"
    >
      <p>选择解析器与{{ tab === 'run' ? '文件' : '目录' }}后运行对比。</p>
      <p class="hint">需启动：<code>uv run uvicorn chunk_api:app --reload --port 8765</code></p>
    </section>
  </div>
</template>

<style scoped>
.exp-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0 0 2rem;
}

.exp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.exp-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
}

.exp-desc {
  margin: 0.25rem 0 0;
  color: var(--text-muted);
  font-size: 0.875rem;
}

.exp-desc-link {
  color: var(--accent);
}

.config-bar {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.field-label {
  font-size: 0.75rem;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.input-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.input {
  flex: 1;
  min-width: 12rem;
  padding: 0.5rem 0.75rem;
  background: var(--surface-input);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
}

.field-hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.chip {
  padding: 0.35rem 0.65rem;
  font-size: 0.8rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
  background: var(--surface-inset);
  color: var(--text-secondary);
  cursor: pointer;
}

.chip.active {
  border-color: var(--accent);
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

.chip.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.vlm-hint {
  margin: 0;
  padding: 0.65rem 0.75rem;
  font-size: 0.78rem;
  line-height: 1.5;
  color: var(--text-muted);
  background: var(--surface-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.vlm-hint--warn {
  border-color: color-mix(in srgb, var(--danger, #f87171) 40%, transparent);
  color: var(--text-secondary);
}

.vlm-hint code {
  font-size: 0.72rem;
  color: var(--accent);
}

.link-btn {
  margin-left: 0.5rem;
  padding: 0;
  border: none;
  background: none;
  color: var(--accent);
  font-size: inherit;
  cursor: pointer;
  text-decoration: underline;
}

.vlm-warn {
  color: var(--danger, #f87171);
}

.check-row {
  font-size: 0.875rem;
  color: var(--text-secondary);
}

.actions {
  display: flex;
  gap: 0.75rem;
}

.btn-primary {
  padding: 0.55rem 1.25rem;
  background: var(--accent);
  color: var(--on-accent);
  border: none;
  border-radius: var(--radius-sm);
  font-weight: 500;
  cursor: pointer;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: wait;
}

.btn-secondary,
.btn-ghost {
  padding: 0.5rem 0.85rem;
  background: var(--surface-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  cursor: pointer;
}

.alert-error {
  margin: 0;
  color: var(--danger);
  font-size: 0.875rem;
}

.results {
  padding: 1.25rem;
  overflow: auto;
}

.results-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.results-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.btn-sm {
  padding: 0.4rem 0.75rem;
  font-size: 0.8rem;
}

.btn-ghost.btn-sm {
  padding: 0.4rem 0.75rem;
  background: var(--surface-inset);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  cursor: pointer;
}

.batch-list {
  margin-bottom: 0;
}

.section-title {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}

.compare-select-hint {
  margin: 0.75rem 0 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.col-check {
  width: 3rem;
  text-align: center;
  vertical-align: middle;
  background: var(--bg-panel, transparent);
}

.col-check :deep(.ui-checkbox-wrap) {
  justify-content: center;
}

.data-table tbody tr {
  background: transparent;
}

.data-table tr.row-selected td {
  background: color-mix(in srgb, var(--accent) 8%, var(--bg-panel, transparent));
}

.data-table tr.row-selected .col-check {
  background: color-mix(in srgb, var(--accent) 12%, var(--bg-panel, transparent));
}

.meta {
  margin: 0 0 1rem;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.meta code {
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.meta-sep {
  margin: 0 0.35rem;
  opacity: 0.5;
}

.score-cell {
  font-family: var(--mono, ui-monospace, monospace);
  color: var(--accent);
}

.data-table th[title] {
  cursor: help;
  text-decoration: underline dotted var(--text-muted);
  text-underline-offset: 3px;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.data-table th,
.data-table td {
  padding: 0.5rem 0.65rem;
  text-align: left;
  border-bottom: 1px solid var(--border-subtle);
}

.path-cell {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-block {
  margin-top: 1rem;
  font-size: 0.85rem;
}

.preview-text {
  margin: 0.5rem 0 0;
  padding: 0.75rem;
  background: var(--surface-inset);
  border-radius: var(--radius-sm);
  white-space: pre-wrap;
  font-size: 0.75rem;
  max-height: 200px;
  overflow: auto;
}

.empty {
  padding: 2rem;
  text-align: center;
  color: var(--text-muted);
}

.empty .hint {
  margin-top: 0.75rem;
  font-size: 0.8rem;
}

.empty code {
  font-size: 0.75rem;
}

.picker-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: min(520px, 90vw);
}

.picker-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.picker-toolbar .input {
  flex: 1;
  min-width: 14rem;
}

.picker-hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.picker-loading {
  padding: 0.25rem 0;
}

.picker-file-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
}

.picker-file-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem 0.75rem;
  width: 100%;
  padding: 0.55rem 0.75rem;
  text-align: left;
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.15s ease;
}

.picker-file-item:last-child {
  border-bottom: none;
}

.picker-file-item:hover {
  background: var(--surface-inset);
  color: var(--accent);
}

.picker-file-name {
  font-weight: 500;
  color: var(--text-primary);
}

.picker-file-meta {
  font-size: 0.75rem;
  font-family: var(--mono, monospace);
  color: var(--text-muted);
}

.picker-file-path {
  flex: 1 1 100%;
  font-size: 0.7rem;
  color: var(--text-muted);
  word-break: break-all;
}

.picker-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.25rem;
}
</style>
