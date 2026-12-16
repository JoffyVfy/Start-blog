import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

export async function AdminDashboardWelcome({ payload, user }: AdminViewServerProps) {
  const [publishedRes, draftRes, pendingCommentRes] = await Promise.all([
    payload
      .count({
        collection: 'articles',
        where: { _status: { equals: 'published' } },
        overrideAccess: true,
      })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({
        collection: 'articles',
        where: { _status: { equals: 'draft' } },
        overrideAccess: true,
      })
      .catch(() => ({ totalDocs: 0 })),
    payload
      .count({
        collection: 'comments',
        where: { status: { equals: 'pending' } },
        overrideAccess: true,
      })
      .catch(() => ({ totalDocs: 0 })),
  ])

  const displayName =
    (typeof user?.name === 'string' && user.name.trim()) ||
    (typeof user?.email === 'string' && user.email.split('@')[0]) ||
    '创作者'

  return (
    <section className="qd-dash-hero" aria-label="创作工作台">
      <div className="qd-dash-top">
        <div className="qd-dash-copy">
          <div className="qd-dash-status">
            <span className="qd-dash-dot" aria-hidden="true" />
            <span>起点博客 · 创作工作台</span>
          </div>
          <h2 className="qd-dash-heading">你好，{displayName}</h2>
          <p className="qd-dash-sub">
            在这里撰写文章、整理分类与管理站点外观。常用入口已按内容与配置分组。
          </p>
        </div>

        <div className="qd-dash-actions">
          <Link href="/admin/collections/articles/create" className="qd-dash-btn qd-dash-btn--primary">
            + 新建文章
          </Link>
          <Link href="/" className="qd-dash-btn qd-dash-btn--secondary">
            查看前台 ↗
          </Link>
          <Link href="/settings" className="qd-dash-btn qd-dash-btn--secondary">
            外观设置
          </Link>
        </div>
      </div>

      <div className="qd-dash-stats">
        <Link href="/admin/collections/articles" className="qd-dash-stat">
          <span className="qd-dash-stat-label">已发布文章</span>
          <span className="qd-dash-stat-value">{publishedRes.totalDocs}</span>
        </Link>
        <Link
          href="/admin/collections/articles?where%5Bor%5D%5B0%5D%5Band%5D%5B0%5D%5B_status%5D%5Bequals%5D=draft"
          className="qd-dash-stat"
        >
          <span className="qd-dash-stat-label">草稿箱</span>
          <span className="qd-dash-stat-value">{draftRes.totalDocs}</span>
        </Link>
        <Link href="/admin/collections/comments" className="qd-dash-stat">
          <span className="qd-dash-stat-label">待审核评论</span>
          <span className="qd-dash-stat-value">{pendingCommentRes.totalDocs}</span>
        </Link>
      </div>
    </section>
  )
}
