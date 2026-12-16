'use client'

import { useRouter } from 'next/navigation'
import React, { useMemo, useState } from 'react'

import './CommentsModerationPanel.css'

export type VisitorTrustItem = {
  id: number
  name: string
  email: string
  trustLevel: 'normal' | 'trusted'
  pendingCount: number
}

type Props = {
  initialVisitors: VisitorTrustItem[]
  initialPendingTotal: number
  initialAutoApproveAll: boolean
}

export function CommentsModerationClient({
  initialVisitors,
  initialPendingTotal,
  initialAutoApproveAll,
}: Props) {
  const router = useRouter()
  const [visitors, setVisitors] = useState<VisitorTrustItem[]>(initialVisitors)
  const [pendingTotal, setPendingTotal] = useState(initialPendingTotal)
  const [autoApproveAll, setAutoApproveAll] = useState(initialAutoApproveAll)
  const [keyword, setKeyword] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) {
      return visitors
    }
    return visitors.filter(
      (v) => v.name.toLowerCase().includes(q) || v.email.toLowerCase().includes(q),
    )
  }, [visitors, keyword])

  const trustedList = filtered.filter((v) => v.trustLevel === 'trusted')
  const normalList = filtered.filter((v) => v.trustLevel === 'normal')

  const handleToggleAutoApproveAll = async () => {
    const next = !autoApproveAll
    setBusyKey('settings')
    setFeedback(null)
    try {
      const res = await fetch('/api/comments/moderation/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoApproveNormalVisitors: next }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '切换普通访客免审策略失败。' })
        return
      }
      setAutoApproveAll(next)
      setFeedback({
        type: 'ok',
        text: next
          ? '已开启「普通访客全员免审」：所有普通访客发评将直接通过。'
          : '已恢复「按分类审核」：普通访客需审核，信任访客与作者免审。',
      })
      router.refresh()
    } finally {
      setBusyKey(null)
    }
  }

  const handleBulkApprove = async () => {
    if (pendingTotal === 0) {
      return
    }
    setBusyKey('bulk')
    setFeedback(null)
    try {
      const res = await fetch('/api/comments/moderation/bulk-approve', {
        method: 'POST',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '一键放审失败。' })
        return
      }
      const count = typeof data.approvedCount === 'number' ? data.approvedCount : pendingTotal
      setPendingTotal(0)
      setVisitors((prev) => prev.map((v) => ({ ...v, pendingCount: 0 })))
      setFeedback({
        type: 'ok',
        text: `已一键放审 ${count} 条待审核评论，相关通知已自动标为已读。`,
      })
      router.refresh()
    } finally {
      setBusyKey(null)
    }
  }

  const handleSetTrust = async (user: VisitorTrustItem, nextTrust: 'normal' | 'trusted') => {
    setBusyKey(`user-${user.id}`)
    setFeedback(null)
    try {
      const res = await fetch('/api/comments/moderation/visitor-trust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, trustLevel: nextTrust }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || '调整访客分类失败。' })
        return
      }
      setVisitors((prev) =>
        prev.map((item) => (item.id === user.id ? { ...item, trustLevel: nextTrust } : item)),
      )
      setFeedback({
        type: 'ok',
        text:
          nextTrust === 'trusted'
            ? `已将「${user.name}」移入免审名单（之后发评直接通过）。`
            : `已将「${user.name}」移回需审核名单。`,
      })
      router.refresh()
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <section className="cm-panel" aria-label="评论审核分级与一键放审控制区">
      <div className="cm-header">
        <div>
          <h3 className="cm-title">访客免审分类与一键放审（仅超级管理员可见）</h3>
          <p className="cm-subtitle">
            <strong>作者</strong>与<strong>超级管理员</strong>默认免审直发；下方设置仅针对
            <strong>普通访客</strong>。
          </p>
        </div>
        <button
          type="button"
          className="cm-btn cm-btn-ghost"
          onClick={() => setCollapsed((v) => !v)}
        >
          {collapsed ? '展开设置' : '收起设置'}
        </button>
      </div>

      <div className="cm-toolbar">
        <div className="cm-toolbar-actions">
          <button
            type="button"
            className="cm-btn cm-btn-primary"
            disabled={pendingTotal === 0 || busyKey !== null}
            onClick={handleBulkApprove}
          >
            {busyKey === 'bulk'
              ? '正在放审…'
              : pendingTotal > 0
                ? `一键放审全部待审评论（${pendingTotal} 条）`
                : '暂无待审评论'}
          </button>

          <button
            type="button"
            className={`cm-btn ${autoApproveAll ? 'cm-btn-active' : 'cm-btn-secondary'}`}
            disabled={busyKey !== null}
            onClick={handleToggleAutoApproveAll}
          >
            {busyKey === 'settings'
              ? '切换中…'
              : autoApproveAll
                ? '普通访客全员免审：已开启（点击恢复需审）'
                : '普通访客全员免审：已关闭（点击一键放审全员）'}
          </button>
        </div>

        {!collapsed && (
          <input
            type="search"
            className="cm-search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="按昵称或邮箱筛选访客…"
            aria-label="按昵称或邮箱筛选访客"
          />
        )}
      </div>

      {feedback && (
        <div className={`cm-feedback cm-feedback-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {!collapsed && (
        <div className="cm-columns">
          <div className="cm-box">
            <div className="cm-box-head">
              <span className="cm-dot cm-dot-trusted" aria-hidden="true" />
              <strong>免审访客（不用审核 · {trustedList.length} 人）</strong>
            </div>
            {trustedList.length === 0 ? (
              <p className="cm-empty">暂无免审访客</p>
            ) : (
              <ul className="cm-list">
                {trustedList.map((u) => (
                  <li key={u.id} className="cm-item">
                    <div className="cm-user-meta">
                      <span className="cm-user-name">{u.name}</span>
                      <span className="cm-user-email">{u.email}</span>
                    </div>
                    <button
                      type="button"
                      className="cm-btn cm-btn-small"
                      disabled={busyKey !== null}
                      onClick={() => handleSetTrust(u, 'normal')}
                    >
                      {busyKey === `user-${u.id}` ? '处理中…' : '设为需审核'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="cm-box">
            <div className="cm-box-head">
              <span className="cm-dot cm-dot-normal" aria-hidden="true" />
              <strong>
                需审核访客（{autoApproveAll ? '当前全员免审生效中 · ' : ''}
                {normalList.length} 人）
              </strong>
            </div>
            {normalList.length === 0 ? (
              <p className="cm-empty">暂无普通访客</p>
            ) : (
              <ul className="cm-list">
                {normalList.map((u) => (
                  <li key={u.id} className="cm-item">
                    <div className="cm-user-meta">
                      <span className="cm-user-name">
                        {u.name}
                        {u.pendingCount > 0 && (
                          <span className="cm-pending-badge">{u.pendingCount} 条待审</span>
                        )}
                      </span>
                      <span className="cm-user-email">{u.email}</span>
                    </div>
                    <button
                      type="button"
                      className="cm-btn cm-btn-small cm-btn-promote"
                      disabled={busyKey !== null}
                      onClick={() => handleSetTrust(u, 'trusted')}
                    >
                      {busyKey === `user-${u.id}` ? '处理中…' : '设为免审'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
