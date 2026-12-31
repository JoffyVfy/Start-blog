import Link from 'next/link'
import { getPayload } from 'payload'

import { ActivityHeatmap } from '@/components/ActivityHeatmap'
import { BlogNav } from '@/components/BlogNav'
import { buildActivityHeatmap } from '@/lib/activity-heatmap'
import { formatBlogDate } from '@/lib/blog-dates'
import { findAllPublishedPostsForHome } from '@/lib/blog-posts'
import { getSiteSettings, readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import './about.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '关于我们',
}

const ROLE_LABELS = {
  'super-admin': '站点主理人',
  author: '共创作者',
} as const

export default async function AboutPage() {
  const payload = await getPayload({ config })
  const privateMode = await readPrivateModeState(payload)

  const [site, staffRes, articlesRes, catsCount, tagsCount, commentsCount, siteHeatmap] =
    await Promise.all([
      getSiteSettings(payload),
      payload.find({
        collection: 'users',
        overrideAccess: true,
        where: {
          role: { in: ['super-admin', 'author'] },
        },
        sort: 'id',
        limit: 20,
        select: {
          id: true,
          name: true,
          role: true,
          avatarUrl: true,
          createdAt: true,
        },
      }),
      findAllPublishedPostsForHome(payload, privateMode.scope),
      payload.count({ collection: 'categories', overrideAccess: true }),
      payload.count({ collection: 'tags', overrideAccess: true }),
      payload.count({
        collection: 'comments',
        overrideAccess: true,
        where: { status: { equals: 'approved' } },
      }),
      buildActivityHeatmap(payload, privateMode.unlocked),
    ])

  const authorStats = new Map<
    number,
    { count: number; latestPost?: { title: string; slug: string; publishedAt?: string | null } }
  >()
  for (const art of articlesRes.docs) {
    const authorId =
      typeof art.author === 'number'
        ? art.author
        : art.author && typeof art.author === 'object' && 'id' in art.author
          ? Number(art.author.id)
          : null
    if (!authorId) continue
    const prev = authorStats.get(authorId) ?? { count: 0 }
    prev.count += 1
    if (!prev.latestPost) {
      prev.latestPost = {
        title: art.title,
        slug: art.slug,
        publishedAt: art.publishedAt,
      }
    }
    authorStats.set(authorId, prev)
  }

  return (
    <>
      <BlogNav current="/about" />
      <main className="content-shell about-page">
        <header className="about-hero">
          <div className="about-hero-top">
            <div className="about-hero-badge">
              <span className="about-hero-dot" aria-hidden="true" />
              <span>ABOUT · 起点博客</span>
            </div>
            <Link href="/welcome" className="about-welcome-link">
              查看站点导览封面 ↗
            </Link>
          </div>
          <h1 className="about-title">
            写给自己的技术备忘，也留一处家人共写的自留地。
          </h1>
          <p className="about-lead">
            {site.siteTagline?.trim() ||
              '这里平时收纳开发路上的技术文档、排障技巧与清醒随笔；也欢迎哥哥姐姐随时登录写下生活里的所思所感。没有算法推荐，也不追流量，只把值得反复翻看的内容认真留下来。'}
          </p>
        </header>

        {/* 站点脉搏数字 */}
        <section className="about-stats-grid" aria-label="站点数据统计">
          <div className="about-stat-card">
            <strong>{articlesRes.totalDocs}</strong>
            <span>篇公开文章</span>
          </div>
          <div className="about-stat-card">
            <strong>{catsCount.totalDocs}</strong>
            <span>个内容大类</span>
          </div>
          <div className="about-stat-card">
            <strong>{tagsCount.totalDocs}</strong>
            <span>个标签索引</span>
          </div>
          <div className="about-stat-card">
            <strong>{commentsCount.totalDocs}</strong>
            <span>条读者留言</span>
          </div>
        </section>

        {/* 全站所有文章创作热力图 */}
        <section className="about-heatmap-wrap" aria-label="全站文章创作热力图">
          <ActivityHeatmap data={siteHeatmap} title="全站创作热力图" />
        </section>

        {/* 共创作者墙 */}
        <section className="about-section" aria-labelledby="about-authors-heading">
          <div className="about-section-head">
            <h2 id="about-authors-heading">站内作者</h2>
            <span>共 {staffRes.docs.length} 位创作者</span>
          </div>

          <div className="about-authors-grid">
            {staffRes.docs.map((member, idx) => {
              const displayName = member.name?.trim() || '匿名作者'
              const avatarChar = Array.from(displayName)[0]?.toUpperCase() || 'A'
              const stat = authorStats.get(member.id) ?? { count: 0 }
              const roleLabel =
                member.role === 'super-admin' ? ROLE_LABELS['super-admin'] : ROLE_LABELS.author

              return (
                <article key={member.id} className="about-author-card">
                  <div className="about-author-top">
                    <span className={`about-author-avatar tone-${idx % 4}`} aria-hidden="true">
                      {member.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={member.avatarUrl} alt={displayName} />
                      ) : (
                        avatarChar
                      )}
                    </span>
                    <div className="about-author-meta">
                      <h3>{displayName}</h3>
                      <div className="about-author-tags">
                        <span className="about-role-pill">{roleLabel}</span>
                        <span className="about-post-count">{stat.count} 篇文章</span>
                      </div>
                    </div>
                  </div>

                  {stat.latestPost ? (
                    <Link
                      href={`/posts/${encodeURIComponent(stat.latestPost.slug)}`}
                      className="about-author-latest"
                    >
                      <span className="about-latest-label">最近更新</span>
                      <strong>{stat.latestPost.title}</strong>
                      {stat.latestPost.publishedAt && (
                        <time dateTime={stat.latestPost.publishedAt}>
                          {formatBlogDate(stat.latestPost.publishedAt)}
                        </time>
                      )}
                    </Link>
                  ) : (
                    <div className="about-author-latest is-empty">
                      <span>第一篇文章正在酝酿中…</span>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>

        {/* 空间构成与快捷入口 */}
        <section className="about-section" aria-labelledby="about-explore-heading">
          <div className="about-section-head">
            <h2 id="about-explore-heading">这个小站里有什么</h2>
            <span>四处逛逛</span>
          </div>

          <div className="about-explore-grid">
            <Link href="/" className="about-explore-card">
              <span className="about-explore-kicker">01 · TIMELINE</span>
              <h3>文章时间线</h3>
              <p>按语言、算法、计算机网络、小技巧与闲言碎语归档，支持多彩标色与原地切换。</p>
            </Link>
            <Link href="/ai" className="about-explore-card">
              <span className="about-explore-kicker">02 · KNOWLEDGE AI</span>
              <h3>博客 AI 助手</h3>
              <p>基于站内所有公开文章实时检索并回答问题，每一条回答都附带原文跳转。</p>
            </Link>
            <Link href="/tasks" className="about-explore-card">
              <span className="about-explore-kicker">03 · STICKY NOTES</span>
              <h3>四色便签墙</h3>
              <p>记录还没写完的灵感碎片、折腾清单与阶段性想法，随手贴、随手划掉。</p>
            </Link>
            <Link href="/archive" className="about-explore-card">
              <span className="about-explore-kicker">04 · ARCHIVE</span>
              <h3>归档与热力图</h3>
              <p>按时间线回溯每一篇笔记的诞生，配合 26 周创作活跃度热力图。</p>
            </Link>
          </div>
        </section>

        {/* 更新日志 */}
        <section className="about-section" aria-labelledby="about-changelog-heading">
          <div className="about-section-head">
            <h2 id="about-changelog-heading">更新日志</h2>
            <span>版本演进记录</span>
          </div>

          <div className="about-changelog-list">
            <article className="about-changelog-item">
              <div className="about-changelog-head">
                <span className="about-version-pill">v0.0.2</span>
                <time className="about-changelog-date" dateTime="2027-01-01">
                  2027-01-01
                </time>
              </div>
              <ul className="about-changelog-notes">
                <li>写作页升级图片可视化编辑：单击图片弹出全端统一单行悬浮胶囊，支持直接拖拽边角无级缩放、对齐（左/中/右）、宽幅快捷切换与删除。</li>
                <li>新增双击图片（或点击「编辑」）打开统一毛玻璃风格图片编辑弹窗，集成自由拉框裁剪、比例切换、90° 旋转、水平翻转、图注编辑与段落上下移位，预览与文章详情页完整同步。</li>
                <li>优化手机端写作页布局：分类栏与标签栏默认压缩为同一行紧凑折叠胶囊，点击再展开选择或新建，大幅释放移动端正文写作空间。</li>
              </ul>
            </article>

            <article className="about-changelog-item">
              <div className="about-changelog-head">
                <span className="about-version-pill">v0.001</span>
                <time className="about-changelog-date" dateTime="2026-12-31">
                  2026-12-31
                </time>
              </div>
              <ul className="about-changelog-notes">
                <li>新增 Markdown GFM 表格扩展，写作页、预览与文章详情页支持完整表格渲染。</li>
                <li>个人中心新增「一键开放新用户权限」开关（超级管理员专用），可一键让新注册用户同时获得发文与评论免审权限。</li>
                <li>收紧管理后台（/admin）为仅超级管理员可访问，并将后台入口统一移至「设置」面板底部。</li>
                <li>优化浏览器标签页 Favicon 随系统浅色/深色模式自动切换。</li>
                <li>修复手机端在非 HTTPS 或反向代理环境下登录后刷新丢失登录状态的问题，加固登录态持久化。</li>
              </ul>
            </article>
          </div>
        </section>
      </main>
    </>
  )
}
