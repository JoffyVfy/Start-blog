import { cookies as getCookies, headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'

import { isStaffUser } from '@/access/roles'
import { BlogNav } from '@/components/BlogNav'
import { GeekStage, TerminalPanel } from '@/components/GeekStage'
import { MinimalHomeView } from '@/components/MinimalHomeView'
import { PostCard } from '@/components/PostCard'
import { PostList } from '@/components/PostList'
import {
  escapeLikePattern,
  findAllPublishedPostsForHome,
  findPublishedPosts,
  findSeriesPosts,
  readSearchQuery,
} from '@/lib/blog-posts'
import { getHomeSettings } from '@/lib/home-settings'
import { getSiteSettings, readPrivateModeState } from '@/lib/site-settings'
import {
  getThemeSettings,
  isMinimalTheme,
  POST_VIEW_COOKIE_NAME,
  resolveThemeWithOverride,
  THEME_COOKIE_NAME,
} from '@/lib/theme-settings'
import config from '@/payload.config'
import './home.css'

export const dynamic = 'force-dynamic'

function renderActionButton(
  button: { label: string; href: string; external: boolean },
  className: string,
  arrow: string,
) {
  if (button.external) {
    return (
      <a href={button.href} target="_blank" rel="noopener noreferrer" className={className}>
        {button.label} <span aria-hidden="true">{arrow}</span>
      </a>
    )
  }
  return (
    <Link href={button.href} className={className}>
      {button.label} <span aria-hidden="true">{arrow}</span>
    </Link>
  )
}

export default async function BlogHomePage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[]
    category?: string | string[]
    series?: string | string[]
    tag?: string | string[]
    q?: string | string[]
    visibility?: string | string[]
  }>
}) {
  const {
    page: pageParam,
    category: categoryParam,
    series: seriesParam,
    tag: tagParam,
    q: qParam,
    visibility: visibilityParam,
  } = await searchParams
  const activeCategorySlug = typeof categoryParam === 'string' ? categoryParam.trim() : ''
  const activeSeriesSlug = typeof seriesParam === 'string' ? seriesParam.trim() : ''
  const activeTagSlug = typeof tagParam === 'string' ? tagParam.trim() : ''
  const searchQuery = readSearchQuery(qParam)
  const initialPrivateOnly = typeof visibilityParam === 'string' && visibilityParam.trim() === 'private'
  const payload = await getPayload({ config })
  const [privateMode, cookieStore, requestHeaders] = await Promise.all([
    readPrivateModeState(payload),
    getCookies(),
    getHeaders(),
  ])
  const { user: currentUser } = await payload.auth({ headers: requestHeaders })

  const [site, home, baseTheme, { docs: categories }, { docs: seriesList }, { docs: tags }, directPinnedRes] =
    await Promise.all([
      getSiteSettings(payload),
      getHomeSettings(payload, privateMode.scope),
      getThemeSettings(payload),
      payload.find({
        collection: 'categories',
        overrideAccess: false,
        pagination: false,
        sort: 'name',
      }),
      payload.find({
        collection: 'series',
        overrideAccess: false,
        pagination: false,
        sort: 'name',
      }),
      payload.find({
        collection: 'tags',
        overrideAccess: false,
        pagination: false,
        sort: 'name',
      }),
      findPublishedPosts(
        payload,
        '1',
        { isPinned: { equals: true } },
        5,
        privateMode.scope,
      ).catch(() => ({ docs: [] })),
    ])

  const pinnedMap = new Map<number | string, (typeof home.pinnedPosts)[number]>()
  for (const doc of directPinnedRes.docs) {
    pinnedMap.set(doc.id, doc)
  }
  for (const doc of home.pinnedPosts) {
    if (!pinnedMap.has(doc.id)) {
      pinnedMap.set(doc.id, doc)
    }
  }
  const mergedPinnedPosts = Array.from(pinnedMap.values())

  const effectiveTheme = resolveThemeWithOverride(baseTheme, {
    theme: cookieStore.get(THEME_COOKIE_NAME)?.value,
    postView: cookieStore.get(POST_VIEW_COOKIE_NAME)?.value,
  })

  const matchedCategory = activeCategorySlug
    ? categories.find((cat) => cat.slug === activeCategorySlug)
    : undefined
  const matchedSeries = activeSeriesSlug
    ? seriesList.find((item) => item.slug === activeSeriesSlug)
    : undefined
  const matchedTag = activeTagSlug
    ? tags.find((item) => item.slug === activeTagSlug)
    : undefined

  const hasAnyFilter = Boolean(matchedCategory || matchedSeries || matchedTag || searchQuery)
  const excludeIds =
    !hasAnyFilter && home.excludePinnedFromList ? mergedPinnedPosts.map((item) => item.id) : []
  const filterClauses: Where[] = []
  if (excludeIds.length > 0) {
    filterClauses.push({ id: { not_in: excludeIds } })
  }
  if (matchedCategory) {
    filterClauses.push({ category: { equals: matchedCategory.id } })
  }
  if (matchedSeries) {
    filterClauses.push({ series: { equals: matchedSeries.id } })
  }
  if (matchedTag) {
    filterClauses.push({ tags: { equals: matchedTag.id } })
  }
  if (searchQuery) {
    const safeQuery = escapeLikePattern(searchQuery)
    const lowerQuery = searchQuery.toLowerCase()
    const matchedCatIds = categories
      .filter((c) => c.name.toLowerCase().includes(lowerQuery))
      .map((c) => c.id)
    const matchedTagIds = tags
      .filter((t) => t.name.toLowerCase().includes(lowerQuery))
      .map((t) => t.id)

    const orClauses: Where[] = [
      { title: { contains: safeQuery } },
      { excerpt: { contains: safeQuery } },
    ]
    if (matchedCatIds.length > 0) {
      orClauses.push({ category: { in: matchedCatIds } })
    }
    if (matchedTagIds.length > 0) {
      orClauses.push({ tags: { in: matchedTagIds } })
    }
    filterClauses.push({ or: orClauses })
  }
  const listFilter: Where | undefined =
    filterClauses.length === 1
      ? filterClauses[0]
      : filterClauses.length > 1
        ? { and: filterClauses }
        : undefined

  const pureSeriesMode = Boolean(
    matchedSeries && !matchedCategory && !matchedTag && !searchQuery,
  )

  const posts = pureSeriesMode && matchedSeries
    ? await findSeriesPosts(payload, matchedSeries.id, privateMode.scope).then((docs) => ({
        docs,
        totalDocs: docs.length,
        page: 1,
        totalPages: 1,
      }))
    : await findPublishedPosts(
        payload,
        pageParam,
        listFilter,
        site.postsPerPage,
        privateMode.scope,
      )

  if (isMinimalTheme(effectiveTheme.activeTheme)) {
    const allHomePostsRes = await findAllPublishedPostsForHome(payload, privateMode.scope)
    const allHomePosts = allHomePostsRes.docs
    const authorNames = Array.from(
      new Set(
        [...mergedPinnedPosts, ...allHomePosts]
          .map((p) => {
            const a = (p as { author?: unknown }).author
            if (a && typeof a === 'object' && 'name' in a && typeof a.name === 'string') {
              return a.name.trim()
            }
            return ''
          })
          .filter(Boolean),
      ),
    )
    const rawPageNum = typeof pageParam === 'string' && /^\d+$/.test(pageParam) ? Number(pageParam) : 1
    const titlePoolSize = Math.max(1, home.heroTitlePool.length)
    const initialTitleIndex = Math.floor(Math.random() * titlePoolSize)

    return (
      <>
        <BlogNav current="/" />
        <MinimalHomeView
          variant={effectiveTheme.activeTheme}
          postView={effectiveTheme.postView}
          currentUserName={currentUser?.name?.trim() || undefined}
          isStaff={isStaffUser(currentUser)}
          authors={authorNames}
          site={site}
          home={home}
          initialTitleIndex={initialTitleIndex}
          categories={categories}
          seriesList={seriesList}
          tags={tags}
          activeCategorySlug={matchedCategory?.slug ?? ''}
          activeSeriesSlug={matchedSeries?.slug ?? ''}
          activeTagSlug={matchedTag?.slug ?? ''}
          searchQuery={searchQuery}
          initialPrivateOnly={initialPrivateOnly}
          pinnedPosts={mergedPinnedPosts}
          posts={allHomePosts}
          postsPerPage={site.postsPerPage}
          totalDocs={allHomePosts.length}
          page={rawPageNum}
          totalPages={Math.max(1, Math.ceil(allHomePosts.length / (site.postsPerPage || 9)))}
        />
      </>
    )
  }

  const showStage = home.heroEnabled || home.terminalEnabled
  const singleStageColumn = !(home.heroEnabled && home.terminalEnabled)

  const pinnedSection =
    mergedPinnedPosts.length > 0 && posts.page === 1 ? (
      <section className="home-pinned" aria-labelledby="pinned-title">
        <div className="home-posts-heading">
          <div>
            <p className="geek-kicker" aria-hidden="true">
              ./pinned
            </p>
            <h2 id="pinned-title">{home.pinnedSectionTitle}</h2>
          </div>
          <span className="geek-count">精选 {mergedPinnedPosts.length} 篇</span>
        </div>
        <div className="blog-grid">
          {mergedPinnedPosts.map((post) => (
            <PostCard key={post.id} post={post} heading="h3" />
          ))}
        </div>
      </section>
    ) : null

  const latestSection = (
    <section id="posts" className="home-posts" aria-labelledby="posts-title">
      <div className="home-posts-heading">
        <div>
          <p className="geek-kicker" aria-hidden="true">
            ./posts
          </p>
          <h2 id="posts-title">{home.postsSectionTitle}</h2>
        </div>
        <span className="geek-count">共 {posts.totalDocs} 篇</span>
      </div>
      {home.showCategoriesBar && categories.length > 0 && (
        <nav className="home-categories" aria-label="文章分类">
          <span>分类</span>
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/categories/${encodeURIComponent(category.slug)}`}
              className="geek-chip"
            >
              {category.name}
            </Link>
          ))}
        </nav>
      )}
      <PostList
        posts={posts.docs}
        page={posts.page}
        totalPages={posts.totalPages}
        basePath="/"
        emptyMessage="还没有已发布的文章。"
        heading="h3"
        viewMode={effectiveTheme.postView}
      />
    </section>
  )

  return (
    <>
      <BlogNav current="/" />
      <main className="content-shell home-page">
        {showStage && (
          <GeekStage singleColumn={singleStageColumn}>
            {home.heroEnabled && (
              <div>
                {home.heroKicker && (
                  <p className="geek-kicker" aria-hidden="true">
                    {home.heroKicker}
                  </p>
                )}
                <h1 className="home-title">
                  {home.heroTitleLine1}
                  {home.heroTitleLine2 ? (
                    <>
                      <br />
                      {home.heroTitleLine2}
                    </>
                  ) : null}
                  {home.heroTitlePunctuation ? <span>{home.heroTitlePunctuation}</span> : null}
                </h1>
                {home.heroSummary && <p className="home-summary">{home.heroSummary}</p>}
                {(home.primaryButton || home.secondaryButton) && (
                  <div className="geek-actions">
                    {home.primaryButton &&
                      renderActionButton(
                        home.primaryButton,
                        'geek-button geek-button-primary',
                        '↓',
                      )}
                    {home.secondaryButton &&
                      renderActionButton(home.secondaryButton, 'geek-button', '↗')}
                  </div>
                )}
              </div>
            )}
            {home.terminalEnabled && (
              <TerminalPanel title={home.terminalTitle} decorative={false}>
                <p className="terminal-command" aria-hidden="true">
                  <span>$</span> {home.terminalCommand}
                </p>
                {home.terminalEntries.map((entry) => {
                  if (!entry.href) {
                    return (
                      <p key={entry.id} className="terminal-entry" aria-hidden="true">
                        <span>{entry.code}</span> {entry.label}
                      </p>
                    )
                  }
                  if (entry.external || entry.href.startsWith('/demos/')) {
                    return (
                      <a
                        key={entry.id}
                        href={entry.href}
                        className="terminal-entry terminal-link"
                        {...(entry.external
                          ? { target: '_blank', rel: 'noopener noreferrer' }
                          : {})}
                      >
                        <span>{entry.code}</span> {entry.label} <span aria-hidden="true">↗</span>
                      </a>
                    )
                  }
                  return (
                    <Link key={entry.id} href={entry.href} className="terminal-entry terminal-link">
                      <span>{entry.code}</span> {entry.label} <span aria-hidden="true">↗</span>
                    </Link>
                  )
                })}
                <p className="terminal-command terminal-last" aria-hidden="true">
                  <span>$</span> <i className="terminal-caret" />
                </p>
              </TerminalPanel>
            )}
          </GeekStage>
        )}

        {home.sectionOrder === 'latest-first' ? (
          <>
            {latestSection}
            {pinnedSection}
          </>
        ) : (
          <>
            {pinnedSection}
            {latestSection}
          </>
        )}
      </main>
    </>
  )
}
