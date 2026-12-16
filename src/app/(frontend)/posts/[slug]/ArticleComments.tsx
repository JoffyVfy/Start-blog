'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { CommentContent } from '@/components/CommentContent'
import { formatBlogDateTime } from '@/lib/blog-dates'
import type { ArticleCommentPermission, CommentItemView } from '@/lib/comments'
import { moderateCommentAction } from './actions'
import { CommentComposer } from './CommentComposer'
import { PostLikeBurst } from './PostLikeBurst'

type ArticleCommentsProps = {
  articleId: number
  articleSlug: string
  initialLikeCount: number
  approvedCount: number
  comments: CommentItemView[]
  permission: ArticleCommentPermission
  isLoggedIn: boolean
  currentUserId: number | null
  autoApproved: boolean
  canModerate: boolean
}

type ActiveComposer = null | 'main' | { id: number; authorName: string }

const STATUS_BADGE: Record<CommentItemView['status'], { label: string; className: string }> = {
  approved: { label: '已通过', className: 'comment-status-approved' },
  pending: { label: '待审核', className: 'comment-status-pending' },
  rejected: { label: '已下架', className: 'comment-status-rejected' },
}

export function ArticleComments({
  articleId,
  articleSlug,
  initialLikeCount,
  approvedCount,
  comments,
  permission,
  isLoggedIn,
  currentUserId,
  autoApproved,
  canModerate,
}: ArticleCommentsProps) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [activeComposer, setActiveComposer] = useState<ActiveComposer>(null)
  const redirectTarget = encodeURIComponent(`/posts/${articleSlug}#comments`)

  // 如果访客通过站内通知或锚点（#comments / #comment-xxx）跳转进来，自动展开评论区
  useEffect(() => {
    const hash = window.location.hash
    if (hash && (hash === '#comments' || hash.startsWith('#comment-'))) {
      setCommentsOpen(true)
    }
  }, [])

  const renderCommentCard = (item: CommentItemView, isReply: boolean) => {
    const isOwn = currentUserId != null && item.authorId === currentUserId
    const showStatus = item.status !== 'approved' || canModerate
    const statusInfo = STATUS_BADGE[item.status]
    const avatarChar = Array.from(item.authorName)[0]?.toUpperCase() || 'U'
    const isReplyingHere =
      typeof activeComposer === 'object' && activeComposer !== null && activeComposer.id === item.id

    return (
      <div
        key={item.id}
        id={`comment-${item.id}`}
        className={isReply ? 'comment-item comment-reply-item' : 'comment-item'}
      >
        <div className="comment-item-head">
          <div className="comment-author-info">
            <span className="comment-avatar" aria-hidden="true">
              {avatarChar}
            </span>
            <span className="comment-author-name">{item.authorName}</span>
            {item.authorRole === 'super-admin' && (
              <span className="comment-role-tag comment-role-admin">站长</span>
            )}
            {item.authorRole === 'author' && <span className="comment-role-tag">作者</span>}
            {item.replyToName && (
              <span className="comment-reply-target">回复 @{item.replyToName}</span>
            )}
            {showStatus && (
              <span className={`comment-status-pill ${statusInfo.className}`}>
                {statusInfo.label}
                {isOwn && item.status === 'pending' ? '（仅你可见）' : ''}
              </span>
            )}
          </div>
          <time className="comment-time" dateTime={item.createdAt}>
            {formatBlogDateTime(item.createdAt)}
          </time>
        </div>

        <div className="comment-item-body">
          <CommentContent content={item.content} />
          {item.image && (
            <div className="comment-image-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image.url} alt={item.image.alt || '评论配图'} loading="lazy" />
            </div>
          )}
          {item.status === 'rejected' && item.moderationNote && (
            <p className="comment-mod-note">审核备注：{item.moderationNote}</p>
          )}
        </div>

        <div className="comment-item-actions">
          {permission.canComment && item.status === 'approved' && (
            <button
              type="button"
              className="comment-link-btn"
              onClick={() =>
                setActiveComposer((prev) =>
                  typeof prev === 'object' && prev !== null && prev.id === item.id
                    ? null
                    : { id: item.id, authorName: item.authorName },
                )
              }
            >
              {isReplyingHere ? '收起回复' : '回复'}
            </button>
          )}

          {canModerate && (
            <div className="comment-mod-actions">
              {item.status !== 'approved' && (
                <form action={moderateCommentAction}>
                  <input type="hidden" name="commentId" value={item.id} />
                  <input type="hidden" name="nextStatus" value="approved" />
                  <input type="hidden" name="articleSlug" value={articleSlug} />
                  <button type="submit" className="comment-mod-btn comment-mod-approve">
                    通过
                  </button>
                </form>
              )}
              {item.status !== 'rejected' && (
                <form action={moderateCommentAction}>
                  <input type="hidden" name="commentId" value={item.id} />
                  <input type="hidden" name="nextStatus" value="rejected" />
                  <input type="hidden" name="articleSlug" value={articleSlug} />
                  <button type="submit" className="comment-mod-btn comment-mod-reject">
                    {item.status === 'approved' ? '下架' : '拒绝'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {isReplyingHere && (
          <div className="comment-inline-reply">
            <CommentComposer
              articleId={articleId}
              articleSlug={articleSlug}
              autoApproved={autoApproved}
              parentId={item.id}
              replyToName={item.authorName}
              onCancelReply={() => setActiveComposer(null)}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <div id="comments" className="post-engagement-root">
      <div className="post-action-dock" aria-label="文章互动">
        <PostLikeBurst articleId={articleId} initialCount={initialLikeCount} inline />

        <button
          type="button"
          className={`post-comment-toggle${commentsOpen ? ' is-open' : ''}`}
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen((prev) => !prev)}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>评论</span>
          <span className="post-comment-count">{approvedCount}</span>
          <span className="post-comment-chevron" aria-hidden="true">
            {commentsOpen ? '▴' : '▾'}
          </span>
        </button>
      </div>

      {commentsOpen && (
        <section className="post-comments" aria-labelledby="comments-heading">
          <div className="comments-header">
            <div className="comments-header-left">
              <h2 id="comments-heading">评论区</h2>
              <span className="comments-count">{approvedCount} 条公开评论</span>
            </div>
            <div className="comments-header-right">
              {permission.canComment && activeComposer !== 'main' && (
                <button
                  type="button"
                  className="comment-write-trigger"
                  onClick={() => setActiveComposer('main')}
                >
                  ✎ 写评论
                </button>
              )}
              <button
                type="button"
                className="comment-collapse-pill"
                onClick={() => setCommentsOpen(false)}
              >
                收起评论区
              </button>
            </div>
          </div>

          {permission.canComment ? (
            activeComposer === 'main' ? (
              <CommentComposer
                articleId={articleId}
                articleSlug={articleSlug}
                autoApproved={autoApproved}
                onCancelReply={() => setActiveComposer(null)}
              />
            ) : null
          ) : (
            <div className="comment-gate">
              <p>{permission.reason}</p>
              {!isLoggedIn && permission.policy !== 'closed' && (
                <div className="comment-gate-actions">
                  <Link href={`/login?redirect=${redirectTarget}`} className="comment-gate-btn">
                    去登录 ↗
                  </Link>
                  <Link href={`/register?redirect=${redirectTarget}`} className="comment-gate-link">
                    注册账号
                  </Link>
                </div>
              )}
            </div>
          )}

          {comments.length === 0 ? (
            <p className="comments-empty">还没有评论，点右上角「写评论」发表第一条讨论吧。</p>
          ) : (
            <div className="comments-list">
              {comments.map((top) => (
                <div key={top.id} className="comment-thread">
                  {renderCommentCard(top, false)}
                  {top.replies.length > 0 && (
                    <div className="comment-replies">
                      {top.replies.map((reply) => renderCommentCard(reply, true))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
