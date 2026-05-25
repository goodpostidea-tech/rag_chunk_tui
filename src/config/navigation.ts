/** 应用导航树：一级模块 + 二级子页 */

export type PrimaryNavId =
  | 'parse'
  | 'lab'
  | 'retrieval'
  | 'vstore'
  | 'corpus'
  | 'settings'

export type LabSubId = 'compare' | 'chat' | 'qa' | 'history' | 'indexes'

export type ParseSubId = 'run' | 'batch'

export type RetrievalSubId = 'compare' | 'eval'

export type VstoreSubId = 'bench'

export type SettingsSubId =
  | 'llm'
  | 'vision'
  | 'ocr'
  | 'embedding'
  | 'vectorstore'
  | 'observability'
  | 'chunk'
  | 'eval'

export type CorpusSubId = 'list'

export type NavIconName =
  | 'compare'
  | 'papers'
  | 'settings'
  | 'file'
  | 'database'
  | 'eval'

export interface NavChild {
  id: string
  label: string
  desc?: string
  /** 二级菜单分组标题 */
  section?: string
}

export interface NavPrimary {
  id: PrimaryNavId
  label: string
  icon: NavIconName
  desc: string
  children?: NavChild[]
}

export const PRIMARY_NAV: NavPrimary[] = [
  {
    id: 'parse',
    label: '解析实验',
    icon: 'file',
    desc: '多解析器对比 · PDF / docx',
    children: [
      { id: 'run', label: '单文件对比', desc: '选择文件与解析器', section: '解析评测' },
      { id: 'batch', label: '目录批量', desc: '批量跑目录内文档', section: '解析评测' },
    ],
  },
  {
    id: 'lab',
    label: '分块实验',
    icon: 'compare',
    desc: '策略对比 · 评测 · RAG 对话',
    children: [
      { id: 'compare', label: '策略对比', desc: '语料 · 策略 · 评测', section: '主要功能' },
      { id: 'chat', label: '知识库对话', desc: '基于索引的 RAG', section: '主要功能' },
      { id: 'qa', label: 'QA 测试集', desc: '自定义评测用例', section: '主要功能' },
      { id: 'history', label: '评测历史', desc: '历史批次与指标', section: '辅助工具' },
      { id: 'indexes', label: '索引管理', desc: '向量索引生命周期', section: '辅助工具' },
    ],
  },
  {
    id: 'retrieval',
    label: '检索实验',
    icon: 'eval',
    desc: 'Dense / BM25 / Hybrid 对比',
    children: [
      { id: 'compare', label: '方法对比', desc: '多检索策略横向评测', section: '检索评测' },
      { id: 'eval', label: '单方法评测', desc: '指定一种检索方法', section: '检索评测' },
    ],
  },
  {
    id: 'vstore',
    label: '向量库压测',
    icon: 'database',
    desc: '构建耗时 · 查询延迟 · 内存',
    children: [{ id: 'bench', label: '工程压测', desc: '多后端规模对比', section: '压测' }],
  },
  {
    id: 'corpus',
    label: '论文语料',
    icon: 'papers',
    desc: '文献抓取 · 语料管理',
    children: [{ id: 'list', label: '文献库', desc: 'arXiv 与内置论文' }],
  },
  {
    id: 'settings',
    label: '系统配置',
    icon: 'settings',
    desc: '模型 · 向量库 · 评测参数',
    children: [
      { id: 'llm', label: '大语言模型', desc: '分块与 Judge' },
      { id: 'vision', label: '视觉模型', desc: '解析实验 vlm_pdf' },
      { id: 'ocr', label: 'OCR API', desc: 'ocr_api 服务商凭证' },
      { id: 'embedding', label: '嵌入模型', desc: '语义分块与检索' },
      { id: 'vectorstore', label: '向量库', desc: 'FAISS / Qdrant 等' },
      { id: 'chunk', label: '分块参数', desc: '各策略默认尺寸' },
      { id: 'eval', label: '评测', desc: 'Top-K 与 Judge' },
      { id: 'observability', label: '可观测性', desc: 'LangSmith / Langfuse' },
    ],
  },
]

export interface NavSection {
  title: string | null
  items: NavChild[]
}

export function getPrimaryNav(id: PrimaryNavId): NavPrimary | undefined {
  return PRIMARY_NAV.find((p) => p.id === id)
}

export function defaultSubFor(primary: PrimaryNavId): string {
  const item = getPrimaryNav(primary)
  return item?.children?.[0]?.id ?? 'main'
}

/** 解析 `lab:compare` 或 `lab` */
export function parseNavRoute(route: string): { primary: PrimaryNavId; sub: string } {
  const [primary, sub] = route.includes(':') ? route.split(':', 2) : [route, '']
  const p = (PRIMARY_NAV.some((n) => n.id === primary) ? primary : 'lab') as PrimaryNavId
  const resolvedSub = sub || defaultSubFor(p)
  const children = getPrimaryNav(p)?.children ?? []
  const validSub = children.some((c) => c.id === resolvedSub) ? resolvedSub : defaultSubFor(p)
  return { primary: p, sub: validSub }
}

export function buildNavRoute(primary: PrimaryNavId, sub?: string): string {
  const s = sub ?? defaultSubFor(primary)
  const children = getPrimaryNav(primary)?.children
  if (!children?.length) return primary
  return `${primary}:${s}`
}

/** 将 children 按 section 分组，用于二级侧栏渲染 */
export function groupNavChildren(children: NavChild[]): NavSection[] {
  const sections: NavSection[] = []
  let current: NavSection | null = null

  for (const child of children) {
    const title = child.section ?? null
    if (!current || current.title !== title) {
      current = { title, items: [] }
      sections.push(current)
    }
    current.items.push(child)
  }
  return sections
}
