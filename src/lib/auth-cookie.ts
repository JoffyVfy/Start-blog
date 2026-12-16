import { cookies, headers } from 'next/headers.js'

export async function isHttpsRequest(): Promise<boolean> {
  try {
    const h = await headers()
    const proto = h.get('x-forwarded-proto') || ''
    if (proto.split(',')[0]?.trim().toLowerCase() === 'https') {
      return true
    }
    const origin = h.get('origin') || h.get('referer') || ''
    if (origin.startsWith('https://')) {
      return true
    }
  } catch {
    // ignore outside request context
  }
  return false
}

export async function setPayloadAuthCookie(token: string, exp?: number) {
  const [cookieStore, secure] = await Promise.all([cookies(), isHttpsRequest()])
  cookieStore.set('payload-token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    ...(exp ? { expires: new Date(exp * 1000) } : {}),
  })
}

export async function clearPayloadAuthCookie() {
  const cookieStore = await cookies()
  cookieStore.delete('payload-token')
}
