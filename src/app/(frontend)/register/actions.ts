'use server'

import { redirect } from 'next/navigation.js'
import { getPayload } from 'payload'

import { setPayloadAuthCookie } from '@/lib/auth-cookie'
import { getOpenNewUserAccess } from '@/lib/comment-settings'
import { getSafeInternalRedirect } from '@/lib/safe-redirect'
import config from '@/payload.config'

export type RegisterState = { error?: string }

export async function registerAction(
  _prevState: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const name = String(formData.get('name') || '').trim()
  const email = String(formData.get('email') || '')
    .trim()
    .toLowerCase()
  const password = String(formData.get('password') || '')
  const confirmPassword = String(formData.get('confirmPassword') || '')
  const safeRedirect = getSafeInternalRedirect(formData.get('redirectTo'))

  if (!name || name.length > 40) {
    return { error: '请输入 1 到 40 个字的显示昵称。' }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: '请输入有效的邮箱地址。' }
  }

  if (password.length < 6 || password.length > 128) {
    return { error: '密码长度需在 6 到 128 位之间。' }
  }

  if (password !== confirmPassword) {
    return { error: '两次输入的密码不一致，请核对。' }
  }

  const payload = await getPayload({ config })

  const existing = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: { email: { equals: email } },
    depth: 0,
    limit: 1,
  })
  if (existing.docs.length > 0) {
    return { error: '该邮箱已被注册，请直接登录。' }
  }

  const openNewUserAccess = await getOpenNewUserAccess(payload)

  try {
    // 默认固定为普通访客（visitor）和需审核等级（normal）；
    // 当超级管理员开启「一键开放新用户权限」后，新注册用户直接获得作者发文与评论免审权限
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        name,
        email,
        password,
        role: openNewUserAccess ? 'author' : 'visitor',
        trustLevel: openNewUserAccess ? 'trusted' : 'normal',
      },
    })
  } catch {
    return { error: '注册未能完成，请检查邮箱或密码后重试。' }
  }

  const loginResult = await payload.login({
    collection: 'users',
    data: { email, password },
  })
  if (loginResult.token) {
    await setPayloadAuthCookie(loginResult.token, loginResult.exp)
  }

  const target = safeRedirect && !safeRedirect.startsWith('/admin') ? safeRedirect : '/'
  redirect(target)
}
