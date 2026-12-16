'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

export type FilterBarItem =
  | {
      kind: 'link'
      key: string
      label: string
      href: string
      active: boolean
    }
  | {
      kind: 'separator'
      key: string
    }

const COMPACT_COUNT = 3
const EXPANDED_MAX_PX = 560
const BAR_PAD_X = 7

export function MinimalFilterBar({
  items,
  onSelectKey,
}: {
  items: FilterBarItem[]
  onSelectKey?: (key: string) => void
}) {
  const router = useRouter()
  const onSelectRef = useRef(onSelectKey)
  onSelectRef.current = onSelectKey
  const barRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map())

  const linkItems = useMemo(
    () => items.filter((i): i is Extract<FilterBarItem, { kind: 'link' }> => i.kind === 'link'),
    [items],
  )
  const activeItem = linkItems.find((i) => i.active)
  const activeKey = activeItem?.key ?? ''
  const activeIdx = Math.max(
    0,
    linkItems.findIndex((i) => i.key === activeKey),
  )

  const [isMobile, setIsMobile] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [draggingThumb, setDraggingThumb] = useState(false)
  const [scrolling, setScrolling] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const [thumbStyle, setThumbStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  })

  // 布局几何状态：全部由真实 DOM 宽度一次性算出，不隐藏任何项，支持任意数量分类（100+）
  const [geo, setGeo] = useState<{
    ready: boolean
    compactWidth: number
    compactOffset: number
    expandedWidth: number
    expandedOffset: number
    maxOffset: number
  }>({
    ready: false,
    compactWidth: 0,
    compactOffset: 0,
    expandedWidth: 0,
    expandedOffset: 0,
    maxOffset: 0,
  })

  // 展开态下用户通过滚轮/拖动主动调节的轨道偏移
  const [manualOffset, setManualOffset] = useState<number | null>(null)

  const dragRef = useRef({
    active: false,
    startClientX: 0,
    startOffset: 0,
    startThumbLeft: 0,
    lastClientX: 0,
    thumbWidth: 0,
    moved: false,
    targetKey: '',
    targetHref: '',
  })
  const offsetRef = useRef(0)
  const autoScrollRafRef = useRef<number>(0)
  const wheelTimerRef = useRef<number | null>(null)
  const suppressClickRef = useRef(false)

  const currentOffset = expanded ? (manualOffset ?? geo.expandedOffset) : geo.compactOffset
  offsetRef.current = currentOffset

  const computeGeometry = () => {
    const bar = barRef.current
    const track = trackRef.current
    if (!bar || !track) return

    const linkEls = linkItems
      .map((i) => itemRefs.current.get(i.key))
      .filter((el): el is HTMLAnchorElement => Boolean(el))
    if (!linkEls.length) return

    const totalTrackWidth = track.scrollWidth
    const parentWidth = bar.parentElement?.clientWidth ?? EXPANDED_MAX_PX
    const availExpanded = Math.min(EXPANDED_MAX_PX, Math.max(220, parentWidth - 110))
    const expandedWidth = Math.min(totalTrackWidth + BAR_PAD_X * 2, availExpanded)
    const maxOffset = Math.max(0, totalTrackWidth - (expandedWidth - BAR_PAD_X * 2))

    // 1. 计算缩小态：以当前选中分类为中心的 3 个完整项，精确贴合完整词边界
    const total = linkEls.length
    let start = Math.max(0, activeIdx - Math.floor(COMPACT_COUNT / 2))
    let end = Math.min(total - 1, start + COMPACT_COUNT - 1)
    start = Math.max(0, end - COMPACT_COUNT + 1)

    const leftEl = linkEls[start]
    const rightEl = linkEls[end]
    const compactInnerWidth = rightEl.offsetLeft + rightEl.offsetWidth - leftEl.offsetLeft
    const compactWidth = Math.min(compactInnerWidth + BAR_PAD_X * 2, expandedWidth)
    const compactOffset = Math.max(0, leftEl.offsetLeft)

    // 2. 计算展开态：以当前选中分类为中心原地展开，绝不跳回最左边
    const activeEl = linkEls[activeIdx] ?? leftEl
    const activeCenter = activeEl.offsetLeft + activeEl.offsetWidth / 2
    const expandedInnerWidth = expandedWidth - BAR_PAD_X * 2
    const expandedOffset = Math.max(0, Math.min(activeCenter - expandedInnerWidth / 2, maxOffset))

    setGeo({
      ready: true,
      compactWidth,
      compactOffset,
      expandedWidth,
      expandedOffset,
      maxOffset,
    })
  }

  useLayoutEffect(() => {
    computeGeometry()
    setManualOffset(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, items.length])

  useEffect(() => {
    const onResize = () => computeGeometry()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, items.length])

  useEffect(() => {
    const updateThumbFromPointer = (clientX: number, trackOffset: number) => {
      const state = dragRef.current
      const track = trackRef.current
      if (!state.active || !track || !state.moved) return

      const offsetDelta = trackOffset - state.startOffset
      const dx = clientX - state.startClientX + offsetDelta
      const maxLeft = Math.max(0, track.scrollWidth - state.thumbWidth)
      const nextLeft = Math.min(Math.max(0, state.startThumbLeft + dx), maxLeft)
      const center = nextLeft + state.thumbWidth / 2

      let bestItem: Extract<FilterBarItem, { kind: 'link' }> | null = null
      let bestDist = Infinity
      for (const item of linkItems) {
        const el = itemRefs.current.get(item.key)
        if (!el) continue
        const elCenter = el.offsetLeft + el.offsetWidth / 2
        const dist = Math.abs(elCenter - center)
        if (dist < bestDist) {
          bestDist = dist
          bestItem = item
        }
      }

      if (bestItem) {
        state.targetHref = bestItem.href
        state.targetKey = bestItem.key
        setPreviewKey(bestItem.key)
      }

      setThumbStyle({ left: nextLeft, width: state.thumbWidth })
    }

    const runEdgeAutoScroll = () => {
      const state = dragRef.current
      const bar = barRef.current
      if (!state.active || !state.moved || !bar) {
        autoScrollRafRef.current = 0
        return
      }

      const rect = bar.getBoundingClientRect()
      const edgeZone = 56
      const distLeft = state.lastClientX - rect.left
      const distRight = rect.right - state.lastClientX

      let speed = 0
      if (distLeft < edgeZone) {
        const ratio = Math.min(1.6, (edgeZone - distLeft) / edgeZone)
        speed = -Math.pow(ratio, 1.45) * 12
      } else if (distRight < edgeZone) {
        const ratio = Math.min(1.6, (edgeZone - distRight) / edgeZone)
        speed = Math.pow(ratio, 1.45) * 12
      }

      if (speed !== 0 && geo.maxOffset > 0) {
        const nextOffset = Math.max(0, Math.min(geo.maxOffset, offsetRef.current + speed))
        if (nextOffset !== offsetRef.current) {
          offsetRef.current = nextOffset
          setManualOffset(nextOffset)
          updateThumbFromPointer(state.lastClientX, nextOffset)
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(runEdgeAutoScroll)
    }

    const handlePointerMove = (event: PointerEvent) => {
      const state = dragRef.current
      if (!state.active) return

      state.lastClientX = event.clientX
      const dx = event.clientX - state.startClientX
      if (Math.abs(dx) > 3) {
        if (!state.moved) {
          state.moved = true
          setDraggingThumb(true)
          setExpanded(true)
          if (!autoScrollRafRef.current) {
            autoScrollRafRef.current = requestAnimationFrame(runEdgeAutoScroll)
          }
        }
      }
      if (state.moved) {
        updateThumbFromPointer(event.clientX, offsetRef.current)
      }
    }

    const handlePointerUp = () => {
      const state = dragRef.current
      if (!state.active) return

      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current)
        autoScrollRafRef.current = 0
      }

      const didMove = state.moved
      const targetHref = state.targetHref
      const targetKey = state.targetKey
      state.active = false
      state.moved = false
      setDraggingThumb(false)
      setPreviewKey(null)

      if (didMove) {
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 80)

        if (onSelectRef.current && targetKey && targetKey !== activeKey) {
          onSelectRef.current(targetKey)
        } else if (targetHref && targetHref !== activeItem?.href) {
          router.push(targetHref)
        }
      }
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)
    return () => {
      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current)
      }
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [linkItems, activeItem?.href, geo.maxOffset, router])

  const handleActivePillPointerDown = (
    event: React.PointerEvent<HTMLAnchorElement>,
    isActive: boolean,
  ) => {
    if (!isActive || event.button !== 0) return
    const el = event.currentTarget
    setThumbStyle({ left: el.offsetLeft, width: el.offsetWidth })
    dragRef.current = {
      active: true,
      startClientX: event.clientX,
      lastClientX: event.clientX,
      startOffset: offsetRef.current,
      startThumbLeft: el.offsetLeft,
      thumbWidth: el.offsetWidth,
      moved: false,
      targetKey: activeKey,
      targetHref: activeItem?.href ?? '',
    }
  }

  const handleWheel = (event: React.WheelEvent<HTMLElement>) => {
    if (!expanded || geo.maxOffset <= 0) return
    const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX
    if (delta === 0) return
    event.preventDefault()
    const nextOffset = Math.max(0, Math.min(geo.maxOffset, offsetRef.current + delta))
    offsetRef.current = nextOffset
    setScrolling(true)
    setManualOffset(nextOffset)
    if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current)
    wheelTimerRef.current = window.setTimeout(() => setScrolling(false), 120)
  }

  const handleClickCapture = (event: React.MouseEvent<HTMLElement>) => {
    if (suppressClickRef.current) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  const currentHighlightedKey = previewKey ?? activeKey
  const barWidth =
    !isMobile && geo.ready ? (expanded ? geo.expandedWidth : geo.compactWidth) : undefined

  if (isMobile) {
    return (
      <nav
        ref={barRef}
        className="minimal-filter-bar minimal-filter-bar--mobile"
        aria-label="分类与连载筛选"
      >
        <div className="minimal-filter-track">
          {items.map((item) =>
            item.kind === 'separator' ? (
              <span key={item.key} className="minimal-filter-sep" aria-hidden="true" />
            ) : (
              <Link
                key={item.key}
                href={item.href}
                onClick={
                  onSelectKey
                    ? (e) => {
                        e.preventDefault()
                        onSelectKey(item.key)
                      }
                    : undefined
                }
                className={`minimal-filter-pill${
                  item.active ? ' minimal-filter-pill--active' : ''
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </div>
      </nav>
    )
  }

  return (
    <nav
      ref={barRef}
      className="minimal-filter-bar"
      aria-label="分类与连载筛选"
      data-expanded={expanded ? 'true' : 'false'}
      data-dragging={draggingThumb ? 'true' : 'false'}
      data-scrolling={scrolling ? 'true' : 'false'}
      style={barWidth ? { width: `${barWidth}px` } : undefined}
      onMouseEnter={() => {
        setExpanded(true)
        setManualOffset(null)
      }}
      onMouseLeave={() => {
        if (!dragRef.current.active) {
          setExpanded(false)
          setManualOffset(null)
        }
      }}
      onWheel={handleWheel}
      onClickCapture={handleClickCapture}
    >
      <div
        ref={trackRef}
        className="minimal-filter-track"
        style={{
          transform: `translate3d(${-currentOffset}px, 0, 0)`,
        }}
      >
        {draggingThumb && (
          <span
            className="minimal-filter-thumb"
            aria-hidden="true"
            style={{
              width: `${thumbStyle.width}px`,
              transform: `translate3d(${thumbStyle.left}px, 0, 0)`,
            }}
          />
        )}

        {items.map((item) =>
          item.kind === 'separator' ? (
            <span key={item.key} className="minimal-filter-sep" aria-hidden="true" />
          ) : (
            <Link
              key={item.key}
              ref={(el) => {
                if (el) itemRefs.current.set(item.key, el)
                else itemRefs.current.delete(item.key)
              }}
              href={item.href}
              draggable={false}
              onClick={
                onSelectKey
                  ? (e) => {
                      if (suppressClickRef.current) return
                      e.preventDefault()
                      onSelectKey(item.key)
                    }
                  : undefined
              }
              onPointerDown={(e) => handleActivePillPointerDown(e, item.active)}
              className={`minimal-filter-pill${
                currentHighlightedKey === item.key ? ' minimal-filter-pill--active' : ''
              }${item.active ? ' minimal-filter-pill--draggable' : ''}`}
            >
              {item.label}
            </Link>
          ),
        )}
      </div>
    </nav>
  )
}
