'use client'

import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

type SourceCard = {
  title: string
  slug: string
  category: string
  excerpt: string
}

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: SourceCard[]
  mode?: 'llm' | 'local' | 'fallback'
}

type Props = {
  siteName: string
  articleCount: number
  hasApiKey: boolean
  modelName: string
  aiEnabled: boolean
  isSuperAdmin: boolean
  suggestedQuestions: string[]
}

const STORAGE_KEY = 'qidian-blog-ai-history-v1'
const MAX_STORED_MESSAGES = 24

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g
  let lastIdx = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index))
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key++} className="ai-inline-code">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key++}>{token.slice(1, -1)}</em>)
    }
    lastIdx = match.index + token.length
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx))
  }
  return nodes
}

function renderMarkdownBlocks(content: string): React.ReactNode {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push(
        <pre key={key++} className="ai-code-block" data-lang={lang || undefined}>
          <code>{codeLines.join('\n')}</code>
        </pre>,
      )
      continue
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      blocks.push(
        <p key={key++} className="ai-md-heading">
          {renderInlineMarkdown(headingMatch[2])}
        </p>,
      )
      i += 1
      continue
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: React.ReactNode[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(
          <li key={items.length}>
            {renderInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))}
          </li>,
        )
        i += 1
      }
      blocks.push(
        <ul key={key++} className="ai-md-list">
          {items}
        </ul>,
      )
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: React.ReactNode[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(
          <li key={items.length}>
            {renderInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}
          </li>,
        )
        i += 1
      }
      blocks.push(
        <ol key={key++} className="ai-md-list ai-md-list--ol">
          {items}
        </ol>,
      )
      continue
    }

    // Normal paragraph
    const paraLines: string[] = [trimmed]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(```|#{1,4}\s+|[-*+]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    blocks.push(
      <p key={key++} className="ai-md-p">
        {renderInlineMarkdown(paraLines.join('\n'))}
      </p>,
    )
  }

  return <div className="ai-md-body">{blocks}</div>
}

export function AiChatWorkspace({
  siteName,
  articleCount,
  hasApiKey,
  modelName,
  aiEnabled,
  isSuperAdmin,
  suggestedQuestions,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const messagesRef = useRef<HTMLDivElement>(null)

  // Restore conversation from browser localStorage (0 server storage/memory cost)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          setMessages(parsed.slice(-MAX_STORED_MESSAGES))
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      if (messages.length === 0) {
        window.localStorage.removeItem(STORAGE_KEY)
      } else {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)),
        )
      }
    } catch {
      // Ignore quota errors
    }
  }, [messages, hydrated])

  useEffect(() => {
    const el = messagesRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim()
    if (!question || loading || !aiEnabled) return

    setError(null)
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: question,
    }
    const nextHistory = [...messages, userMsg]
    setMessages(nextHistory)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/blog-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      })
      const data = (await res.json()) as {
        answer?: string
        sources?: SourceCard[]
        mode?: 'llm' | 'local' | 'fallback'
        error?: string
      }

      if (!res.ok) {
        setError(data.error || '请求失败，请稍后重试。')
        return
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: data.answer || '未获取到回复内容。',
          sources: data.sources ?? [],
          mode: data.mode,
        },
      ])
    } catch {
      setError('网络连接失败，请稍后再试。')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void sendQuestion(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void sendQuestion(input)
    }
  }

  if (!aiEnabled) {
    return (
      <section className="ai-panel ai-disabled">
        <p>站长已暂时关闭 AI 博客助手。</p>
        {isSuperAdmin && (
          <Link href="/admin/globals/site-settings" className="ai-admin-link">
            前往站点设置开启 ↗
          </Link>
        )}
      </section>
    )
  }

  return (
    <section className="ai-panel" aria-label="博客知识库对话区">
      <div className="ai-panel-top">
        <div className="ai-mode-pill">
          <span
            className={`ai-mode-dot${hasApiKey ? ' is-llm' : ' is-local'}`}
            aria-hidden="true"
          />
          <span>
            {hasApiKey ? `大模型知识库 · ${modelName}` : '本地知识检索模式（0 API 费用）'}
          </span>
        </div>

        <div className="ai-panel-top-right">
          <span className="ai-index-count">已索引 {articleCount} 篇公开文章</span>
          {messages.length > 0 && (
            <button
              type="button"
              className="ai-clear-btn"
              onClick={() => {
                setMessages([])
                setError(null)
              }}
            >
              清空对话
            </button>
          )}
        </div>
      </div>

      <div ref={messagesRef} className="ai-messages">
        {messages.length === 0 ? (
          <div className="ai-empty">
            <div className="ai-empty-badge" aria-hidden="true">
              ✦
            </div>
            <h2>向「{siteName}」知识库提问</h2>
            <p>
              我会先从已发布的公开文章里检索相关段落，再结合原文为你整理回答并附上参考链接。
            </p>

            {suggestedQuestions.length > 0 && (
              <div className="ai-suggestions" aria-label="推荐问题">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => void sendQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {!hasApiKey && isSuperAdmin && (
              <p className="ai-config-tip">
                当前未配置外部 API Key，正在使用免费的本地文章段落检索。
                <Link href="/admin/globals/site-settings">去站点设置配置模型接口 ↗</Link>
              </p>
            )}
          </div>
        ) : (
          <div className="ai-thread">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`ai-bubble-row ai-bubble-row--${msg.role}`}
              >
                <div className={`ai-bubble ai-bubble--${msg.role}`}>
                  {msg.role === 'assistant' ? (
                    renderMarkdownBlocks(msg.content)
                  ) : (
                    <div className="ai-bubble-text">{msg.content}</div>
                  )}

                  {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                    <div className="ai-sources" aria-label="参考文章">
                      <span className="ai-sources-label">参考文章</span>
                      <div className="ai-sources-grid">
                        {msg.sources.map((src) => (
                          <Link
                            key={src.slug}
                            href={`/posts/${encodeURIComponent(src.slug)}`}
                            className="ai-source-card"
                          >
                            <span className="ai-source-cat">{src.category}</span>
                            <span className="ai-source-title">{src.title}</span>
                            <span className="ai-source-arrow" aria-hidden="true">
                              →
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="ai-bubble-row ai-bubble-row--assistant">
                <div className="ai-bubble ai-bubble--assistant ai-bubble--loading">
                  <span className="ai-orbital-loader" aria-label="正在检索与思考">
                    <i className="ai-orbital-ring" />
                    <i className="ai-orbital-core" />
                  </span>
                  <span className="ai-loading-label">正在检索博客文章并整理回答…</span>
                </div>
              </div>
            )}

          </div>
        )}
      </div>

      {error && (
        <p className="ai-error" role="alert">
          {error}
        </p>
      )}

      <form className="ai-composer" onSubmit={handleSubmit}>
        <textarea
          className="ai-input"
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="问点关于博客文章的问题…"
          disabled={loading}
          maxLength={600}
        />
        <button
          type="submit"
          className={`ai-send-btn ai-plane-btn${loading ? ' is-flying' : ''}`}
          disabled={loading || !input.trim()}
          aria-label="发送提问"
        >
          <span className="ai-plane-stage" aria-hidden="true">
            <svg
              className="ai-plane-ico"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 2L11 13" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" />
            </svg>
          </span>
          <span>{loading ? '思考中' : '发送'}</span>
        </button>
      </form>
    </section>
  )
}
