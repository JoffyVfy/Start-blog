'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { createPortal } from 'react-dom'

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/app/(frontend)/account/actions'
import type { AccountNotificationItem } from '@/lib/comments'
import './NavNotificationBell.css'

type NavNotificationBellProps = {
  unreadCount: number
  notifications: AccountNotificationItem[]
  sidebarMode: boolean
}

type PopoverPos = {
  top?: number
  bottom?: number
  left: number
}

function formatShortTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

export function NavNotificationBell({
  unreadCount,
  notifications,
  sidebarMode,
}: NavNotificationBellProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<PopoverPos | null>(null)
  const [isPending, startTransition] = useTransition()
  const btnRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const updatePosition = useCallback(() => {
    const btn = btnRef.current
    if (!btn) return
    const rect = btn.getBoundingClientRect()
    const popWidth = Math.min(330, window.innerWidth - 24)
    const isDesktopSidebar = sidebarMode && window.innerWidth > 896

    if (isDesktopSidebar) {
      // 左侧栏底部：紧贴侧栏右侧或在按钮正上方弹出，保证完全不被遮挡
      const idealLeft = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12))
      setPos({
        bottom: Math.max(12, window.innerHeight - rect.top + 10),
        left: idealLeft,
      })
    } else {
      const idealLeft = Math.max(
        12,
        Math.min(rect.right - popWidth, window.innerWidth - popWidth - 12),
      )
      setPos({
        top: rect.bottom + 10,
        left: idealLeft,
      })
    }
  }, [sidebarMode])

  useEffect(() => {
    if (!open) return
    updatePosition()

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (btnRef.current?.contains(target) || popRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('resize', updatePosition, { passive: true })
    window.addEventListener('scroll', updatePosition, { passive: true })
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition)
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, updatePosition])

  const handleMarkAllRead = () => {
    startTransition(async () => {
      await markAllNotificationsReadAction()
      router.refresh()
    })
  }

  const handleItemClick = (notice: AccountNotificationItem) => {
    if (!notice.isRead) {
      startTransition(async () => {
        const fd = new FormData()
        fd.set('notificationId', String(notice.id))
        await markNotificationReadAction(fd)
        router.refresh()
      })
    }
    setOpen(false)
  }

  const popoverNode =
    open && pos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popRef}
            className="nav-notif-popover"
            role="dialog"
            aria-label="站内通知列表"
            style={{
              position: 'fixed',
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              left: `${pos.left}px`,
            }}
          >
            <div className="nav-notif-head">
              <div className="nav-notif-title-group">
                <strong>站内通知</strong>
                {unreadCount > 0 && <span className="nav-notif-pill">{unreadCount} 未读</span>}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="nav-notif-clear"
                  disabled={isPending}
                  onClick={handleMarkAllRead}
                >
                  {isPending ? '处理中…' : '全部已读'}
                </button>
              )}
            </div>

            <div className="nav-notif-body">
              {notifications.length === 0 ? (
                <p className="nav-notif-empty">暂时没有站内通知</p>
              ) : (
                <ul className="nav-notif-list">
                  {notifications.map((notice) => {
                    const content = (
                      <>
                        <div className="nav-notif-item-head">
                          {!notice.isRead && (
                            <span className="nav-notif-unread-dot" aria-hidden="true" />
                          )}
                          <span className="nav-notif-item-title">{notice.title}</span>
                          <time className="nav-notif-item-time">
                            {formatShortTime(notice.createdAt)}
                          </time>
                        </div>
                        <p className="nav-notif-item-msg">{notice.message}</p>
                      </>
                    )
                    return (
                      <li
                        key={notice.id}
                        className={notice.isRead ? 'nav-notif-item' : 'nav-notif-item is-unread'}
                      >
                        {notice.link ? (
                          <Link
                            href={notice.link}
                            className="nav-notif-item-link"
                            onClick={() => handleItemClick(notice)}
                          >
                            {content}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className="nav-notif-item-link"
                            onClick={() => handleItemClick(notice)}
                          >
                            {content}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="nav-notif-foot">
              <Link href="/account" className="nav-notif-all" onClick={() => setOpen(false)}>
                在个人中心查看全部 →
              </Link>
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <div className="nav-notif-wrap">
      <button
        ref={btnRef}
        type="button"
        className={`nav-icon-btn nav-notif-btn${open ? ' is-open' : ''}${unreadCount > 0 ? ' has-unread' : ''}`}
        aria-label={unreadCount > 0 ? `站内通知（${unreadCount} 条未读）` : '站内通知'}
        aria-expanded={open}
        title={unreadCount > 0 ? `${unreadCount} 条未读通知` : '站内通知'}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="nav-notif-dot" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {popoverNode}
    </div>
  )
}
