import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers.js'

import { isHttpsRequest } from '@/lib/auth-cookie'

const COOKIE_NAME = 'private-articles-mode'

function getSecret(): string {
  const secret = process.env.PAYLOAD_SECRET || ''
  return secret.length >= 16 ? secret : 'dev-only-fallback-secret-please-change'
}

function sign(payload: string): string {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url')
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) {
    return false
  }
  return timingSafeEqual(bufA, bufB)
}

type PrivateModePayload = {
  unlocked: boolean
  uid: string
  v: string
}

/**
 * 判断当前登录用户是否在当前浏览器开启了「显示私密文章」。
 * 若用户修改过密码或切换了账号，旧 Cookie 会自动失效。
 */
export async function isPrivateModeUnlocked(
  userId: string | number,
  passwordVersion: string,
): Promise<boolean> {
  if (userId == null || !passwordVersion) {
    return false
  }

  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get(COOKIE_NAME)?.value
    if (!raw) {
      return false
    }

    const separator = raw.lastIndexOf('.')
    if (separator <= 0) {
      return false
    }

    const encoded = raw.slice(0, separator)
    const signature = raw.slice(separator + 1)
    if (!safeEqual(sign(encoded), signature)) {
      return false
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as PrivateModePayload
    return (
      parsed.unlocked === true &&
      parsed.uid === String(userId) &&
      parsed.v === passwordVersion
    )
  } catch {
    return false
  }
}

/**
 * 写入签名 Cookie（httpOnly，30 天有效），开启当前用户的私密文章展示。
 */
export async function enablePrivateMode(
  userId: string | number,
  passwordVersion: string,
): Promise<void> {
  const cookieStore = await cookies()
  const encoded = Buffer.from(
    JSON.stringify({
      unlocked: true,
      uid: String(userId),
      v: passwordVersion,
    } satisfies PrivateModePayload),
    'utf8',
  ).toString('base64url')

  cookieStore.set(COOKIE_NAME, `${encoded}.${sign(encoded)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: await isHttpsRequest(),
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
}

/**
 * 关闭私密文章展示（无需密码，直接清除 Cookie）。
 */
export async function disablePrivateMode(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}
