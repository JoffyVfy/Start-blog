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

export default async function CategoryPage({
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
      docs: [category],
    },
    site,
    privateMode,
  ] = await Promise.all([
    payload.find({
      collection: 'categories',
      overrideAccess: false,
      where: { slug: { equals: slug } },
      limit: 1,
    }),
    getSiteSettings(payload),
    readPrivateModeState(payload),
  ])

  if (!category) notFound()

  const posts = await findPublishedPosts(
    payload,
    pageParam,
    { category: { equals: category.id } },
    site.postsPerPage,
    privateMode.scope,
  )

  return (
    <>
      <BlogNav />
      <main className="content-shell collection-page">
        <Link href="/categories" className="geek-back">
          ← 全部分类
        </Link>
        <CollectionHeader
          label="./categories"
          title={`分类 · ${category.name}`}
          description={category.description}
        >
          <span className="geek-count">共 {posts.totalDocs} 篇文章</span>
        </CollectionHeader>
        <PostList
          posts={posts.docs}
          page={posts.page}
          totalPages={posts.totalPages}
          basePath={`/categories/${encodeURIComponent(category.slug)}`}
          emptyMessage="这个分类下还没有已发布的文章。"
        />
      </main>
    </>
  )
}
