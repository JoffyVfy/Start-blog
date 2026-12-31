export type GfmTableAlign = 'left' | 'center' | 'right' | null

export type ParsedGfmTable = {
  headers: string[]
  alignments: GfmTableAlign[]
  rows: string[][]
}

/**
 * 按 GFM 规则拆分单行表格单元格：支持首尾可选的 `|` 以及 `\|` 转义。
 */
export function splitGfmTableRow(rawLine: string): string[] {
  let line = rawLine.trim()
  if (line.startsWith('|')) {
    line = line.slice(1)
  }
  if (line.endsWith('|') && !line.endsWith('\\|')) {
    line = line.slice(0, -1)
  }

  const cells: string[] = []
  let current = ''
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '\\' && i + 1 < line.length && line[i + 1] === '|') {
      current += '|'
      i += 1
      continue
    }
    if (ch === '|') {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += ch
  }
  cells.push(current.trim())
  return cells
}

/**
 * 解析分隔行（如 `| :--- | :---: | ---: |`），若不是合法分隔行则返回 null。
 */
function parseSeparatorRow(rawLine: string): GfmTableAlign[] | null {
  const trimmed = rawLine.trim()
  if (!trimmed || !trimmed.includes('|')) return null

  const cells = splitGfmTableRow(trimmed)
  if (cells.length === 0) return null

  const alignments: GfmTableAlign[] = []
  for (const cell of cells) {
    if (!/^:?-{1,}:?$/.test(cell)) {
      return null
    }
    const left = cell.startsWith(':')
    const right = cell.endsWith(':')
    if (left && right) {
      alignments.push('center')
    } else if (right) {
      alignments.push('right')
    } else if (left) {
      alignments.push('left')
    } else {
      alignments.push(null)
    }
  }
  return alignments
}

/**
 * 判断 lines[index] 和 lines[index + 1] 是否构成一个 GFM 表格；
 * 若构成则解析完整表头、对齐方式和数据行。
 */
export function parseGfmTableAt(
  lines: string[],
  startIndex: number,
): { table: ParsedGfmTable; nextIndex: number } | null {
  if (startIndex + 1 >= lines.length) return null

  const headerLine = lines[startIndex].trim()
  const sepLine = lines[startIndex + 1].trim()
  if (!headerLine || !headerLine.includes('|')) return null

  const alignments = parseSeparatorRow(sepLine)
  if (!alignments) return null

  const headers = splitGfmTableRow(headerLine)
  if (headers.length !== alignments.length || headers.length === 0) {
    return null
  }

  const colCount = headers.length
  const rows: string[][] = []
  let i = startIndex + 2

  while (i < lines.length) {
    const rowTrimmed = lines[i].trim()
    if (!rowTrimmed || !rowTrimmed.includes('|')) break
    // 碰到新的 fenced code block 或分割线时停止
    if (rowTrimmed.startsWith('```') || /^(-{3,}|\*{3,}|_{3,})$/.test(rowTrimmed)) break

    const rawCells = splitGfmTableRow(rowTrimmed)
    const normalized: string[] = []
    for (let c = 0; c < colCount; c += 1) {
      normalized.push(rawCells[c] ?? '')
    }
    rows.push(normalized)
    i += 1
  }

  return {
    table: {
      headers,
      alignments,
      rows,
    },
    nextIndex: i,
  }
}

export function isGfmTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false
  const headerLine = lines[index].trim()
  if (!headerLine || !headerLine.includes('|')) return false
  const alignments = parseSeparatorRow(lines[index + 1])
  if (!alignments) return false
  return splitGfmTableRow(headerLine).length === alignments.length
}
