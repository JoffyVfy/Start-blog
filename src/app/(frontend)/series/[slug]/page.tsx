import Link from 'next/link'
import { notFound } from 'next/navigation.js'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { formatBlogDate } from '@/lib/blog-dates'
import { findSeriesPosts } from '@/lib/blog-posts'
import { decodeBlogSlug } from '@/lib/blog-slugs'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import type { Article } from '@/payload-types'
import '../series.css'

export const dynamic = 'force-dynamic'

function firstParagraphText(content: Article['content']): string {
  const children = content?.root?.children?.[0]?.children as { text?: string }[] | undefined
  return children?.[0]?.text ?? ''
}

export default async function SeriesDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: segment } = await params
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })

  const [
    {
      docs: [series],
    },
    privateMode,
  ] = await Promise.all([
    payload.find({
      collection: 'series',
      overrideAccess: false,
      where: { slug: { equals: slug } },
      limit: 1,
    }),
    readPrivateModeState(payload),
  ])

  if (!series) {
    notFound()
  }

  const posts = await findSeriesPosts(payload, series.id, privateMode.scope)

  return (
    <>
      <BlogNav />
      <main className="content-shell collection-page">
        <Link href="/series" className="geek-back">
          ← 全部连载
        </Link>
        <CollectionHeader
          label="./series"
          title={`连载 · ${series.name}`}
          description={series.description}
        >
          <span className="geek-count">共 {posts.length} 篇文章</span>
        </CollectionHeader>

        {posts.length ? (
          <ol className="series-chapters">
            {posts.map((post, idx) => {
              const chapterNum = String(idx + 1).padStart(2, '0')
              const excerpt = post.excerpt || firstParagraphText(post.content)

              return (
                <li key={post.id}>
                  <Link href={`/posts/${encodeURIComponent(post.slug)}`} className="series-chapter">
                    <span className="series-chapter-num">{chapterNum}</span>
                    <div className="series-chapter-main">
                      <h2 className="series-chapter-title">{post.title}</h2>
                      {excerpt && <p className="series-chapter-excerpt">{excerpt}</p>}
                      {post.publishedAt && (
                        <time className="series-chapter-date" dateTime={post.publishedAt}>
                          {formatBlogDate(post.publishedAt)}
                        </time>
                      )}
                    </div>
                    <span className="series-chapter-arrow" aria-hidden="true">
                      阅读 ↗
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="blog-empty">这个系列下还没有已发布的文章。</p>
        )}
      </main>
    </>
  )
}
