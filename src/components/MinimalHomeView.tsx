'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import { MinimalFilterBar, type FilterBarItem } from '@/components/MinimalFilterBar'
import { MinimalGreeting } from '@/components/MinimalGreeting'
import { MinimalSearchInput } from '@/components/MinimalSearchInput'
import { MinimalTagFilter } from '@/components/MinimalTagFilter'
import { Pagination } from '@/components/Pagination'
import type { PostCardData } from '@/components/PostCard'
import { UnpinButton } from '@/components/UnpinButton'
import { formatBlogDate } from '@/lib/blog-dates'
import type { HomeSettingsView } from '@/lib/home-settings'
import type { SiteSettingsView } from '@/lib/site-settings'
import { getTaxonomyTone } from '@/lib/taxonomy-colors'
import type { PostViewMode } from '@/lib/theme-settings'
import type { Article } from '@/payload-types'
import './MinimalHomeView.css'

export type MinimalThemeVariant = 'editorial-timeline' | 'editorial-hybrid' | 'geek-dark'

type MinimalHomeViewProps = {
  variant: MinimalThemeVariant
  postView?: PostViewMode
  currentUserName?: string
  isStaff?: boolean
  authors?: string[]
  site: SiteSettingsView
  home: HomeSettingsView
  initialTitleIndex?: number
  categories: { id: number | string; name: string; slug: string }[]
  seriesList?: { id: number | string; name: string; slug: string; description?: string | null }[]
  tags?: { id: number | string; name: string; slug: string }[]
  activeCategorySlug?: string
  activeSeriesSlug?: string
  activeTagSlug?: string
  searchQuery?: string
  initialPrivateOnly?: boolean
  pinnedPosts: PostCardData[]
  posts: PostCardData[]
  postsPerPage?: number
  totalDocs: number
  page: number
  totalPages: number
}

function firstParagraphText(content: Article['content']): string {
  const children = content?.root?.children?.[0]?.children as { text?: string }[] | undefined
  return children?.[0]?.text ?? ''
}

function getExcerpt(post: PostCardData): string {
  return post.excerpt || firstParagraphText(post.content)
}

function getAuthorName(post: PostCardData): string | null {
  if (post.author && typeof post.author === 'object' && 'name' in post.author) {
    const name = post.author.name?.trim()
    if (name) return name
  }
  return null
}

function getMonthDay(iso?: string | null): { month: string; day: string } {
  if (!iso) {
    return { month: '笔记', day: '—' }
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { month: '笔记', day: '—' }
  }
  const month = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'Asia/Shanghai',
  }).format(date)
  const day = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(date)
  return { month, day }
}

function getFirstTag(post: PostCardData): { name: string; slug: string } | null {
  const tags = (post as { tags?: unknown }).tags
  if (!Array.isArray(tags)) return null
  for (const t of tags) {
    if (t && typeof t === 'object' && 'name' in t && typeof t.name === 'string' && t.name.trim()) {
      return {
        name: t.name.trim(),
        slug: 'slug' in t && typeof t.slug === 'string' ? t.slug : t.name.trim(),
      }
    }
  }
  return null
}

function StudioCard({
  post,
  index,
  featured = false,
}: {
  post: PostCardData
  index: number
  featured?: boolean
}) {
  const cover = typeof post.coverImage === 'object' ? post.coverImage : null
  const category = typeof post.category === 'object' ? post.category : null
  const firstTag = getFirstTag(post)
  const tone = getTaxonomyTone(
    category?.slug || category?.name || firstTag?.slug || firstTag?.name,
  )
  const excerpt = getExcerpt(post)
  const orderLabel = String(index + 1).padStart(2, '0')

  return (
    <Link
      href={`/posts/${encodeURIComponent(post.slug)}`}
      className={featured ? 'studio-card studio-card--featured' : 'studio-card'}
      data-tone={tone}
    >
      <div className="studio-card-stage">
        {cover?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover.url}
            alt={cover.alt || post.title}
            className="studio-card-cover"
            loading="lazy"
          />
        ) : (
          <div className="studio-mockup-sheet" aria-hidden="true">
            <div className="studio-mockup-bar">
              <i />
              <i />
              <i />
            </div>
            <p className="studio-mockup-kicker">{category?.name ?? 'ARTICLE'}</p>
            <p className="studio-mockup-title">{post.title}</p>
            <div className="studio-mockup-lines">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
      </div>

      <div className="studio-card-body">
        <div className="studio-card-meta">
          {(() => {
            const firstTag = getFirstTag(post)
            const label = category?.name ?? (firstTag ? `#${firstTag.name}` : '随笔')
            const tone = getTaxonomyTone(category?.slug || category?.name || firstTag?.slug || firstTag?.name)
            return (
              <span className="studio-card-badge tone-badge" data-tone={tone}>
                {featured ? `精选 ${orderLabel}` : orderLabel} · {label}
              </span>
            )
          })()}
          {post.visibility === 'private' && <span className="studio-card-private">私密</span>}
          {post.publishedAt && (
            <time className="studio-card-date" dateTime={post.publishedAt}>
              {formatBlogDate(post.publishedAt)}
            </time>
          )}
        </div>

        <h3 className="studio-card-title">{post.title}</h3>
        {excerpt && <p className="studio-card-excerpt">{excerpt}</p>}

        <div className="studio-card-footer">
          <span className="studio-card-swatches" aria-hidden="true">
            <i style={{ backgroundColor: '#111111' }} />
            <i style={{ backgroundColor: '#6c6a64' }} />
            <i style={{ backgroundColor: '#e7e4dc' }} />
          </span>
          <span className="studio-card-action">阅读全文 →</span>
        </div>
      </div>
    </Link>
  )
}

function PinnedStripList({ posts }: { posts: PostCardData[] }) {
  return (
    <div className="pinned-panel">
      {posts.map((post) => {
        const category = typeof post.category === 'object' ? post.category : null
        const excerpt = getExcerpt(post)
        return (
          <Link
            key={post.id}
            href={`/posts/${encodeURIComponent(post.slug)}`}
            className="pinned-row"
          >
            <div className="pinned-row-main">
              <div className="pinned-row-meta">
                <span className="pinned-pill">置顶</span>
                {category && (
                  <span
                    className="pinned-cat tone-badge"
                    data-tone={getTaxonomyTone(category.slug || category.name)}
                  >
                    {category.name}
                  </span>
                )}
                {post.publishedAt && (
                  <time className="pinned-date" dateTime={post.publishedAt}>
                    {formatBlogDate(post.publishedAt)}
                  </time>
                )}
                {getAuthorName(post) && (
                  <span className="timeline-author">{getAuthorName(post)}</span>
                )}
              </div>
              <h3 className="pinned-row-title">{post.title}</h3>
              {excerpt && <p className="pinned-row-excerpt">{excerpt}</p>}
            </div>
            <span className="pinned-row-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        )
      })}
    </div>
  )
}

function TimelineList({
  posts,
  markLatest,
  seriesMode,
}: {
  posts: PostCardData[]
  markLatest?: boolean
  seriesMode?: boolean
}) {
  if (!posts.length) {
    return <p className="blog-empty">还没有已发布的文章。</p>
  }

  return (
    <div className="timeline-list">
      {posts.map((post, index) => {
        const category = typeof post.category === 'object' ? post.category : null
        const firstTag = getFirstTag(post)
        const badgeLabel = category?.name ?? (firstTag ? `#${firstTag.name}` : '随笔')
        const tone = getTaxonomyTone(
          category?.slug || category?.name || firstTag?.slug || firstTag?.name,
        )
        const excerpt = getExcerpt(post)
        const { month, day } = getMonthDay(post.publishedAt)
        const isFirst = markLatest && index === 0

        return (
          <Link
            key={post.id}
            href={`/posts/${encodeURIComponent(post.slug)}`}
            className="timeline-item"
            data-tone={tone}
          >
            <div className="timeline-rail" aria-hidden="true">
              {seriesMode ? (
                <>
                  <span className="timeline-month">PART</span>
                  <span className="timeline-day">{String(index + 1).padStart(2, '0')}</span>
                </>
              ) : (
                <>
                  <span className="timeline-month">{month}</span>
                  <span className="timeline-day">
                    {day}
                    {isFirst && <i className="timeline-live-dot" title="最新发布" />}
                  </span>
                </>
              )}
              {index < posts.length - 1 && <span className="timeline-line" />}
            </div>

            <div className="timeline-body">
              <div className="timeline-kicker">
                <span className="timeline-kicker-left">
                  <span className="timeline-cat-badge tone-badge" data-tone={tone}>
                    {badgeLabel}
                  </span>
                  {post.visibility === 'private' && <span> · 私密</span>}
                  {post.publishedAt && (
                    <>
                      <span> · </span>
                      <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>
                    </>
                  )}
                </span>
                {getAuthorName(post) && (
                  <span className="timeline-author">{getAuthorName(post)}</span>
                )}
              </div>

              <h3 className="timeline-title">{post.title}</h3>

              {excerpt && <p className="timeline-excerpt">{excerpt}</p>}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

function buildHomeHref({
  category = '',
  series = '',
  tag = '',
  q = '',
}: {
  category?: string
  series?: string
  tag?: string
  q?: string
}): string {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (series) params.set('series', series)
  if (tag) params.set('tag', tag)
  if (q) params.set('q', q)
  const qs = params.toString()
  return qs ? `/?${qs}` : '/'
}

export function MinimalHomeView({
  variant,
  postView = 'flat',
  currentUserName,
  isStaff = false,
  authors = [],
  site,
  home,
  initialTitleIndex = 0,
  categories,
  seriesList = [],
  tags = [],
  activeCategorySlug: initialCategorySlug = '',
  activeSeriesSlug: initialSeriesSlug = '',
  activeTagSlug: initialTagSlug = '',
  searchQuery: initialSearchQuery = '',
  initialPrivateOnly = false,
  pinnedPosts,
  posts: allPosts,
  postsPerPage = 9,
  page: initialPage,
}: MinimalHomeViewProps) {
  const HOME_FILTER_STORAGE_KEY = 'qidian-home-filter-v1'

  const [activeCategorySlug, setActiveCategorySlug] = useState(initialCategorySlug)
  const [activeSeriesSlug, setActiveSeriesSlug] = useState(initialSeriesSlug)
  const [activeTagSlug, setActiveTagSlug] = useState(initialTagSlug)
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery)
  const [privateOnly, setPrivateOnly] = useState(initialPrivateOnly)
  const [page, setPage] = useState(Math.max(1, initialPage || 1))

  useEffect(() => {
    const hasInitialParam = Boolean(
      initialCategorySlug ||
        initialSeriesSlug ||
        initialTagSlug ||
        initialSearchQuery ||
        initialPrivateOnly ||
        (initialPage && initialPage > 1),
    )
    if (hasInitialParam) {
      setActiveCategorySlug(initialCategorySlug)
      setActiveSeriesSlug(initialSeriesSlug)
      setActiveTagSlug(initialTagSlug)
      setSearchQuery(initialSearchQuery)
      setPrivateOnly(initialPrivateOnly)
      setPage(Math.max(1, initialPage || 1))
      return
    }
    try {
      const saved = window.sessionStorage.getItem(HOME_FILTER_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as {
          category?: string
          series?: string
          tag?: string
          q?: string
          privateOnly?: boolean
          page?: number
        }
        setActiveCategorySlug(parsed.category || '')
        setActiveSeriesSlug(parsed.series || '')
        setActiveTagSlug(parsed.tag || '')
        setSearchQuery(parsed.q || '')
        setPrivateOnly(Boolean(parsed.privateOnly))
        setPage(Math.max(1, parsed.page || 1))
      }
    } catch {
      // ignore storage errors
    }
  }, [
    initialCategorySlug,
    initialSeriesSlug,
    initialTagSlug,
    initialSearchQuery,
    initialPrivateOnly,
    initialPage,
  ])

  const persistFilterState = (next: {
    category: string
    series: string
    tag: string
    q: string
    privateOnly?: boolean
    page: number
  }) => {
    try {
      if (
        !next.category &&
        !next.series &&
        !next.tag &&
        !next.q &&
        !next.privateOnly &&
        next.page <= 1
      ) {
        window.sessionStorage.removeItem(HOME_FILTER_STORAGE_KEY)
      } else {
        window.sessionStorage.setItem(HOME_FILTER_STORAGE_KEY, JSON.stringify(next))
      }
    } catch {
      // ignore storage errors
    }
  }

  const handleFilterKeySelect = (key: string) => {
    let nextCategory = ''
    let nextSeries = ''
    if (key.startsWith('cat-')) {
      const idStr = key.slice(4)
      nextCategory = categories.find((c) => String(c.id) === idStr)?.slug ?? ''
    } else if (key.startsWith('ser-')) {
      const idStr = key.slice(4)
      nextSeries = seriesList.find((s) => String(s.id) === idStr)?.slug ?? ''
    }
    setActiveCategorySlug(nextCategory)
    setActiveSeriesSlug(nextSeries)
    if (key === 'all') {
      setPrivateOnly(false)
    }
    setPage(1)
    persistFilterState({
      category: nextCategory,
      series: nextSeries,
      tag: activeTagSlug,
      q: searchQuery,
      privateOnly: key === 'all' ? false : privateOnly,
      page: 1,
    })
  }

  const handleTagSelect = (nextTag: string) => {
    setActiveTagSlug(nextTag)
    setPage(1)
    persistFilterState({
      category: activeCategorySlug,
      series: activeSeriesSlug,
      tag: nextTag,
      q: searchQuery,
      page: 1,
    })
  }

  const handleQueryChange = (nextQ: string) => {
    setSearchQuery(nextQ)
    setPage(1)
    persistFilterState({
      category: activeCategorySlug,
      series: activeSeriesSlug,
      tag: activeTagSlug,
      q: nextQ,
      page: 1,
    })
  }

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage)
    persistFilterState({
      category: activeCategorySlug,
      series: activeSeriesSlug,
      tag: activeTagSlug,
      q: searchQuery,
      page: nextPage,
    })
  }

  const filteredPosts = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase()
    const filtered = allPosts.filter((post) => {
      if (privateOnly && post.visibility !== 'private') {
        return false
      }
      if (activeCategorySlug) {
        const cat = typeof post.category === 'object' ? post.category : null
        if (!cat || cat.slug !== activeCategorySlug) return false
      }
      if (activeSeriesSlug) {
        const ser = typeof post.series === 'object' ? post.series : null
        if (!ser || ser.slug !== activeSeriesSlug) return false
      }
      if (activeTagSlug) {
        const postTags = Array.isArray(post.tags) ? post.tags : []
        const hasTag = postTags.some(
          (t) => typeof t === 'object' && t !== null && 'slug' in t && t.slug === activeTagSlug,
        )
        if (!hasTag) return false
      }
      if (qLower) {
        const hay = `${post.title || ''} ${post.excerpt || ''}`.toLowerCase()
        if (!hay.includes(qLower)) return false
      }
      return true
    })
    if (activeSeriesSlug) {
      return [...filtered].reverse()
    }
    return filtered
  }, [allPosts, activeCategorySlug, activeSeriesSlug, activeTagSlug, searchQuery, privateOnly])

  const pageSize = Math.max(3, Math.min(30, postsPerPage || 9))
  const totalDocs = filteredPosts.length
  const totalPages = Math.max(1, Math.ceil(totalDocs / pageSize))
  const safePage = Math.min(page, totalPages)
  const posts = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredPosts.slice(start, start + pageSize)
  }, [filteredPosts, safePage, pageSize])

  const baseTitlePool = useMemo(() => {
    if (Array.isArray(home.heroTitlePool) && home.heroTitlePool.length > 0) {
      return home.heroTitlePool
    }
    const line1 = (home.heroTitleLine1 || '').trim()
    const line2 = (home.heroTitleLine2 || '').trim()
    const fallback =
      line1 && line2
        ? /[，、。：；！？]$/.test(line1)
          ? `${line1}${line2}`
          : `${line1} ${line2}`
        : line1 || line2 || site.siteName
    return [fallback]
  }, [home.heroTitlePool, home.heroTitleLine1, home.heroTitleLine2, site.siteName])

  const [customTitlePool, setCustomTitlePool] = useState<string[] | null>(null)
  const titlePool = customTitlePool ?? baseTitlePool

  const [titleIndex, setTitleIndex] = useState(() =>
    titlePool.length > 0 ? Math.abs(initialTitleIndex) % titlePool.length : 0,
  )
  const heroTitle = titlePool[titleIndex % titlePool.length] || site.siteName
  const canCycleTitle = titlePool.length > 1
  const cycleHeroTitle = () => {
    if (!canCycleTitle) return
    setTitleIndex((prev) => (prev + 1) % titlePool.length)
  }

  const [eggClickCount, setEggClickCount] = useState(0)
  const [eggOpen, setEggOpen] = useState(false)
  const [eggSentence, setEggSentence] = useState('')
  const [eggSubmitting, setEggSubmitting] = useState(false)
  const [eggMessage, setEggMessage] = useState('')

  const handleSummaryClick = () => {
    if (eggOpen) return
    const nextCount = eggClickCount + 1
    if (nextCount >= 4) {
      setEggClickCount(0)
      setEggOpen(true)
      setEggMessage('')
    } else {
      setEggClickCount(nextCount)
    }
  }

  const handleEggSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = eggSentence.replace(/[\r\n]+/g, ' ').trim()
    if (trimmed.length < 2) {
      setEggMessage('至少写 2 个字吧')
      return
    }
    if (trimmed.length > 36) {
      setEggMessage('最多 36 个字哦')
      return
    }
    setEggSubmitting(true)
    setEggMessage('')
    try {
      const res = await fetch('/api/hero-title-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: trimmed }),
      })
      const data = (await res.json()) as {
        pool?: string[]
        index?: number
        added?: boolean
        error?: string
      }
      if (!res.ok || !Array.isArray(data.pool)) {
        setEggMessage(data.error || '添加失败，请稍后重试')
        return
      }
      setCustomTitlePool(data.pool)
      if (typeof data.index === 'number') {
        setTitleIndex(data.index)
      }
      setEggSentence('')
      setEggMessage(data.added === false ? '词库里已经有这句啦，已为你切过去' : '已加入标题词库 ✨')
    } catch {
      setEggMessage('网络异常，请稍后再试')
    } finally {
      setEggSubmitting(false)
    }
  }
  const rawSummary = (home.heroSummary || '').trim()
  const heroSummary =
    !rawSummary || rawSummary === '技术笔记、阅读片段，以及一些还在调试中的想法。'
      ? '技术文档 · 实用技巧 · 随笔杂谈，以及一些还在调试中的想法。'
      : rawSummary
  const displayAuthors =
    authors.length > 0 ? authors.slice(0, 4) : currentUserName ? [currentUserName] : []
  const quickHeaderTags = tags.slice(0, 3)
  const basePath = buildHomeHref({
    category: activeCategorySlug,
    series: activeSeriesSlug,
    tag: activeTagSlug,
    q: searchQuery,
  })
  const activeCategoryName = categories.find((c) => c.slug === activeCategorySlug)?.name
  const activeSeries = seriesList.find((s) => s.slug === activeSeriesSlug)
  const activeTagName = tags.find((t) => t.slug === activeTagSlug)?.name
  const hasAnyFilter = Boolean(
    activeCategorySlug || activeSeriesSlug || activeTagSlug || searchQuery || privateOnly,
  )

  // 统一置顶规则：仅展示超级管理员在后台明确置顶的文章（最多 1 篇），不再自动截取普通文章
  const effectivePinned = !hasAnyFilter ? pinnedPosts.slice(0, 1) : []
  const pinnedIds = new Set(effectivePinned.map((item) => item.id))
  const listPosts = posts.filter((item) => !pinnedIds.has(item.id))

  const headingParts: string[] = []
  if (privateOnly) headingParts.push('私密文章')
  if (activeSeries) headingParts.push(`连载 · ${activeSeries.name}`)
  if (activeCategoryName) headingParts.push(activeCategoryName)
  if (activeTagName) headingParts.push(`# ${activeTagName}`)
  if (searchQuery) headingParts.push(`搜索「${searchQuery}」`)
  const sectionHeading = headingParts.length ? headingParts.join(' · ') : null

  const filterItems: FilterBarItem[] = [
    {
      kind: 'link',
      key: 'all',
      label: '全部',
      href: buildHomeHref({ tag: activeTagSlug, q: searchQuery }),
      active: !activeCategorySlug && !activeSeriesSlug && !privateOnly,
    },
    ...(home.showCategoriesBar
      ? categories.map((category): FilterBarItem => ({
          kind: 'link',
          key: `cat-${category.id}`,
          label: category.name,
          href: buildHomeHref({
            category: category.slug,
            tag: activeTagSlug,
            q: searchQuery,
          }),
          active: activeCategorySlug === category.slug,
        }))
      : []),
    ...(seriesList.length > 0
      ? [
          { kind: 'separator', key: 'sep' } as FilterBarItem,
          ...seriesList.map((series): FilterBarItem => ({
            kind: 'link',
            key: `ser-${series.id}`,
            label: series.name,
            href: buildHomeHref({
              series: series.slug,
              tag: activeTagSlug,
              q: searchQuery,
            }),
            active: activeSeriesSlug === series.slug,
          })),
        ]
      : []),
  ]

  return (
    <main className={`content-shell minimal-home minimal-home--${variant}`}>
      <header className="minimal-header">
        <div className="minimal-top-bar">
          <MinimalGreeting userName={currentUserName} />
          <MinimalSearchInput
            initialQuery={searchQuery}
            activeCategorySlug={activeCategorySlug}
            activeSeriesSlug={activeSeriesSlug}
            activeTagSlug={activeTagSlug}
            onQueryChange={handleQueryChange}
          />
        </div>

        <div className="minimal-header-top">
          <div>
            <p className="minimal-eyebrow">
              {variant === 'geek-dark' ? 'GEEK · START BLOG' : 'START BLOG · FROM HERE'}
            </p>
            <h1
              className={canCycleTitle ? 'minimal-title minimal-title--interactive' : 'minimal-title'}
              onClick={canCycleTitle ? cycleHeroTitle : undefined}
              title={canCycleTitle ? '点击换一句' : undefined}
            >
              {heroTitle}
            </h1>
            {heroSummary && (
              <p className="minimal-subtitle" onClick={handleSummaryClick}>
                {heroSummary}
              </p>
            )}
            {eggOpen && (
              <form className="minimal-egg-form" onSubmit={handleEggSubmit}>
                <input
                  type="text"
                  className="minimal-egg-input"
                  value={eggSentence}
                  onChange={(e) => setEggSentence(e.target.value)}
                  placeholder="留下一句你想放在标题里的话…"
                  maxLength={36}
                  autoFocus
                  disabled={eggSubmitting}
                />
                <button type="submit" className="minimal-egg-btn" disabled={eggSubmitting}>
                  {eggSubmitting ? '添加中…' : '加入词库'}
                </button>
                <button
                  type="button"
                  className="minimal-egg-cancel"
                  onClick={() => {
                    setEggOpen(false)
                    setEggMessage('')
                    setEggClickCount(0)
                  }}
                >
                  收起
                </button>
                {eggMessage && <p className="minimal-egg-msg">{eggMessage}</p>}
              </form>
            )}
          </div>
          <div className="minimal-stats" aria-label="作者与文章统计">
            <div className="minimal-stats-row">
              {displayAuthors.length > 0 && (
                <div className="minimal-author-stack" aria-label="参与作者">
                  {displayAuthors.map((name, idx) => (
                    <span
                      key={name}
                      className={`minimal-author-avatar tone-${idx % 4}`}
                      title={`作者：${name}`}
                    >
                      {Array.from(name)[0]?.toUpperCase() || '作'}
                    </span>
                  ))}
                </div>
              )}
              <span className="minimal-stat-pill">共 {totalDocs} 篇</span>
            </div>
          </div>
        </div>

        <div className="minimal-toolbar">
          {((home.showCategoriesBar && categories.length > 0) || seriesList.length > 0) && (
            <MinimalFilterBar items={filterItems} onSelectKey={handleFilterKeySelect} />
          )}

          <div className="minimal-toolbar-right">
            <MinimalTagFilter
              tags={tags}
              activeTagSlug={activeTagSlug}
              activeCategorySlug={activeCategorySlug}
              activeSeriesSlug={activeSeriesSlug}
              searchQuery={searchQuery}
              onSelectTag={handleTagSelect}
            />
          </div>
        </div>
      </header>

      {/* 风格 A / 极客：统一左侧栏 · 纯净宽幅单列（置顶条 + 时间线/卡片列表） */}
      {variant !== 'editorial-hybrid' && (
        <>
          {effectivePinned.length > 0 && page === 1 && (
            <section className="minimal-section" aria-labelledby="minimal-pinned-title">
              <div className="minimal-section-head">
                <h2 id="minimal-pinned-title">{home.pinnedSectionTitle || '置顶精选'}</h2>
                <div className="minimal-section-head-right">
                  <span>置顶 · {effectivePinned.length}</span>
                  {isStaff && <UnpinButton articleId={effectivePinned[0].id} />}
                </div>
              </div>
              <PinnedStripList posts={effectivePinned} />
            </section>
          )}

          <section className="minimal-section" aria-labelledby="minimal-latest-title">
            <div className="minimal-section-head">
              <h2 id="minimal-latest-title">
                {sectionHeading || home.postsSectionTitle || '最近更新'}
              </h2>
              <div className="minimal-section-head-right">
                <span>
                  {sectionHeading ? `共 ${totalDocs} 篇` : `第 ${page} 页`}
                </span>
                {privateOnly && (
                  <button
                    type="button"
                    className="minimal-unpin-btn"
                    onClick={() => {
                      setPrivateOnly(false)
                      setPage(1)
                      persistFilterState({
                        category: activeCategorySlug,
                        series: activeSeriesSlug,
                        tag: activeTagSlug,
                        q: searchQuery,
                        privateOnly: false,
                        page: 1,
                      })
                    }}
                  >
                    查看全部文章
                  </button>
                )}
              </div>
            </div>
            {activeSeries?.description && (
              <p className="minimal-series-desc">{activeSeries.description}</p>
            )}
            {postView === 'cards' ? (
              posts.length ? (
                <div className="studio-grid">
                  {posts.map((post, idx) => (
                    <StudioCard key={post.id} post={post} index={idx} />
                  ))}
                </div>
              ) : (
                <p className="blog-empty">还没有已发布的文章。</p>
              )
            ) : (
              <TimelineList
                posts={posts}
                markLatest={page === 1 && !activeSeries}
                seriesMode={Boolean(activeSeries && !activeCategorySlug && !activeTagSlug && !searchQuery)}
              />
            )}
            <Pagination
              basePath={basePath}
              page={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </section>
        </>
      )}

      {/* 风格 B：双合极简 · 精选轻卡片 + 最新时间线 */}
      {variant === 'editorial-hybrid' && (
        <>
          {effectivePinned.length > 0 && page === 1 && (
            <section className="minimal-section" aria-labelledby="hybrid-pinned-title">
              <div className="minimal-section-head">
                <h2 id="hybrid-pinned-title">{home.pinnedSectionTitle || '置顶精选'}</h2>
                <div className="minimal-section-head-right">
                  <span>置顶</span>
                  {isStaff && <UnpinButton articleId={effectivePinned[0].id} />}
                </div>
              </div>
              <div className="studio-featured-stack">
                {effectivePinned.map((post, idx) => (
                  <StudioCard key={post.id} post={post} index={idx} featured />
                ))}
              </div>
            </section>
          )}

          <section className="minimal-section" aria-labelledby="hybrid-latest-title">
            <div className="minimal-section-head">
              <h2 id="hybrid-latest-title">
                {sectionHeading || home.postsSectionTitle || '近期时间线'}
              </h2>
              <span>共 {totalDocs} 篇</span>
            </div>
            {activeSeries?.description && (
              <p className="minimal-series-desc">{activeSeries.description}</p>
            )}
            {(() => {
              const targetPosts = listPosts
              if (postView === 'cards') {
                return targetPosts.length ? (
                  <div className="studio-grid">
                    {targetPosts.map((post, idx) => (
                      <StudioCard key={post.id} post={post} index={idx} />
                    ))}
                  </div>
                ) : (
                  <p className="blog-empty">还没有已发布的文章。</p>
                )
              }
              return (
                <TimelineList
                  posts={targetPosts}
                  markLatest={page === 1 && !activeSeries}
                  seriesMode={Boolean(activeSeries && !activeCategorySlug && !activeTagSlug && !searchQuery)}
                />
              )
            })()}
            <Pagination
              basePath={basePath}
              page={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </section>
        </>
      )}
    </main>
  )
}
