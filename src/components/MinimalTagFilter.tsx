'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

type TagOption = {
  id: number | string
  name: string
  slug: string
}

type MinimalTagFilterProps = {
  tags: TagOption[]
  activeTagSlug?: string
  activeCategorySlug?: string
  activeSeriesSlug?: string
  searchQuery?: string
  onSelectTag?: (slug: string) => void
}

export function MinimalTagFilter({
  tags,
  activeTagSlug = '',
  activeCategorySlug = '',
  activeSeriesSlug = '',
  searchQuery = '',
  onSelectTag,
}: MinimalTagFilterProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const closeTimerRef = useRef<number | null>(null)

  const activeTag = tags.find((t) => t.slug === activeTagSlug)

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const handleMouseEnter = () => {
    clearCloseTimer()
    setOpen(true)
  }

  const handleMouseLeave = () => {
    clearCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false)
    }, 140)
  }

  useEffect(() => {
    return () => clearCloseTimer()
  }, [])

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!tags.length) {
    return null
  }

  const selectTag = (slug: string) => {
    const nextTag = slug && slug !== activeTagSlug ? slug : ''
    setOpen(false)
    if (onSelectTag) {
      onSelectTag(nextTag)
      return
    }
    const params = new URLSearchParams()
    if (activeCategorySlug) params.set('category', activeCategorySlug)
    if (activeSeriesSlug) params.set('series', activeSeriesSlug)
    if (searchQuery) params.set('q', searchQuery)
    if (nextTag) {
      params.set('tag', nextTag)
    }
    const qs = params.toString()
    router.push(qs ? `/?${qs}` : '/')
  }

  return (
    <div
      ref={rootRef}
      className="minimal-tag-filter"
      data-open={open ? 'true' : 'false'}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        className={`minimal-tag-trigger${activeTag ? ' minimal-tag-trigger--active' : ''}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>#</span>
        <span>{activeTag ? activeTag.name : '标签'}</span>
      </button>

      {open && (
        <div className="minimal-tag-popover" role="listbox" aria-label="按标签筛选">
          <div className="minimal-tag-popover-head">
            <span>选择标签</span>
            {activeTag && (
              <button
                type="button"
                className="minimal-tag-clear"
                onClick={() => selectTag('')}
              >
                清除
              </button>
            )}
          </div>
          <div className="minimal-tag-cloud">
            {tags.map((tag) => {
              const selected = tag.slug === activeTagSlug
              return (
                <button
                  key={tag.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`minimal-tag-option${selected ? ' minimal-tag-option--active' : ''}`}
                  onClick={() => selectTag(tag.slug)}
                >
                  # {tag.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
