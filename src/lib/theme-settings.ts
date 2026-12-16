import type { Payload, PayloadRequest } from 'payload'

export type ThemeKey = 'geek-dark' | 'editorial-timeline' | 'editorial-hybrid'
export type ThemeLayout = 'topbar' | 'sidebar'
export type PostViewMode = 'flat' | 'cards'
export type ReadingFontMode = 'normal' | 'restrained'
export type ColorMode = 'theme' | 'light' | 'dark' | 'system'
export type FontStyle = 'system' | 'serif' | 'mono'

export const THEME_COOKIE_NAME = 'blog-theme-override'
export const COLOR_MODE_COOKIE_NAME = 'blog-color-mode-override'
export const MOTION_COOKIE_NAME = 'blog-motion-override'
export const GLASS_COOKIE_NAME = 'blog-glass-override'
export const SPIDERWEB_COOKIE_NAME = 'blog-spiderweb-override'
export const SPIDERWEB_ATTRACT_COOKIE_NAME = 'blog-spiderweb-attract-override'
export const POST_VIEW_COOKIE_NAME = 'blog-view-override'
export const READING_FONT_COOKIE_NAME = 'blog-font-override'
export const COLORFUL_COOKIE_NAME = 'blog-colorful-override'

export type ThemeMeta = {
  key: ThemeKey
  label: string
  shortLabel: string
  description: string
  layout: ThemeLayout
}

export const THEME_CATALOG: ThemeMeta[] = [
  {
    key: 'editorial-timeline',
    label: '纯白',
    shortLabel: '纯白',
    description: '左侧状态栏 · 纯白画布与深墨夜间配色',
    layout: 'sidebar',
  },
  {
    key: 'editorial-hybrid',
    label: '暖色',
    shortLabel: '暖色',
    description: '左侧状态栏 · 暖白纸感与深暖炭夜间配色',
    layout: 'sidebar',
  },
  {
    key: 'geek-dark',
    label: '极客',
    shortLabel: '极客',
    description: '左侧状态栏 · 深青黑画布与荧光青极客配色',
    layout: 'sidebar',
  },
]

export function getThemeMeta(key: ThemeKey): ThemeMeta {
  return THEME_CATALOG.find((item) => item.key === key) ?? THEME_CATALOG[2]
}

export function isSidebarTheme(key: ThemeKey): boolean {
  return getThemeMeta(key).layout === 'sidebar'
}

export function isMinimalTheme(key: ThemeKey): boolean {
  return key === 'editorial-timeline' || key === 'editorial-hybrid' || key === 'geek-dark'
}

export function isValidThemeKey(value: unknown): value is ThemeKey {
  return typeof value === 'string' && THEME_KEYS.includes(value as ThemeKey)
}

export function isValidColorMode(value: unknown): value is ColorMode {
  return typeof value === 'string' && COLOR_MODES.includes(value as ColorMode)
}

export function isValidPostViewMode(value: unknown): value is PostViewMode {
  return value === 'flat' || value === 'cards'
}

export function getDefaultPostViewMode(_theme: ThemeKey): PostViewMode {
  return 'flat'
}

export type ThemeOverrides = {
  theme?: string | null
  colorMode?: string | null
  motion?: string | null
  glass?: string | null
  spiderweb?: string | null
  spiderwebAttract?: string | null
  postView?: string | null
}

export function resolveThemeWithOverride(
  theme: ThemeSettingsView,
  overrideOrCookie?: string | ThemeOverrides | null,
): ThemeSettingsView {
  const overrides: ThemeOverrides =
    typeof overrideOrCookie === 'string' || overrideOrCookie == null
      ? { theme: overrideOrCookie }
      : overrideOrCookie

  let next = { ...theme }

  if (isValidThemeKey(overrides.theme) && overrides.theme !== theme.activeTheme) {
    next = {
      ...next,
      activeTheme: overrides.theme,
      accentColor: '',
      colorMode: 'theme',
      postView: getDefaultPostViewMode(overrides.theme),
    }
  }

  if (isValidColorMode(overrides.colorMode)) {
    next = {
      ...next,
      colorMode: overrides.colorMode,
    }
  }

  if (overrides.motion === 'on') {
    next = { ...next, motionEnabled: true }
  } else if (overrides.motion === 'off') {
    next = { ...next, motionEnabled: false }
  }

  if (overrides.glass === 'on') {
    next = { ...next, glassEnabled: true }
  } else if (overrides.glass === 'off') {
    next = { ...next, glassEnabled: false }
  }

  if (overrides.spiderweb === 'on') {
    next = { ...next, spiderwebEnabled: true }
  } else if (overrides.spiderweb === 'off') {
    next = { ...next, spiderwebEnabled: false }
  }

  if (overrides.spiderwebAttract === 'on') {
    next = { ...next, spiderwebAttract: true }
  } else if (overrides.spiderwebAttract === 'off') {
    next = { ...next, spiderwebAttract: false }
  }

  if (isValidPostViewMode(overrides.postView)) {
    next = { ...next, postView: overrides.postView }
  }

  return next
}

export type ThemeSettingsView = {
  activeTheme: ThemeKey
  colorMode: ColorMode
  accentColor: string
  fontStyle: FontStyle
  contentWidth: number
  cardRadius: number
  motionEnabled: boolean
  glassEnabled: boolean
  spiderwebEnabled: boolean
  spiderwebAttract: boolean
  postView: PostViewMode
  backgroundImageUrl: string | null
  backgroundMusicUrl: string | null
  backgroundMusicEnabled: boolean
}

export const DEFAULT_THEME_SETTINGS: ThemeSettingsView = {
  activeTheme: 'editorial-timeline',
  colorMode: 'system',
  accentColor: '',
  fontStyle: 'system',
  contentWidth: 72,
  cardRadius: 9,
  motionEnabled: true,
  glassEnabled: true,
  spiderwebEnabled: false,
  spiderwebAttract: true,
  postView: 'flat',
  backgroundImageUrl: null,
  backgroundMusicUrl: null,
  backgroundMusicEnabled: false,
}

const THEME_KEYS: ThemeKey[] = ['geek-dark', 'editorial-timeline', 'editorial-hybrid']
const COLOR_MODES: ColorMode[] = ['theme', 'light', 'dark', 'system']
const FONT_STYLES: FontStyle[] = ['system', 'serif', 'mono']

const HEX_COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

function readUploadUrl(value: unknown): string | null {
  if (value && typeof value === 'object' && 'url' in value) {
    const url = (value as { url?: unknown }).url
    if (typeof url === 'string' && url.trim()) {
      return url.trim()
    }
  }
  return null
}

/**
 * 读取主题与外观设置；任何非法取值都安全回退到默认值。
 */
export async function getThemeSettings(
  payload: Payload,
  req?: PayloadRequest,
): Promise<ThemeSettingsView> {
  try {
    const settings = await payload.findGlobal({
      slug: 'theme-settings',
      req,
      overrideAccess: true,
      // 上传字段（背景图、背景音乐）需要展开一层才能拿到 url，depth: 0 只会返回 id
      depth: 1,
    })

    if (!settings) {
      return { ...DEFAULT_THEME_SETTINGS }
    }

    const width = Number(settings.contentWidth)
    const radius = Number(settings.cardRadius)
    const accent = typeof settings.accentColor === 'string' ? settings.accentColor.trim() : ''

    const activeTheme = THEME_KEYS.includes(settings.activeTheme as ThemeKey)
      ? (settings.activeTheme as ThemeKey)
      : DEFAULT_THEME_SETTINGS.activeTheme

    return {
      activeTheme,
      colorMode: COLOR_MODES.includes(settings.colorMode as ColorMode)
        ? (settings.colorMode as ColorMode)
        : DEFAULT_THEME_SETTINGS.colorMode,
      // 留空表示“跟随主题自带强调色”，这样切换主题时配色是成套的
      accentColor: HEX_COLOR.test(accent) ? accent : '',
      fontStyle: FONT_STYLES.includes(settings.fontStyle as FontStyle)
        ? (settings.fontStyle as FontStyle)
        : DEFAULT_THEME_SETTINGS.fontStyle,
      contentWidth:
        Number.isFinite(width) && width >= 48 && width <= 120
          ? Math.round(width)
          : DEFAULT_THEME_SETTINGS.contentWidth,
      cardRadius:
        Number.isFinite(radius) && radius >= 0 && radius <= 28
          ? Math.round(radius)
          : DEFAULT_THEME_SETTINGS.cardRadius,
      motionEnabled: settings.motionEnabled !== false,
      glassEnabled: DEFAULT_THEME_SETTINGS.glassEnabled,
      spiderwebEnabled: DEFAULT_THEME_SETTINGS.spiderwebEnabled,
      spiderwebAttract: DEFAULT_THEME_SETTINGS.spiderwebAttract,
      postView: getDefaultPostViewMode(activeTheme),
      backgroundImageUrl: readUploadUrl(settings.backgroundImage),
      backgroundMusicUrl: readUploadUrl(settings.backgroundMusic),
      backgroundMusicEnabled: Boolean(settings.backgroundMusicEnabled),
    }
  } catch {
    return { ...DEFAULT_THEME_SETTINGS }
  }
}
