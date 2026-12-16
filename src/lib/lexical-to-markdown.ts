type LexicalNode = {
  type?: string
  tag?: string
  text?: string
  format?: number | string
  listType?: 'bullet' | 'number' | 'check'
  checked?: boolean
  url?: string
  relationTo?: string
  value?: unknown
  fields?: {
    url?: string
    blockType?: string
    language?: string
    code?: string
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
        const alt = (mediaObj.alt || '图片').replace(/[\[\]]/g, '')
        blocks.push(`![${alt}](${urlWithMid})`)
      }
      continue
    }
  }

  return blocks.join('\n\n')
}
