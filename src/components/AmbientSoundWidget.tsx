'use client'

import { useState } from 'react'

import { AMBIENT_SCENES, useAmbientSound } from './AmbientSoundProvider'
import './AmbientSoundWidget.css'

export function AmbientSoundWidget({ sidebarMode }: { sidebarMode: boolean }) {
  const { playing, scene, volume, togglePlay, selectScene, setVolume } = useAmbientSound()
  const [expanded, setExpanded] = useState(false)
  const currentMeta = AMBIENT_SCENES.find((s) => s.id === scene) ?? AMBIENT_SCENES[0]

  if (!sidebarMode) {
    return (
      <div className="ambient-topbar-wrap">
        <button
          type="button"
          className={`nav-icon-btn ambient-topbar-btn${playing ? ' is-playing' : ''}`}
          aria-label={playing ? `暂停${currentMeta.label}白噪音` : '开启环境白噪音'}
          title={playing ? `正在播放：${currentMeta.label}` : '环境白噪音'}
          onClick={togglePlay}
        >
          <span className={`ambient-bars${playing ? ' is-playing' : ''}`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className={`ambient-widget${playing ? ' is-playing' : ''}${expanded ? ' is-open' : ''}`}>
      <div className="ambient-bar">
        <button
          type="button"
          className="ambient-play-btn"
          aria-label={playing ? `暂停${currentMeta.label}` : `播放${currentMeta.label}`}
          onClick={togglePlay}
        >
          {playing ? (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="5" y="4" width="5" height="16" rx="1.5" />
              <rect x="14" y="4" width="5" height="16" rx="1.5" />
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 4.5v15l13-7.5-13-7.5Z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="ambient-meta-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span className="ambient-name">{currentMeta.label}</span>
          <span className="ambient-tag">{playing ? '播放中' : '白噪音'}</span>
          <span className={`ambient-bars${playing ? ' is-playing' : ''}`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="ambient-chevron" aria-hidden="true">
            {expanded ? '▴' : '▾'}
          </span>
        </button>
      </div>

      {expanded && (
        <div className="ambient-drawer">
          <div className="ambient-scenes" role="radiogroup" aria-label="选择环境白噪音">
            {AMBIENT_SCENES.map((item) => {
              const active = scene === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={item.desc}
                  className={`ambient-scene-chip tone-${item.tone}${active ? ' is-active' : ''}`}
                  onClick={() => selectScene(item.id)}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          <label className="ambient-vol-row">
            <span>音量</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={volume}
              aria-label="环境白噪音音量"
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </label>
        </div>
      )}
    </div>
  )
}
