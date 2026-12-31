import { cookies, headers } from 'next/headers.js'

const DEFAULT_TOKEN_EXPIRATION_SECONDS = 60 * 60 * 24 * 30

export async function isHttpsRequest(): Promise<boolean> {
  try {
    const h = await headers()
    // 优先信任浏览器自带的 origin / referer，避免反向代理写死 x-forwarded-proto: https
    // 导致用户在 http:// 访问时被下发 Secure cookie（浏览器会在刷新后丢弃）
    const origin = h.get('origin') || ''
    if (origin.startsWith('https://')) {
      return true
    }
    if (origin.startsWith('http://')) {
      return false
    }
    const referer = h.get('referer') || ''
    if (referer.startsWith('https://')) {
      return true
    }
    if (referer.startsWith('http://')) {
      return false
    }
    const proto = h.get('x-forwarded-proto') || ''
    if (proto.split(',')[0]?.trim().toLowerCase() === 'https') {
      return true
    }
  } catch {
    // ignore outside request context
  }
  return false
}

export async function setPayloadAuthCookie(token: string, exp?: number) {
  const [cookieStore, secure] = await Promise.all([cookies(), isHttpsRequest()])
  const nowSeconds = Math.floor(Date.now() / 1000)
  const hasValidExp = typeof exp === 'number' && Number.isFinite(exp) && exp > nowSeconds
  const maxAge = hasValidExp ? Math.floor(exp - nowSeconds) : DEFAULT_TOKEN_EXPIRATION_SECONDS
  const expires = new Date((nowSeconds + maxAge) * 1000)

  cookieStore.set('payload-token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge,
    expires,
  })
}

export async function clearPayloadAuthCookie() {
  const cookieStore = await cookies()
  cookieStore.delete({ name: 'payload-token', path: '/' })
}
