'use client'

import { useForm, useFormFields } from '@payloadcms/ui'
import React, { useRef, useState } from 'react'

import { convertMarkdownToLexical } from '@/lib/markdown-to-lexical'

export function AdminMarkdownImporter() {
  const { dispatchFields } = useForm()
  const currentTitle = useFormFields(([fields]) => fields.title?.value as string | undefined)
  const [open, setOpen] = useState(false)
  const [markdown, setMarkdown] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const applyMarkdown = (raw: string, sourceLabel: string) => {
    const trimmed = raw.trim()
    if (!trimmed) {
      setStatus('请先粘贴 Markdown 内容或选择 .md 文件。')
      return
    }
    const result = convertMarkdownToLexical(trimmed)
    dispatchFields({
      type: 'UPDATE',
      path: 'content',
      value: result.lexical,
    })
    if (result.title && (!currentTitle || !currentTitle.trim())) {
      dispatchFields({
        type: 'UPDATE',
        path: 'title',
        value: result.title,
      })
    }
    if (result.excerpt) {
      dispatchFields({
        type: 'UPDATE',
        path: 'excerpt',
        value: result.excerpt,
      })
    }
    setStatus(`已从${sourceLabel}一键转换 ${result.lexical.root.children.length} 个区块并填入正文。`)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setMarkdown(text)
    applyMarkdown(text, `文件「${file.name}」`)
    e.target.value = ''
  }

  return (
    <div className="qd-md-importer">
      <div className="qd-md-bar">
        <div className="qd-md-bar-copy">
          <strong>Markdown 一键转换</strong>
          <span>上传 .md 文件或粘贴 Markdown，自动转为标题、列表与代码框</span>
        </div>
        <div className="qd-md-bar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="qd-md-btn qd-md-btn--ghost"
            onClick={() => fileInputRef.current?.click()}
          >
            上传 .md 文件
          </button>
          <button
            type="button"
            className="qd-md-btn qd-md-btn--primary"
            onClick={() => setOpen((prev) => !prev)}
          >
            {open ? '收起粘贴区' : '粘贴 Markdown'}
          </button>
        </div>
      </div>

      {status && <p className="qd-md-status">{status}</p>}

      {open && (
        <div className="qd-md-drawer">
          <textarea
            className="qd-md-textarea"
            rows={8}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder={'粘贴 Markdown 正文（支持 Frontmatter、# 标题、```cpp 代码块、引用、列表）…'}
          />
          <div className="qd-md-drawer-foot">
            <span className="qd-md-hint">转换后会覆盖当前正文内容；若标题为空会自动识别 H1 / Frontmatter。</span>
            <button
              type="button"
              className="qd-md-btn qd-md-btn--primary"
              onClick={() => applyMarkdown(markdown, '粘贴内容')}
            >
              一键转换并填入正文
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
