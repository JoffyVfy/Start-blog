import Link from 'next/link'
import { getPayload } from 'payload'

import { ActivityHeatmap } from '@/components/ActivityHeatmap'
import { BlogNav } from '@/components/BlogNav'
import { CollectionHeader } from '@/components/CollectionHeader'
import { buildActivityHeatmap } from '@/lib/activity-heatmap'
import { formatBlogDate } from '@/lib/blog-dates'
import { findArchiveEntries } from '@/lib/blog-posts'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import './archive.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '文章归档',
}

export default async function ArchivePage() {
  const payload = await getPayload({ config })
  const privateMode = await readPrivateModeState(payload)
  const [entries, heatmapData] = await Promise.all([
    findArchiveEntries(payload, privateMode.scope),
    buildActivityHeatmap(payload, privateMode.unlocked),
  ])
  const groups = new Map<string, Map<string, (typeof entries)[number][]>>()

  for (const entry of entries) {
    const [year, month] = formatBlogDate(entry.date).split('-')
    const months = groups.get(year) ?? new Map<string, (typeof entries)[number][]>()
    const posts = months.get(month) ?? []

    posts.push(entry)
    months.set(month, posts)
    groups.set(year, months)
  }

  return (
    <>
      <BlogNav current="/archive" />
      <main className="content-shell collection-page">
        <CollectionHeader
          label="./archive"
          title="文章归档"
          description="从最近到最早，按年月回看已发布的文章。"
        >
          <span className="geek-count">共 {entries.length} 篇文章</span>
        </CollectionHeader>
        <ActivityHeatmap data={heatmapData} />
        {groups.size ? (
          <div className="archive-layout">
            <nav className="archive-index" aria-label="按年月跳转">
              <p>跳到月份</p>
              <ul>
                {[...groups].flatMap(([year, months]) =>
                  [...months].map(([month, posts]) => (
                    <li key={`${year}-${month}`}>
                      <Link href={`#month-${year}-${month}`}>
                        <span>
                          {year} 年 {Number(month)} 月
                        </span>
                        <span className="archive-month-count">{posts.length} 篇</span>
                      </Link>
                    </li>
                  )),
                )}
              </ul>
            </nav>
            <div className="archive-timeline">
              {[...groups].map(([year, months]) => (
                <section key={year} className="archive-year" aria-labelledby={`year-${year}`}>
                  <h2 id={`year-${year}`}>{year} 年</h2>
                  {[...months].map(([month, posts]) => (
                    <section
                      key={month}
                      className="archive-month"
                      aria-labelledby={`month-${year}-${month}`}
                    >
                      <h3 id={`month-${year}-${month}`}>{Number(month)} 月</h3>
                      <ul>
                        {posts.map((post) => (
                          <li key={post.id}>
                            <Link
                              href={`/posts/${encodeURIComponent(post.slug)}`}
                              className="archive-entry"
                            >
                              <time dateTime={post.date}>{formatBlogDate(post.date)}</time>
                              <span>
                                {post.isPrivate && <span className="archive-private-tag">私密</span>}
                                {post.title}
                              </span>
                              <span className="archive-arrow" aria-hidden="true">
                                ↗
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </section>
              ))}
            </div>
          </div>
        ) : (
          <p className="blog-empty">还没有已发布的文章。</p>
        )}
      </main>
    </>
  )
}
