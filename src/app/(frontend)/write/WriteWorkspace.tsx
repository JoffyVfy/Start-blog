'use client'

import Link from 'next/link'
import React, { useActionState, useEffect, useRef, useState } from 'react'

import { isGfmTableStart, parseGfmTableAt } from '@/lib/gfm-table'
import { createHeadingSlugger, findHeadingByHash } from '@/lib/heading-slug'
import {
  clampImageWidth,
  normalizeImageAlign,
  parseImageLayoutFromUrl,
  type ImageAlign,
} from '@/lib/image-layout'
import { htmlToMarkdown, markdownToHtml } from '@/lib/markdown-html'

import { ImageCropModal, type ImageEditApplyPayload } from './ImageCropModal'

import {
  createCategoryFromWriteAction,
  createTagFromWriteAction,
  publishFromWritePageAction,
  type WritePublishState,
} from './actions'

type OptionItem = {
  id: number
  name: string
}

export type InitialEditArticle = {
  id: number
  slug: string
  title: string
  markdown: string
  categoryId: string
  tagIds: number[]
  visibility: 'public' | 'private'
  isPinned: boolean
}

type Props = {
  categories: OptionItem[]
  tags: OptionItem[]
  initialEdit?: InitialEditArticle
}

const DRAFT_STORAGE_KEY = 'qidian-write-draft-v1'

function handlePreviewAnchorClick(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
  if (!href.startsWith('#')) return
  e.preventDefault()
  const previewRoot = e.currentTarget.closest('.write-preview-body')
  if (!previewRoot) return
  const target = findHeadingByHash(previewRoot, href)
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function renderInlinePreview(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const tokenRe =
    /(`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/|#)[^)\s]+\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/g
  let lastIdx = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) nodes.push(text.slice(lastIdx, match.index))
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key++} className="write-pv-inline-code">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch) {
        const [, label, href] = linkMatch
        const isAnchor = href.startsWith('#')
        const isExternal = href.startsWith('http')
        nodes.push(
          <a
            key={key++}
            href={href}
            className="write-pv-link"
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            onClick={isAnchor ? (e) => handlePreviewAnchorClick(e, href) : undefined}
          >
            {label}
          </a>,
        )
      } else {
        nodes.push(token)
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(<del key={key++}>{token.slice(2, -2)}</del>)
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key++}>{token.slice(1, -1)}</em>)
    }
    lastIdx = match.index + token.length
  }
  if (lastIdx < text.length) nodes.push(text.slice(lastIdx))
  return nodes
}

function renderMarkdownPreview(md: string): React.ReactNode {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const blocks: React.ReactNode[] = []
  const nextHeadingId = createHeadingSlugger()
  let headingCounter = 0
  let i = 0
  let key = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      i += 1
      continue
    }
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'TEXT'
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push(
        <div key={key++} className="write-pv-code-frame">
          <div className="write-pv-code-bar">
            <span className="write-pv-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="write-pv-lang">{lang.toUpperCase()}</span>
          </div>
          <pre className="write-pv-pre">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>,
      )
      continue
    }
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (imgMatch) {
      const [, alt, rawSrc] = imgMatch
      const layout = parseImageLayoutFromUrl(rawSrc)
      blocks.push(
        <figure
          key={key++}
          className={`write-pv-figure is-align-${layout.align}${layout.width !== null ? ' has-custom-width' : ''}`}
          style={layout.width !== null ? { width: `${layout.width}%` } : undefined}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={layout.cleanUrl} alt={alt || '图片'} loading="lazy" />
          {alt && alt !== '图片' && <figcaption>{alt}</figcaption>}
        </figure>,
      )
      i += 1
      continue
    }
    // GFM Table
    const tableParsed = parseGfmTableAt(lines, i)
    if (tableParsed) {
      const { table, nextIndex } = tableParsed
      blocks.push(
        <div key={key++} className="write-pv-table-wrap">
          <table className="write-pv-table">
            <thead>
              <tr>
                {table.headers.map((header, colIdx) => {
                  const align = table.alignments[colIdx] ?? undefined
                  return (
                    <th key={colIdx} style={align ? { textAlign: align } : undefined}>
                      {renderInlinePreview(header)}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {row.map((cell, colIdx) => {
                    const align = table.alignments[colIdx] ?? undefined
                    return (
                      <td key={colIdx} style={align ? { textAlign: align } : undefined}>
                        {renderInlinePreview(cell)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      i = nextIndex
      continue
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="write-pv-hr" />)
      i += 1
      continue
    }
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (hMatch) {
      const level = hMatch[1].length
      headingCounter += 1
      const headingId = nextHeadingId(hMatch[2], headingCounter)
      const content = renderInlinePreview(hMatch[2])
      if (level === 1) blocks.push(<h1 key={key++} id={headingId}>{content}</h1>)
      else if (level === 2) blocks.push(<h2 key={key++} id={headingId}>{content}</h2>)
      else if (level === 3) blocks.push(<h3 key={key++} id={headingId}>{content}</h3>)
      else blocks.push(<h4 key={key++} id={headingId}>{content}</h4>)
      i += 1
      continue
    }
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      blocks.push(
        <blockquote key={key++} className="write-pv-quote">
          {quoteLines.map((ql, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInlinePreview(ql)}
            </React.Fragment>
          ))}
        </blockquote>,
      )
      continue
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: React.ReactNode[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(
          <li key={items.length}>
            {renderInlinePreview(lines[i].trim().replace(/^[-*+]\s+/, ''))}
          </li>,
        )
        i += 1
      }
      blocks.push(<ul key={key++}>{items}</ul>)
      continue
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: React.ReactNode[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(
          <li key={items.length}>
            {renderInlinePreview(lines[i].trim().replace(/^\d+\.\s+/, ''))}
          </li>,
        )
        i += 1
      }
      blocks.push(<ol key={key++}>{items}</ol>)
      continue
    }
    const pLines: string[] = [trimmed]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(```|#{1,4}\s+|>|[-*+]\s+|\d+\.\s+|-{3,}$)/.test(lines[i].trim()) &&
      !isGfmTableStart(lines, i)
    ) {
      pLines.push(lines[i].trim())
      i += 1
    }
    blocks.push(
      <p key={key++}>
        {pLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInlinePreview(pl)}
          </React.Fragment>
        ))}
      </p>,
    )
  }

  return blocks.length > 0 ? (
    blocks
  ) : (
    <p className="write-pv-empty">正文还是空的，切回「写作」开始输入吧。</p>
  )
}

export function WriteWorkspace({
  categories: initialCategories,
  tags: initialTags,
  initialEdit,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(initialEdit?.id ?? null)
  const [title, setTitle] = useState(initialEdit?.title ?? '')
  const [markdown, setMarkdown] = useState(initialEdit?.markdown ?? '')
  const [categories, setCategories] = useState<OptionItem[]>(initialCategories)
  const [tags, setTags] = useState<OptionItem[]>(initialTags)
  const [categoryId, setCategoryId] = useState<string>(initialEdit?.categoryId ?? '')
  const [addingCat, setAddingCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [addingTag, setAddingTag] = useState(false)
  const [newTagName, setNewTagName] = useState('')
  const [taxonomyBusy, setTaxonomyBusy] = useState(false)
  const [taxonomyMsg, setTaxonomyMsg] = useState<string | null>(null)
  const [selectedTags, setSelectedTags] = useState<number[]>(initialEdit?.tagIds ?? [])
  const [visibility, setVisibility] = useState<'public' | 'private'>(
    initialEdit?.visibility ?? 'public',
  )
  const [isPinned, setIsPinned] = useState(initialEdit?.isPinned ?? false)
  const [mode, setMode] = useState<'visual' | 'markdown' | 'preview'>('visual')
  const [hydrated, setHydrated] = useState(false)
  const [intent, setIntent] = useState<'draft' | 'published'>('published')
  const [uploadingImg, setUploadingImg] = useState(false)
  const [mobileCatOpen, setMobileCatOpen] = useState(false)
  const [mobileTagOpen, setMobileTagOpen] = useState(false)
  const [selectedImgState, setSelectedImgState] = useState<{
    src: string
    alt: string
    align: ImageAlign
    width: number | null
  } | null>(null)
  const [imgBox, setImgBox] = useState<{
    top: number
    left: number
    width: number
    height: number
    stageWidth: number
  } | null>(null)
  const [resizingPct, setResizingPct] = useState<number | null>(null)
  const [cropOpen, setCropOpen] = useState(false)
  const [croppingBusy, setCroppingBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const visualRef = useRef<HTMLDivElement>(null)
  const visualStageRef = useRef<HTMLDivElement>(null)
  const selectedImgElRef = useRef<HTMLImageElement | null>(null)
  const lastImgTapRef = useRef<{ img: HTMLImageElement; time: number } | null>(null)
  const resizeDragRef = useRef<{
    side: 'left' | 'right' | 'br'
    startX: number
    startImgWidth: number
    editorWidth: number
    align: ImageAlign
  } | null>(null)
  const visualSyncedMdRef = useRef<string>(initialEdit?.markdown ?? '')

  const [state, formAction, isPending] = useActionState<WritePublishState, FormData>(
    async (prev, fd) => {
      const res = await publishFromWritePageAction(prev, fd)
      if (res.success && !editingId) {
        try {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY)
        } catch {
          // ignore
        }
        setTitle('')
        setMarkdown('')
        setSelectedTags([])
        setIsPinned(false)
      }
      return res
    },
    {},
  )

  useEffect(() => {
    if (initialEdit) {
      setHydrated(true)
      return
    }
    try {
      const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as { title?: string; markdown?: string }
        if (typeof parsed.title === 'string') setTitle(parsed.title)
        if (typeof parsed.markdown === 'string') setMarkdown(parsed.markdown)
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true)
    }
  }, [initialEdit])

  useEffect(() => {
    if (!hydrated || editingId) return
    try {
      if (!title && !markdown) {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY)
      } else {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ title, markdown }))
      }
    } catch {
      // ignore
    }
  }, [title, markdown, hydrated, editingId])

  useEffect(() => {
    if (mode === 'visual' && visualRef.current && hydrated) {
      const html = markdownToHtml(markdown)
      if (visualRef.current.innerHTML !== html && visualSyncedMdRef.current !== markdown) {
        visualRef.current.innerHTML = html
        visualSyncedMdRef.current = markdown
      } else if (!visualRef.current.innerHTML && markdown) {
        visualRef.current.innerHTML = html
        visualSyncedMdRef.current = markdown
      }
    }
  }, [mode, hydrated, markdown])

  const measureSelectedImage = () => {
    const img = selectedImgElRef.current
    const stage = visualStageRef.current
    if (!img || !stage || !visualRef.current?.contains(img)) {
      setImgBox(null)
      return
    }
    const imgRect = img.getBoundingClientRect()
    const stageRect = stage.getBoundingClientRect()
    setImgBox({
      top: imgRect.top - stageRect.top,
      left: imgRect.left - stageRect.left,
      width: imgRect.width,
      height: imgRect.height,
      stageWidth: stageRect.width,
    })
  }

  useEffect(() => {
    if (!selectedImgState) return
    const onResize = () => measureSelectedImage()
    const onKeyDown = (e: KeyboardEvent) => {
      if (cropOpen) return
      const activeTag = document.activeElement?.tagName.toLowerCase()
      if (activeTag === 'input' || activeTag === 'textarea') return
      if (e.key === 'Escape') {
        e.preventDefault()
        clearSelectedImage()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        // 仅当选区不在文字里（光标未聚焦正文输入）或直接按 Delete 时删除图片
        const sel = window.getSelection()
        if (!sel || sel.isCollapsed || sel.toString() === '') {
          e.preventDefault()
          deleteSelectedImage()
        }
      }
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [selectedImgState, cropOpen])

  const clearSelectedImage = () => {
    if (selectedImgElRef.current) {
      selectedImgElRef.current.classList.remove('is-img-selected')
      selectedImgElRef.current = null
    }
    setSelectedImgState(null)
    setImgBox(null)
    setResizingPct(null)
  }

  const syncVisualToMarkdown = () => {
    const el = visualRef.current
    if (!el) return
    const nextMd = htmlToMarkdown(el)
    visualSyncedMdRef.current = nextMd
    setMarkdown(nextMd)
  }

  const handleModeSwitch = (nextMode: 'visual' | 'markdown' | 'preview') => {
    clearSelectedImage()
    if (mode === 'visual') {
      syncVisualToMarkdown()
    }
    setMode(nextMode)
  }

  const selectVisualImage = (img: HTMLImageElement) => {
    if (selectedImgElRef.current && selectedImgElRef.current !== img) {
      selectedImgElRef.current.classList.remove('is-img-selected')
    }
    img.classList.add('is-img-selected')
    selectedImgElRef.current = img
    const rawSrc = img.getAttribute('src') || ''
    const parsed = parseImageLayoutFromUrl(rawSrc)
    const align = normalizeImageAlign(img.getAttribute('data-align') || parsed.align)
    const width = img.hasAttribute('data-width')
      ? clampImageWidth(img.getAttribute('data-width'))
      : parsed.width
    setSelectedImgState({
      src: parsed.cleanUrl,
      alt: img.getAttribute('alt') || '图片',
      align,
      width,
    })
    window.requestAnimationFrame(() => measureSelectedImage())
  }

  const handleVisualClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target
    if (target instanceof HTMLImageElement && visualRef.current?.contains(target)) {
      e.stopPropagation()
      const now = Date.now()
      const prev = lastImgTapRef.current
      selectVisualImage(target)
      if (prev && prev.img === target && now - prev.time < 340) {
        lastImgTapRef.current = null
        setCropOpen(true)
      } else {
        lastImgTapRef.current = { img: target, time: now }
      }
      return
    }
    lastImgTapRef.current = null
    if (selectedImgElRef.current) {
      clearSelectedImage()
    }
  }

  const updateSelectedImageLayout = (patch: { align?: ImageAlign; width?: number | null }) => {
    const img = selectedImgElRef.current
    if (!img || !visualRef.current?.contains(img)) {
      clearSelectedImage()
      return
    }
    const nextAlign = patch.align ?? selectedImgState?.align ?? 'center'
    const nextWidth =
      patch.width !== undefined ? clampImageWidth(patch.width) : (selectedImgState?.width ?? null)
    img.setAttribute('data-align', nextAlign)
    if (nextWidth !== null) {
      img.setAttribute('data-width', String(nextWidth))
      img.style.width = `${nextWidth}%`
    } else {
      img.removeAttribute('data-width')
      img.style.removeProperty('width')
    }
    setSelectedImgState((prev) =>
      prev ? { ...prev, align: nextAlign, width: nextWidth } : prev,
    )
    window.requestAnimationFrame(() => measureSelectedImage())
    syncVisualToMarkdown()
  }

  const handleResizeHandleDown = (
    side: 'left' | 'right' | 'br',
    e: React.PointerEvent<HTMLSpanElement>,
  ) => {
    const img = selectedImgElRef.current
    const editor = visualRef.current
    if (!img || !editor || !editor.contains(img)) return
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const imgRect = img.getBoundingClientRect()
    const editorRect = editor.getBoundingClientRect()
    if (!editorRect.width) return
    resizeDragRef.current = {
      side,
      startX: e.clientX,
      startImgWidth: imgRect.width,
      editorWidth: editorRect.width,
      align: selectedImgState?.align ?? 'center',
    }
    setResizingPct(clampImageWidth((imgRect.width / editorRect.width) * 100) ?? 100)
  }

  const handleResizeHandleMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const drag = resizeDragRef.current
    const img = selectedImgElRef.current
    if (!drag || !img) return
    e.preventDefault()
    const dx = e.clientX - drag.startX
    let deltaW = dx
    if (drag.side === 'left') {
      deltaW = drag.align === 'center' ? -dx * 2 : -dx
    } else {
      deltaW = drag.align === 'center' ? dx * 2 : dx
    }
    const nextPct = clampImageWidth(((drag.startImgWidth + deltaW) / drag.editorWidth) * 100)
    if (nextPct === null) return
    img.setAttribute('data-width', String(nextPct))
    img.style.width = `${nextPct}%`
    setResizingPct(nextPct)
    setSelectedImgState((prev) => (prev ? { ...prev, width: nextPct } : prev))
    measureSelectedImage()
  }

  const handleResizeHandleUp = () => {
    if (!resizeDragRef.current) return
    resizeDragRef.current = null
    setResizingPct(null)
    measureSelectedImage()
    syncVisualToMarkdown()
  }

  const moveSelectedImage = (direction: 'up' | 'down') => {
    const root = visualRef.current
    const img = selectedImgElRef.current
    if (!root || !img || !root.contains(img)) {
      clearSelectedImage()
      return
    }
    let block: HTMLElement | null = img
    while (block && block.parentElement && block.parentElement !== root) {
      block = block.parentElement
    }
    if (!block || block.parentElement !== root) return

    if (direction === 'up') {
      const prev = block.previousElementSibling
      if (!prev) return
      root.insertBefore(block, prev)
    } else {
      const next = block.nextElementSibling
      if (!next) return
      root.insertBefore(next, block)
    }
    img.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    window.requestAnimationFrame(() => measureSelectedImage())
    syncVisualToMarkdown()
  }

  const deleteSelectedImage = () => {
    const root = visualRef.current
    const img = selectedImgElRef.current
    if (!root || !img || !root.contains(img)) {
      clearSelectedImage()
      return
    }
    const parent = img.parentElement
    img.remove()
    if (
      parent &&
      parent !== root &&
      parent.tagName.toLowerCase() === 'p' &&
      !parent.textContent?.trim() &&
      !parent.querySelector('img')
    ) {
      parent.remove()
    }
    clearSelectedImage()
    syncVisualToMarkdown()
  }

  const handleApplyImageEdit = async ({ caption, file }: ImageEditApplyPayload) => {
    const img = selectedImgElRef.current
    if (!img || !visualRef.current?.contains(img)) {
      setCropOpen(false)
      clearSelectedImage()
      return
    }
    const nextAlt = caption || '图片'
    if (!file) {
      img.setAttribute('alt', nextAlt)
      setSelectedImgState((prev) => (prev ? { ...prev, alt: nextAlt } : prev))
      setCropOpen(false)
      syncVisualToMarkdown()
      return
    }
    setCroppingBusy(true)
    setTaxonomyMsg(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/write-media', {
        method: 'POST',
        body: fd,
      })
      const data = (await res.json()) as { url?: string; alt?: string; error?: string }
      if (!res.ok || !data.url) {
        setTaxonomyMsg(data.error || '裁剪图片上传失败，请重试。')
        return
      }
      img.setAttribute('src', data.url)
      img.setAttribute('alt', nextAlt)
      setSelectedImgState((prev) =>
        prev
          ? {
              ...prev,
              src: data.url!,
              alt: nextAlt,
            }
          : prev,
      )
      setCropOpen(false)
      window.requestAnimationFrame(() => measureSelectedImage())
      syncVisualToMarkdown()
    } catch {
      setTaxonomyMsg('裁剪图片上传失败，请检查网络连接。')
    } finally {
      setCroppingBusy(false)
    }
  }

  const execVisualCommand = (cmd: string, value?: string) => {
    const el = visualRef.current
    if (!el) return
    el.focus()
    if (cmd === 'code') {
      const sel = window.getSelection()
      const selectedText = sel?.toString() || ''
      if (selectedText.includes('\n')) {
        document.execCommand(
          'insertHTML',
          false,
          `<pre><code>${selectedText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>`,
        )
      } else if (selectedText) {
        document.execCommand(
          'insertHTML',
          false,
          `<code>${selectedText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code>`,
        )
      } else {
        document.execCommand('insertHTML', false, '<pre><code>// 在此输入代码\n</code></pre>')
      }
      syncVisualToMarkdown()
      return
    }
    if (cmd === 'createLink') {
      const url = window.prompt('请输入链接地址（https://...）：', 'https://')
      if (!url || !url.trim()) return
      document.execCommand('createLink', false, url.trim())
      syncVisualToMarkdown()
      return
    }
    if (cmd === 'formatBlock' && value && /^H[1-3]$/i.test(value)) {
      const currentBlock = document.queryCommandValue('formatBlock')
      const target =
        currentBlock && currentBlock.toUpperCase() === value.toUpperCase() ? 'P' : value
      document.execCommand('formatBlock', false, target)
      syncVisualToMarkdown()
      return
    }
    document.execCommand(cmd, false, value)
    syncVisualToMarkdown()
  }

  const insertSnippetAtCursor = (snippet: string) => {
    const el = editorRef.current
    if (!el) {
      setMarkdown((prev) => (prev ? `${prev}\n\n${snippet}` : snippet))
      return
    }
    const start = el.selectionStart ?? markdown.length
    const end = el.selectionEnd ?? markdown.length
    const before = markdown.slice(0, start)
    const after = markdown.slice(end)
    const padBefore = before && !before.endsWith('\n') ? '\n\n' : ''
    const padAfter = after && !after.startsWith('\n') ? '\n\n' : ''
    const next = `${before}${padBefore}${snippet}${padAfter}${after}`
    setMarkdown(next)
    window.requestAnimationFrame(() => {
      const pos = before.length + padBefore.length + snippet.length
      el.focus()
      el.setSelectionRange(pos, pos)
    })
  }

  const uploadAndInsertImage = async (file: File) => {
    if (uploadingImg) return
    setUploadingImg(true)
    setTaxonomyMsg(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/write-media', {
        method: 'POST',
        body: fd,
      })
      const data = (await res.json()) as { url?: string; alt?: string; error?: string }
      if (!res.ok || !data.url) {
        setTaxonomyMsg(data.error || '图片上传失败，请重试。')
        return
      }
      if (mode === 'visual' && visualRef.current) {
        visualRef.current.focus()
        const safeSrc = data.url.replace(/"/g, '&quot;')
        const safeAlt = (data.alt || '图片').replace(/"/g, '&quot;')
        document.execCommand(
          'insertHTML',
          false,
          `<p data-img-block="1"><img src="${safeSrc}" alt="${safeAlt}" data-align="center"></p><p><br></p>`,
        )
        syncVisualToMarkdown()
      } else {
        insertSnippetAtCursor(`![${data.alt || '图片'}](${data.url})`)
      }
    } catch {
      setTaxonomyMsg('图片上传失败，请检查网络连接。')
    } finally {
      setUploadingImg(false)
    }
  }

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) {
      void uploadAndInsertImage(file)
    }
  }

  const handleEditorPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || [])
    const imgItem = items.find((item) => item.type.startsWith('image/'))
    if (!imgItem) return
    const file = imgItem.getAsFile()
    if (!file) return
    e.preventDefault()
    void uploadAndInsertImage(file)
  }

  const handleVisualPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || [])
    const imgItem = items.find((item) => item.type.startsWith('image/'))
    if (imgItem) {
      const file = imgItem.getAsFile()
      if (file) {
        e.preventDefault()
        void uploadAndInsertImage(file)
        return
      }
    }
    window.requestAnimationFrame(() => syncVisualToMarkdown())
  }

  const handleSwitchToNew = () => {
    setEditingId(null)
    setTitle('')
    setMarkdown('')
    visualSyncedMdRef.current = ''
    if (visualRef.current) visualRef.current.innerHTML = ''
    setCategoryId('')
    setSelectedTags([])
    setVisibility('public')
    setIsPinned(false)
    setTaxonomyMsg(null)
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/write')
    }
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setMarkdown(text)
    if (visualRef.current) {
      visualRef.current.innerHTML = markdownToHtml(text)
      visualSyncedMdRef.current = text
    }
    if (!title.trim()) {
      const fmTitle = text.match(/^---\r?\n[\s\S]*?title\s*:\s*["']?([^"'\r\n]+)["']?/i)
      const h1Title = text.match(/^#\s+(.+)$/m)
      const guess = fmTitle?.[1]?.trim() || h1Title?.[1]?.trim() || file.name.replace(/\.[^.]+$/, '')
      setTitle(guess)
    }
    e.target.value = ''
  }

  const toggleTag = (id: number) => {
    setSelectedTags((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim()
    if (!trimmed || taxonomyBusy) return
    setTaxonomyBusy(true)
    setTaxonomyMsg(null)
    const res = await createCategoryFromWriteAction(trimmed)
    setTaxonomyBusy(false)
    if (res.error) {
      setTaxonomyMsg(res.error)
      return
    }
    if (res.item) {
      const created = res.item
      setCategories((prev) =>
        prev.some((c) => c.id === created.id) ? prev : [...prev, created],
      )
      setCategoryId(String(created.id))
      setNewCatName('')
      setAddingCat(false)
    }
  }

  const handleCreateTag = async () => {
    const trimmed = newTagName.trim()
    if (!trimmed || taxonomyBusy) return
    setTaxonomyBusy(true)
    setTaxonomyMsg(null)
    const res = await createTagFromWriteAction(trimmed)
    setTaxonomyBusy(false)
    if (res.error) {
      setTaxonomyMsg(res.error)
      return
    }
    if (res.item) {
      const created = res.item
      setTags((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]))
      setSelectedTags((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]))
      setNewTagName('')
      setAddingTag(false)
    }
  }

  const wordCount = markdown.replace(/\s+/g, '').length
  const currentCategoryName =
    categories.find((c) => String(c.id) === categoryId)?.name || '未分类'

  return (
    <form action={formAction} className="write-studio">
      {editingId && <input type="hidden" name="articleId" value={editingId} />}
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="visibility" value={visibility} />
      <input type="hidden" name="isPinned" value={isPinned ? '1' : '0'} />
      <input type="hidden" name="categoryId" value={categoryId} />
      {selectedTags.map((id) => (
        <input key={id} type="hidden" name="tagIds" value={id} />
      ))}

      {/* Top Toolbar */}
      <div className="write-toolbar">
        <div
          className="write-mode-tabs write-mode-tabs--3"
          role="tablist"
          aria-label="编辑模式"
          style={
            {
              '--seg-idx': mode === 'visual' ? 0 : mode === 'markdown' ? 1 : 2,
            } as React.CSSProperties
          }
        >
          <span className="write-mode-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'visual'}
            className={mode === 'visual' ? 'is-active' : ''}
            onClick={() => handleModeSwitch('visual')}
          >
            可视化
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markdown'}
            className={mode === 'markdown' ? 'is-active' : ''}
            onClick={() => handleModeSwitch('markdown')}
          >
            Markdown
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            className={mode === 'preview' ? 'is-active' : ''}
            onClick={() => handleModeSwitch('preview')}
          >
            预览
          </button>
        </div>

        <div className="write-toolbar-right">
          {editingId && (
            <button type="button" className="write-ghost-btn" onClick={handleSwitchToNew}>
              + 写新文章
            </button>
          )}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageFileChange}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="write-ghost-btn"
            disabled={uploadingImg}
            onClick={() => imageInputRef.current?.click()}
            title="上传图片（也支持在编辑框直接 Ctrl+V 粘贴截图）"
          >
            {uploadingImg ? '传图中…' : '插图'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="write-ghost-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            导入 .md
          </button>
          <button
            type="submit"
            className="write-ghost-btn"
            disabled={isPending}
            onClick={() => setIntent('draft')}
          >
            {isPending && intent === 'draft' ? '保存中…' : '存为草稿'}
          </button>
          <button
            type="submit"
            className="write-publish-btn"
            disabled={isPending}
            onClick={() => setIntent('published')}
          >
            {isPending && intent === 'published'
              ? editingId
                ? '更新中…'
                : '发布中…'
              : editingId
                ? '保存更新'
                : '立即发布'}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {state.error && (
        <p className="write-banner write-banner--err" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <div className="write-banner write-banner--ok" role="status">
          <span>{state.success}</span>
          <div className="write-banner-links">
            {state.status === 'published' && state.articleSlug && (
              <Link href={`/posts/${encodeURIComponent(state.articleSlug)}`}>查看文章 →</Link>
            )}
            {state.articleId && (
              <Link href={`/admin/collections/articles/${state.articleId}`}>后台精修 ↗</Link>
            )}
          </div>
        </div>
      )}

      {/* Mobile Compact Collapsible Bar (<=760px only) */}
      <div className="write-mobile-meta-bar" aria-label="文章分类与标签快捷栏">
        <button
          type="button"
          className={`write-mobile-pill${mobileCatOpen ? ' is-open' : ''}`}
          aria-expanded={mobileCatOpen}
          onClick={() => {
            setMobileCatOpen((prev) => !prev)
            setMobileTagOpen(false)
          }}
        >
          <span className="write-mobile-pill-k">分类</span>
          <span className="write-mobile-pill-v">{currentCategoryName}</span>
          <span className="write-mobile-pill-caret" aria-hidden="true">
            ▾
          </span>
        </button>

        <button
          type="button"
          className={`write-mobile-pill${mobileTagOpen ? ' is-open' : ''}${selectedTags.length > 0 ? ' has-value' : ''}`}
          aria-expanded={mobileTagOpen}
          onClick={() => {
            setMobileTagOpen((prev) => !prev)
            setMobileCatOpen(false)
          }}
        >
          <span className="write-mobile-pill-k">标签</span>
          <span className="write-mobile-pill-v">
            {selectedTags.length > 0 ? `已选 ${selectedTags.length}` : '未选'}
          </span>
          <span className="write-mobile-pill-caret" aria-hidden="true">
            ▾
          </span>
        </button>

        <span className="write-mobile-word-pill">{wordCount} 字</span>
      </div>

      {/* Meta Settings Strip */}
      <div className={`write-meta-strip${mobileCatOpen ? ' is-mobile-open' : ''}`}>
        <label className="write-meta-select">
          <span>分类</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">默认 / 未分类</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>

        {addingCat ? (
          <div className="write-inline-creator">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void handleCreateCategory()
                } else if (e.key === 'Escape') {
                  setAddingCat(false)
                }
              }}
              placeholder="新分类名…"
              maxLength={40}
              autoFocus
            />
            <button
              type="button"
              className="write-inline-ok"
              disabled={taxonomyBusy || !newCatName.trim()}
              onClick={() => void handleCreateCategory()}
            >
              添加
            </button>
            <button
              type="button"
              className="write-inline-cancel"
              onClick={() => {
                setAddingCat(false)
                setNewCatName('')
              }}
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="write-meta-add-btn"
            onClick={() => setAddingCat(true)}
          >
            + 新建分类
          </button>
        )}

        <button
          type="button"
          className={`write-meta-toggle${visibility === 'private' ? ' is-amber' : ''}`}
          onClick={() => setVisibility((v) => (v === 'public' ? 'private' : 'public'))}
        >
          {visibility === 'public' ? '公开可见' : '私密文章'}
        </button>

        <button
          type="button"
          className={`write-meta-toggle${isPinned ? ' is-sky' : ''}`}
          onClick={() => setIsPinned((p) => !p)}
        >
          {isPinned ? '已勾选置顶' : '置顶到首页'}
        </button>

        <span className="write-word-count">
          {wordCount} 字 · {editingId ? '编辑现有文章' : '自动本地暂存'} · 支持直接粘贴图片
        </span>
      </div>

      {taxonomyMsg && (
        <p className="write-banner write-banner--err" role="alert">
          {taxonomyMsg}
        </p>
      )}

      <div
        className={`write-tags-strip${mobileTagOpen ? ' is-mobile-open' : ''}`}
        aria-label="选择标签"
      >
        <span className="write-tags-label">标签</span>
        <div className="write-tags-list">
          {tags.map((tag) => {
            const active = selectedTags.includes(tag.id)
            return (
              <button
                key={tag.id}
                type="button"
                className={`write-tag-chip${active ? ' is-active' : ''}`}
                onClick={() => toggleTag(tag.id)}
              >
                #{tag.name}
              </button>
            )
          })}

          {addingTag ? (
            <div className="write-inline-creator write-inline-creator--tag">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    void handleCreateTag()
                  } else if (e.key === 'Escape') {
                    setAddingTag(false)
                  }
                }}
                placeholder="新标签名…"
                maxLength={32}
                autoFocus
              />
              <button
                type="button"
                className="write-inline-ok"
                disabled={taxonomyBusy || !newTagName.trim()}
                onClick={() => void handleCreateTag()}
              >
                添加
              </button>
              <button
                type="button"
                className="write-inline-cancel"
                onClick={() => {
                  setAddingTag(false)
                  setNewTagName('')
                }}
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="write-tag-add-chip"
              onClick={() => setAddingTag(true)}
            >
              + 新建标签
            </button>
          )}
        </div>
      </div>

      {/* Editor / Preview Canvas */}
      <div className="write-canvas">
        <input
          name="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="输入文章标题…"
          className="write-title-input"
          required
          maxLength={140}
        />

        {mode === 'visual' && (
          <div className="write-richtext-bar" role="toolbar" aria-label="可视化排版工具栏">
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('formatBlock', 'H1') }} title="大标题（再点恢复正文）">
              H1
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('formatBlock', 'H2') }} title="中标题（再点恢复正文）">
              H2
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('formatBlock', 'H3') }} title="小标题（再点恢复正文）">
              H3
            </button>
            <span className="write-rt-sep" aria-hidden="true" />
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('bold') }} title="加粗">
              <strong>B</strong>
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('italic') }} title="斜体">
              <em>I</em>
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('strikeThrough') }} title="删除线">
              <del>S</del>
            </button>
            <span className="write-rt-sep" aria-hidden="true" />
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('formatBlock', 'BLOCKQUOTE') }} title="引用">
              “”
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('insertUnorderedList') }} title="无序列表">
              •
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('insertOrderedList') }} title="编号列表">
              1.
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('code') }} title="代码">
              &lt;/&gt;
            </button>
            <span className="write-rt-sep" aria-hidden="true" />
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('createLink') }} title="插入链接">
              链接
            </button>
            <button type="button" onMouseDown={(e) => { e.preventDefault(); execVisualCommand('insertHorizontalRule') }} title="分割线">
              —
            </button>
          </div>
        )}

        {mode === 'visual' ? (
          <div key="mode-visual" ref={visualStageRef} className="write-visual-stage">
            <input type="hidden" name="markdown" value={markdown} />
            <div
              ref={visualRef}
              contentEditable
              suppressContentEditableWarning
              className="write-visual-editor"
              data-placeholder="在这里直接写文章，像在 Word 或飞书一样点击上方按钮排版，也支持直接从网页/文档复制粘贴、或 Ctrl+V 粘贴图片（点击图片可直接拖动边角缩放、调整位置、裁剪或删除）…"
              onInput={() => {
                syncVisualToMarkdown()
                if (selectedImgElRef.current) measureSelectedImage()
              }}
              onPaste={handleVisualPaste}
              onClick={handleVisualClick}
            />

            {selectedImgState && imgBox && (
              <>
                {/* 选中图片高亮框 + 左右/右下直接拖拽缩放手柄（Notion / WPS 风格） */}
                <div
                  className="write-img-overlay-frame"
                  style={{
                    top: imgBox.top,
                    left: imgBox.left,
                    width: imgBox.width,
                    height: imgBox.height,
                  }}
                >
                  <span
                    className="write-img-resize-pill is-left"
                    title="左右拖动缩放图片"
                    onPointerDown={(e) => handleResizeHandleDown('left', e)}
                    onPointerMove={handleResizeHandleMove}
                    onPointerUp={handleResizeHandleUp}
                    onPointerCancel={handleResizeHandleUp}
                  />
                  <span
                    className="write-img-resize-pill is-right"
                    title="左右拖动缩放图片"
                    onPointerDown={(e) => handleResizeHandleDown('right', e)}
                    onPointerMove={handleResizeHandleMove}
                    onPointerUp={handleResizeHandleUp}
                    onPointerCancel={handleResizeHandleUp}
                  />
                  <span
                    className="write-img-resize-corner is-br"
                    title="拖动右下角缩放图片"
                    onPointerDown={(e) => handleResizeHandleDown('br', e)}
                    onPointerMove={handleResizeHandleMove}
                    onPointerUp={handleResizeHandleUp}
                    onPointerCancel={handleResizeHandleUp}
                  />
                  {(resizingPct !== null || selectedImgState.width !== null) && (
                    <span className="write-img-size-badge">
                      {resizingPct ?? selectedImgState.width}%
                    </span>
                  )}
                </div>

                {/* 极简单行悬浮条（电脑与手机端统一：单击快调对齐/宽幅，双击图片或点编辑进入弹窗） */}
                <div
                  className="write-img-float-bar"
                  role="toolbar"
                  aria-label="图片快捷操作"
                  style={{
                    top: Math.max(0, imgBox.top - 44),
                    left: Math.min(
                      Math.max(
                        Math.min(185, imgBox.stageWidth / 2),
                        imgBox.left + imgBox.width / 2,
                      ),
                      Math.max(
                        Math.min(185, imgBox.stageWidth / 2),
                        imgBox.stageWidth - Math.min(185, imgBox.stageWidth / 2),
                      ),
                    ),
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <button
                    type="button"
                    className={selectedImgState.align === 'left' ? 'is-active' : ''}
                    title="居左"
                    onClick={() => updateSelectedImageLayout({ align: 'left' })}
                  >
                    左
                  </button>
                  <button
                    type="button"
                    className={selectedImgState.align === 'center' ? 'is-active' : ''}
                    title="居中"
                    onClick={() => updateSelectedImageLayout({ align: 'center' })}
                  >
                    中
                  </button>
                  <button
                    type="button"
                    className={selectedImgState.align === 'right' ? 'is-active' : ''}
                    title="居右"
                    onClick={() => updateSelectedImageLayout({ align: 'right' })}
                  >
                    右
                  </button>

                  <span className="write-img-float-sep" aria-hidden="true" />

                  <button
                    type="button"
                    className={selectedImgState.width === null ? 'is-active' : ''}
                    title="恢复图片原始像素大小"
                    onClick={() => updateSelectedImageLayout({ width: null })}
                  >
                    原图
                  </button>
                  <button
                    type="button"
                    className={selectedImgState.width === 50 ? 'is-active' : ''}
                    title="占正文宽度 50%"
                    onClick={() => updateSelectedImageLayout({ width: 50 })}
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    className={selectedImgState.width === 75 ? 'is-active' : ''}
                    title="占正文宽度 75%"
                    onClick={() => updateSelectedImageLayout({ width: 75 })}
                  >
                    75%
                  </button>
                  <button
                    type="button"
                    className={selectedImgState.width === 100 ? 'is-active' : ''}
                    title="铺满正文宽度 100%"
                    onClick={() => updateSelectedImageLayout({ width: 100 })}
                  >
                    100%
                  </button>

                  <span className="write-img-float-sep" aria-hidden="true" />

                  <button
                    type="button"
                    title="裁剪、旋转、图注与移位（也可直接双击图片打开）"
                    onClick={() => setCropOpen(true)}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    title="删除图片"
                    onClick={deleteSelectedImage}
                  >
                    删除
                  </button>
                </div>
              </>
            )}
          </div>
        ) : mode === 'markdown' ? (
          <textarea
            key="mode-markdown"
            ref={editorRef}
            name="markdown"
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            onPaste={handleEditorPaste}
            placeholder={
              '用 Markdown 开始写作…\n\n支持 # 标题、**加粗**、> 引用、列表、```ts 代码块，也支持直接 Ctrl+V 粘贴图片。'
            }
            className="write-md-editor"
            required
          />
        ) : (
          <div key="mode-preview">
            <input type="hidden" name="markdown" value={markdown} />
            <div className="write-preview-body">{renderMarkdownPreview(markdown)}</div>
          </div>
        )}
      </div>

      {cropOpen && selectedImgState && (
        <ImageCropModal
          src={selectedImgState.src}
          alt={selectedImgState.alt}
          busy={croppingBusy}
          onCancel={() => setCropOpen(false)}
          onMove={moveSelectedImage}
          onApply={handleApplyImageEdit}
        />
      )}
    </form>
  )
}
