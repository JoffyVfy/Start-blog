import { cookies as getCookies } from 'next/headers.js'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import {
  COLOR_MODE_COOKIE_NAME,
  COLORFUL_COOKIE_NAME,
  GLASS_COOKIE_NAME,
  getThemeSettings,
  POST_VIEW_COOKIE_NAME,
  READING_FONT_COOKIE_NAME,
  resolveThemeWithOverride,
  SPIDERWEB_ATTRACT_COOKIE_NAME,
  SPIDERWEB_COOKIE_NAME,
  THEME_COOKIE_NAME,
} from '@/lib/theme-settings'
import config from '@/payload.config'
import { SettingsStandaloneView } from './SettingsStandaloneView'
import './settings.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '外观设置',
}

export default async function SettingsPage() {
  const payload = await getPayload({ config })
  const cookieStore = await getCookies()
  const baseTheme = await getThemeSettings(payload)

  const theme = resolveThemeWithOverride(baseTheme, {
    theme: cookieStore.get(THEME_COOKIE_NAME)?.value,
    colorMode: cookieStore.get(COLOR_MODE_COOKIE_NAME)?.value,
    glass: cookieStore.get(GLASS_COOKIE_NAME)?.value,
    spiderweb: cookieStore.get(SPIDERWEB_COOKIE_NAME)?.value,
    spiderwebAttract: cookieStore.get(SPIDERWEB_ATTRACT_COOKIE_NAME)?.value,
    postView: cookieStore.get(POST_VIEW_COOKIE_NAME)?.value,
  })

  const effectiveColorMode =
    theme.colorMode === 'theme'
      ? theme.activeTheme === 'geek-dark'
        ? 'dark'
        : 'light'
      : theme.colorMode

  const readingFont =
    cookieStore.get(READING_FONT_COOKIE_NAME)?.value === 'normal' ? 'normal' : 'restrained'
  const colorfulEnabled = cookieStore.get(COLORFUL_COOKIE_NAME)?.value !== 'off'

  return (
    <>
      <BlogNav current="/settings" />
      <main className="content-shell settings-page">
        <header className="settings-header">
          <p className="settings-eyebrow">PREFERENCES</p>
          <h1 className="settings-title">外观与显示设置</h1>
          <p className="settings-subtitle">
            仅保存在当前浏览器设备，你可以自由组合自己喜欢的页面风格与明暗配色。
          </p>
        </header>

        <SettingsStandaloneView
          snapshot={{
            currentTheme: theme.activeTheme,
            currentColorMode: effectiveColorMode,
            currentPostView: theme.postView,
            currentReadingFont: readingFont,
            currentColorful: colorfulEnabled,
            currentGlass: theme.glassEnabled,
            currentSpiderweb: theme.spiderwebEnabled,
            currentSpiderwebAttract: theme.spiderwebAttract,
            hasOverride: Boolean(
              cookieStore.get(THEME_COOKIE_NAME)?.value ||
                cookieStore.get(COLOR_MODE_COOKIE_NAME)?.value ||
                cookieStore.get(POST_VIEW_COOKIE_NAME)?.value ||
                cookieStore.get(READING_FONT_COOKIE_NAME)?.value ||
                cookieStore.get(COLORFUL_COOKIE_NAME)?.value ||
                cookieStore.get(GLASS_COOKIE_NAME)?.value ||
                cookieStore.get(SPIDERWEB_COOKIE_NAME)?.value ||
                cookieStore.get(SPIDERWEB_ATTRACT_COOKIE_NAME)?.value,
            ),
          }}
        />
      </main>
    </>
  )
}
