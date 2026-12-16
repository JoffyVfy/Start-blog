'use client'

import { useRouter } from 'next/navigation'

import {
  THEME_CATALOG,
  THEME_COOKIE_NAME,
  type ThemeKey,
} from '@/lib/theme-settings'
import './ThemeSwitcher.css'

type ThemeSwitcherProps = {
  currentTheme: ThemeKey
  defaultTheme?: ThemeKey
  layout?: 'topbar' | 'sidebar'
}

export function ThemeSwitcher({
  currentTheme,
  layout = 'topbar',
}: ThemeSwitcherProps) {
  const router = useRouter()

  const applyTheme = (key: ThemeKey) => {
    if (key === currentTheme) {
      return
    }
    document.cookie = `${THEME_COOKIE_NAME}=${encodeURIComponent(key)}; path=/; max-age=31536000; SameSite=Lax`
    router.refresh()
  }

  return (
    <div className={`theme-switcher theme-switcher--${layout}`}>
      {layout === 'sidebar' && <span className="theme-switcher-heading">Theme</span>}
      <div className="theme-segmented" role="radiogroup" aria-label="页面风格">
        {THEME_CATALOG.map((item) => {
          const active = currentTheme === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={active}
              title={item.description}
              className="theme-segmented-item"
              onClick={() => applyTheme(item.key)}
            >
              {item.shortLabel}
            </button>
          )
        })}
      </div>
    </div>
  )
}
