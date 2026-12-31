import { isGfmTableStart, parseGfmTableAt } from '@/lib/gfm-table'
import { DEFAULT_IMAGE_ALIGN, parseImageLayoutFromUrl } from '@/lib/image-layout'

const VALID_CODE_LANGS = new Set([
  'plaintext',
  'typescript',
  'javascript',
  'cpp',
  'c',
  'python',
  'java',
  'bash',
  'powershell',
  'json',
  'html',
  'css',
  'sql',
  'markdown',
  'yaml',
])

function normalizeCodeLang(raw: string): string {
  const lower = raw.trim().toLowerCase()
  if (!lower) return 'plaintext'
  if (lower === 'c++') return 'cpp'
  if (lower === 'ts' || lower === 'tsx') return 'typescript'
  if (lower === 'js' || lower === 'jsx') return 'javascript'
  if (lower === 'sh' || lower === 'shell' || lower === 'zsh') return 'bash'
  if (lower === 'ps1' || lower === 'pwsh' || lower === 'ps' || lower === 'powershell') {
    return 'powershell'
  }
  if (lower === 'py') return 'python'
  if (lower === 'md') return 'markdown'
  if (lower === 'yml') return 'yaml'
  if (lower === 'scss' || lower === 'less') return 'css'
  return VALID_CODE_LANGS.has(lower) ? lower : 'plaintext'
}

function makeTextNode(text: string, format = 0) {
  return {
    mode: 'normal',
    text,
    type: 'text',
    style: '',
    detail: 0,
    format,
    version: 1,
  }
}

function parseInlineMarkdown(line: string): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = []
  // Match inline code, links (including #anchor TOC links), bold, italic, strikethrough
  const tokenRe =
    /(`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/|#)[^)\s]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRe.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(makeTextNode(line.slice(lastIndex, match.index), 0))
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(makeTextNode(token.slice(1, -1), 16))
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(makeTextNode(token.slice(2, -2), 1))
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(makeTextNode(token.slice(2, -2), 4))
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(makeTextNode(token.slice(1, -1), 2))
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch) {
        nodes.push({
          type: 'link',
          version: 3,
          format: '',
          indent: 0,
          direction: 'ltr',
          fields: {
            linkType: 'custom',
            newTab: linkMatch[2].startsWith('http'),
            url: linkMatch[2],
          },
          children: [makeTextNode(linkMatch[1], 0)],
        })
      } else {
        nodes.push(makeTextNode(token, 0))
      }
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < line.length) {
    nodes.push(makeTextNode(line.slice(lastIndex), 0))
  }
  return nodes.length > 0 ? nodes : [makeTextNode('', 0)]
}

function parseMultilineInline(lines: string[]): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = []
  lines.forEach((line, idx) => {
    if (idx > 0) {
      nodes.push({ type: 'linebreak', version: 1 })
    }
    nodes.push(...parseInlineMarkdown(line))
  })
  return nodes.length > 0 ? nodes : [makeTextNode('', 0)]
}

function makeParagraph(text: string) {
  return {
    type: 'paragraph',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    textStyle: '',
    textFormat: 0,
    children: parseInlineMarkdown(text),
  }
}

function makeParagraphFromLines(paraLines: string[]) {
  return {
    type: 'paragraph',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    textStyle: '',
    textFormat: 0,
    children: parseMultilineInline(paraLines),
  }
}

export type MarkdownImportResult = {
  title?: string
  excerpt?: string
  lexical: {
    root: {
      type: 'root'
      format: ''
      indent: 0
      version: 1
      direction: 'ltr'
      children: Record<string, unknown>[]
    }
  }
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `blk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export function convertMarkdownToLexical(rawMarkdown: string): MarkdownImportResult {
  let md = rawMarkdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  let title: string | undefined
  let excerpt: string | undefined

  // Parse YAML frontmatter if present
  const fmMatch = md.match(/^---\n([\s\S]*?)\n---\n?/)
  if (fmMatch) {
    const fmLines = fmMatch[1].split('\n')
    for (const fl of fmLines) {
      const kv = fl.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/)
      if (!kv) continue
      const key = kv[1].toLowerCase()
      const val = kv[2].trim().replace(/^["']|["']$/g, '')
      if (key === 'title' && val) title = val
      if ((key === 'excerpt' || key === 'description' || key === 'summary') && val) {
        excerpt = val
      }
    }
    md = md.slice(fmMatch[0].length)
  }

  const lines = md.split('\n')
  const children: Record<string, unknown>[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Fenced code block ```lang
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9+#_-]*)$/)
    if (fenceMatch) {
      const lang = normalizeCodeLang(fenceMatch[1] || '')
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1 // skip closing ```
      children.push({
        type: 'block',
        version: 2,
        format: '',
        fields: {
          id: randomId(),
          blockName: '',
          blockType: 'code',
          language: lang,
          code: codeLines.join('\n'),
        },
      })
      continue
    }

    // Standalone image ![alt](url) -> Payload Lexical upload node when ?mid=<id> is present
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (imgMatch) {
      const [, altText, rawUrl] = imgMatch
      const { cleanUrl, align, width } = parseImageLayoutFromUrl(rawUrl)
      const midMatch = cleanUrl.match(/[?&]mid=(\d+)/)
      if (midMatch) {
        const cleanCaption = altText.trim()
        const hasCaption = Boolean(cleanCaption && cleanCaption !== '图片')
        const hasCustomLayout = align !== DEFAULT_IMAGE_ALIGN || width !== null || hasCaption
        children.push({
          type: 'upload',
          version: 3,
          format: align === 'center' ? '' : align,
          relationTo: 'media',
          value: Number(midMatch[1]),
          fields: hasCustomLayout
            ? {
                align,
                ...(width !== null ? { width } : {}),
                ...(hasCaption ? { caption: cleanCaption } : {}),
              }
            : null,
        })
        i += 1
        continue
      }
      children.push({
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        textStyle: '',
        textFormat: 0,
        children: [
          {
            type: 'link',
            version: 3,
            format: '',
            indent: 0,
            direction: 'ltr',
            fields: {
              linkType: 'custom',
              newTab: true,
              url: rawUrl,
            },
            children: [makeTextNode(altText || rawUrl, 0)],
          },
        ],
      })
      i += 1
      continue
    }

    // GFM Table
    const tableParsed = parseGfmTableAt(lines, i)
    if (tableParsed) {
      const { table, nextIndex } = tableParsed
      const makeCell = (text: string, isHeader: boolean, align: 'left' | 'center' | 'right' | null) => ({
        type: 'tablecell',
        version: 1,
        headerState: isHeader ? 1 : 0,
        colSpan: 1,
        rowSpan: 1,
        backgroundColor: null,
        width: undefined,
        children: [
          {
            type: 'paragraph',
            format: align || '',
            indent: 0,
            version: 1,
            direction: 'ltr',
            textStyle: '',
            textFormat: 0,
            children: parseInlineMarkdown(text),
          },
        ],
      })

      const tableRows: Record<string, unknown>[] = [
        {
          type: 'tablerow',
          version: 1,
          children: table.headers.map((h, colIdx) =>
            makeCell(h, true, table.alignments[colIdx] ?? null),
          ),
        },
        ...table.rows.map((row) => ({
          type: 'tablerow',
          version: 1,
          children: row.map((cell, colIdx) =>
            makeCell(cell, false, table.alignments[colIdx] ?? null),
          ),
        })),
      ]

      children.push({
        type: 'table',
        version: 1,
        colWidths: [],
        children: tableRows,
      })
      i = nextIndex
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      children.push({
        type: 'horizontalrule',
        version: 1,
      })
      i += 1
      continue
    }

    // Headings # ~ ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const headingText = headingMatch[2].trim()
      if (!title && level === 1) {
        title = headingText
      }
      children.push({
        type: 'heading',
        tag: `h${level}`,
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: parseInlineMarkdown(headingText),
      })
      i += 1
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      children.push({
        type: 'quote',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: parseMultilineInline(quoteLines),
      })
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const listItems: Record<string, unknown>[] = []
      let itemIdx = 1
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^[-*+]\s+/, '')
        listItems.push({
          type: 'listitem',
          value: itemIdx,
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          children: parseInlineMarkdown(text),
        })
        itemIdx += 1
        i += 1
      }
      children.push({
        type: 'list',
        listType: 'bullet',
        tag: 'ul',
        start: 1,
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: listItems,
      })
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: Record<string, unknown>[] = []
      let itemIdx = 1
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const text = lines[i].trim().replace(/^\d+\.\s+/, '')
        listItems.push({
          type: 'listitem',
          value: itemIdx,
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          children: parseInlineMarkdown(text),
        })
        itemIdx += 1
        i += 1
      }
      children.push({
        type: 'list',
        listType: 'number',
        tag: 'ol',
        start: 1,
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children: listItems,
      })
      continue
    }

    // Normal paragraph (preserve single Enter line breaks as <br />)
    const paraLines: string[] = [trimmed]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s+|```|>|[-*+]\s+|\d+\.\s+|-{3,}$|\*{3,}$)/.test(lines[i].trim()) &&
      !isGfmTableStart(lines, i)
    ) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    children.push(makeParagraphFromLines(paraLines))
  }

  if (children.length === 0) {
    children.push(makeParagraph(''))
  }

  return {
    title,
    excerpt,
    lexical: {
      root: {
        type: 'root',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        children,
      },
    },
  }
}
