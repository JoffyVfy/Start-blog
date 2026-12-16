import Link from 'next/link'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { findSeriesArticleCounts } from '@/lib/blog-posts'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import './series.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '连载',
}

export default async function SeriesDirectoryPage() {
  const payload = await getPayload({ config })
  const privateMode = await readPrivateModeState(payload)
  const [{ docs: seriesList }, counts] = await Promise.all([
    payload.find({
      collection: 'series',
      overrideAccess: false,
      depth: 1,
      pagination: false,
      sort: 'name',
    }),
    findSeriesArticleCounts(payload, privateMode.scope),
  ])

  return (
    <>
      <BlogNav current="/series" />
      <main className="content-shell collection-page">
        <CollectionHeader
          label="./series"
          title="连载专题"
          description="按先后顺序整理的成套教程，适合一章接一章系统阅读；日常单篇文章可按分类浏览。"
        >
          <span className="geek-count">共 {seriesList.length} 个连载</span>
        </CollectionHeader>

        {seriesList.length ? (
          <div className="series-grid">
            {seriesList.map((item) => {
              const cover = typeof item.coverImage === 'object' ? item.coverImage : null
              const postCount = counts.get(item.id) ?? 0

              return (
                <Link
                  key={item.id}
                  href={`/series/${encodeURIComponent(item.slug)}`}
                  className="series-card"
                >
                  {cover?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="series-card-cover"
                      src={cover.url}
                      alt={cover.alt || item.name}
                      loading="lazy"
                    />
                  ) : (
                    <div className="series-card-placeholder" aria-hidden="true">
                      {'[ SERIAL ]'}
                    </div>
                  )}
                  <div className="series-card-body">
                    <span className="series-card-count">共 {postCount} 篇</span>
                    <h2 className="series-card-title">{item.name}</h2>
                    {item.description && <p className="series-card-desc">{item.description}</p>}
                    <span className="series-card-cta" aria-hidden="true">
                      查看目录 →
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <p className="blog-empty">还没有创建连载专题。</p>
        )}
      </main>
    </>
  )
}
