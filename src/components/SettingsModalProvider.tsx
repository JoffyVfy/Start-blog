'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { SettingsControls } from '@/app/(frontend)/settings/SettingsControls'
import { AMBIENT_SCENES, useAmbientSound } from '@/components/AmbientSoundProvider'
import type { ColorMode, PostViewMode, ReadingFontMode, ThemeKey } from '@/lib/theme-settings'
import '@/app/(frontend)/settings/settings.css'
import './SettingsModal.css'

export type SettingsSnapshot = {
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

type SettingsTab = 'appearance' | 'ambient'

type SettingsModalContextValue = {
  open: boolean
  openModal: (tab?: SettingsTab) => void
  closeModal: () => void
  toggleModal: () => void
}

const SettingsModalContext = createContext<SettingsModalContextValue | null>(null)

export function useSettingsModal() {
  const ctx = useContext(SettingsModalContext)
  if (!ctx) {
    throw new Error('useSettingsModal must be used inside SettingsModalProvider')
  }
  return ctx
}

export function AmbientSoundTabPanel() {
  const { playing, scene, volume, togglePlay, selectScene, setVolume } = useAmbientSound()
  const activeMeta = AMBIENT_SCENES.find((s) => s.id === scene) ?? AMBIENT_SCENES[0]

  return (
    <div className="ambient-tab-panel">
      <div className="ambient-tab-hero">
        <div className="ambient-tab-hero-copy">
          <div className="ambient-tab-status">
            <span className={`ambient-tab-dot${playing ? ' is-live' : ''}`} aria-hidden="true" />
            <span>{playing ? `正在播放 · ${activeMeta.label}` : '未开启环境音'}</span>
          </div>
          <h3>{activeMeta.label}</h3>
          <p>{activeMeta.desc} · 全站切换页面自动连续播放</p>
        </div>

        <button
          type="button"
          className={`ambient-master-btn${playing ? ' is-playing' : ''}`}
          onClick={togglePlay}
        >
          {playing ? (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="5" y="4" width="5" height="16" rx="1.5" />
                <rect x="14" y="4" width="5" height="16" rx="1.5" />
              </svg>
              <span>暂停播放</span>
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4.5v15l13-7.5-13-7.5Z" />
              </svg>
              <span>开始播放</span>
            </>
          )}
        </button>
      </div>

      <div className="ambient-cards-grid" role="radiogroup" aria-label="选择环境白噪音场景">
        {AMBIENT_SCENES.map((item) => {
          const isSelected = scene === item.id
          const isRunning = isSelected && playing
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`ambient-scene-card tone-${item.tone}${isSelected ? ' is-selected' : ''}${isRunning ? ' is-running' : ''}`}
              onClick={() => selectScene(item.id)}
            >
              <div className="ambient-card-top">
                <span className="ambient-card-title">{item.label}</span>
                <span className={`ambient-card-eq${isRunning ? ' is-playing' : ''}`} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <span className="ambient-card-desc">{item.desc}</span>
            </button>
          )
        })}
      </div>

      <div className="ambient-volume-card">
        <div className="ambient-volume-head">
          <span>环境音音量</span>
          <strong>{Math.round(volume * 100)}%</strong>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          value={volume}
          aria-label="环境音音量"
          className="ambient-volume-slider"
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </div>
    </div>
  )
}

export function SettingsTabbedBody({
  snapshot,
  activeTab,
  onTabChange,
  isSuperAdmin = false,
}: {
  snapshot: SettingsSnapshot
  activeTab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  isSuperAdmin?: boolean
}) {
  const { playing } = useAmbientSound()

  return (
    <div className="settings-modal-body">
      <aside className="settings-modal-nav" aria-label="设置分类">
        <button
          type="button"
          className={`settings-tab-btn${activeTab === 'appearance' ? ' is-active' : ''}`}
          onClick={() => onTabChange('appearance')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
          <span>外观与显示</span>
        </button>

        <button
          type="button"
          className={`settings-tab-btn${activeTab === 'ambient' ? ' is-active' : ''}`}
          onClick={() => onTabChange('ambient')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
          <span>环境白噪音</span>
          {playing && <span className="settings-tab-live-dot" aria-label="播放中" />}
        </button>

        {isSuperAdmin && (
          <a href="/admin" className="settings-admin-link">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            </svg>
            <span>管理后台</span>
            <span className="settings-admin-arrow" aria-hidden="true">↗</span>
          </a>
        )}
      </aside>

      <div className="settings-modal-content">
        {activeTab === 'appearance' ? (
          <SettingsControls {...snapshot} />
        ) : (
          <AmbientSoundTabPanel />
        )}
      </div>
    </div>
  )
}

export function SettingsModalProvider({
  snapshot,
  isSuperAdmin = false,
  children,
}: {
  snapshot: SettingsSnapshot
  isSuperAdmin?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance')

  const openModal = useCallback((tab?: SettingsTab) => {
    if (tab) setActiveTab(tab)
    setOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setOpen(false)
  }, [])

  const toggleModal = useCallback(() => {
    setOpen((prev) => !prev)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const modalNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="settings-modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setOpen(false)
              }
            }}
          >
            <div
              className="settings-modal-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="settings-modal-heading"
            >
              <header className="settings-modal-header">
                <div>
                  <h2 id="settings-modal-heading">偏好设置</h2>
                  <p>仅保存在当前浏览器，实时生效不打断阅读</p>
                </div>
                <button
                  type="button"
                  className="settings-modal-close"
                  aria-label="关闭设置"
                  title="关闭 (Esc)"
                  onClick={() => setOpen(false)}
                >
                  ×
                </button>
              </header>

              <SettingsTabbedBody
                snapshot={snapshot}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                isSuperAdmin={isSuperAdmin}
              />
            </div>
          </div>,
          document.body,
        )
      : null

  return (
    <SettingsModalContext.Provider value={{ open, openModal, closeModal, toggleModal }}>
      {children}
      {modalNode}
    </SettingsModalContext.Provider>
  )
}
