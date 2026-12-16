'use client'

import { useRouter } from 'next/navigation'
import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'

import {
  COLOR_MODE_COOKIE_NAME,
  COLORFUL_COOKIE_NAME,
  GLASS_COOKIE_NAME,
  getThemeMeta,
  POST_VIEW_COOKIE_NAME,
  READING_FONT_COOKIE_NAME,
  SPIDERWEB_ATTRACT_COOKIE_NAME,
  SPIDERWEB_COOKIE_NAME,
  THEME_CATALOG,
  THEME_COOKIE_NAME,
  type ColorMode,
  type PostViewMode,
  type ReadingFontMode,
  type ThemeKey,
} from '@/lib/theme-settings'

type SettingsControlsProps = {
  currentTheme: ThemeKey
  currentColorMode: Exclude<ColorMode, 'theme'>
  currentPostView: PostViewMode
  currentReadingFont: ReadingFontMode
  currentColorful: boolean
  currentGlass: boolean
  currentSpiderweb: boolean
  currentSpiderwebAttract: boolean
  hasOverride: boolean
}

const COLOR_OPTIONS: { key: Exclude<ColorMode, 'theme'>; label: string }[] = [
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' },
  { key: 'system', label: '跟随系统' },
]

export function SettingsControls({
  currentTheme,
  currentColorMode,
  currentPostView,
  currentReadingFont,
  currentColorful,
  currentGlass,
  currentSpiderweb,
  currentSpiderwebAttract,
  hasOverride,
}: SettingsControlsProps) {
  const router = useRouter()

  // Optimistic local state so Leaf Tabs sliding thumb moves instantaneously on click
  const [themeVal, setThemeVal] = useState(currentTheme)
  const [colorVal, setColorVal] = useState(currentColorMode)
  const [viewVal, setViewVal] = useState(currentPostView)
  const [fontVal, setFontVal] = useState(currentReadingFont)
  const [colorfulVal, setColorfulVal] = useState(currentColorful)
  const [glassVal, setGlassVal] = useState(currentGlass)
  const [spiderVal, setSpiderVal] = useState(currentSpiderweb)
  const [attractVal, setAttractVal] = useState(currentSpiderwebAttract)

  useEffect(() => {
    setThemeVal(currentTheme)
    setColorVal(currentColorMode)
    setViewVal(currentPostView)
    setFontVal(currentReadingFont)
    setColorfulVal(currentColorful)
    setGlassVal(currentGlass)
    setSpiderVal(currentSpiderweb)
    setAttractVal(currentSpiderwebAttract)
  }, [
    currentTheme,
    currentColorMode,
    currentPostView,
    currentReadingFont,
    currentColorful,
    currentGlass,
    currentSpiderweb,
    currentSpiderwebAttract,
  ])

  const activeMeta = getThemeMeta(themeVal)

  const setCookie = (name: string, value: string | null) => {
    if (value === null) {
      document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`
    } else {
      document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`
    }
  }

  const handleStyleChange = (nextTheme: ThemeKey) => {
    if (nextTheme === themeVal) return
    setThemeVal(nextTheme)
    setCookie(THEME_COOKIE_NAME, nextTheme)
    router.refresh()
  }

  const handleColorModeChange = (nextMode: Exclude<ColorMode, 'theme'>) => {
    if (nextMode === colorVal) return
    setColorVal(nextMode)
    setCookie(COLOR_MODE_COOKIE_NAME, nextMode)
    if (nextMode === 'system') {
      const isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
      setCookie('blog-system-dark', isDark ? '1' : '0')
    } else {
      setCookie('blog-system-dark', null)
    }
    router.refresh()
  }

  const handleColorfulChange = (enabled: boolean) => {
    if (enabled === colorfulVal) return
    setColorfulVal(enabled)
    setCookie(COLORFUL_COOKIE_NAME, enabled ? 'on' : 'off')
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.colorful = enabled ? 'on' : 'off'
    }
    router.refresh()
  }

  const handleGlassChange = (enabled: boolean) => {
    if (enabled === glassVal) return
    setGlassVal(enabled)
    setCookie(GLASS_COOKIE_NAME, enabled ? 'on' : 'off')
    router.refresh()
  }

  const handleSpiderwebChange = (enabled: boolean) => {
    if (enabled === spiderVal) return
    setSpiderVal(enabled)
    setCookie(SPIDERWEB_COOKIE_NAME, enabled ? 'on' : 'off')
    router.refresh()
  }

  const handleSpiderwebAttractChange = (enabled: boolean) => {
    if (enabled === attractVal) return
    setAttractVal(enabled)
    setCookie(SPIDERWEB_ATTRACT_COOKIE_NAME, enabled ? 'on' : 'off')
    router.refresh()
  }

  const handlePostViewChange = (nextView: PostViewMode) => {
    if (nextView === viewVal) return
    setViewVal(nextView)
    setCookie(POST_VIEW_COOKIE_NAME, nextView)
    router.refresh()
  }

  const handleReadingFontChange = (nextFont: ReadingFontMode) => {
    if (nextFont === fontVal) return
    setFontVal(nextFont)
    setCookie(READING_FONT_COOKIE_NAME, nextFont)
    router.refresh()
  }

  const handleReset = () => {
    setCookie(THEME_COOKIE_NAME, null)
    setCookie(COLOR_MODE_COOKIE_NAME, null)
    setCookie(POST_VIEW_COOKIE_NAME, null)
    setCookie(READING_FONT_COOKIE_NAME, null)
    setCookie(COLORFUL_COOKIE_NAME, null)
    setCookie(GLASS_COOKIE_NAME, null)
    setCookie(SPIDERWEB_COOKIE_NAME, null)
    setCookie(SPIDERWEB_ATTRACT_COOKIE_NAME, null)
    setCookie('blog-system-dark', null)
    router.refresh()
  }

  const colorIdx = Math.max(
    0,
    COLOR_OPTIONS.findIndex((o) => o.key === colorVal),
  )
  const themeIdx = Math.max(
    0,
    THEME_CATALOG.findIndex((t) => t.key === themeVal),
  )

  return (
    <section className="settings-panel" aria-label="偏好设置">
      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Theme</span>
          <span className="settings-desc">切换光明、黑暗或跟随系统</span>
        </div>
        <div
          className="settings-segmented settings-segmented--3"
          role="radiogroup"
          aria-label="明暗模式"
          style={{ '--seg-idx': colorIdx, '--seg-count': 3 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          {COLOR_OPTIONS.map((opt) => {
            const active = colorVal === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={opt.label}
                title={opt.label}
                className="settings-seg-btn settings-seg-btn--icon"
                onClick={() => handleColorModeChange(opt.key)}
              >
                {opt.key === 'light' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                )}
                {opt.key === 'dark' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                )}
                {opt.key === 'system' && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <path d="M8 21h8M12 17v4" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Style</span>
          <span className="settings-desc">{activeMeta.description}</span>
        </div>
        <div
          className="settings-segmented settings-segmented--3"
          role="radiogroup"
          aria-label="页面风格"
          style={{ '--seg-idx': themeIdx, '--seg-count': 3 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          {THEME_CATALOG.map((item) => {
            const active = themeVal === item.key
            return (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={active}
                title={item.description}
                className="settings-seg-btn"
                onClick={() => handleStyleChange(item.key)}
              >
                {item.shortLabel}
              </button>
            )
          })}
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">View</span>
          <span className="settings-desc">切换扁平时间线或卡片排布文章</span>
        </div>
        <div
          className="settings-segmented settings-segmented--2"
          role="radiogroup"
          aria-label="文章视图"
          style={{ '--seg-idx': viewVal === 'flat' ? 0 : 1, '--seg-count': 2 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={viewVal === 'flat'}
            className="settings-seg-btn"
            onClick={() => handlePostViewChange('flat')}
          >
            扁平
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={viewVal === 'cards'}
            className="settings-seg-btn"
            onClick={() => handlePostViewChange('cards')}
          >
            卡片
          </button>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Font</span>
          <span className="settings-desc">切换文章阅读字体：正常舒展或克制利落</span>
        </div>
        <div
          className="settings-segmented settings-segmented--2"
          role="radiogroup"
          aria-label="文章阅读字体"
          style={{ '--seg-idx': fontVal === 'normal' ? 0 : 1, '--seg-count': 2 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={fontVal === 'normal'}
            className="settings-seg-btn"
            onClick={() => handleReadingFontChange('normal')}
          >
            正常
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={fontVal === 'restrained'}
            className="settings-seg-btn"
            onClick={() => handleReadingFontChange('restrained')}
          >
            克制
          </button>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Colorful</span>
          <span className="settings-desc">按分类与标签呈现柔和多彩标色</span>
        </div>
        <div
          className="settings-segmented settings-segmented--2"
          role="radiogroup"
          aria-label="多彩分类标色"
          style={{ '--seg-idx': colorfulVal ? 0 : 1, '--seg-count': 2 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={colorfulVal}
            className="settings-seg-btn"
            onClick={() => handleColorfulChange(true)}
          >
            On
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!colorfulVal}
            className="settings-seg-btn"
            onClick={() => handleColorfulChange(false)}
          >
            Off
          </button>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Glass</span>
          <span className="settings-desc">iOS 液态毛玻璃与阻尼微交互</span>
        </div>
        <div
          className="settings-segmented settings-segmented--2"
          role="radiogroup"
          aria-label="液态玻璃效果"
          style={{ '--seg-idx': glassVal ? 0 : 1, '--seg-count': 2 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={glassVal}
            className="settings-seg-btn"
            onClick={() => handleGlassChange(true)}
          >
            On
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!glassVal}
            className="settings-seg-btn"
            onClick={() => handleGlassChange(false)}
          >
            Off
          </button>
        </div>
      </div>

      <div className="settings-row">
        <div className="settings-row-label">
          <span className="settings-name">Spiderweb</span>
          <span className="settings-desc">底层粒子蛛网装饰</span>
        </div>
        <div
          className="settings-segmented settings-segmented--2"
          role="radiogroup"
          aria-label="蛛网粒子背景"
          style={{ '--seg-idx': spiderVal ? 0 : 1, '--seg-count': 2 } as CSSProperties}
        >
          <span className="settings-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={spiderVal}
            className="settings-seg-btn"
            onClick={() => handleSpiderwebChange(true)}
          >
            On
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!spiderVal}
            className="settings-seg-btn"
            onClick={() => handleSpiderwebChange(false)}
          >
            Off
          </button>
        </div>
      </div>

      {spiderVal && (
        <div className="settings-row">
          <div className="settings-row-label">
            <span className="settings-name">鼠标吸附</span>
            <span className="settings-desc">关闭后蛛网自由漂浮，不跟随鼠标拉扯</span>
          </div>
          <div
            className="settings-segmented settings-segmented--2"
            role="radiogroup"
            aria-label="蛛网鼠标吸附"
            style={{ '--seg-idx': attractVal ? 0 : 1, '--seg-count': 2 } as CSSProperties}
          >
            <span className="settings-seg-thumb" aria-hidden="true" />
            <button
              type="button"
              role="radio"
              aria-checked={attractVal}
              className="settings-seg-btn"
              onClick={() => handleSpiderwebAttractChange(true)}
            >
              On
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!attractVal}
              className="settings-seg-btn"
              onClick={() => handleSpiderwebAttractChange(false)}
            >
              Off
            </button>
          </div>
        </div>
      )}

      <div className="settings-footer-note">
        <div>
          <strong>On this device</strong>
          <p>
            当前：{activeMeta.label} · {viewVal === 'flat' ? '扁平视图' : '卡片视图'} ·{' '}
            {colorVal === 'light'
              ? '浅色模式'
              : colorVal === 'dark'
                ? '深色模式'
                : '跟随系统'}
          </p>
        </div>
        {hasOverride && (
          <button type="button" className="settings-reset-btn" onClick={handleReset}>
            恢复默认
          </button>
        )}
      </div>
    </section>
  )
}
