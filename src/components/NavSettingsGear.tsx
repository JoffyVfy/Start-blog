'use client'

import { useAmbientSound } from './AmbientSoundProvider'
import { useSettingsModal } from './SettingsModalProvider'

export function NavSettingsGear() {
  const { open, toggleModal } = useSettingsModal()
  const { playing } = useAmbientSound()

  return (
    <button
      type="button"
      className={`nav-icon-btn nav-settings-gear${open ? ' is-open' : ''}`}
      aria-label="偏好设置"
      aria-expanded={open}
      title={playing ? '偏好设置（白噪音播放中）' : '偏好设置'}
      onClick={toggleModal}
      style={{ position: 'relative' }}
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{
          transition: 'transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)',
          transform: open ? 'rotate(60deg)' : 'rotate(0deg)',
        }}
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
      {playing && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            background: '#38bdf8',
            boxShadow: '0 0 0 2px var(--blog-panel)',
          }}
        />
      )}
    </button>
  )
}
