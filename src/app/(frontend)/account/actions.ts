'use server'

import { revalidatePath } from 'next/cache'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { disablePrivateMode, enablePrivateMode } from '@/lib/article-access'
import { hashArticlePassword, verifyArticlePassword } from '@/lib/article-password'
import { setPayloadAuthCookie } from '@/lib/auth-cookie'
import { getUserPrivateAccessConfig } from '@/lib/site-settings'
import config from '@/payload.config'

export type ActionFeedback = { error?: string; success?: string; nonce?: number }

export async function updateProfileAction(
  _prevState: ActionFeedback,
  formData: FormData,
): Promise<ActionFeedback> {
  const name = String(formData.get('name') || '').trim()
  if (!name || name.length > 40) {
    return { error: '请输入 1 到 40 个字的显示昵称。' }
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    user,
    overrideAccess: false,
    data: { name },
  })

  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return { success: '显示昵称已更新。', nonce: Date.now() }
}

export async function updateNicknameInlineAction(rawName: string): Promise<ActionFeedback> {
  const name = rawName.trim()
  if (!name || name.length > 40) {
    return { error: '请输入 1 到 40 个字的显示昵称。' }
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    user,
    overrideAccess: false,
    data: { name },
  })

  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return { success: '昵称已保存', nonce: Date.now() }
}

export async function updateAvatarAction(rawAvatarUrl: string): Promise<ActionFeedback> {
  const avatarUrl = rawAvatarUrl.trim()
  if (avatarUrl !== '') {
    const validPrefix = /^data:image\/(webp|jpeg|jpg|png);base64,/i.test(avatarUrl)
    if (!validPrefix) {
      return { error: '仅支持 JPG、PNG、WebP 格式图片。' }
    }
    if (avatarUrl.length > 90_000) {
      return { error: '头像压缩后体积过大，请换一张图片重试。' }
    }
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    user,
    overrideAccess: false,
    data: { avatarUrl: avatarUrl || null },
  })

  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return {
    success: avatarUrl ? '头像已更新' : '已恢复默认首字头像',
    nonce: Date.now(),
  }
}

export async function changePasswordAction(
  _prevState: ActionFeedback,
  formData: FormData,
): Promise<ActionFeedback> {
  const currentPassword = String(formData.get('currentPassword') || '')
  const newPassword = String(formData.get('newPassword') || '')
  const confirmPassword = String(formData.get('confirmPassword') || '')

  if (!currentPassword) {
    return { error: '请输入当前密码。' }
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    return { error: '新密码长度需在 6 到 128 位之间。' }
  }
  if (newPassword !== confirmPassword) {
    return { error: '两次输入的新密码不一致。' }
  }
  if (newPassword === currentPassword) {
    return { error: '新密码不能与当前密码相同。' }
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  try {
    await payload.login({
      collection: 'users',
      data: { email: user.email, password: currentPassword },
    })
  } catch (err) {
    const isLocked =
      err instanceof Error &&
      (err.name === 'LockedAuth' || err.message.toLowerCase().includes('locked'))
    if (isLocked) {
      return { error: '验证失败次数过多，账号已临时锁定，请稍后再试。' }
    }
    return { error: '当前密码不正确。' }
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    user,
    overrideAccess: false,
    data: { password: newPassword },
  })

  // 刷新会话 cookie，保证修改密码后当前浏览器不会意外掉线
  const refreshed = await payload.login({
    collection: 'users',
    data: { email: user.email, password: newPassword },
  })
  if (refreshed.token) {
    await setPayloadAuthCookie(refreshed.token, refreshed.exp)
  }

  return { success: '密码已成功修改。', nonce: Date.now() }
}

export async function enablePrivateModeNoPasswordAction(): Promise<ActionFeedback> {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  const cfg = await getUserPrivateAccessConfig(payload, user.id)
  if (cfg.hasPassword && cfg.passwordHash) {
    return { error: '你已设置私密密码，请输入密码开启。' }
  }

  await enablePrivateMode(user.id, cfg.passwordVersion)
  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return { success: '已开启显示私密文章。', nonce: Date.now() }
}

export async function enablePrivateModeAction(
  _prevState: ActionFeedback,
  formData: FormData,
): Promise<ActionFeedback> {
  const password = String(formData.get('password') || '')

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  const cfg = await getUserPrivateAccessConfig(payload, user.id)
  if (!cfg.hasPassword || !cfg.passwordHash) {
    await enablePrivateMode(user.id, cfg.passwordVersion)
    revalidatePath('/', 'layout')
    revalidatePath('/account')
    return { success: '已开启显示私密文章。', nonce: Date.now() }
  }

  if (!password) {
    return { error: '请输入你的私密文章访问密码。' }
  }

  if (!verifyArticlePassword(password, cfg.passwordHash)) {
    return { error: '私密文章密码不正确，请重试。' }
  }

  await enablePrivateMode(user.id, cfg.passwordVersion)
  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return { success: '已开启显示私密文章。', nonce: Date.now() }
}

export async function changePrivatePasswordAction(
  _prevState: ActionFeedback,
  formData: FormData,
): Promise<ActionFeedback> {
  const intent = String(formData.get('intent') || 'save')
  const currentPassword = String(formData.get('currentPassword') || '')
  const newPassword = String(formData.get('newPassword') || '').trim()
  const confirmPassword = String(formData.get('confirmPassword') || '').trim()

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '登录状态已失效，请重新登录。' }
  }

  const cfg = await getUserPrivateAccessConfig(payload, user.id)
  if (cfg.hasPassword && cfg.passwordHash) {
    if (!verifyArticlePassword(currentPassword, cfg.passwordHash)) {
      return { error: '当前私密密码不正确。' }
    }
  }

  if (intent === 'clear') {
    const nextVersion = `none-${Date.now().toString(36)}`
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      data: {
        privateArticlePassword: null,
        privatePasswordVersion: nextVersion,
      },
    })
    await enablePrivateMode(user.id, nextVersion)
    revalidatePath('/', 'layout')
    revalidatePath('/account')
    return { success: '已清除私密密码，之后可直接开关私密文章。', nonce: Date.now() }
  }

  if (newPassword.length < 4 || newPassword.length > 64) {
    return { error: '私密密码长度需在 4 到 64 位之间。' }
  }
  if (newPassword !== confirmPassword) {
    return { error: '两次输入的密码不一致。' }
  }

  const nextVersion = Date.now().toString(36)
  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      privateArticlePassword: hashArticlePassword(newPassword),
      privatePasswordVersion: nextVersion,
    },
  })

  // 当前设备直接同步为新版本，其他设备需用新密码重新开启
  await enablePrivateMode(user.id, nextVersion)

  revalidatePath('/', 'layout')
  revalidatePath('/account')
  return {
    success: cfg.hasPassword
      ? '私密文章密码已更新，其他设备需用新密码重新开启。'
      : '已设置私密文章密码，后续开启私密文章时需验证此密码。',
    nonce: Date.now(),
  }
}

export async function disablePrivateModeAction(): Promise<void> {
  await disablePrivateMode()
  revalidatePath('/', 'layout')
  revalidatePath('/account')
}

export async function toggleOpenNewUserAccessAction(enabled: boolean): Promise<ActionFeedback> {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || user.role !== 'super-admin') {
    return { error: '仅超级管理员可调整新用户开放权限。' }
  }

  await payload.updateGlobal({
    slug: 'comment-settings',
    overrideAccess: true,
    data: {
      openNewUserAccess: enabled,
      autoApproveNormalVisitors: enabled,
    },
  })

  revalidatePath('/', 'layout')
  revalidatePath('/account')
  revalidatePath('/register')
  return {
    success: enabled
      ? '已开启：新注册用户可直接发文且评论免审直发。'
      : '已关闭：新注册用户恢复为需审核的普通访客。',
    nonce: Date.now(),
  }
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const rawId = String(formData.get('notificationId') || '').trim()
  const notificationId = /^\d+$/.test(rawId) ? Number(rawId) : null
  if (notificationId == null) {
    return
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })
  if (!user) {
    return
  }

  try {
    await payload.update({
      collection: 'notifications',
      id: notificationId,
      overrideAccess: false,
      user,
      data: { isRead: true },
    })
  } catch {
    return
  }

  revalidatePath('/account')
  revalidatePath('/', 'layout')
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })
  if (!user) {
    return
  }

  try {
    await payload.update({
      collection: 'notifications',
      overrideAccess: false,
      user,
      where: {
        and: [{ recipient: { equals: user.id } }, { isRead: { equals: false } }],
      },
      data: { isRead: true },
    })
  } catch {
    return
  }

  revalidatePath('/account')
  revalidatePath('/', 'layout')
}
