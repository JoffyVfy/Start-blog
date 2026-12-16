'use server'

import { revalidatePath } from 'next/cache'
import { headers as getHeaders } from 'next/headers.js'
import { APIError, getPayload } from 'payload'

import { MAX_COMMENT_LENGTH } from '@/lib/comment-format'
import {
  buildSafeCommentImageName,
  COMMENT_IMAGE_MAX_BYTES,
  detectSafeCommentImage,
} from '@/lib/comment-media'
import { checkArticleCommentPermission } from '@/lib/comments'
import config from '@/payload.config'

export type CommentFormState = {
  error?: string
  success?: string
  nonce?: number
}

export async function createCommentAction(
  _prevState: CommentFormState,
  formData: FormData,
): Promise<CommentFormState> {
  const rawArticleId = String(formData.get('articleId') || '').trim()
  const articleSlug = String(formData.get('articleSlug') || '').trim()
  const rawParentId = String(formData.get('parentId') || '').trim()
  const content = String(formData.get('content') || '').trim()

  const articleId = /^\d+$/.test(rawArticleId) ? Number(rawArticleId) : null
  const parentId = /^\d+$/.test(rawParentId) ? Number(rawParentId) : null

  if (articleId == null) {
    return { error: '文章参数无效，请刷新页面后重试。' }
  }
  if (!content) {
    return { error: '请输入评论内容。' }
  }
  if (Array.from(content).length > MAX_COMMENT_LENGTH) {
    return { error: `评论内容不能超过 ${MAX_COMMENT_LENGTH} 字。` }
  }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return { error: '请先登录后再发表评论。' }
  }

  const perm = await checkArticleCommentPermission(payload, articleId, user)
  if (!perm.canComment) {
    return { error: perm.reason || '当前无法在此文章下评论。' }
  }

  let uploadedMediaId: number | null = null
  const maybeFile = formData.get('image')
  if (maybeFile instanceof File && maybeFile.size > 0) {
    if (maybeFile.size > COMMENT_IMAGE_MAX_BYTES) {
      return { error: '评论图片不能超过 2 MB。' }
    }
    const buffer = Buffer.from(await maybeFile.arrayBuffer())
    const detected = detectSafeCommentImage(buffer)
    if (!detected) {
      return { error: '仅支持 PNG、JPG、GIF 或 WebP 格式的图片。' }
    }

    const mediaDoc = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: {
        alt: '评论配图',
      },
      file: {
        data: buffer,
        mimetype: detected.mimetype,
        name: buildSafeCommentImageName(detected.ext),
        size: buffer.length,
      },
    })
    uploadedMediaId = mediaDoc.id
  }

  try {
    const created = await payload.create({
      collection: 'comments',
      overrideAccess: false,
      user,
      data: {
        article: articleId,
        author: user.id,
        content,
        // 这里只是占位：Comments 的 beforeValidate/beforeChange 会始终按「评论者身份」重新判定，
        // 所以作者/超管提交后仍会自动变成 approved，普通访客仍是 pending。
        status: 'pending',
        ...(parentId != null ? { parent: parentId } : {}),
        ...(uploadedMediaId != null ? { image: uploadedMediaId } : {}),
      },
    })

    if (articleSlug) {
      revalidatePath(`/posts/${encodeURIComponent(articleSlug)}`)
    }
    revalidatePath('/account')
    revalidatePath('/', 'layout')

    return {
      success:
        created.status === 'approved'
          ? '评论已发布。'
          : '评论已提交，审核通过后将公开展示。',
      nonce: Date.now(),
    }
  } catch (err) {
    if (uploadedMediaId != null) {
      try {
        await payload.delete({
          collection: 'media',
          id: uploadedMediaId,
          overrideAccess: true,
        })
      } catch {
        // 清理失败不影响错误反馈
      }
    }
    const message =
      err instanceof APIError && err.status < 500
        ? err.message
        : '发表评论失败，请稍后重试。'
    if (!(err instanceof APIError && err.status < 500)) {
      console.error('createCommentAction error:', err)
    }
    return { error: message }
  }
}

export async function moderateCommentAction(formData: FormData): Promise<void> {
  const rawCommentId = String(formData.get('commentId') || '').trim()
  const nextStatus = String(formData.get('nextStatus') || '').trim()
  const articleSlug = String(formData.get('articleSlug') || '').trim()

  const commentId = /^\d+$/.test(rawCommentId) ? Number(rawCommentId) : null
  if (commentId == null || (nextStatus !== 'approved' && nextStatus !== 'rejected')) {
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
      collection: 'comments',
      id: commentId,
      overrideAccess: false,
      user,
      data: {
        status: nextStatus,
      },
    })
  } catch {
    return
  }

  if (articleSlug) {
    revalidatePath(`/posts/${encodeURIComponent(articleSlug)}`)
  }
  revalidatePath('/account')
  revalidatePath('/', 'layout')
}
