/** 解析文本行级对比（以第一栏为基准） */

export type DiffLineKind = 'same' | 'changed' | 'added' | 'removed'

export interface DiffDisplayLine {
  lineNo: number
  text: string
  kind: DiffLineKind
}

export function splitTextLines(text: string): string[] {
  if (!text) return []
  return text.replace(/\r\n/g, '\n').split('\n')
}

/** 非基准栏：相对基准行的差异 */
export function diffLinesAgainstRef(refText: string, text: string): DiffDisplayLine[] {
  const ref = splitTextLines(refText)
  const other = splitTextLines(text)
  const max = Math.max(ref.length, other.length)
  const lines: DiffDisplayLine[] = []

  for (let i = 0; i < max; i++) {
    const r = ref[i]
    const o = other[i]
    let kind: DiffLineKind = 'same'
    let display = o ?? ''

    if (r === undefined && o !== undefined) {
      kind = 'added'
      display = o
    } else if (r !== undefined && o === undefined) {
      kind = 'removed'
      display = ''
    } else if (r !== undefined && o !== undefined && r !== o) {
      kind = 'changed'
      display = o
    } else if (r !== undefined && o !== undefined) {
      kind = 'same'
      display = o
    }

    lines.push({ lineNo: i + 1, text: display, kind })
  }
  return lines
}

/** 基准栏：相对其余栏汇总差异 */
export function diffReferenceLines(refText: string, othersTexts: string[]): DiffDisplayLine[] {
  const ref = splitTextLines(refText)
  const others = othersTexts.map(splitTextLines)
  const maxOther = others.reduce((m, o) => Math.max(m, o.length), 0)
  const max = Math.max(ref.length, maxOther)
  const lines: DiffDisplayLine[] = []

  for (let i = 0; i < max; i++) {
    const r = ref[i]
    let kind: DiffLineKind = 'same'

    if (r === undefined) {
      kind = 'added'
      lines.push({ lineNo: i + 1, text: '', kind })
      continue
    }

    const anyOther = others.some((o) => o[i] !== undefined)
    const allMatch = others.every((o) => o[i] === r)

    if (!anyOther && r !== undefined) {
      kind = 'removed'
    } else if (!allMatch) {
      kind = 'changed'
    }

    lines.push({ lineNo: i + 1, text: r, kind })
  }
  return lines
}
