import { headers as getHeaders } from 'next/headers.js'
import type { Payload, PayloadRequest } from 'payload'

import { isPrivateModeUnlocked } from '@/lib/article-access'

export type SiteSettingsView = {
  siteName: string
  siteTagline: string
  logoUrl: string | null
  faviconUrl: string | null
  footerText: string
  footerNote: string
  githubUrl: string
  xUrl: string
  postsPerPage: number
  defaultSeoTitle: string
  defaultSeoDescription: string
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsView = {
  siteName: '起点博客',
  siteTagline: '写代码，也写字。',
  logoUrl: null,
  faviconUrl: null,
  footerText: '起点博客 · 个人写作空间',
  footerNote: '',
  githubUrl: '',
  xUrl: '',
  postsPerPage: 9,
  defaultSeoTitle: '',
  defaultSeoDescription: '',
}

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
 * 读取站点设置；读取失败时回退到内置默认值，保证前台永远可用。
 */
export async function getSiteSettings(
  payload: Payload,
  req?: PayloadRequest,
): Promise<SiteSettingsView> {
  try {
    const settings = await payload.findGlobal({
      slug: 'site-settings',
      req,
      overrideAccess: true,
      // 上传字段（Logo、Favicon）需要展开一层才能拿到 url，depth: 0 只会返回 id
      depth: 1,
    })

    if (!settings) {
      return { ...DEFAULT_SITE_SETTINGS }
    }

    const perPage = Number(settings.postsPerPage)

    return {
      siteName: settings.siteName?.trim() || DEFAULT_SITE_SETTINGS.siteName,
      siteTagline: settings.siteTagline?.trim() || '',
      logoUrl: readUploadUrl(settings.logo),
      faviconUrl: readUploadUrl(settings.favicon),
      footerText: settings.footerText?.trim() || DEFAULT_SITE_SETTINGS.footerText,
      footerNote: settings.footerNote?.trim() || '',
      githubUrl:
        typeof (settings as { githubUrl?: unknown }).githubUrl === 'string' &&
        /^https?:\/\//i.test(((settings as { githubUrl?: string }).githubUrl || '').trim())
          ? ((settings as { githubUrl?: string }).githubUrl || '').trim()
          : '',
      xUrl:
        typeof (settings as { xUrl?: unknown }).xUrl === 'string' &&
        /^https?:\/\//i.test(((settings as { xUrl?: string }).xUrl || '').trim())
          ? ((settings as { xUrl?: string }).xUrl || '').trim()
          : '',
      postsPerPage:
        Number.isFinite(perPage) && perPage >= 3 && perPage <= 30
          ? Math.round(perPage)
          : DEFAULT_SITE_SETTINGS.postsPerPage,
      defaultSeoTitle: settings.defaultSeoTitle?.trim() || '',
      defaultSeoDescription: settings.defaultSeoDescription?.trim() || '',
    }
  } catch {
    return { ...DEFAULT_SITE_SETTINGS }
  }
}

export type PrivateAccessConfig = {
  hasPassword: boolean
  passwordHash: string
  passwordVersion: string
}

/**
 * 仅在服务端内部读取私密文章密码摘要与版本号（绝不下发给前端组件）。
 */
export async function getPrivateAccessConfig(
  payload: Payload,
  req?: PayloadRequest,
): Promise<PrivateAccessConfig> {
  try {
    const settings = await payload.findGlobal({
      slug: 'site-settings',
      req,
      overrideAccess: true,
      depth: 0,
    })

    const passwordHash =
      typeof settings?.privateArticlePassword === 'string'
        ? settings.privateArticlePassword.trim()
        : ''
    const passwordVersion =
      typeof settings?.privatePasswordVersion === 'string' && settings.privatePasswordVersion.trim()
        ? settings.privatePasswordVersion.trim()
        : passwordHash
          ? '1'
          : ''

    return {
      hasPassword: Boolean(passwordHash),
      passwordHash,
      passwordVersion,
    }
  } catch {
    return { hasPassword: false, passwordHash: '', passwordVersion: '' }
  }
}

export type PrivateModeState = {
  hasPassword: boolean
  unlocked: boolean
  viewerUserId: number | string | null
  scope: { unlocked: boolean; ownerId: number | string | null }
}

export async function getUserPrivateAccessConfig(
  payload: Payload,
  userId: number | string,
): Promise<PrivateAccessConfig> {
  try {
    const userDoc = await payload.findByID({
      collection: 'users',
      id: userId,
      overrideAccess: true,
      depth: 0,
    })

    const passwordHash =
      typeof userDoc?.privateArticlePassword === 'string'
        ? userDoc.privateArticlePassword.trim()
        : ''
    const hasPassword = Boolean(passwordHash)
    const passwordVersion =
      typeof userDoc?.privatePasswordVersion === 'string' && userDoc.privatePasswordVersion.trim()
        ? userDoc.privatePasswordVersion.trim()
        : hasPassword
          ? '1'
          : 'none'

    return {
      hasPassword,
      passwordHash,
      passwordVersion,
    }
  } catch {
    return { hasPassword: false, passwordHash: '', passwordVersion: 'none' }
  }
}

/**
 * 判断当前登录用户是否在个人控制面板开启了「显示自己的私密文章」。
 */
export async function readPrivateModeState(
  payload: Payload,
  explicitUserId?: number | string | null,
): Promise<PrivateModeState> {
  let viewerUserId: number | string | null = explicitUserId ?? null

  if (viewerUserId == null) {
    try {
      const requestHeaders = await getHeaders()
      const { user } = await payload.auth({ headers: requestHeaders })
      viewerUserId = user?.id ?? null
    } catch {
      viewerUserId = null
    }
  }

  if (viewerUserId == null) {
    return {
      hasPassword: false,
      unlocked: false,
      viewerUserId: null,
      scope: { unlocked: false, ownerId: null },
    }
  }

  const cfg = await getUserPrivateAccessConfig(payload, viewerUserId)
  const unlocked = await isPrivateModeUnlocked(viewerUserId, cfg.passwordVersion)
  return {
    hasPassword: cfg.hasPassword,
    unlocked,
    viewerUserId,
    scope: { unlocked, ownerId: viewerUserId },
  }
}


export type AiRuntimeConfig = {
  enabled: boolean
  apiBaseUrl: string
  apiKey: string
  model: string
  systemPrompt: string
}

/**
 * 仅在服务端内部读取 AI 知识库助手配置（apiKey 绝不下发给前端组件）。
 */
export async function getAiRuntimeConfig(
  payload: Payload,
  req?: PayloadRequest,
): Promise<AiRuntimeConfig> {
  try {
    const settings = (await payload.findGlobal({
      slug: 'site-settings',
      req,
      overrideAccess: true,
      depth: 0,
    })) as unknown as Record<string, unknown> | null

    const enabled = settings?.aiEnabled !== false
    const rawBase =
      typeof settings?.aiApiBaseUrl === 'string' && settings.aiApiBaseUrl.trim()
        ? settings.aiApiBaseUrl.trim()
        : process.env.BLOG_AI_BASE_URL?.trim() || 'https://api.deepseek.com/v1'
    const apiBaseUrl = /^https?:\/\//i.test(rawBase)
      ? rawBase.replace(/\/+$/, '')
      : 'https://api.deepseek.com/v1'
    const apiKey =
      (typeof settings?.aiApiKey === 'string' && settings.aiApiKey.trim()) ||
      process.env.BLOG_AI_API_KEY?.trim() ||
      ''
    const model =
      (typeof settings?.aiModel === 'string' && settings.aiModel.trim()) ||
      process.env.BLOG_AI_MODEL?.trim() ||
      'deepseek-chat'
    const systemPrompt =
      typeof settings?.aiSystemPrompt === 'string' ? settings.aiSystemPrompt.trim() : ''

    return {
      enabled,
      apiBaseUrl,
      apiKey,
      model,
      systemPrompt,
    }
  } catch {
    return {
      enabled: true,
      apiBaseUrl: 'https://api.deepseek.com/v1',
      apiKey: process.env.BLOG_AI_API_KEY?.trim() || '',
      model: process.env.BLOG_AI_MODEL?.trim() || 'deepseek-chat',
      systemPrompt: '',
    }
  }
}
