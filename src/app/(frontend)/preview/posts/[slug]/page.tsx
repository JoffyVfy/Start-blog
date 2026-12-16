import { RichText } from '@payloadcms/richtext-lexical/react'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { notFound } from 'next/navigation.js'
import { getPayload, type Where } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { formatBlogDate } from '@/lib/blog-dates'
import { findAuthorDisplayName } from '@/lib/blog-posts'
import { decodeBlogSlug } from '@/lib/blog-slugs'
import config from '@/payload.config'
import type { Tag } from '@/payload-types'
import '../../../posts/[slug]/post.css'

export const dynamic = 'force-dynamic'

export default async function PreviewPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: segment } = await params
  const decoded = decodeBlogSlug(segment)

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  // 仅已登录的管理员或作者可以预览未发布内容，匿名和普通访客一律返回 404
  const isStaff = user && (user.role === 'super-admin' || user.role === 'author')
  if (!isStaff) {
    notFound()
  }

  const where: Where = /^[1-9]\d*$/.test(decoded)
    ? { or: [{ slug: { equals: decoded } }, { id: { equals: Number(decoded) } }] }
    : { slug: { equals: decoded } }

  const { docs } = await payload.find({
    collection: 'articles',
    overrideAccess: false,
    user,
    draft: true,
    where,
    depth: 2,
    limit: 1,
    populate: { users: { name: true } },
  })

  const post = docs[0]
  if (!post) {
    notFound()
  }

  const authorName = await findAuthorDisplayName(payload, post.author)
  const category = typeof post.category === 'object' ? post.category : null
  const series = typeof post.series === 'object' ? post.series : null
  const tags = post.tags?.filter((tag): tag is Tag => typeof tag === 'object' && tag !== null) ?? []

  const statusText =
    post._status === 'published' ? '预览模式 · 已发布（显示最新草稿）' : '预览模式 · 未公开发布草稿'

  return (
    <>
      <BlogNav />
      <main className="content-shell post-page">
        <div className="post-wrap">
          <div className="preview-banner" role="status">
            <span className="preview-badge">{statusText}</span>
            <div className="preview-actions">
              <Link href={`/admin/collections/articles/${post.id}`}>去后台编辑 ↗</Link>
              <Link href="/">返回首页</Link>
            </div>
          </div>

          <article className="post-container">
            <h1 className="post-title">{post.title || '（未命名草稿）'}</h1>

            <div className="post-meta">
              <span>作者：{authorName}</span>
              {post.publishedAt && (
                <span>
                  发布于：
                  <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>
                </span>
              )}
              {category && (
                <span>
                  分类：
                  <Link href={`/categories/${encodeURIComponent(category.slug)}`}>
                    {category.name}
                  </Link>
                </span>
              )}
              {series && (
                <span>
                  连载：
                  <Link href={`/series/${encodeURIComponent(series.slug)}`}>{series.name}</Link>
                </span>
              )}
            </div>
            {tags.length > 0 && (
              <nav className="post-tags" aria-label="本文标签">
                {tags.map((tag) => (
                  <Link key={tag.id} href={`/tags/${encodeURIComponent(tag.slug)}`}>
                    <span aria-hidden="true"># </span>
                    {tag.name}
                  </Link>
                ))}
              </nav>
            )}

            {typeof post.coverImage === 'object' && post.coverImage?.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="post-cover"
                src={post.coverImage.url}
                alt={post.coverImage.alt || post.title || '封面图'}
              />
            )}

            {post.content && (
              <div className="post-content">
                <RichText data={post.content} />
              </div>
            )}
          </article>
        </div>
      </main>
    </>
  )
}
