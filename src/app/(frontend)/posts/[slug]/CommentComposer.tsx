'use client'

import { useActionState, useEffect, useRef, useState } from 'react'

import { MAX_COMMENT_LENGTH } from '@/lib/comment-format'
import { COMMENT_IMAGE_MAX_BYTES } from '@/lib/comment-media'
import { type CommentFormState, createCommentAction } from './actions'

const QUICK_EMOJIS = ['😀', '😂', '🤔', '👍', '🎉', '❤️', '🔥', '👀', '🚀', '💡'] as const

type CommentComposerProps = {
  articleId: number
  articleSlug: string
  autoApproved: boolean
  parentId?: number
  replyToName?: string
  onCancelReply?: () => void
}

export function CommentComposer({
  articleId,
  articleSlug,
  autoApproved,
  parentId,
  replyToName,
  onCancelReply,
}: CommentComposerProps) {
  const [content, setContent] = useState('')
  const [clientError, setClientError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [state, formAction, isPending] = useActionState<CommentFormState, FormData>(
    async (prevState, formData) => {
      const next = await createCommentAction(prevState, formData)
      if (next.nonce) {
        setContent('')
        setClientError(null)
        setFileName(null)
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return null
        })
        setFileInputKey((k) => k + 1)
      }
      return next
    },
    {},
  )

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const wrapSelection = (before: string, after: string, fallback: string) => {
    const el = textareaRef.current
    if (!el) {
      setContent((prev) => `${prev}${before}${fallback}${after}`)
      return
    }
    const start = el.selectionStart ?? content.length
    const end = el.selectionEnd ?? content.length
    const selected = content.slice(start, end) || fallback
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`
    setContent(next)
    requestAnimationFrame(() => {
      el.focus()
      const cursorStart = start + before.length
      el.setSelectionRange(cursorStart, cursorStart + selected.length)
    })
  }

  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current
    if (!el) {
      setContent((prev) => `${prev}${emoji}`)
      return
    }
    const start = el.selectionStart ?? content.length
    const end = el.selectionEnd ?? content.length
    const next = `${content.slice(0, start)}${emoji}${content.slice(end)}`
    setContent(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + emoji.length
      el.setSelectionRange(pos, pos)
    })
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setClientError(null)
    const file = e.target.files?.[0]
    if (!file) {
      setFileName(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
      return
    }

    if (file.size > COMMENT_IMAGE_MAX_BYTES) {
      setClientError('所选图片超过 2 MB 上限，请压缩后再试。')
      e.target.value = ''
      return
    }

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
    if (!allowed.includes(file.type)) {
      setClientError('仅支持 PNG、JPG、GIF 或 WebP 图片。')
      e.target.value = ''
      return
    }

    setFileName(file.name)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
  }

  const clearFile = () => {
    setFileName(null)
    setClientError(null)
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setFileInputKey((k) => k + 1)
  }

  const displayError = clientError || state.error

  return (
    <form action={formAction} className="comment-composer">
      <input type="hidden" name="articleId" value={articleId} />
      <input type="hidden" name="articleSlug" value={articleSlug} />
      {parentId != null && <input type="hidden" name="parentId" value={parentId} />}

      {replyToName ? (
        <div className="comment-reply-banner">
          <span>正在回复 @{replyToName}</span>
          {onCancelReply && (
            <button type="button" className="comment-link-btn" onClick={onCancelReply}>
              取消回复
            </button>
          )}
        </div>
      ) : onCancelReply ? (
        <div className="comment-reply-banner comment-reply-banner--main">
          <span>发表评论</span>
          <button type="button" className="comment-link-btn" onClick={onCancelReply}>
            收起
          </button>
        </div>
      ) : null}

      {displayError && (
        <p className="comment-feedback comment-feedback-error" role="alert">
          {displayError}
        </p>
      )}
      {state.success && !displayError && (
        <p className="comment-feedback comment-feedback-ok" role="status">
          {state.success}
        </p>
      )}

      <div className="comment-toolbar" role="toolbar" aria-label="评论格式工具">
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('**', '**', '粗体')}
          title="粗体"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('*', '*', '斜体')}
          title="斜体"
        >
          <em>I</em>
        </button>
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('__', '__', '下划线')}
          title="下划线"
        >
          <u>U</u>
        </button>
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('~~', '~~', '删除线')}
          title="删除线"
        >
          <del>S</del>
        </button>
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('`', '`', 'code')}
          title="行内代码"
        >
          {'</>'}
        </button>
        <button
          type="button"
          className="comment-tool-btn"
          onClick={() => wrapSelection('\n```\n', '\n```\n', 'console.log("hello")')}
          title="代码块"
        >
          代码块
        </button>
      </div>

      <div className="comment-emoji-bar" aria-label="快捷表情">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="comment-emoji-btn"
            onClick={() => insertEmoji(emoji)}
            aria-label={`插入表情 ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        name="content"
        className="comment-textarea"
        rows={parentId != null ? 3 : 4}
        maxLength={MAX_COMMENT_LENGTH}
        required
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={
          replyToName
            ? `回复 @${replyToName}…（支持 **粗体** *斜体* __下划线__ ~~删除线~~ \`代码\`）`
            : '写下你的想法…（支持 **粗体** *斜体* __下划线__ ~~删除线~~ `代码` 和 Emoji）'
        }
      />

      {previewUrl && (
        <div className="comment-upload-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="待上传配图预览" />
          <div className="comment-upload-meta">
            <span>{fileName}</span>
            <button type="button" className="comment-link-btn" onClick={clearFile}>
              移除图片
            </button>
          </div>
        </div>
      )}

      <div className="comment-composer-footer">
        <div className="comment-composer-left">
          <label className="comment-file-label">
            <span>上传配图</span>
            <input
              key={fileInputKey}
              type="file"
              name="image"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
            />
          </label>
          <span className="comment-hint">
            PNG/JPG/GIF/WebP ≤ 2 MB · {autoApproved ? '当前账号免审直发' : '发布后需经审核'}
          </span>
        </div>

        <button
          type="submit"
          className={`comment-submit-btn paper-plane-btn${isPending ? ' is-flying' : ''}`}
          disabled={isPending}
        >
          <span className="paper-plane-stage" aria-hidden="true">
            <svg
              className="paper-plane-ico"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 2L11 13" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" />
            </svg>
          </span>
          <span>{isPending ? '发送中…' : replyToName ? '发送回复' : '发表评论'}</span>
        </button>
      </div>
    </form>
  )
}
