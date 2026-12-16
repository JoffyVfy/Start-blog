import Link from 'next/link'

import { formatBlogDate } from '@/lib/blog-dates'
import type { Article } from '@/payload-types'
import './PostCard.css'

export type PostCardData = Pick<
  Article,
  | 'id'
  | 'slug'
  | 'title'
  | 'excerpt'
  | 'content'
  | 'coverImage'
  | 'category'
  | 'publishedAt'
  | 'visibility'
> & {
  author?: Article['author']
  tags?: Article['tags']
  series?: Article['series']
}

function firstParagraphText(content: Article['content']): string {
  const children = content?.root?.children?.[0]?.children as { text?: string }[] | undefined
  return children?.[0]?.text ?? ''
}

export function PostCard({
  post,
  heading: Heading = 'h2',
}: {
  post: PostCardData
  heading?: 'h2' | 'h3'
}) {
  const cover = typeof post.coverImage === 'object' ? post.coverImage : null
  const category = typeof post.category === 'object' ? post.category : null
  const excerpt = post.excerpt || firstParagraphText(post.content)

  return (
    <Link href={`/posts/${encodeURIComponent(post.slug)}`} className="blog-card">
      {cover?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="blog-card-cover"
          src={cover.url}
          alt={cover.alt || post.title}
          loading="lazy"
        />
      ) : (
        <div className="blog-card-placeholder" aria-hidden="true">
          {'{ … }'}
        </div>
      )}
      <div className="blog-card-body">
        <div className="blog-card-meta">
          <span className="blog-card-tags">
            <span className="blog-card-cat">{category?.name ?? '未分类'}</span>
            {post.visibility === 'private' && <span className="blog-card-private">私密</span>}
          </span>
          {post.publishedAt && (
            <time className="blog-card-date" dateTime={post.publishedAt}>
              {formatBlogDate(post.publishedAt)}
            </time>
          )}
        </div>
        <Heading className="blog-card-title">{post.title}</Heading>
        {excerpt && <p className="blog-card-excerpt">{excerpt}</p>}
        <span className="blog-card-cta" aria-hidden="true">
          阅读文章 ↗
        </span>
      </div>
    </Link>
  )
}
