'use client'

import { useEffect, useRef } from 'react'

import type { ThemeKey } from '@/lib/theme-settings'

type SpiderwebBackgroundProps = {
  colorMode: 'light' | 'dark'
  theme: ThemeKey
  motionEnabled: boolean
  attractEnabled?: boolean
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  captured: boolean
}

const POINT_LINK_DIST = 88
const POINT_LINK_SQ = POINT_LINK_DIST * POINT_LINK_DIST
const MOUSE_RADIUS = 155
const MOUSE_RADIUS_SQ = MOUSE_RADIUS * MOUSE_RADIUS
const MOUSE_INNER_SQ = MOUSE_RADIUS_SQ * 0.46

export function SpiderwebBackground({
  colorMode,
  theme,
  motionEnabled,
  attractEnabled = true,
}: SpiderwebBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const paused = !motionEnabled || reducedMotion

    // 根据当前明暗与主题挑选克制的线条色彩（RGB 三元组）
    const lineRgb =
      colorMode === 'dark'
        ? theme === 'geek-dark'
          ? '124, 245, 203'
          : '218, 222, 230'
        : '30, 41, 59'
    const baseLineAlpha = colorMode === 'dark' ? 0.24 : 0.22
    const mouseLineAlpha = colorMode === 'dark' ? 0.36 : 0.32
    const dotAlpha = colorMode === 'dark' ? 0.26 : 0.22
    const dotCapturedAlpha = colorMode === 'dark' ? 0.46 : 0.38

    let width = 0
    let height = 0
    let dpr = 1
    let particles: Particle[] = []
    let rafId = 0
    let lastTime = 0
    const mouse = { x: 0, y: 0, active: false }

    const createParticle = (): Particle => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() * 2 - 1) * 1.1,
      vy: (Math.random() * 2 - 1) * 1.1,
      captured: false,
    })

    const initParticles = () => {
      const targetCount = Math.min(130, Math.max(60, Math.floor((width * height) / 11000)))
      particles = Array.from({ length: targetCount }, createParticle)
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (particles.length === 0) {
        initParticles()
      } else {
        for (const p of particles) {
          p.x = Math.min(Math.max(p.x, 0), width)
          p.y = Math.min(Math.max(p.y, 0), height)
        }
      }
    }

    const step = (dt: number) => {
      for (const p of particles) {
        p.x += p.vx * dt
        p.y += p.vy * dt

        if (p.x <= 0) {
          p.x = 0
          p.vx = Math.abs(p.vx)
        } else if (p.x >= width) {
          p.x = width
          p.vx = -Math.abs(p.vx)
        }

        if (p.y <= 0) {
          p.y = 0
          p.vy = Math.abs(p.vy)
        } else if (p.y >= height) {
          p.y = height
          p.vy = -Math.abs(p.vy)
        }

        p.captured = false
        if (attractEnabled && mouse.active) {
          const dx = p.x - mouse.x
          const dy = p.y - mouse.y
          const distSq = dx * dx + dy * dy
          if (distSq < MOUSE_RADIUS_SQ) {
            p.captured = true
            if (distSq >= MOUSE_INNER_SQ) {
              const pull = Math.min(0.085, 0.032 * dt)
              p.x -= dx * pull
              p.y -= dy * pull
            }
          }
        }
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i]
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const distSq = dx * dx + dy * dy
          if (distSq < POINT_LINK_SQ) {
            const ratio = (POINT_LINK_SQ - distSq) / POINT_LINK_SQ
            ctx.lineWidth = Math.max(0.25, ratio * 0.65)
            ctx.strokeStyle = `rgba(${lineRgb}, ${(ratio * baseLineAlpha).toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }

        if (attractEnabled && mouse.active) {
          const mdx = a.x - mouse.x
          const mdy = a.y - mouse.y
          const mDistSq = mdx * mdx + mdy * mdy
          if (mDistSq < MOUSE_RADIUS_SQ) {
            const ratio = (MOUSE_RADIUS_SQ - mDistSq) / MOUSE_RADIUS_SQ
            ctx.lineWidth = Math.max(0.3, ratio * 0.78)
            ctx.strokeStyle = `rgba(${lineRgb}, ${(ratio * mouseLineAlpha).toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(mouse.x, mouse.y)
            ctx.stroke()
          }
        }
      }

      for (const p of particles) {
        ctx.fillStyle = `rgba(${lineRgb}, ${p.captured ? dotCapturedAlpha : dotAlpha})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, 0.75, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const tick = (now: number) => {
      if (paused) {
        rafId = 0
        return
      }
      const dt = lastTime ? Math.min(2.5, (now - lastTime) / 16.6667) : 1
      lastTime = now
      step(dt)
      draw()
      rafId = requestAnimationFrame(tick)
    }

    const onResize = () => {
      resize()
      draw()
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!attractEnabled) {
        return
      }
      mouse.x = event.clientX
      mouse.y = event.clientY
      mouse.active = true
    }

    const onPointerLeave = () => {
      mouse.active = false
    }

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = 0
      }
    }

    resize()
    draw()
    if (!paused) {
      rafId = requestAnimationFrame(tick)
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', onPointerLeave)
    window.addEventListener('blur', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
      }
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('mouseleave', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [colorMode, theme, motionEnabled, attractEnabled])

  return <canvas ref={canvasRef} className="spiderweb-canvas" aria-hidden="true" />
}
