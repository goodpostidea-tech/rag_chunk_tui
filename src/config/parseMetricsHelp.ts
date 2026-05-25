/** 解析实验评测指标说明（与 parse_lab/metrics.py 一致） */

export interface ParseMetricHelpItem {
  id: string
  label: string
  /** 计算公式（面向用户） */
  formula: string
  /** 解读与局限 */
  note: string
}

export const PARSE_METRIC_HELP: ParseMetricHelpItem[] = [
  {
    id: 'text_completeness',
    label: '文本完整性',
    formula:
      '本解析器提取字符数 ÷ 同文件所有成功解析器中的最大字符数（0–100%）。',
    note:
      '相对指标，不是与 PDF 真值对照的 OCR 准确率。某解析器字最多通常记为 100%；若大家都少字，也会有人接近 100%。适合横向看谁「抽得多」，不能单独证明内容无遗漏。',
  },
  {
    id: 'table_structure_score',
    label: '表格结构',
    formula:
      '本解析器识别的表格量 ÷ 基准表格量；基准 = 各解析器表格个数与 Markdown 管道表行数的最大值。',
    note:
      '有结构化表格列表的解析器（如 pdfplumber）按单元格估算行数；无表格时若大家都为 0 则记 100%。衡量表格保留相对强弱，不验证单元格内容是否正确。',
  },
  {
    id: 'heading_detection_score',
    label: '标题检测',
    formula:
      '本解析器标题数 ÷ 基准标题数；基准 = 各解析器标题条数与 Markdown # 标题行数的最大值。',
    note:
      '标题来自解析器元数据或 Markdown 标题行。适合对比 docling / pymupdf4llm 等保留层级的能力；纯文本 PDF 可能大家都接近 0 或 100%。',
  },
  {
    id: 'composite_score',
    label: '综合得分（排名）',
    formula: '0.5 × 完整性 + 0.25 × 表格结构 + 0.25 × 标题检测。',
    note: '用于同文件多解析器排序；失败解析器得分为 0。可在下方预览区核对实际提取文本。',
  },
  {
    id: 'raw_counts',
    label: '字符 / 表格数 / 标题数',
    formula: '解析结果原始计数：正文字符长度、表格对象数、标题条数。',
    note: '表格数、标题数依赖解析器实现；Markdown 类输出会从 # 与 | 行额外统计。',
  },
  {
    id: 'elapsed_ms',
    label: '耗时',
    formula: '单次解析端到端毫秒数。',
    note: '含 IO 与库初始化；首次加载重库（如 docling）会偏慢。',
  },
  {
    id: 'ocr_local',
    label: '本地 OCR (ocr_local)',
    formula: 'RapidOCR（优先）或 Tesseract；PDF 按页渲染后识别。',
    note: '无需 API；需安装 rapidocr 或本机 Tesseract。适合扫描件。',
  },
  {
    id: 'ocr_api',
    label: 'OCR API (ocr_api)',
    formula: '按「系统配置 → OCR API」所选服务商调用在线 OCR 接口。',
    note: '支持 Azure、百度、腾讯、阿里 DashScope、OpenAI 等；需在系统配置填写 API 凭证。',
  },
  {
    id: 'vlm_pdf',
    label: '视觉解析 (vlm_pdf)',
    formula: '按页渲染 PDF 为图片 → 多模态模型输出 Markdown → 与其它解析器同样计入完整性/表格/标题。',
    note:
      '非传统 OCR 库；需在「系统配置 → 视觉模型」中配置多模态 API。默认最多处理 50 页（0=全部页）。耗时与费用远高于 pypdf/docling。',
  },
]

export const PARSE_DOC_PROFILES: { id: string; desc: string }[] = [
  { id: 'plain_text_pdf', desc: '默认 PDF（由文件名推断）' },
  { id: 'academic_pdf', desc: '文件名含 academic / paper / arxiv' },
  { id: 'scanned_pdf', desc: '文件名含 scan / ocr' },
  { id: 'table_heavy_pdf', desc: '文件名含 table / financial / report' },
  { id: 'multicolumn_pdf', desc: '文件名含 multi + col' },
  { id: 'docx_general', desc: '一般 docx' },
  { id: 'docx_structured', desc: 'docx 且文件名含 heading / outline' },
  { id: 'unknown', desc: '无法推断' },
]

export const PARSE_METRIC_COLUMN_TIPS: Record<string, string> = {
  排名: '按综合得分排序（完整性 50% + 表格 25% + 标题 25%）',
  解析器: '本次参与对比的解析器名称',
  完整性: PARSE_METRIC_HELP[0].formula,
  表格: PARSE_METRIC_HELP[1].formula,
  标题: PARSE_METRIC_HELP[2].formula,
  字符: '提取正文字符总数（相对完整性据此计算）',
  '耗时 ms': PARSE_METRIC_HELP[5].formula,
}
