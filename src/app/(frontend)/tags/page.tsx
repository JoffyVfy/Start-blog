import Link from 'next/link'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '标签',
}

export default async function TagsPage() {
  const payload = await getPayload({ config })
  const { docs: tags } = await payload.find({
    collection: 'tags',
    overrideAccess: false,
    pagination: false,
    sort: 'name',
    select: { name: true, slug: true },
  })

  return (
    <>
      <BlogNav current="/tags" />
      <main className="content-shell collection-page">
        <CollectionHeader
          label="./tags"
          title="文章标签"
          description="选择一个标签，浏览同一主题下已发布的文章。"
        >
          <span className="geek-count">共 {tags.length} 个标签</span>
        </CollectionHeader>
        {tags.length ? (
          <ul className="tag-directory" aria-label="标签列表">
            {tags.map((tag) => (
              <li key={tag.id}>
                <Link href={`/tags/${encodeURIComponent(tag.slug)}`} className="geek-chip">
                  <span aria-hidden="true">#</span> {tag.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="blog-empty">还没有文章标签。</p>
        )}
      </main>
    </>
  )
}
