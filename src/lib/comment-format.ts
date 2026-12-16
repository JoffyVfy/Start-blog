export type CommentBlock =
  | { type: 'paragraph'; inline: InlineNode[] }
  | { type: 'code'; language: string; code: string }

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] }
  | { type: 'underline'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'code'; text: string }

export const MAX_COMMENT_LENGTH = 2000

const INLINE_PATTERN =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*)/

/**
 * 把行内文本拆成安全语法节点，绝不解析或执行任意 HTML。
 * 支持：`行内代码`、**粗体**、__下划线__、~~删除线~~、*斜体* 及通用 Emoji。
 */
export function parseInlineNodes(input: string, depth = 0): InlineNode[] {
  if (!input) {
    return []
  }
  if (depth > 4) {
    return [{ type: 'text', text: input }]
  }

  const nodes: InlineNode[] = []
  let rest = input

  while (rest.length > 0) {
    const match = INLINE_PATTERN.exec(rest)
    if (!match || match.index === undefined) {
      nodes.push({ type: 'text', text: rest })
      break
    }

    if (match.index > 0) {
      nodes.push({ type: 'text', text: rest.slice(0, match.index) })
    }

    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({ type: 'code', text: token.slice(1, -1) })
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({
        type: 'bold',
        children: parseInlineNodes(token.slice(2, -2), depth + 1),
      })
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push({
        type: 'underline',
        children: parseInlineNodes(token.slice(2, -2), depth + 1),
      })
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push({
        type: 'strike',
        children: parseInlineNodes(token.slice(2, -2), depth + 1),
      })
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({
        type: 'italic',
        children: parseInlineNodes(token.slice(1, -1), depth + 1),
      })
    } else {
      nodes.push({ type: 'text', text: token })
    }

    rest = rest.slice(match.index + token.length)
  }

  return nodes
}

/**
 * 把评论纯文本解析为段落与围栏代码块，供前端纯 React 节点渲染（防 XSS）。
 */
export function parseCommentBlocks(raw: string): CommentBlock[] {
  const normalized = raw.replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  const blocks: CommentBlock[] = []
  let paragraphLines: string[] = []
  let inCodeBlock = false
  let codeLanguage = ''
  let codeLines: string[] = []

  const flushParagraph = () => {
    const text = paragraphLines.join('\n').trim()
    paragraphLines = []
    if (!text) {
      return
    }
    const paragraphs = text.split(/\n{2,}/)
    for (const part of paragraphs) {
      const cleaned = part.trim()
      if (cleaned) {
        blocks.push({ type: 'paragraph', inline: parseInlineNodes(cleaned) })
      }
    }
  }

  for (const line of lines) {
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]{0,20})\s*$/)
    if (fenceMatch) {
      if (!inCodeBlock) {
        flushParagraph()
        inCodeBlock = true
        codeLanguage = fenceMatch[1] || ''
        codeLines = []
      } else {
        blocks.push({
          type: 'code',
          language: codeLanguage,
          code: codeLines.join('\n'),
        })
        inCodeBlock = false
        codeLanguage = ''
        codeLines = []
      }
      continue
    }

    if (inCodeBlock) {
      codeLines.push(line)
    } else {
      paragraphLines.push(line)
    }
  }

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({
      type: 'code',
      language: codeLanguage,
      code: codeLines.join('\n'),
    })
  } else {
    flushParagraph()
  }

  return blocks
}

/**
 * 生成用于通知与列表摘要的纯文本预览。
 */
export function summarizeCommentText(raw: string, maxLength = 80): string {
  const plain = raw
    .replace(/```[\s\S]*?```/g, '[代码块]')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__|~~|\*)/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (!plain) {
    return '[图片评论]'
  }

  const chars = Array.from(plain)
  if (chars.length <= maxLength) {
    return plain
  }
  return `${chars.slice(0, maxLength).join('')}…`
}
