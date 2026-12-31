import {
  applyImageLayoutToUrl,
  clampImageWidth,
  normalizeImageAlign,
} from '@/lib/image-layout'

type LexicalNode = {
  type?: string
  tag?: string
  text?: string
  format?: number | string
  listType?: 'bullet' | 'number' | 'check'
  checked?: boolean
  headerState?: number
  url?: string
  relationTo?: string
  value?: unknown
  fields?: {
    url?: string
    blockType?: string
    language?: string
    code?: string
    align?: string
    width?: number | string
    caption?: string
  }
  children?: LexicalNode[]
}

function serializeInlineNodes(nodes?: LexicalNode[]): string {
  if (!Array.isArray(nodes)) return ''
  return nodes
    .map((node) => {
      if (!node || typeof node !== 'object') return ''
      if (node.type === 'linebreak') return '\n'
      if (node.type === 'text') {
        const text = node.text ?? ''
        const fmt = typeof node.format === 'number' ? node.format : 0
        if (!text) return ''
        if (fmt & 16) return `\`${text}\``
        let out = text
        if (fmt & 1) out = `**${out}**`
        if (fmt & 2) out = `*${out}*`
        if (fmt & 4) out = `~~${out}~~`
        return out
      }
      if (node.type === 'link' || node.type === 'autolink') {
        const label = serializeInlineNodes(node.children)
        const url = node.fields?.url || node.url || ''
        return url ? `[${label || url}](${url})` : label
      }
      if (Array.isArray(node.children)) {
        return serializeInlineNodes(node.children)
      }
      return ''
    })
    .join('')
}

export function convertLexicalToMarkdown(lexicalData: unknown): string {
  const root =
    lexicalData && typeof lexicalData === 'object' && 'root' in lexicalData
      ? (lexicalData as { root?: { children?: LexicalNode[] } }).root
      : null
  const children = Array.isArray(root?.children) ? root.children : []
  const blocks: string[] = []

  for (const node of children) {
    if (!node || typeof node !== 'object') continue

    if (node.type === 'heading') {
      const level = Math.min(6, Math.max(1, Number(String(node.tag || 'h2').replace(/\D/g, '')) || 2))
      const text = serializeInlineNodes(node.children).trim()
      if (text) blocks.push(`${'#'.repeat(level)} ${text}`)
      continue
    }

    if (node.type === 'paragraph') {
      const text = serializeInlineNodes(node.children)
      if (text.trim()) blocks.push(text)
      continue
    }

    if (node.type === 'quote') {
      const text = serializeInlineNodes(node.children).trim()
      if (text) {
        blocks.push(
          text
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n'),
        )
      }
      continue
    }

    if (node.type === 'list') {
      const listItems = Array.isArray(node.children) ? node.children : []
      const lines = listItems
        .map((item, idx) => {
          const content = serializeInlineNodes(item.children).trim()
          if (!content) return ''
          return node.listType === 'number' ? `${idx + 1}. ${content}` : `- ${content}`
        })
        .filter(Boolean)
      if (lines.length > 0) blocks.push(lines.join('\n'))
      continue
    }

    if (node.type === 'block' && node.fields?.blockType === 'code') {
      const lang = (node.fields.language || '').trim()
      const code = node.fields.code || ''
      const fenceLang = lang && lang !== 'plaintext' ? lang : ''
      blocks.push(`\`\`\`${fenceLang}\n${code}\n\`\`\``)
      continue
    }

    if (node.type === 'table') {
      const rows = Array.isArray(node.children) ? node.children : []
      if (rows.length > 0) {
        const extractedRows = rows.map((row) => {
          const cells = Array.isArray(row.children) ? row.children : []
          return cells.map((cell) => {
            const innerBlocks = Array.isArray(cell.children) ? cell.children : []
            const firstFormat =
              innerBlocks[0] && typeof innerBlocks[0].format === 'string'
                ? innerBlocks[0].format
                : ''
            const text = innerBlocks
              .map((b) => serializeInlineNodes(b.children).replace(/\n+/g, ' ').trim())
              .filter(Boolean)
              .join(' ')
              .replace(/\|/g, '\\|')
            return { text, format: firstFormat }
          })
        })
        const colCount = Math.max(1, ...extractedRows.map((r) => r.length))
        const headerRow = extractedRows[0]
        const padRow = (r: { text: string; format: string }[]) =>
          Array.from({ length: colCount }, (_, idx) => r[idx]?.text ?? '')
        const sepRow = Array.from({ length: colCount }, (_, idx) => {
          const fmt = headerRow[idx]?.format || ''
          if (fmt === 'center') return ':---:'
          if (fmt === 'right') return '---:'
          if (fmt === 'left') return ':---'
          return '---'
        })
        const mdLines = [
          `| ${padRow(headerRow).join(' | ')} |`,
          `| ${sepRow.join(' | ')} |`,
          ...extractedRows.slice(1).map((r) => `| ${padRow(r).join(' | ')} |`),
        ]
        blocks.push(mdLines.join('\n'))
      }
      continue
    }

    if (node.type === 'horizontalrule') {
      blocks.push('---')
      continue
    }

    if (node.type === 'upload' && node.value && typeof node.value === 'object') {
      const mediaObj = node.value as { id?: number | string; url?: string; alt?: string; filename?: string }
      const rawUrl = mediaObj.url || (mediaObj.filename ? `/api/media/file/${encodeURIComponent(mediaObj.filename)}` : '')
      if (rawUrl) {
        const urlWithMid =
          mediaObj.id && !rawUrl.includes('mid=')
            ? `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}mid=${mediaObj.id}`
            : rawUrl
        const align = normalizeImageAlign(
          node.fields?.align ?? (typeof node.format === 'string' ? node.format : undefined),
        )
        const width =
          node.fields?.width !== undefined ? clampImageWidth(node.fields.width) : null
        const finalUrl = applyImageLayoutToUrl(urlWithMid, { align, width })
        const alt = ((node.fields?.caption || mediaObj.alt || '图片').trim()).replace(/[\[\]]/g, '')
        blocks.push(`![${alt}](${finalUrl})`)
      }
      continue
    }
  }

  return blocks.join('\n\n')
}
