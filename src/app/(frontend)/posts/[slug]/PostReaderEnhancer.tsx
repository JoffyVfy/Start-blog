'use client'

import { useEffect, useState } from 'react'

import { createHeadingSlugger, findHeadingByHash } from '@/lib/heading-slug'

type TocItem = {
  id: string
  text: string
  level: 1 | 2 | 3
}

const COPY_BTN_HTML = `
  <span class="copy-ico-stack" aria-hidden="true">
    <svg class="copy-ico copy-ico-clip" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2.5"></rect>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
    </svg>
    <svg class="copy-ico copy-ico-check" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <path class="copy-check-path" d="M4.5 12.75l5 5 10-10.5"></path>
    </svg>
  </span>
  <span class="copy-btn-label">复制</span>
`

export function PostReaderEnhancer() {
  const [toc, setToc] = useState<TocItem[]>([])
  const [activeId, setActiveId] = useState<string>('')

  useEffect(() => {
    const contentEl = document.querySelector<HTMLElement>('.post-content')
    if (!contentEl) {
      return
    }

    // 1. Scan headings and ensure GitHub/VS Code compatible anchor IDs
    const allHeadingEls = Array.from(
      contentEl.querySelectorAll<HTMLHeadingElement>('h1, h2, h3, h4, h5, h6'),
    )
    const nextHeadingId = createHeadingSlugger()
    allHeadingEls.forEach((el, idx) => {
      const text = (el.textContent || '').trim()
      if (!text) return
      if (!el.id) {
        el.id = nextHeadingId(text, idx + 1)
      }
    })

    const headingEls = allHeadingEls.filter((el) =>
      ['h1', 'h2', 'h3'].includes(el.tagName.toLowerCase()),
    )
    const items: TocItem[] = headingEls
      .map((el) => {
        const text = (el.textContent || '').trim()
        if (!text) return null
        const tag = el.tagName.toLowerCase()
        const level: 1 | 2 | 3 = tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3
        return { id: el.id, text, level }
      })
      .filter((item): item is TocItem => item !== null)

    setToc(items)
    if (items[0]) {
      setActiveId(items[0].id)
    }

    // 1b. Support in-article Markdown TOC anchor links (#...) smoothly
    const onContentClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]')
      if (!anchor) return
      const rawHash = anchor.getAttribute('href') || ''
      if (!rawHash || rawHash === '#') return
      const target = findHeadingByHash(contentEl, rawHash)
      if (!target) return
      e.preventDefault()
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      if (target.id) {
        setActiveId(target.id)
        try {
          window.history.replaceState(null, '', `#${encodeURIComponent(target.id)}`)
        } catch {
          // ignore history errors
        }
      }
    }
    contentEl.addEventListener('click', onContentClick)

    // Handle initial URL hash if user landed directly on an anchor
    if (window.location.hash && window.location.hash.length > 1) {
      const initialTarget = findHeadingByHash(contentEl, window.location.hash)
      if (initialTarget) {
        window.requestAnimationFrame(() => {
          initialTarget.scrollIntoView({ behavior: 'smooth', block: 'start' })
          if (initialTarget.id) setActiveId(initialTarget.id)
        })
      }
    }

    // 2. Inject morphing Copy Button into <pre> code blocks (in titlebar when framed)
    const preEls = Array.from(contentEl.querySelectorAll<HTMLPreElement>('pre'))
    const cleanupHandlers: Array<() => void> = [
      () => contentEl.removeEventListener('click', onContentClick),
    ]

    for (const pre of preEls) {
      const frame = pre.closest<HTMLElement>('.post-code-frame')
      const barRight = frame?.querySelector<HTMLElement>('.post-code-bar-right')
      if (pre.querySelector('.post-code-copy') || barRight?.querySelector('.post-code-copy')) {
        continue
      }
      pre.classList.add('post-code-block')
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = barRight ? 'post-code-copy is-in-bar' : 'post-code-copy'
      btn.innerHTML = COPY_BTN_HTML
      btn.setAttribute('aria-label', '复制代码')

      const labelEl = btn.querySelector<HTMLElement>('.copy-btn-label')
      let resetTimer: number | null = null

      const copyTextWithFallback = async (text: string): Promise<boolean> => {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(text)
            return true
          } catch {
            // Fall through to execCommand fallback (HTTP / iframe / mobile webview)
          }
        }
        try {
          const textarea = document.createElement('textarea')
          textarea.value = text
          textarea.setAttribute('readonly', '')
          textarea.style.position = 'fixed'
          textarea.style.top = '-9999px'
          textarea.style.left = '-9999px'
          textarea.style.opacity = '0'
          document.body.appendChild(textarea)
          textarea.focus()
          textarea.select()
          textarea.setSelectionRange(0, text.length)
          const ok = document.execCommand('copy')
          document.body.removeChild(textarea)
          return ok
        } catch {
          return false
        }
      }

      const onClick = async () => {
        const codeEl = pre.querySelector('code')
        const codeText = codeEl ? (codeEl.textContent ?? '') : (pre.textContent ?? '')
        const ok = await copyTextWithFallback(codeText.trimEnd())
        if (ok) {
          btn.classList.add('is-copied')
          if (labelEl) labelEl.textContent = '已复制'
          if (resetTimer) window.clearTimeout(resetTimer)
          resetTimer = window.setTimeout(() => {
            btn.classList.remove('is-copied')
            if (labelEl) labelEl.textContent = '复制'
          }, 1700)
        } else {
          if (labelEl) labelEl.textContent = '失败'
          if (resetTimer) window.clearTimeout(resetTimer)
          resetTimer = window.setTimeout(() => {
            if (labelEl) labelEl.textContent = '复制'
          }, 1400)
        }
      }

      btn.addEventListener('click', onClick)
      if (barRight) {
        barRight.appendChild(btn)
      } else {
        pre.appendChild(btn)
      }
      cleanupHandlers.push(() => {
        if (resetTimer) window.clearTimeout(resetTimer)
        btn.removeEventListener('click', onClick)
        btn.remove()
      })
    }

    // 3. Track active heading via IntersectionObserver
    let observer: IntersectionObserver | null = null
    if (headingEls.length > 0 && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
          if (visible[0]?.target.id) {
            setActiveId(visible[0].target.id)
          }
        },
        {
          rootMargin: '-12% 0px -72% 0px',
          threshold: [0, 1],
        },
      )
      for (const h of headingEls) {
        observer.observe(h)
      }
    }

    return () => {
      observer?.disconnect()
      for (const fn of cleanupHandlers) fn()
    }
  }, [])

  if (toc.length < 2) {
    return null
  }

  return (
    <aside className="post-toc" aria-label="文章目录">
      <p className="post-toc-title">目录</p>
      <ol className="post-toc-list">
        {toc.map((item) => (
          <li
            key={item.id}
            className={`post-toc-item level-${item.level}${activeId === item.id ? ' is-active' : ''}`}
          >
            <a
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault()
                const target = document.getElementById(item.id)
                if (target) {
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  setActiveId(item.id)
                }
              }}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  )
}
