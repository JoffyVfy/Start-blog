'use server'

import { revalidatePath } from 'next/cache'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import config from '@/payload.config'

export async function unpinArticleAction(
  articleId: number | string,
): Promise<{ ok: boolean; error?: string }> {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !isStaffUser(user)) {
    return { ok: false, error: '仅管理员与作者可以取消置顶。' }
  }

  const targetId = Number(articleId)
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return { ok: false, error: '无效的文章 ID。' }
  }

  try {
    // 1. 清除文章自身的「置顶到首页」开关
    await payload.update({
      collection: 'articles',
      id: targetId,
      overrideAccess: true,
      data: {
        isPinned: false,
      },
    })

    // 2. 如果「首页设置 → 置顶文章」里也选了这篇，一并移除
    const homeSettings = await payload.findGlobal({
      slug: 'home-settings',
      depth: 0,
      overrideAccess: true,
    })
    const currentPinned = Array.isArray(homeSettings?.pinnedPosts) ? homeSettings.pinnedPosts : []
    const nextPinned = currentPinned
      .map((item) => (typeof item === 'object' && item !== null ? Number(item.id) : Number(item)))
      .filter((id) => Number.isInteger(id) && id > 0 && id !== targetId)

    if (nextPinned.length !== currentPinned.length) {
      await payload.updateGlobal({
        slug: 'home-settings',
        overrideAccess: true,
        data: {
          pinnedPosts: nextPinned,
        },
      })
    }

    revalidatePath('/')
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '取消置顶失败，请稍后重试。',
    }
  }
}
