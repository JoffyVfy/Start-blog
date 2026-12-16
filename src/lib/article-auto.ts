import type { Payload, PayloadRequest } from 'payload'

const MAX_EXCERPT_CHARS = 120

/**
 * 根据文章标题生成可读的 URL 别名（保留中文、英文字母与数字，空格和标点转为连字符）。
 * 如果标题里没有任何可用字符，自动用时间戳兜底。
 */
export function buildSlugFromTitle(title: unknown): string {
  const raw = typeof title === 'string' ? title.trim().toLowerCase() : ''
  const cleaned = raw
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  if (cleaned) {
    return cleaned.slice(0, 80)
  }

  return `post-${Date.now()}`
}

export async function ensureUniqueArticleSlug(
  payload: Payload,
  baseSlug: string,
  excludeId?: number | string | null,
  req?: PayloadRequest,
): Promise<string> {
  return ensureUniqueCollectionSlug(payload, 'articles', baseSlug, excludeId, req)
}

export async function ensureUniquePageSlug(
  payload: Payload,
  baseSlug: string,
  excludeId?: number | string | null,
  req?: PayloadRequest,
): Promise<string> {
  return ensureUniqueCollectionSlug(payload, 'pages', baseSlug, excludeId, req)
}

async function ensureUniqueCollectionSlug(
  payload: Payload,
  collection: 'articles' | 'pages',
  baseSlug: string,
  excludeId?: number | string | null,
  req?: PayloadRequest,
): Promise<string> {
  const fallbackPrefix = collection === 'pages' ? 'page' : 'post'
  const normalized = baseSlug.trim() || `${fallbackPrefix}-${Date.now()}`

  for (let suffix = 1; suffix <= 50; suffix += 1) {
    const candidate = suffix === 1 ? normalized : `${normalized}-${suffix}`
    const existing = await payload.find({
      collection,
      req,
      overrideAccess: true,
      trash: true,
      where: { slug: { equals: candidate } },
      depth: 0,
      limit: 2,
      select: {},
    })

    const conflict = existing.docs.some((doc) => doc.id !== excludeId)
    if (!conflict) {
      return candidate
    }
  }

  return `${normalized}-${Date.now()}`
}

function collectLexicalText(node: unknown, parts: string[]) {
  if (!node || typeof node !== 'object') {
    return
  }

  const record = node as { text?: unknown; type?: unknown; children?: unknown }
  if (typeof record.text === 'string' && record.text.trim()) {
    parts.push(record.text.trim())
  }

  if (Array.isArray(record.children)) {
    for (const child of record.children) {
      collectLexicalText(child, parts)
    }
  }
}

/**
 * 从 Lexical 富文本 JSON 中轻量提取纯文本开头作为摘要（最多 120 字）。
 */
export function extractExcerptFromLexical(
  content: unknown,
  maxLength: number = MAX_EXCERPT_CHARS,
): string {
  if (!content || typeof content !== 'object') {
    return ''
  }

  const root = (content as { root?: unknown }).root
  if (!root) {
    return ''
  }

  const parts: string[] = []
  collectLexicalText(root, parts)

  const combined = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (!combined) {
    return ''
  }

  const chars = Array.from(combined)
  if (chars.length <= maxLength) {
    return combined
  }

  return `${chars.slice(0, maxLength).join('')}…`
}
