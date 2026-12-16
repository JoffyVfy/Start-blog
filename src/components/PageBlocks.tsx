import { RichText } from '@payloadcms/richtext-lexical/react'
import Link from 'next/link'

import { PostCard } from '@/components/PostCard'
import { isVisibleArticleForHome, toPostCardData } from '@/lib/home-settings'
import { isExternalHttpHref, isSafeDemoPath, isSafeHref } from '@/lib/safe-url'
import type { Page } from '@/payload-types'
import './PageBlocks.css'

function hasMeaningfulChildren(node: unknown): boolean {
  if (!node || typeof node !== 'object') {
    return false
  }
  const record = node as { type?: unknown; text?: unknown; children?: unknown }
  if (typeof record.text === 'string' && record.text.trim().length > 0) {
    return true
  }
  if (record.type === 'upload' || record.type === 'horizontalrule') {
    return true
  }
  if (Array.isArray(record.children)) {
    return record.children.some((child) => hasMeaningfulChildren(child))
  }
  return false
}

export function hasRichTextContent(content: Page['content'] | null | undefined): boolean {
  if (!content || typeof content !== 'object' || !content.root) {
    return false
  }
  return hasMeaningfulChildren(content.root)
}

export function PageBlocks({
  blocks,
  includePrivate = false,
}: {
  blocks: Page['blocks']
  includePrivate?: boolean
}) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return null
  }

  return (
    <div className="page-blocks">
      {blocks.map((block, index) => {
        const key = block.id ?? `${block.blockType}-${index}`

        if (block.blockType === 'richTextBlock') {
          if (!hasRichTextContent(block.body)) {
            return null
          }
          return (
            <section key={key} className="post-container page-block-richtext">
              {block.heading?.trim() && (
                <h2 className="page-block-paper-heading">{block.heading.trim()}</h2>
              )}
              <div className="post-content">
                <RichText data={block.body} />
              </div>
            </section>
          )
        }

        if (block.blockType === 'imageBlock') {
          const media = typeof block.image === 'object' ? block.image : null
          if (!media?.url) {
            return null
          }
          const isWide = block.width === 'wide'
          return (
            <figure
              key={key}
              className={
                isWide ? 'page-block-figure page-block-figure-wide' : 'page-block-figure'
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media.url} alt={media.alt || block.caption?.trim() || ''} loading="lazy" />
              {block.caption?.trim() && <figcaption>{block.caption.trim()}</figcaption>}
            </figure>
          )
        }

        if (block.blockType === 'featuredPostsBlock') {
          const visiblePosts = (block.posts ?? [])
            .filter((item) => isVisibleArticleForHome(item, includePrivate))
            .map((item) => toPostCardData(item))

          if (visiblePosts.length === 0) {
            return null
          }

          return (
            <section key={key} className="page-block-section">
              <div className="page-block-header">
                {block.heading?.trim() && <h2>{block.heading.trim()}</h2>}
                {block.description?.trim() && <p>{block.description.trim()}</p>}
              </div>
              <div className="blog-grid">
                {visiblePosts.map((post) => (
                  <PostCard key={post.id} post={post} heading="h3" />
                ))}
              </div>
            </section>
          )
        }

        if (block.blockType === 'linkCardsBlock') {
          const validCards = (block.cards ?? []).filter(
            (card) => card?.title?.trim() && isSafeHref(card.href, true),
          )
          if (validCards.length === 0) {
            return null
          }

          return (
            <section key={key} className="page-block-section">
              {(block.heading?.trim() || block.description?.trim()) && (
                <div className="page-block-header">
                  {block.heading?.trim() && <h2>{block.heading.trim()}</h2>}
                  {block.description?.trim() && <p>{block.description.trim()}</p>}
                </div>
              )}
              <div className="page-link-grid">
                {validCards.map((card, cardIdx) => {
                  const href = card.href.trim()
                  const external = isExternalHttpHref(href)
                  const openNewTab = external && card.newTab !== false
                  const cardInner = (
                    <>
                      <div className="page-link-card-top">
                        <strong>{card.title.trim()}</strong>
                        {card.badge?.trim() && (
                          <span className="page-link-badge">{card.badge.trim()}</span>
                        )}
                      </div>
                      {card.description?.trim() && (
                        <p className="page-link-desc">{card.description.trim()}</p>
                      )}
                      <span className="page-link-arrow" aria-hidden="true">
                        {openNewTab ? '新窗口打开 ↗' : '前往 ↗'}
                      </span>
                    </>
                  )

                  if (external || href.startsWith('/demos/')) {
                    return (
                      <a
                        key={card.id ?? `${key}-card-${cardIdx}`}
                        href={href}
                        className="page-link-card"
                        {...(openNewTab
                          ? { target: '_blank', rel: 'noopener noreferrer' }
                          : {})}
                      >
                        {cardInner}
                      </a>
                    )
                  }

                  return (
                    <Link
                      key={card.id ?? `${key}-card-${cardIdx}`}
                      href={href}
                      className="page-link-card"
                    >
                      {cardInner}
                    </Link>
                  )
                })}
              </div>
            </section>
          )
        }

        if (block.blockType === 'localDemoBlock') {
          const demoPath = block.demoPath?.trim() ?? ''
          if (!isSafeDemoPath(demoPath)) {
            return null
          }
          const height =
            typeof block.height === 'number' && Number.isFinite(block.height)
              ? Math.min(900, Math.max(240, Math.round(block.height)))
              : 460

          return (
            <section key={key} className="page-block-section">
              {(block.heading?.trim() || block.description?.trim()) && (
                <div className="page-block-header">
                  {block.heading?.trim() && <h2>{block.heading.trim()}</h2>}
                  {block.description?.trim() && <p>{block.description.trim()}</p>}
                </div>
              )}
              <div className="page-demo-shell">
                <div className="page-demo-bar">
                  <span className="page-demo-tag">SANDBOX DEMO</span>
                  <span className="page-demo-path">{demoPath}</span>
                  <a href={demoPath} className="page-demo-open">
                    独立打开 ↗
                  </a>
                </div>
                <iframe
                  src={demoPath}
                  title={block.heading?.trim() || '本地互动展示'}
                  sandbox="allow-scripts"
                  loading="lazy"
                  style={{ height: `${height}px` }}
                  className="page-demo-frame"
                />
              </div>
            </section>
          )
        }

        return null
      })}
    </div>
  )
}
