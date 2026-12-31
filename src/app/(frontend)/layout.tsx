import type { CSSProperties, ReactNode } from 'react'
import { cookies as getCookies, headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { AmbientSoundProvider } from '@/components/AmbientSoundProvider'
import { FaviconThemeSync } from '@/components/FaviconThemeSync'
import { SettingsModalProvider } from '@/components/SettingsModalProvider'
import { SiteFooterShell } from '@/components/SiteFooterShell'
import { SpiderwebBackground } from '@/components/SpiderwebBackground'
import { getMenu } from '@/lib/menus'
import { getSiteSettings } from '@/lib/site-settings'
import { buildThemeCssVars, resolveColorMode } from '@/lib/theme-css'
import {
  COLOR_MODE_COOKIE_NAME,
  COLORFUL_COOKIE_NAME,
  GLASS_COOKIE_NAME,
  getThemeMeta,
  getThemeSettings,
  MOTION_COOKIE_NAME,
  POST_VIEW_COOKIE_NAME,
  READING_FONT_COOKIE_NAME,
  resolveThemeWithOverride,
  SPIDERWEB_ATTRACT_COOKIE_NAME,
  SPIDERWEB_COOKIE_NAME,
  THEME_COOKIE_NAME,
} from '@/lib/theme-settings'
import config from '@/payload.config'
import './styles.css'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const site = await getSiteSettings(payload)

  const host = requestHeaders.get('host') || 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'

  return {
    metadataBase: new URL(`${protocol}://${host}`),
    title: {
      default: site.defaultSeoTitle || site.siteName,
      template: `%s · ${site.siteName}`,
    },
    description: site.defaultSeoDescription || site.siteTagline || undefined,
    icons: site.faviconUrl
      ? {
          icon: site.faviconUrl,
          apple: site.faviconUrl,
        }
      : {
          icon: [
            {
              url: '/favicon-light.svg',
              media: '(prefers-color-scheme: light)',
              type: 'image/svg+xml',
            },
            {
              url: '/favicon-dark.svg',
              media: '(prefers-color-scheme: dark)',
              type: 'image/svg+xml',
            },
          ],
          apple: '/favicon-light.svg',
        },
    // 让 RSS 阅读器、浏览器能自动发现订阅源
    alternates: {
      types: {
        'application/rss+xml': '/rss.xml',
      },
    },
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const payload = await getPayload({ config })
  const [requestHeaders, cookieStore] = await Promise.all([getHeaders(), getCookies()])

  const [site, baseTheme, footerMenu, authResult] = await Promise.all([
    getSiteSettings(payload),
    getThemeSettings(payload),
    getMenu(payload, 'footer'),
    payload.auth({ headers: requestHeaders }),
  ])
  const isSuperAdmin = authResult.user?.role === 'super-admin'

  const theme = resolveThemeWithOverride(baseTheme, {
    theme: cookieStore.get(THEME_COOKIE_NAME)?.value,
    colorMode: cookieStore.get(COLOR_MODE_COOKIE_NAME)?.value,
    motion: cookieStore.get(MOTION_COOKIE_NAME)?.value,
    glass: cookieStore.get(GLASS_COOKIE_NAME)?.value,
    spiderweb: cookieStore.get(SPIDERWEB_COOKIE_NAME)?.value,
    spiderwebAttract: cookieStore.get(SPIDERWEB_ATTRACT_COOKIE_NAME)?.value,
    postView: cookieStore.get(POST_VIEW_COOKIE_NAME)?.value,
  })
  const themeMeta = getThemeMeta(theme.activeTheme)

  const prefersDark =
    cookieStore.get('blog-system-dark')?.value === '1' ||
    requestHeaders.get('sec-prefers-color-scheme')?.toLowerCase() === 'dark' ||
    requestHeaders.get('x-prefers-color-scheme') === 'dark'
  const colorMode = resolveColorMode(theme, prefersDark)

  const cssVars = buildThemeCssVars(theme, colorMode)
  const readingFont =
    cookieStore.get(READING_FONT_COOKIE_NAME)?.value === 'normal' ? 'normal' : 'restrained'
  const colorfulEnabled = cookieStore.get(COLORFUL_COOKIE_NAME)?.value !== 'off'
  const effectiveColorMode =
    theme.colorMode === 'theme'
      ? theme.activeTheme === 'geek-dark'
        ? 'dark'
        : 'light'
      : theme.colorMode
  const hasSettingsOverride = Boolean(
    cookieStore.get(THEME_COOKIE_NAME)?.value ||
      cookieStore.get(COLOR_MODE_COOKIE_NAME)?.value ||
      cookieStore.get(POST_VIEW_COOKIE_NAME)?.value ||
      cookieStore.get(READING_FONT_COOKIE_NAME)?.value ||
      cookieStore.get(COLORFUL_COOKIE_NAME)?.value ||
      cookieStore.get(GLASS_COOKIE_NAME)?.value ||
      cookieStore.get(SPIDERWEB_COOKIE_NAME)?.value ||
      cookieStore.get(SPIDERWEB_ATTRACT_COOKIE_NAME)?.value,
  )

  return (
    <html
      lang="zh-CN"
      data-theme={theme.activeTheme}
      data-layout={themeMeta.layout}
      data-color-mode={colorMode}
      data-motion={theme.motionEnabled ? 'on' : 'off'}
      data-glass={theme.glassEnabled ? 'on' : 'off'}
      data-spiderweb={theme.spiderwebEnabled ? 'on' : 'off'}
      data-reading-font={readingFont}
      data-colorful={colorfulEnabled ? 'on' : 'off'}
      style={cssVars as CSSProperties}
      // 浏览器扩展（如沉浸式翻译、暗色模式插件）会在 React 接管页面前给 <html> 注入属性，
      // 导致 React 认为服务端与客户端属性不一致而报 hydration 警告。
      // 这里只抑制该元素自身的属性/文本告警，页面其余部分仍会正常做 hydration 校验。
      suppressHydrationWarning
    >
      <body className="blog-site">
        {theme.glassEnabled && (
          <svg
            width="0"
            height="0"
            style={{ position: 'absolute', pointerEvents: 'none' }}
            aria-hidden="true"
          >
            <defs>
              <filter
                id="apple-liquid-glass"
                x="-10%"
                y="-10%"
                width="120%"
                height="120%"
                colorInterpolationFilters="sRGB"
              >
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.012 0.012"
                  numOctaves="2"
                  seed="3"
                  result="noise"
                />
                <feGaussianBlur in="noise" stdDeviation="3" result="smoothNoise" />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="smoothNoise"
                  scale="10"
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>
            </defs>
          </svg>
        )}
        {theme.spiderwebEnabled && (
          <SpiderwebBackground
            colorMode={colorMode}
            theme={theme.activeTheme}
            motionEnabled={theme.motionEnabled}
            attractEnabled={theme.spiderwebAttract}
          />
        )}
        {!site.faviconUrl && <FaviconThemeSync />}
        <AmbientSoundProvider>
          <SettingsModalProvider
            isSuperAdmin={isSuperAdmin}
            snapshot={{
              currentTheme: theme.activeTheme,
              currentColorMode: effectiveColorMode,
              currentPostView: theme.postView,
              currentReadingFont: readingFont,
              currentColorful: colorfulEnabled,
              currentGlass: theme.glassEnabled,
              currentSpiderweb: theme.spiderwebEnabled,
              currentSpiderwebAttract: theme.spiderwebAttract,
              hasOverride: hasSettingsOverride,
            }}
          >
            <div className="blog-site-inner">{children}</div>
            <SiteFooterShell site={site} footerMenu={footerMenu} />
          </SettingsModalProvider>
        </AmbientSoundProvider>
      </body>
    </html>
  )
}
