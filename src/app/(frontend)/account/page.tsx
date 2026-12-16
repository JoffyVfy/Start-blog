import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { redirect } from 'next/navigation.js'
import { getPayload } from 'payload'

import { moderateCommentAction } from '@/app/(frontend)/posts/[slug]/actions'
import { ActivityHeatmap } from '@/components/ActivityHeatmap'
import { BlogNav } from '@/components/BlogNav'
import { buildActivityHeatmap } from '@/lib/activity-heatmap'
import { formatBlogDate, formatBlogDateTime } from '@/lib/blog-dates'
import { getAutoApproveNormalVisitors } from '@/lib/comment-settings'
import { findAccountActivityData } from '@/lib/comments'
import { readPrivateModeState } from '@/lib/site-settings'
import config from '@/payload.config'
import { AccountControls } from './AccountControls'
import { AccountIdentityEditor } from './AccountIdentityEditor'
import { markAllNotificationsReadAction, markNotificationReadAction } from './actions'
import { CollapsibleCard } from './CollapsibleCard'
import { LogoutHoldButton } from './LogoutHoldButton'
import './account.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '个人中心',
}

const ROLE_LABELS = {
  'super-admin': '超级管理员',
  author: '作者',
  visitor: '注册访客',
} as const

const COMMENT_STATUS_LABELS = {
  approved: '已通过',
  pending: '待审核',
  rejected: '未通过',
} as const

export default async function AccountPage() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    redirect('/login?redirect=%2Faccount')
  }

  const [activity, autoApproveNormalVisitors, privateMode] = await Promise.all([
    findAccountActivityData(payload, user),
    getAutoApproveNormalVisitors(payload),
    readPrivateModeState(payload),
  ])
  const heatmapData = await buildActivityHeatmap(
    payload,
    privateMode.unlocked || user.role === 'super-admin' || user.role === 'author',
    26,
    user.id,
  )
  const displayName = user.name?.trim() ? user.name.trim() : '未设置昵称'
  const avatarChar = Array.from(displayName)[0]?.toUpperCase() || 'U'
  const isStaff = user.role === 'super-admin' || user.role === 'author'
  const roleLabel = ROLE_LABELS[user.role]
  const trustLabel = isStaff
    ? '评论免审直发'
    : user.trustLevel === 'trusted'
      ? '信任访客 · 评论免审'
      : autoApproveNormalVisitors
        ? '评论免审直发'
        : '评论需经审核后显示'

  return (
    <>
      <BlogNav current="/account" />
      <main className="content-shell account-page">
        <header className="account-header">
          <div className="account-header-copy">
            <p className="account-eyebrow">ACCOUNT</p>
            <h1 className="account-title">个人中心</h1>
            <p className="account-subtitle">
              管理公开昵称、账号安全、私密阅读与互动记录；邮箱仅你本人与管理员可见。
            </p>
          </div>
          <span className="account-joined-pill">加入于 {formatBlogDate(user.createdAt)}</span>
        </header>

        <section className="account-overview" aria-label="账号概览">
          <div className="account-overview-top">
            <AccountIdentityEditor
              initialName={user.name?.trim() || ''}
              initialAvatarUrl={user.avatarUrl}
              email={user.email}
              roleLabel={roleLabel}
              trustLabel={trustLabel}
            />

            <div className="account-actions">
              {isStaff && (
                <Link href="/admin" className="account-pill-btn account-pill-btn--primary">
                  进入管理后台 ↗
                </Link>
              )}
              <LogoutHoldButton />
            </div>
          </div>

          <AccountControls
            initialName={user.name?.trim() || ''}
            privateUnlocked={privateMode.unlocked}
            hasPrivatePassword={privateMode.hasPassword}
            isSuperAdmin={user.role === 'super-admin'}
          />
        </section>

        <ActivityHeatmap data={heatmapData} title="个人创作热力图" />

        <div className="account-sections">
          <CollapsibleCard
            title="站内通知"
            headingId="notifications-heading"
            badgeText={
              activity.unreadCount > 0
                ? `${activity.unreadCount} 条未读`
                : activity.notifications.length > 0
                  ? `${activity.notifications.length} 条已读`
                  : '暂无通知'
            }
            badgeHighlight={activity.unreadCount > 0}
            defaultOpen={activity.unreadCount > 0}
            headerExtra={
              activity.unreadCount > 0 ? (
                <form action={markAllNotificationsReadAction}>
                  <button type="submit" className="account-mini-btn">
                    全部标为已读
                  </button>
                </form>
              ) : null
            }
          >
            {activity.notifications.length === 0 ? (
              <p className="account-empty">暂无通知，收到新回复或审核结果后会显示在这里。</p>
            ) : (
              <ul className="account-list">
                {activity.notifications.map((notice) => (
                  <li
                    key={notice.id}
                    className={notice.isRead ? 'account-list-item' : 'account-list-item is-unread'}
                  >
                    <div className="account-list-main">
                      <div className="account-list-title-row">
                        {!notice.isRead ? (
                          <span className="account-unread-dot" aria-label="未读" />
                        ) : (
                          <span className="account-read-pill">已读</span>
                        )}
                        <strong>{notice.title}</strong>
                        <time className="account-list-time" dateTime={notice.createdAt}>
                          {formatBlogDateTime(notice.createdAt)}
                        </time>
                      </div>
                      <p className="account-list-msg">{notice.message}</p>
                    </div>
                    <div className="account-list-ops">
                      {notice.link && (
                        <Link href={notice.link} className="account-mini-link">
                          查看 ↗
                        </Link>
                      )}
                      {!notice.isRead && (
                        <form action={markNotificationReadAction}>
                          <input type="hidden" name="notificationId" value={notice.id} />
                          <button type="submit" className="account-mini-btn">
                            标为已读
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleCard>

          {isStaff && (
            <CollapsibleCard
              title="待审核评论"
              headingId="moderation-heading"
              badgeText={
                activity.pendingModeration.length > 0
                  ? `${activity.pendingModeration.length} 条待审`
                  : '暂无待审'
              }
              badgeHighlight={activity.pendingModeration.length > 0}
              defaultOpen={activity.pendingModeration.length > 0}
              headerExtra={
                <Link href="/admin/collections/comments" className="account-mini-link">
                  后台管理全部评论 ↗
                </Link>
              }
            >
              {activity.pendingModeration.length === 0 ? (
                <p className="account-empty">目前没有待你审核的评论。</p>
              ) : (
                <ul className="account-list">
                  {activity.pendingModeration.map((item) => (
                    <li key={item.id} className="account-list-item">
                      <div className="account-list-main">
                        <div className="account-list-title-row">
                          <strong>{item.authorName}</strong>
                          <span className="account-list-meta">评论于《{item.articleTitle}》</span>
                          <time className="account-list-time" dateTime={item.createdAt}>
                            {formatBlogDateTime(item.createdAt)}
                          </time>
                        </div>
                        <p className="account-list-msg">{item.snippet}</p>
                      </div>
                      <div className="account-list-ops">
                        {item.articleSlug && (
                          <Link
                            href={`/posts/${encodeURIComponent(item.articleSlug)}#comment-${item.id}`}
                            className="account-mini-link"
                          >
                            原文 ↗
                          </Link>
                        )}
                        <form action={moderateCommentAction}>
                          <input type="hidden" name="commentId" value={item.id} />
                          <input type="hidden" name="nextStatus" value="approved" />
                          {item.articleSlug && (
                            <input type="hidden" name="articleSlug" value={item.articleSlug} />
                          )}
                          <button type="submit" className="account-mini-btn account-mini-approve">
                            通过
                          </button>
                        </form>
                        <form action={moderateCommentAction}>
                          <input type="hidden" name="commentId" value={item.id} />
                          <input type="hidden" name="nextStatus" value="rejected" />
                          {item.articleSlug && (
                            <input type="hidden" name="articleSlug" value={item.articleSlug} />
                          )}
                          <button type="submit" className="account-mini-btn account-mini-reject">
                            拒绝
                          </button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CollapsibleCard>
          )}

          <CollapsibleCard
            title="我的评论记录"
            headingId="activity-heading"
            badgeText={
              activity.ownComments.length > 0 ? `${activity.ownComments.length} 条记录` : '暂无记录'
            }
            badgeHighlight={false}
            defaultOpen={false}
          >
            {activity.ownComments.length === 0 ? (
              <p className="account-empty">你还没有发表过评论。</p>
            ) : (
              <ul className="account-list">
                {activity.ownComments.map((item) => (
                  <li key={item.id} className="account-list-item">
                    <div className="account-list-main">
                      <div className="account-list-title-row">
                        <strong>《{item.articleTitle}》</strong>
                        <span className={`account-comment-status status-${item.status}`}>
                          {COMMENT_STATUS_LABELS[item.status]}
                        </span>
                        <time className="account-list-time" dateTime={item.createdAt}>
                          {formatBlogDateTime(item.createdAt)}
                        </time>
                      </div>
                      <p className="account-list-msg">{item.snippet}</p>
                      {item.status === 'rejected' && item.moderationNote && (
                        <p className="account-list-note">审核备注：{item.moderationNote}</p>
                      )}
                    </div>
                    {item.articleSlug && (
                      <div className="account-list-ops">
                        <Link
                          href={`/posts/${encodeURIComponent(item.articleSlug)}#comment-${item.id}`}
                          className="account-mini-link"
                        >
                          跳转文章 ↗
                        </Link>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CollapsibleCard>
        </div>
      </main>
    </>
  )
}
