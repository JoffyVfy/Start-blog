import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { notFound } from 'next/navigation.js'
import { getPayload } from 'payload'

import { extractRelationId, getUserId, getUserRole, shouldAutoApproveUser } from '@/access/roles'
import { BlogNav } from '@/components/BlogNav'
import { RichTextContent } from '@/components/RichTextContent'
import { formatBlogDate } from '@/lib/blog-dates'
import { findAuthorDisplayName, findSeriesNavigation } from '@/lib/blog-posts'
import { decodeBlogSlug } from '@/lib/blog-slugs'
import { checkArticleCommentPermission, findArticleComments } from '@/lib/comments'
import { getAutoApproveNormalVisitors } from '@/lib/comment-settings'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import type { Tag } from '@/payload-types'
import { ArticleComments } from './ArticleComments'
import { PostReaderEnhancer } from './PostReaderEnhancer'
import './post.css'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: segment } = await params
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })

  const { docs } = await payload.find({
    collection: 'articles',
    overrideAccess: true,
    where: {
      and: [
        { slug: { equals: slug } },
        { _status: { equals: 'published' } },
        { deletedAt: { exists: false } },
        { visibility: { equals: 'public' } },
      ],
    },
    depth: 1,
    limit: 1,
    select: {
      title: true,
      excerpt: true,
      seoTitle: true,
      seoDescription: true,
      socialImage: true,
      coverImage: true,
    },
  })

  const post = docs[0]
  if (!post) {
    return { title: '文章不存在', robots: { index: false, follow: false } }
  }

  const title = post.seoTitle?.trim() || post.title
  const description = post.seoDescription?.trim() || post.excerpt?.trim() || undefined
  const image =
    (typeof post.socialImage === 'object' ? post.socialImage?.url : null) ??
    (typeof post.coverImage === 'object' ? post.coverImage?.url : null)

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      ...(image ? { images: [image] } : {}),
    },
  }
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug: segment }, requestHeaders] = await Promise.all([params, getHeaders()])
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })

  const [{ docs }, { user }, privateMode] = await Promise.all([
    payload.find({
      collection: 'articles',
      // 这里先按服务端规则取文，再由本页显式判定可见性（公开 / 私密）
      overrideAccess: true,
      where: {
        and: [
          { slug: { equals: slug } },
          { _status: { equals: 'published' } },
          { deletedAt: { exists: false } },
        ],
      },
      depth: 2,
      limit: 1,
      populate: { users: { name: true } },
    }),
    payload.auth({ headers: requestHeaders }),
    readPrivateModeState(payload),
  ])

  const post = docs[0]
  if (!post) {
    notFound()
  }

  const articleAuthorId = extractRelationId(post.author)
  const viewerRole = getUserRole(user)
  const viewerId = getUserId(user)
  const isSuperAdminViewer = viewerRole === 'super-admin'
  const isAuthorViewer = viewerId != null && articleAuthorId === viewerId

  // 可见性判定：私密文章仅对作者本人公开，且需在个人控制面板开启「显示私密文章」
  const isPrivate = (post.visibility || 'public') === 'private'
  if (isPrivate && !(isAuthorViewer && privateMode.unlocked)) {
    notFound()
  }

  const category = typeof post.category === 'object' ? post.category : null
  const series = typeof post.series === 'object' ? post.series : null
  const tags = post.tags?.filter((tag): tag is Tag => typeof tag === 'object' && tag !== null) ?? []
  const canModerate = isSuperAdminViewer || isAuthorViewer

  const [authorName, seriesNav, commentPermission, commentData, autoApproveNormalVisitors] =
    await Promise.all([
      findAuthorDisplayName(payload, post.author),
      series
        ? findSeriesNavigation(payload, series.id, post.id, privateMode.scope)
        : Promise.resolve(null),
      checkArticleCommentPermission(payload, post.id, user),
      findArticleComments(payload, post.id, articleAuthorId, user),
      getAutoApproveNormalVisitors(payload),
    ])

  return (
    <>
      <BlogNav />
      <main className="content-shell post-page">
        <div className="post-layout">
          <div className="post-wrap">
            <div className="post-top-actions">
              <Link href="/" className="post-back-pill">
                <span aria-hidden="true">←</span>
                <span>返回首页</span>
              </Link>
              {canModerate && (
                <Link href={`/write?edit=${post.id}`} className="post-edit-pill">
                  <span aria-hidden="true">✎</span>
                  <span>编辑文章</span>
                </Link>
              )}
            </div>
            <article className="post-container">
              <header className="post-head">
                <div className="post-meta">
                  {isPrivate && <span className="post-badge post-badge--private">私密文章</span>}
                  {category && (
                    <Link
                      href={`/categories/${encodeURIComponent(category.slug)}`}
                      className="post-badge post-badge--category"
                    >
                      {category.name}
                    </Link>
                  )}
                  {series && (
                    <Link
                      href={`/series/${encodeURIComponent(series.slug)}`}
                      className="post-badge post-badge--series"
                    >
                      {series.name}
                      {seriesNav && ` · ${seriesNav.position}/${seriesNav.total}`}
                    </Link>
                  )}
                </div>

                <h1 className="post-title">{post.title}</h1>

                <div className="post-byline">
                  <span>{authorName}</span>
                  {post.publishedAt && (
                    <>
                      <span className="post-byline-dot" aria-hidden="true">
                        ·
                      </span>
                      <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>
                    </>
                  )}
                </div>

                {tags.length > 0 && (
                  <nav className="post-tags" aria-label="本文标签">
                    {tags.map((tag, idx) => (
                      <Link
                        key={tag.id}
                        href={`/tags/${encodeURIComponent(tag.slug)}`}
                        className={`post-tag-chip post-tag-tone-${idx % 4}`}
                      >
                        <span aria-hidden="true">#</span>
                        {tag.name}
                      </Link>
                    ))}
                  </nav>
                )}
              </header>

              {typeof post.coverImage === 'object' && post.coverImage?.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="post-cover"
                  src={post.coverImage.url}
                  alt={post.coverImage.alt || post.title}
                />
              )}

              <div className="post-content">
                <RichTextContent data={post.content} />
              </div>
            </article>

            {series && seriesNav && (seriesNav.prev || seriesNav.next) && (
              <nav className="series-pager" aria-label="连载上下篇导航">
                {seriesNav.prev ? (
                  <Link
                    href={`/posts/${encodeURIComponent(seriesNav.prev.slug)}`}
                    className="series-pager-item"
                  >
                    <span className="series-pager-label">← 上一篇</span>
                    <span className="series-pager-title">{seriesNav.prev.title}</span>
                  </Link>
                ) : (
                  <div className="series-pager-empty" />
                )}
                {seriesNav.next && (
                  <Link
                    href={`/posts/${encodeURIComponent(seriesNav.next.slug)}`}
                    className="series-pager-item series-pager-next"
                  >
                    <span className="series-pager-label">下一篇 →</span>
                    <span className="series-pager-title">{seriesNav.next.title}</span>
                  </Link>
                )}
              </nav>
            )}

            <ArticleComments
              articleId={post.id}
              articleSlug={post.slug}
              initialLikeCount={
                typeof (post as { likeCount?: unknown }).likeCount === 'number'
                  ? (post as { likeCount: number }).likeCount
                  : 0
              }
              approvedCount={commentData.approvedCount}
              comments={commentData.topComments}
              permission={commentPermission}
              isLoggedIn={Boolean(user)}
              currentUserId={typeof viewerId === 'number' ? viewerId : null}
              autoApproved={shouldAutoApproveUser(user, autoApproveNormalVisitors)}
              canModerate={canModerate}
            />
          </div>

          <PostReaderEnhancer />
        </div>
      </main>
    </>
  )
}
