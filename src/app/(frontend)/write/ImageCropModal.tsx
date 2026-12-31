'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ReactCrop,
  centerCrop,
  makeAspectCrop,
  type Crop,
  type PixelCrop,
} from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

type AspectOption = {
  id: string
  label: string
  ratio: number | undefined
}

const ASPECT_OPTIONS: AspectOption[] = [
  { id: 'free', label: '自由', ratio: undefined },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
]

export type ImageEditApplyPayload = {
  caption: string
  file: File | null
}

type Props = {
  src: string
  alt: string
  busy: boolean
  onCancel: () => void
  onMove: (direction: 'up' | 'down') => void
  onApply: (payload: ImageEditApplyPayload) => Promise<void> | void
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = url
  })
}

async function renderTransformedSource(
  src: string,
  rotation: number,
  flipH: boolean,
): Promise<string> {
  if (rotation === 0 && !flipH) return src
  const img = await loadImage(src)
  const swap = rotation === 90 || rotation === 270
  const w = swap ? img.naturalHeight : img.naturalWidth
  const h = swap ? img.naturalWidth : img.naturalHeight

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return src

  ctx.translate(w / 2, h / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.scale(flipH ? -1 : 1, 1)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  return canvas.toDataURL('image/png')
}

function makeFullCrop(): Crop {
  return { unit: '%', x: 0, y: 0, width: 100, height: 100 }
}

function makeAspectInitialCrop(width: number, height: number, aspect?: number): Crop {
  if (aspect) {
    return centerCrop(
      makeAspectCrop({ unit: '%', width: 88 }, aspect, width, height),
      width,
      height,
    )
  }
  return makeFullCrop()
}

export function ImageCropModal({ src, alt, busy, onCancel, onMove, onApply }: Props) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [displaySrc, setDisplaySrc] = useState(src)
  const [caption, setCaption] = useState(alt === '图片' ? '' : alt)
  const [rotation, setRotation] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [aspectId, setAspectId] = useState<string>('free')
  const [crop, setCrop] = useState<Crop>()
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>()
  const [cropTouched, setCropTouched] = useState(false)
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })
  const [error, setError] = useState<string | null>(null)

  const activeAspect = ASPECT_OPTIONS.find((item) => item.id === aspectId)?.ratio

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, onCancel])

  useEffect(() => {
    let cancelled = false
    setError(null)
    void renderTransformedSource(src, rotation, flipH)
      .then((nextUrl) => {
        if (!cancelled) setDisplaySrc(nextUrl)
      })
      .catch(() => {
        if (!cancelled) {
          setError('外链图片受跨域限制，无法旋转或翻转，请上传本地图片后再操作。')
        }
      })
    return () => {
      cancelled = true
    }
  }, [src, rotation, flipH])

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget
    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
    const initial = makeAspectInitialCrop(el.width, el.height, activeAspect)
    setCrop(initial)
    setCompletedCrop({
      unit: 'px',
      x: (initial.x / 100) * el.width,
      y: (initial.y / 100) * el.height,
      width: (initial.width / 100) * el.width,
      height: (initial.height / 100) * el.height,
    })
  }

  const handleAspectChange = (nextId: string) => {
    setAspectId(nextId)
    const nextRatio = ASPECT_OPTIONS.find((item) => item.id === nextId)?.ratio
    const el = imgRef.current
    if (!el || !el.width || !el.height) return
    const nextCrop = makeAspectInitialCrop(el.width, el.height, nextRatio)
    setCrop(nextCrop)
    setCropTouched(nextId !== 'free')
    setCompletedCrop({
      unit: 'px',
      x: (nextCrop.x / 100) * el.width,
      y: (nextCrop.y / 100) * el.height,
      width: (nextCrop.width / 100) * el.width,
      height: (nextCrop.height / 100) * el.height,
    })
  }

  const handleReset = () => {
    setRotation(0)
    setFlipH(false)
    setAspectId('free')
    setCropTouched(false)
    setError(null)
    const el = imgRef.current
    if (el && el.width && el.height) {
      const full = makeFullCrop()
      setCrop(full)
      setCompletedCrop({
        unit: 'px',
        x: 0,
        y: 0,
        width: el.width,
        height: el.height,
      })
    }
  }

  const handleConfirm = async () => {
    const cleanCaption = caption.trim().replace(/[\[\]]/g, '')
    const img = imgRef.current

    const isFullUnmodified =
      rotation === 0 &&
      !flipH &&
      (!cropTouched ||
        (img &&
          completedCrop &&
          completedCrop.x <= 1 &&
          completedCrop.y <= 1 &&
          Math.abs(completedCrop.width - img.width) <= 2 &&
          Math.abs(completedCrop.height - img.height) <= 2))

    // 只改了图注、未裁切或旋转图片时，直接秒保存不重复上传
    if (isFullUnmodified) {
      await onApply({ caption: cleanCaption, file: null })
      return
    }

    if (!img || !img.naturalWidth || !img.naturalHeight || !completedCrop) {
      setError('请先在图片上框选需要保留的区域。')
      return
    }
    if (completedCrop.width < 4 || completedCrop.height < 4) {
      setError('裁剪区域过小，请拉大选区后重试。')
      return
    }
    setError(null)
    try {
      const scaleX = img.naturalWidth / img.width
      const scaleY = img.naturalHeight / img.height
      const sx = Math.max(0, Math.round(completedCrop.x * scaleX))
      const sy = Math.max(0, Math.round(completedCrop.y * scaleY))
      const sw = Math.max(1, Math.round(completedCrop.width * scaleX))
      const sh = Math.max(1, Math.round(completedCrop.height * scaleY))

      const maxEdge = 2400
      const ratio = Math.min(1, maxEdge / Math.max(sw, sh))
      const outW = Math.max(1, Math.round(sw * ratio))
      const outH = Math.max(1, Math.round(sh * ratio))

      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        setError('浏览器不支持画布裁剪。')
        return
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else canvas.toBlob((png) => resolve(png), 'image/png')
          },
          'image/webp',
          0.92,
        ),
      )

      if (!blob) {
        setError('无法导出裁剪图片（外链图片可能存在跨域限制）。')
        return
      }

      const ext = blob.type === 'image/png' ? 'png' : 'webp'
      const safeName =
        (cleanCaption || 'image').replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '').slice(0, 32) ||
        'image'
      const file = new File([blob], `${safeName}-crop.${ext}`, { type: blob.type })
      await onApply({ caption: cleanCaption, file })
    } catch {
      setError('裁剪失败：外链图片受浏览器安全策略限制，请重新上传本地图片后再裁剪。')
    }
  }

  const outPxW =
    imgRef.current && imgRef.current.width && completedCrop && naturalSize.w
      ? Math.round((completedCrop.width / imgRef.current.width) * naturalSize.w)
      : 0
  const outPxH =
    imgRef.current && imgRef.current.height && completedCrop && naturalSize.h
      ? Math.round((completedCrop.height / imgRef.current.height) * naturalSize.h)
      : 0

  return (
    <div
      className="write-crop-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="编辑图片"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
    >
      <div className="write-crop-dialog">
        <header className="write-crop-header">
          <div>
            <h3>编辑图片</h3>
            <p>
              自由拖动边框裁剪，或填写下方图注
              {outPxW > 0 && outPxH > 0 ? ` · ${outPxW} × ${outPxH} px` : ''}
            </p>
          </div>
          <button
            type="button"
            className="write-crop-close"
            disabled={busy}
            onClick={onCancel}
            aria-label="关闭图片编辑窗口"
          >
            ×
          </button>
        </header>

        <div className="write-crop-toolbar">
          <div className="write-crop-seg" role="group" aria-label="裁剪比例">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={aspectId === opt.id ? 'is-active' : ''}
                disabled={busy}
                onClick={() => handleAspectChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="write-crop-actions">
            <button
              type="button"
              disabled={busy}
              title="向左旋转 90°"
              onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
            >
              ↺ 左转
            </button>
            <button
              type="button"
              disabled={busy}
              title="向右旋转 90°"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              ↻ 右转
            </button>
            <button
              type="button"
              className={flipH ? 'is-active' : ''}
              disabled={busy}
              title="水平翻转"
              onClick={() => setFlipH((f) => !f)}
            >
              ⇄ 翻转
            </button>
            <button type="button" disabled={busy} onClick={handleReset}>
              重置
            </button>
          </div>
        </div>

        <div className="write-crop-stage-wrap">
          <div className="write-crop-stage-inner">
            <ReactCrop
              crop={crop}
              aspect={activeAspect}
              minWidth={24}
              minHeight={24}
              ruleOfThirds
              keepSelection
              onChange={(c) => {
                setCrop(c)
                setCropTouched(true)
              }}
              onComplete={(c) => setCompletedCrop(c)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={displaySrc}
                alt={caption || '图片'}
                crossOrigin="anonymous"
                onLoad={handleImageLoad}
                className="write-crop-source-img"
              />
            </ReactCrop>
          </div>
        </div>

        <div className="write-crop-caption-row">
          <label htmlFor="write-img-caption-input">图注</label>
          <input
            id="write-img-caption-input"
            type="text"
            value={caption}
            disabled={busy}
            maxLength={120}
            placeholder="可选：为这张图片添加一句说明文字…"
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        {error && (
          <p className="write-crop-error" role="alert">
            {error}
          </p>
        )}

        <footer className="write-crop-footer">
          <div className="write-crop-pos-btns">
            <button
              type="button"
              className="write-crop-mini-btn"
              disabled={busy}
              title="将图片在文中上移一段"
              onClick={() => onMove('up')}
            >
              ↑ 上移一段
            </button>
            <button
              type="button"
              className="write-crop-mini-btn"
              disabled={busy}
              title="将图片在文中下移一段"
              onClick={() => onMove('down')}
            >
              ↓ 下移一段
            </button>
          </div>
          <div className="write-crop-footer-btns">
            <button type="button" className="write-ghost-btn" disabled={busy} onClick={onCancel}>
              取消
            </button>
            <button
              type="button"
              className="write-publish-btn"
              disabled={busy}
              onClick={() => void handleConfirm()}
            >
              {busy ? '保存中…' : '保存更改'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
