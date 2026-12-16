'use server'

import { redirect } from 'next/navigation.js'
import { getPayload } from 'payload'

import { clearPayloadAuthCookie, setPayloadAuthCookie } from '@/lib/auth-cookie'
import { getSafeInternalRedirect } from '@/lib/safe-redirect'
import config from '@/payload.config'

export type LoginState = { error?: string }

export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const rawIdentifier = String(
    formData.get('username') || formData.get('email') || '',
  ).trim()
  const password = String(formData.get('password') || '')
  const safeRedirect = getSafeInternalRedirect(formData.get('redirectTo'))

  if (!rawIdentifier || !password) {
    return { error: '请输入邮箱或昵称以及密码。' }
  }

  const payload = await getPayload({ config })

  let resolvedEmail = rawIdentifier
  if (!rawIdentifier.includes('@')) {
    const matched = await payload.find({
      collection: 'users',
      where: {
        name: {
          equals: rawIdentifier,
        },
      },
      limit: 2,
      overrideAccess: true,
    })
    if (matched.docs.length === 0) {
      return { error: '账号或密码不正确，请重试。' }
    }
    if (matched.docs.length > 1) {
      return { error: '存在多个同名昵称，请改用邮箱登录。' }
    }
    resolvedEmail = matched.docs[0].email
  }

  let token: string | undefined
  let role: string | undefined
  let exp: number | undefined
  try {
    const result = await payload.login({
      collection: 'users',
      data: { email: resolvedEmail, password },
    })
    token = result.token
    role = result.user?.role
    exp = result.exp
  } catch (err) {
    // 区分账号被锁定与普通账号密码错误，避免锁定时给出误导性提示
    const isLocked =
      err instanceof Error &&
      (err.name === 'LockedAuth' || err.message.toLowerCase().includes('locked'))
    if (isLocked) {
      return { error: '尝试次数过多，账号已临时锁定，请稍后再试。' }
    }
    // 失败不跳转、不改地址，直接把错误交回页面原地显示
    return { error: '账号或密码不正确，请重试。' }
  }

  if (!token) {
    return { error: '账号或密码不正确，请重试。' }
  }

  // 必须手动写入 Payload 的会话 cookie，否则 /admin 会把你踢回 /admin/login
  await setPayloadAuthCookie(token, exp)

  const isStaff = role === 'super-admin' || role === 'author'

  if (isStaff) {
    redirect(safeRedirect || '/')
  }

  // 非工作人员（普通访客）绝不允许被跳转进 /admin 路径
  const visitorTarget = safeRedirect && !safeRedirect.startsWith('/admin') ? safeRedirect : '/'
  redirect(visitorTarget)
}

export async function logoutAction() {
  await clearPayloadAuthCookie()
  redirect('/')
}
