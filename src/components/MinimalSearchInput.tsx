'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

type MinimalSearchInputProps = {
  initialQuery?: string
  activeCategorySlug?: string
  activeSeriesSlug?: string
  activeTagSlug?: string
  onQueryChange?: (q: string) => void
}

export function MinimalSearchInput({
  initialQuery = '',
  activeCategorySlug = '',
  activeSeriesSlug = '',
  activeTagSlug = '',
  onQueryChange,
}: MinimalSearchInputProps) {
  const router = useRouter()
  const [value, setValue] = useState(initialQuery)
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setValue(initialQuery)
  }, [initialQuery])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      inputRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const navigateWithQuery = (nextQuery: string) => {
    if (onQueryChange) {
      onQueryChange(nextQuery.trim())
      return
    }
    const params = new URLSearchParams()
    if (activeCategorySlug) {
      params.set('category', activeCategorySlug)
    }
    if (activeSeriesSlug) {
      params.set('series', activeSeriesSlug)
    }
    if (activeTagSlug) {
      params.set('tag', activeTagSlug)
    }
    const trimmed = nextQuery.trim()
    if (trimmed) {
      params.set('q', trimmed)
    }
    const qs = params.toString()
    router.push(qs ? `/?${qs}` : '/')
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    navigateWithQuery(value)
  }

  return (
    <form
      className="minimal-search"
      role="search"
      data-focused={focused ? 'true' : 'false'}
      onSubmit={handleSubmit}
      onClick={() => inputRef.current?.focus()}
    >
      <svg
        className="minimal-search-icon"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        className="minimal-search-input"
        placeholder="搜索…"
        aria-label="搜索文章、分类或标签"
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const next = e.target.value
          setValue(next)
          if (onQueryChange) {
            onQueryChange(next.trim())
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="minimal-search-clear"
          aria-label="清除搜索"
          onClick={(e) => {
            e.stopPropagation()
            setValue('')
            navigateWithQuery('')
          }}
        >
          ×
        </button>
      ) : (
        <kbd className="minimal-search-kbd" aria-hidden="true">
          /
        </kbd>
      )}
    </form>
  )
}
