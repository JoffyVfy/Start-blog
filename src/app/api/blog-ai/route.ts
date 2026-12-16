import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { getAiRuntimeConfig, getSiteSettings } from '@/lib/site-settings'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

const RATE_WINDOW_MS = 60_000
const RATE_MAX_REQ = 8
const rateMap = new Map<string, number[]>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const list = (rateMap.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (list.length >= RATE_MAX_REQ) {
    rateMap.set(ip, list)
    return false
  }
  list.push(now)
  rateMap.set(ip, list)
  if (rateMap.size > 500) {
    for (const [k, v] of rateMap.entries()) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) {
        rateMap.delete(k)
      }
    }
  }
  return true
}

function extractPlainTextFromLexical(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const obj = node as Record<string, unknown>
  const parts: string[] = []

  if (obj.type === 'text' && typeof obj.text === 'string') {
    parts.push(obj.text)
  } else if (obj.type === 'linebreak') {
    parts.push('\n')
  } else if (
    obj.type === 'block' &&
    obj.fields &&
    typeof obj.fields === 'object' &&
    (obj.fields as Record<string, unknown>).blockType === 'code'
  ) {
    const code = (obj.fields as Record<string, unknown>).code
    if (typeof code === 'string' && code.trim()) {
      parts.push(`\n\`\`\`\n${code.trim()}\n\`\`\`\n`)
    }
  }

  if (Array.isArray(obj.children)) {
    for (const child of obj.children) {
      const t = extractPlainTextFromLexical(child)
      if (t) parts.push(t)
    }
    if (
      obj.type === 'paragraph' ||
      obj.type === 'heading' ||
      obj.type === 'listitem' ||
      obj.type === 'quote'
    ) {
      parts.push('\n')
    }
  }

  if (obj.root && typeof obj.root === 'object') {
    parts.push(extractPlainTextFromLexical(obj.root))
  }

  return parts.join('')
}

function tokenizeQuery(query: string): string[] {
  const cleaned = query.toLowerCase().trim()
  if (!cleaned) return []
  const tokens = new Set<string>()

  // English / numeric words
  const asciiWords = cleaned.match(/[a-z0-9_+#.-]{2,}/g) ?? []
  for (const w of asciiWords) tokens.add(w)

  // Chinese sequences -> add full chunk + 2-char bigrams for accurate matching
  const zhChunks = cleaned.match(/[\u4e00-\u9fa5]{2,}/g) ?? []
  for (const chunk of zhChunks) {
    tokens.add(chunk)
    for (let i = 0; i < chunk.length - 1; i += 1) {
      tokens.add(chunk.slice(i, i + 2))
    }
  }

  if (tokens.size === 0 && cleaned.length >= 1) {
    tokens.add(cleaned)
  }

  return Array.from(tokens).slice(0, 24)
}

function buildSnippet(text: string, tokens: string[], maxLen = 900): string {
  const normalized = text.replace(/\n{3,}/g, '\n\n').trim()
  if (normalized.length <= maxLen) return normalized

  const lower = normalized.toLowerCase()
  let bestIdx = 0
  for (const tok of tokens) {
    const idx = lower.indexOf(tok)
    if (idx !== -1) {
      bestIdx = Math.max(0, idx - 140)
      break
    }
  }
  const slice = normalized.slice(bestIdx, bestIdx + maxLen)
  return (bestIdx > 0 ? '…' : '') + slice + (bestIdx + maxLen < normalized.length ? '…' : '')
}

type HistoryTurn = {
  role: 'user' | 'assistant'
  content: string
}

type SourceDoc = {
  title: string
  slug: string
  category: string
  excerpt: string
  snippet: string
  score: number
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'local'

  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: '提问太频繁啦，请稍等片刻再试。' },
      { status: 429 },
    )
  }

  let body: { question?: unknown; history?: unknown }
  try {
    body = (await request.json()) as { question?: unknown; history?: unknown }
  } catch {
    return NextResponse.json({ error: '请求格式无效。' }, { status: 400 })
  }

  const question = typeof body.question === 'string' ? body.question.trim() : ''
  if (!question) {
    return NextResponse.json({ error: '请输入你想问的问题。' }, { status: 400 })
  }
  if (question.length > 600) {
    return NextResponse.json({ error: '单次提问请控制在 600 字以内。' }, { status: 400 })
  }

  const rawHistory = Array.isArray(body.history) ? body.history : []
  const history: HistoryTurn[] = rawHistory
    .filter(
      (item): item is HistoryTurn =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as HistoryTurn).role === 'user' || (item as HistoryTurn).role === 'assistant') &&
        typeof (item as HistoryTurn).content === 'string',
    )
    .slice(-6)
    .map((item) => ({
      role: item.role,
      content: item.content.slice(0, 800),
    }))

  const payload = await getPayload({ config })
  const [aiCfg, site] = await Promise.all([
    getAiRuntimeConfig(payload),
    getSiteSettings(payload),
  ])

  if (!aiCfg.enabled) {
    return NextResponse.json({ error: '站长已暂时关闭 AI 博客助手。' }, { status: 403 })
  }

  // Strictly retrieve ONLY public, published, non-deleted articles
  const articlesRes = await payload.find({
    collection: 'articles',
    overrideAccess: false,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { deletedAt: { exists: false } },
        { visibility: { equals: 'public' } },
      ],
    },
    depth: 1,
    pagination: false,
    limit: 200,
    select: {
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      category: true,
      tags: true,
      publishedAt: true,
    },
  })

  const tokens = tokenizeQuery(question)
  const lowerQ = question.toLowerCase()

  const scored: SourceDoc[] = articlesRes.docs.map((doc) => {
    const title = doc.title || ''
    const excerpt = doc.excerpt || ''
    const categoryName =
      doc.category && typeof doc.category === 'object' && 'name' in doc.category
        ? String(doc.category.name || '')
        : ''
    const tagNames = Array.isArray(doc.tags)
      ? doc.tags
          .map((t) => (t && typeof t === 'object' && 'name' in t ? String(t.name || '') : ''))
          .filter(Boolean)
          .join(' ')
      : ''
    const plain = extractPlainTextFromLexical(doc.content)

    const lowerTitle = title.toLowerCase()
    const lowerMeta = `${excerpt} ${categoryName} ${tagNames}`.toLowerCase()
    const lowerPlain = plain.toLowerCase()

    let score = 0
    if (lowerTitle.includes(lowerQ)) score += 18
    if (lowerMeta.includes(lowerQ)) score += 10
    if (lowerPlain.includes(lowerQ)) score += 8

    for (const tok of tokens) {
      if (lowerTitle.includes(tok)) score += 6
      if (lowerMeta.includes(tok)) score += 3.5
      if (lowerPlain.includes(tok)) score += 1.5
    }

    return {
      title,
      slug: doc.slug,
      category: categoryName || '文章',
      excerpt: excerpt || plain.replace(/\s+/g, ' ').trim().slice(0, 110),
      snippet: buildSnippet(plain, tokens, 850),
      score,
    }
  })

  const matched = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)

  // Fallback to latest 3 articles for general overview questions like "你写过什么"
  const contextDocs =
    matched.length > 0
      ? matched
      : scored.slice(0, 3)

  const sourcesPayload = contextDocs.map((d) => ({
    title: d.title,
    slug: d.slug,
    category: d.category,
    excerpt: d.excerpt,
  }))

  // Mode 1: No API Key configured -> Zero-cost local knowledge retrieval
  if (!aiCfg.apiKey) {
    if (matched.length === 0) {
      return NextResponse.json({
        mode: 'local',
        answer: `在「${site.siteName}」的 ${articlesRes.docs.length} 篇公开文章中暂未找到与「${question}」直接匹配的内容。你可以换个关键词试试，或直接浏览下方最近文章。\n\n（提示：站长在后台「站点设置 → AI 博客知识库助手」填入 API Key 后，这里将升级为完整的大模型对话。）`,
        sources: sourcesPayload,
      })
    }

    const lines = matched.map(
      (item, idx) =>
        `${idx + 1}. 《${item.title}》（${item.category}）\n${item.snippet.slice(0, 220).trim()}${item.snippet.length > 220 ? '…' : ''}`,
    )

    return NextResponse.json({
      mode: 'local',
      answer: `为你从「${site.siteName}」知识库中找到了 ${matched.length} 篇相关文章：\n\n${lines.join('\n\n')}\n\n点击下方参考卡片可直接阅读原文。`,
      sources: sourcesPayload,
    })
  }

  // Mode 2: Call OpenAI-compatible Chat Completions API with retrieved blog snippets
  const contextBlock = contextDocs
    .map(
      (doc, idx) =>
        `[参考文章 ${idx + 1}] 标题：《${doc.title}》 | 分类：${doc.category} | 链接：/posts/${doc.slug}\n内容摘录：\n${doc.snippet}`,
    )
    .join('\n\n---\n\n')

  const defaultSystemPrompt = [
    `你是「${site.siteName}」的博客知识库 AI 助手。`,
    '请始终使用简体中文，语气克制、自然、清晰。',
    '优先且严格依据下方提供的博客公开文章摘录来回答读者的问题，并在回答中自然提及参考了哪篇文章。',
    '如果参考摘录里没有相关信息，请坦诚说明博客目前尚未收录该主题，不要编造不存在的博客内容。',
  ].join('\n')

  const finalSystemPrompt = `${aiCfg.systemPrompt || defaultSystemPrompt}\n\n以下是本次检索到的博客知识库片段（共 ${articlesRes.docs.length} 篇公开文章）：\n\n${contextBlock}`

  try {
    const apiRes = await fetch(`${aiCfg.apiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiCfg.apiKey}`,
      },
      body: JSON.stringify({
        model: aiCfg.model,
        temperature: 0.4,
        max_tokens: 1000,
        messages: [
          { role: 'system', content: finalSystemPrompt },
          ...history,
          { role: 'user', content: question },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    })

    if (!apiRes.ok) {
      const errText = await apiRes.text().catch(() => '')
      throw new Error(`API ${apiRes.status}: ${errText.slice(0, 160)}`)
    }

    const data = (await apiRes.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const answer = data.choices?.[0]?.message?.content?.trim()

    if (!answer) {
      throw new Error('模型返回内容为空')
    }

    return NextResponse.json({
      mode: 'llm',
      model: aiCfg.model,
      answer,
      sources: sourcesPayload,
    })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '未知错误'
    // Graceful fallback to local retrieval so user always gets useful results
    const fallbackLines = contextDocs
      .map((item, idx) => `${idx + 1}. 《${item.title}》：${item.excerpt}`)
      .join('\n')
    return NextResponse.json({
      mode: 'fallback',
      answer: `外部模型接口暂时不可用（${errMsg}），已自动为你切换为本地知识检索结果：\n\n${fallbackLines}`,
      sources: sourcesPayload,
    })
  }
}
