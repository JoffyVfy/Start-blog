import Link from 'next/link'

import { formatBlogDate } from '@/lib/blog-dates'
import type { PostViewMode } from '@/lib/theme-settings'
import { Pagination } from './Pagination'
import { PostCard, type PostCardData } from './PostCard'
import './PostList.css'

type PostListProps = {
  posts: PostCardData[]
  page?: number
  totalPages: number
  basePath: string
  emptyMessage: string
  heading?: 'h2' | 'h3'
  viewMode?: PostViewMode
}

export function PostList({
  posts,
  page = 1,
  totalPages,
  basePath,
  emptyMessage,
  heading: Heading = 'h2',
  viewMode = 'cards',
}: PostListProps) {
  return (
    <>
      {posts.length ? (
        viewMode === 'flat' ? (
          <div className="blog-flat-list">
            {posts.map((post) => {
              const category = typeof post.category === 'object' ? post.category : null
              return (
                <Link
                  key={post.id}
                  href={`/posts/${encodeURIComponent(post.slug)}`}
                  className="blog-flat-item"
                >
                  <div className="blog-flat-meta">
                    <span className="blog-flat-cat">{category?.name ?? '未分类'}</span>
                    {post.visibility === 'private' && (
                      <span className="blog-card-private">私密</span>
                    )}
                    {post.publishedAt && (
                      <time className="blog-flat-date" dateTime={post.publishedAt}>
                        {formatBlogDate(post.publishedAt)}
                      </time>
                    )}
                  </div>
                  <Heading className="blog-flat-title">{post.title}</Heading>
                  {post.excerpt && <p className="blog-flat-excerpt">{post.excerpt}</p>}
                </Link>
              )
            })}
          </div>
        ) : (
          <div className="blog-grid">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} heading={Heading} />
            ))}
          </div>
        )
      ) : (
        <p className="blog-empty">{emptyMessage}</p>
      )}
      <Pagination basePath={basePath} page={page} totalPages={totalPages} />
    </>
  )
}
