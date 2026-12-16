'use client'

import { useEffect, useState } from 'react'

const LIKED_STORAGE_KEY = 'qidian-liked-articles-v1'

const BURST_PARTICLES = [
  { angle: 0, color: '#fb7185' },
  { angle: 45, color: '#fbbf24' },
  { angle: 90, color: '#38bdf8' },
  { angle: 135, color: '#34d399' },
  { angle: 180, color: '#f472b6' },
  { angle: 225, color: '#a78bfa' },
  { angle: 270, color: '#fb923c' },
  { angle: 315, color: '#2dd4bf' },
] as const

function readLikedSet(): Set<number> {
  try {
    const raw = window.localStorage.getItem(LIKED_STORAGE_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    if (Array.isArray(arr)) {
      return new Set(arr.filter((v): v is number => typeof v === 'number'))
    }
  } catch {
    // ignore
  }
  return new Set()
}

function writeLikedSet(set: Set<number>) {
  try {
    window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(Array.from(set)))
  } catch {
    // ignore
  }
}

export function PostLikeBurst({
  articleId,
  initialCount,
  inline = false,
}: {
  articleId: number
  initialCount: number
  inline?: boolean
}) {
  const [count, setCount] = useState(initialCount)
  const [liked, setLiked] = useState(false)
  const [bursting, setBursting] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setLiked(readLikedSet().has(articleId))
  }, [articleId])

  const handleToggle = async () => {
    if (pending) return
    const nextLiked = !liked
    const optimistic = nextLiked ? count + 1 : Math.max(0, count - 1)

    setLiked(nextLiked)
    setCount(optimistic)

    if (nextLiked) {
      setBursting(false)
      requestAnimationFrame(() => setBursting(true))
      window.setTimeout(() => setBursting(false), 680)
    }

    const set = readLikedSet()
    if (nextLiked) {
      set.add(articleId)
    } else {
      set.delete(articleId)
    }
    writeLikedSet(set)

    setPending(true)
    try {
      const res = await fetch(`/api/articles/${articleId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: nextLiked ? 'like' : 'unlike' }),
      })
      if (res.ok) {
        const data = (await res.json()) as { likeCount?: number }
        if (typeof data.likeCount === 'number') {
          setCount(data.likeCount)
        }
      }
    } catch {
      // Keep optimistic state silently
    } finally {
      setPending(false)
    }
  }

  const button = (
    <button
      type="button"
      className={`like-burst-btn${liked ? ' is-liked' : ''}${bursting ? ' is-bursting' : ''}`}
      aria-pressed={liked}
      aria-label={liked ? '取消点赞' : '喜欢这篇文章'}
      onClick={() => void handleToggle()}
    >
      <span className="like-burst-stage" aria-hidden="true">
        <span className="like-burst-ring" />
        {BURST_PARTICLES.map((p) => (
          <i
            key={p.angle}
            className="like-burst-dot"
            style={
              {
                '--burst-angle': `${p.angle}deg`,
                '--burst-color': p.color,
              } as React.CSSProperties
            }
          />
        ))}
        <svg
          className="like-burst-heart"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={liked ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </span>
      <span className="like-burst-text">{liked ? '已喜欢' : '喜欢'}</span>
      <span key={count} className="like-burst-count">
        {count}
      </span>
    </button>
  )

  if (inline) {
    return button
  }

  return <div className="post-like-bar">{button}</div>
}
