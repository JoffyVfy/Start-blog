import Link from 'next/link'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { findCategoryArticleCounts } from '@/lib/blog-posts'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import './categories.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '分类',
}

export default async function CategoriesDirectoryPage() {
  const payload = await getPayload({ config })
  const privateMode = await readPrivateModeState(payload)
  const [{ docs: categories }, counts] = await Promise.all([
    payload.find({
      collection: 'categories',
      overrideAccess: false,
      depth: 0,
      pagination: false,
      sort: 'name',
    }),
    findCategoryArticleCounts(payload, privateMode.scope),
  ])

  return (
    <>
      <BlogNav current="/categories" />
      <main className="content-shell collection-page">
        <CollectionHeader
          label="./categories"
          title="文章分类"
          description="按主题领域浏览所有已发布的文章，适合随性翻阅同一方向的笔记。"
        >
          <span className="geek-count">共 {categories.length} 个分类</span>
        </CollectionHeader>

        {categories.length ? (
          <div className="category-grid">
            {categories.map((category) => {
              const postCount = counts.get(category.id) ?? 0

              return (
                <Link
                  key={category.id}
                  href={`/categories/${encodeURIComponent(category.slug)}`}
                  className="category-card"
                >
                  <span className="category-card-count">共 {postCount} 篇</span>
                  <h2 className="category-card-title">{category.name}</h2>
                  {category.description && (
                    <p className="category-card-desc">{category.description}</p>
                  )}
                  <span className="category-card-cta" aria-hidden="true">
                    浏览分类 →
                  </span>
                </Link>
              )
            })}
          </div>
        ) : (
          <p className="blog-empty">还没有创建文章分类。</p>
        )}
      </main>
    </>
  )
}
