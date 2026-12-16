import Link from 'next/link'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { PostList } from '@/components/PostList'
import { readSearchQuery, searchPublishedPosts } from '@/lib/blog-posts'
import { getSiteSettings, readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import './search.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '搜索文章',
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>
}) {
  const { q, page: pageParam } = await searchParams
  const query = readSearchQuery(q)

  let posts: Awaited<ReturnType<typeof searchPublishedPosts>> | null = null
  if (query) {
    const payload = await getPayload({ config })
    const [site, privateMode] = await Promise.all([
      getSiteSettings(payload),
      readPrivateModeState(payload),
    ])
    posts = await searchPublishedPosts(
      payload,
      query,
      pageParam,
      site.postsPerPage,
      privateMode.scope,
    )
  }

  return (
    <>
      <BlogNav current="/search" />
      <main className="content-shell collection-page">
        <CollectionHeader
          label="./search"
          title="搜索文章"
          description="按标题或摘要检索已发布的文章，草稿不会出现在结果中。"
        >
          {posts && (
            <span className="geek-count">
              找到 {posts.totalDocs} 篇匹配「{query}」
            </span>
          )}
        </CollectionHeader>

        <form
          method="GET"
          action="/search"
          className="search-form"
          role="search"
          aria-label="搜索文章"
        >
          <label htmlFor="search-input" className="search-label">
            关键词
          </label>
          <div className="search-row">
            <input
              key={query}
              id="search-input"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="输入标题或摘要关键词…"
              className="search-input"
            />
            <button type="submit" className="geek-button geek-button-primary search-submit">
              搜索 <span aria-hidden="true">↵</span>
            </button>
            {query && (
              <Link href="/search" className="geek-button">
                清空
              </Link>
            )}
          </div>
        </form>

        {posts ? (
          <PostList
            posts={posts.docs}
            page={posts.page}
            totalPages={posts.totalPages}
            basePath={`/search?q=${encodeURIComponent(query)}`}
            emptyMessage={`没有找到包含「${query}」的已发布文章，换个关键词试试。`}
          />
        ) : (
          <p className="blog-empty">输入标题或摘要中的关键词，按回车或点击“搜索”开始检索。</p>
        )}
      </main>
    </>
  )
}
