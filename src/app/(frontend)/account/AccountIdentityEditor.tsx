'use client'

import { useRouter } from 'next/navigation'
import React, { useRef, useState, useTransition } from 'react'

import { updateAvatarAction, updateNicknameInlineAction } from './actions'

type Props = {
  initialName: string
  initialAvatarUrl?: string | null
  email: string
  roleLabel: string
  trustLabel: string
}

function cropImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('无法解析该图片文件'))
      img.onload = () => {
        const size = 160
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('浏览器不支持画布处理'))
          return
        }
        const side = Math.min(img.width, img.height)
        const sx = (img.width - side) / 2
        const sy = (img.height - side) / 2
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)

        let out = canvas.toDataURL('image/webp', 0.86)
        if (!out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/jpeg', 0.86)
        }
        resolve(out)
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

export function AccountIdentityEditor({
  initialName,
  initialAvatarUrl,
  email,
  roleLabel,
  trustLabel,
}: Props) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initialName)
  const [draftName, setDraftName] = useState(initialName)
  const [editingName, setEditingName] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || '')
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const displayName = name.trim() || '未设置昵称'
  const avatarChar = Array.from(displayName)[0]?.toUpperCase() || 'U'

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text })
    window.setTimeout(() => {
      setStatusMsg((cur) => (cur?.text === text ? null : cur))
    }, 2400)
  }

  const startEditName = () => {
    setDraftName(name)
    setEditingName(true)
  }

  const commitName = () => {
    const trimmed = draftName.trim()
    setEditingName(false)
    if (!trimmed || trimmed === name.trim()) {
      setDraftName(name)
      return
    }
    setName(trimmed)
    startTransition(async () => {
      const res = await updateNicknameInlineAction(trimmed)
      if (res.error) {
        setName(initialName)
        showNotice('err', res.error)
      } else {
        showNotice('ok', res.success || '昵称已保存')
        router.refresh()
      }
    })
  }

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showNotice('err', '请选择图片文件')
      return
    }
    try {
      const dataUrl = await cropImageToAvatarDataUrl(file)
      setAvatarUrl(dataUrl)
      startTransition(async () => {
        const res = await updateAvatarAction(dataUrl)
        if (res.error) {
          setAvatarUrl(initialAvatarUrl || '')
          showNotice('err', res.error)
        } else {
          showNotice('ok', res.success || '头像已更新')
          router.refresh()
        }
      })
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : '头像处理失败')
    }
  }

  const handleResetAvatar = () => {
    setAvatarUrl('')
    startTransition(async () => {
      const res = await updateAvatarAction('')
      if (res.error) {
        setAvatarUrl(initialAvatarUrl || '')
        showNotice('err', res.error)
      } else {
        showNotice('ok', res.success || '已恢复默认头像')
        router.refresh()
      }
    })
  }

  return (
    <div className="account-identity">
      <div className="account-avatar-wrap">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarFile}
          style={{ display: 'none' }}
        />
        <button
          type="button"
          className="account-avatar account-avatar-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={isPending}
          title="点击更换自定义头像"
          aria-label="点击更换自定义头像"
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="account-avatar-img" />
          ) : (
            <span>{avatarChar}</span>
          )}
          <span className="account-avatar-overlay" aria-hidden="true">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
            <span>更换</span>
          </span>
        </button>
        {avatarUrl && (
          <button
            type="button"
            className="account-avatar-reset"
            onClick={handleResetAvatar}
            disabled={isPending}
            title="恢复默认首字头像"
          >
            恢复默认
          </button>
        )}
      </div>

      <div className="account-identity-copy">
        {editingName ? (
          <div className="account-name-edit-row">
            <input
              type="text"
              className="account-name-inline-input"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitName()
                } else if (e.key === 'Escape') {
                  setDraftName(name)
                  setEditingName(false)
                }
              }}
              maxLength={40}
              autoFocus
              aria-label="编辑显示昵称"
            />
            <span className="account-name-hint">Enter 保存 · Esc 取消</span>
          </div>
        ) : (
          <div className="account-name-display-row">
            <h2
              className="account-name-editable"
              onDoubleClick={startEditName}
              title="双击修改昵称"
            >
              {displayName}
            </h2>
          </div>
        )}

        <p className="account-email">{email}</p>

        <div className="account-badges">
          <span className="account-badge account-badge-accent">{roleLabel}</span>
          <span className="account-badge">{trustLabel}</span>
          {statusMsg && (
            <span className={`account-inline-toast is-${statusMsg.type}`}>{statusMsg.text}</span>
          )}
        </div>
      </div>
    </div>
  )
}
