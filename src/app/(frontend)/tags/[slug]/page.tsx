import Link from 'next/link'
import { notFound } from 'next/navigation.js'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { PostList } from '@/components/PostList'
import { findPublishedPosts } from '@/lib/blog-posts'
import { decodeBlogSlug } from '@/lib/blog-slugs'
import { getSiteSettings, readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const [{ slug: segment }, { page: pageParam }] = await Promise.all([params, searchParams])
  const slug = decodeBlogSlug(segment)
  const payload = await getPayload({ config })
  const [
    {
      docs: [tag],
    },
    site,
    privateMode,
  ] = await Promise.all([
    payload.find({
      collection: 'tags',
      overrideAccess: false,
      where: { slug: { equals: slug } },
      limit: 1,
    }),
    getSiteSettings(payload),
    readPrivateModeState(payload),
  ])

  if (!tag) notFound()

  const posts = await findPublishedPosts(
    payload,
    pageParam,
    { tags: { equals: tag.id } },
    site.postsPerPage,
    privateMode.scope,
  )

  return (
    <>
      <BlogNav />
      <main className="content-shell collection-page">
        <Link href="/tags" className="geek-back">
          ← 全部标签
        </Link>
        <CollectionHeader label="./tags" title={`标签 · ${tag.name}`}>
          <span className="geek-count">共 {posts.totalDocs} 篇文章</span>
        </CollectionHeader>
        <PostList
          posts={posts.docs}
          page={posts.page}
          totalPages={posts.totalPages}
          basePath={`/tags/${encodeURIComponent(tag.slug)}`}
          emptyMessage="这个标签下还没有已发布的文章。"
        />
      </main>
    </>
  )
}
