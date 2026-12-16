import type { Payload, PayloadRequest } from 'payload'

import type { PrivateScope } from '@/lib/blog-posts'
import type { PostCardData } from '@/components/PostCard'
import { isExternalHttpHref, isSafeHref } from '@/lib/safe-url'
import type { Article } from '@/payload-types'

export type TerminalEntryView = {
  id: string
  code: string
  label: string
  href: string | null
  external: boolean
}

export type HomeSettingsView = {
  heroEnabled: boolean
  heroKicker: string
  heroTitleLine1: string
  heroTitleLine2: string
  heroTitlePunctuation: string
  heroTitlePool: string[]
  heroSummary: string
  primaryButton: { label: string; href: string; external: boolean } | null
  secondaryButton: { label: string; href: string; external: boolean } | null
  terminalEnabled: boolean
  terminalTitle: string
  terminalCommand: string
  terminalEntries: TerminalEntryView[]
  pinnedSectionTitle: string
  pinnedPosts: PostCardData[]
  excludePinnedFromList: boolean
  postsSectionTitle: string
  sectionOrder: 'pinned-first' | 'latest-first'
  showCategoriesBar: boolean
}

const DEFAULT_TERMINAL_ENTRIES: TerminalEntryView[] = [
  { id: 'def-1', code: '01', label: '技术笔记', href: null, external: false },
  { id: 'def-2', code: '02', label: '阅读片段', href: null, external: false },
  {
    id: 'def-3',
    code: '03',
    label: '粒子蛛网',
    href: '/demos/particles.html',
    external: false,
  },
]

export const DEFAULT_HERO_TITLE_POOL: string[] = [
  '记录你的每一个想法',
  '所思即所得',
  '留住每个闪光的灵感',
  '记录折腾，也记录日常',
  '记录你的每一个收获',
]

function parseHeroTitlePool(raw: string | null | undefined): string[] {
  if (typeof raw !== 'string' || !raw.trim()) {
    return DEFAULT_HERO_TITLE_POOL
  }
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.length > 0 ? lines : DEFAULT_HERO_TITLE_POOL
}

const DEFAULT_HOME_SETTINGS: HomeSettingsView = {
  heroEnabled: true,
  heroKicker: '起点 / FIELD NOTES',
  heroTitleLine1: '写代码，',
  heroTitleLine2: '也写字',
  heroTitlePunctuation: '。',
  heroTitlePool: DEFAULT_HERO_TITLE_POOL,
  heroSummary: '技术文档 · 实用技巧 · 随笔杂谈，以及一些还在调试中的想法。',
  primaryButton: { label: '浏览文章', href: '#posts', external: false },
  secondaryButton: { label: '按时间浏览', href: '/archive', external: false },
  terminalEnabled: true,
  terminalTitle: 'qidian / notes',
  terminalCommand: 'ls ./notes',
  terminalEntries: DEFAULT_TERMINAL_ENTRIES,
  pinnedSectionTitle: '置顶推荐',
  pinnedPosts: [],
  excludePinnedFromList: false,
  postsSectionTitle: '文章',
  sectionOrder: 'pinned-first',
  showCategoriesBar: true,
}

function resolveActionButton(
  label: string | null | undefined,
  href: string | null | undefined,
): { label: string; href: string; external: boolean } | null {
  const cleanLabel = label?.trim()
  const cleanHref = href?.trim()
  if (!cleanLabel || !cleanHref || !isSafeHref(cleanHref, true)) {
    return null
  }
  return {
    label: cleanLabel,
    href: cleanHref,
    external: isExternalHttpHref(cleanHref),
  }
}

function extractAuthorId(author: unknown): number | string | null {
  if (typeof author === 'number' || typeof author === 'string') return author
  if (author && typeof author === 'object' && 'id' in author) {
    const id = (author as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return id
  }
  return null
}

export function isVisibleArticleForHome(doc: unknown, includePrivate: PrivateScope): doc is Article {
  if (!doc || typeof doc !== 'object') {
    return false
  }
  const article = doc as Article
  if (article._status !== 'published' || Boolean(article.deletedAt)) {
    return false
  }
  if (article.visibility === 'private') {
    if (typeof includePrivate === 'boolean') {
      return includePrivate
    }
    if (!includePrivate.unlocked || includePrivate.ownerId == null) {
      return false
    }
    return String(extractAuthorId(article.author)) === String(includePrivate.ownerId)
  }
  return true
}

export function toPostCardData(article: Article): PostCardData {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    content: article.content,
    coverImage: article.coverImage,
    category: article.category,
    publishedAt: article.publishedAt,
    visibility: article.visibility,
  }
}

/**
 * 读取首页配置并做安全兜底：
 * - 未配置时沿用内置极客舞台默认文案与终端条目
 * - 置顶文章严格过滤草稿、回收站，并在未开启私密模式时过滤私密文章
 */
export async function getHomeSettings(
  payload: Payload,
  includePrivate: PrivateScope = false,
  req?: PayloadRequest,
): Promise<HomeSettingsView> {
  try {
    const doc = await payload.findGlobal({
      slug: 'home-settings',
      req,
      overrideAccess: true,
      depth: 2,
    })

    const hasSavedDoc = Boolean(doc && typeof doc === 'object' && 'id' in doc && doc.id != null)
    const terminalEntries: TerminalEntryView[] =
      hasSavedDoc && Array.isArray(doc?.terminalEntries)
        ? doc.terminalEntries
            .filter((item) => item && typeof item.label === 'string' && item.label.trim().length > 0)
            .map((item, idx) => {
              const rawHref = item.href?.trim() ?? ''
              const safeHref = rawHref && isSafeHref(rawHref, true) ? rawHref : null
              return {
                id: `${item.id ?? idx}`,
                code: item.code?.trim() || String(idx + 1).padStart(2, '0'),
                label: item.label.trim(),
                href: safeHref,
                external: safeHref ? isExternalHttpHref(safeHref) : false,
              }
            })
        : DEFAULT_TERMINAL_ENTRIES

    const pinnedPosts: PostCardData[] = []
    const seenIds = new Set<number>()
    if (Array.isArray(doc?.pinnedPosts)) {
      for (const entry of doc.pinnedPosts) {
        if (isVisibleArticleForHome(entry, includePrivate) && !seenIds.has(entry.id)) {
          seenIds.add(entry.id)
          pinnedPosts.push(toPostCardData(entry))
        }
      }
    }

    const line1Raw =
      typeof doc?.heroTitleLine1 === 'string'
        ? doc.heroTitleLine1
        : DEFAULT_HOME_SETTINGS.heroTitleLine1
    const line2Raw =
      typeof doc?.heroTitleLine2 === 'string'
        ? doc.heroTitleLine2
        : DEFAULT_HOME_SETTINGS.heroTitleLine2
    const heroTitleLine1 =
      !line1Raw.trim() && !line2Raw.trim() ? DEFAULT_HOME_SETTINGS.heroTitleLine1 : line1Raw
    const heroTitleLine2 = line2Raw
    const heroTitlePunctuation =
      typeof doc?.heroTitlePunctuation === 'string'
        ? doc.heroTitlePunctuation
        : DEFAULT_HOME_SETTINGS.heroTitlePunctuation

    return {
      heroEnabled: doc?.heroEnabled ?? DEFAULT_HOME_SETTINGS.heroEnabled,
      heroKicker:
        typeof doc?.heroKicker === 'string'
          ? doc.heroKicker.trim()
          : DEFAULT_HOME_SETTINGS.heroKicker,
      heroTitleLine1,
      heroTitleLine2,
      heroTitlePunctuation,
      heroTitlePool: parseHeroTitlePool(doc?.heroTitlePool),
      heroSummary:
        typeof doc?.heroSummary === 'string'
          ? doc.heroSummary.trim()
          : DEFAULT_HOME_SETTINGS.heroSummary,
      primaryButton: hasSavedDoc
        ? resolveActionButton(doc?.primaryButtonLabel, doc?.primaryButtonHref)
        : DEFAULT_HOME_SETTINGS.primaryButton,
      secondaryButton: hasSavedDoc
        ? resolveActionButton(doc?.secondaryButtonLabel, doc?.secondaryButtonHref)
        : DEFAULT_HOME_SETTINGS.secondaryButton,
      terminalEnabled: doc?.terminalEnabled ?? DEFAULT_HOME_SETTINGS.terminalEnabled,
      terminalTitle: doc?.terminalTitle?.trim() || DEFAULT_HOME_SETTINGS.terminalTitle,
      terminalCommand: doc?.terminalCommand?.trim() || DEFAULT_HOME_SETTINGS.terminalCommand,
      terminalEntries,
      pinnedSectionTitle: doc?.pinnedSectionTitle?.trim() || DEFAULT_HOME_SETTINGS.pinnedSectionTitle,
      pinnedPosts,
      excludePinnedFromList: Boolean(doc?.excludePinnedFromList),
      postsSectionTitle: doc?.postsSectionTitle?.trim() || DEFAULT_HOME_SETTINGS.postsSectionTitle,
      sectionOrder: doc?.sectionOrder === 'latest-first' ? 'latest-first' : 'pinned-first',
      showCategoriesBar: doc?.showCategoriesBar ?? DEFAULT_HOME_SETTINGS.showCategoriesBar,
    }
  } catch {
    return DEFAULT_HOME_SETTINGS
  }
}
