'use server'

import { revalidatePath } from 'next/cache'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import { convertMarkdownToLexical } from '@/lib/markdown-to-lexical'
import config from '@/payload.config'

export type QuickCreateTaxonomyResult = {
  error?: string
  item?: {
    id: number
    name: string
  }
}

function buildTaxonomySlug(name: string, prefix: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  return cleaned || `${prefix}-${Date.now().toString(36)}`
}

export async function createCategoryFromWriteAction(
  rawName: string,
): Promise<QuickCreateTaxonomyResult> {
  const name = rawName.trim()
  if (!name) return { error: '请输入分类名称。' }
  if (name.length > 40) return { error: '分类名称过长（最多 40 字）。' }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !isStaffUser(user)) {
    return { error: '仅作者与管理员可以新建分类。' }
  }

  const existing = await payload.find({
    collection: 'categories',
    where: { name: { equals: name } },
    limit: 1,
    overrideAccess: false,
    user,
  })
  if (existing.docs[0]) {
    return { item: { id: existing.docs[0].id, name: existing.docs[0].name } }
  }

  let slug = buildTaxonomySlug(name, 'cat')
  const slugConflict = await payload.find({
    collection: 'categories',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: false,
    user,
  })
  if (slugConflict.docs[0]) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`
  }

  try {
    const created = await payload.create({
      collection: 'categories',
      overrideAccess: false,
      user,
      data: { name, slug },
    })
    revalidatePath('/')
    revalidatePath('/categories')
    revalidatePath('/write')
    return { item: { id: created.id, name: created.name } }
  } catch (err) {
    return { error: err instanceof Error ? err.message : '新建分类失败，请重试。' }
  }
}

export async function createTagFromWriteAction(
  rawName: string,
): Promise<QuickCreateTaxonomyResult> {
  const name = rawName.trim().replace(/^#+/, '')
  if (!name) return { error: '请输入标签名称。' }
  if (name.length > 32) return { error: '标签名称过长（最多 32 字）。' }

  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !isStaffUser(user)) {
    return { error: '仅作者与管理员可以新建标签。' }
  }

  const existing = await payload.find({
    collection: 'tags',
    where: { name: { equals: name } },
    limit: 1,
    overrideAccess: false,
    user,
  })
  if (existing.docs[0]) {
    return { item: { id: existing.docs[0].id, name: existing.docs[0].name } }
  }

  let slug = buildTaxonomySlug(name, 'tag')
  const slugConflict = await payload.find({
    collection: 'tags',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: false,
    user,
  })
  if (slugConflict.docs[0]) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`
  }

  try {
    const created = await payload.create({
      collection: 'tags',
      overrideAccess: false,
      user,
      data: { name, slug },
    })
    revalidatePath('/')
    revalidatePath('/tags')
    revalidatePath('/write')
    return { item: { id: created.id, name: created.name } }
  } catch (err) {
    return { error: err instanceof Error ? err.message : '新建标签失败，请重试。' }
  }
}

export type WritePublishState = {
  error?: string
  success?: string
  articleSlug?: string
  articleId?: number
  status?: 'draft' | 'published'
}

export async function publishFromWritePageAction(
  _prev: WritePublishState,
  formData: FormData,
): Promise<WritePublishState> {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !isStaffUser(user)) {
    return { error: '仅作者与管理员可以在此发布文章。' }
  }

  const editArticleIdRaw = Number(formData.get('articleId'))
  const editArticleId =
    Number.isInteger(editArticleIdRaw) && editArticleIdRaw > 0 ? editArticleIdRaw : undefined
  const rawTitle = String(formData.get('title') ?? '').trim()
  const rawMarkdown = String(formData.get('markdown') ?? '')
  const intent = String(formData.get('intent') ?? 'published') === 'draft' ? 'draft' : 'published'
  const visibility =
    String(formData.get('visibility') ?? 'public') === 'private' ? 'private' : 'public'
  const isPinned = formData.get('isPinned') === '1'
  const categoryIdRaw = Number(formData.get('categoryId'))
  const categoryId = Number.isInteger(categoryIdRaw) && categoryIdRaw > 0 ? categoryIdRaw : undefined
  const tagIds = formData
    .getAll('tagIds')
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n > 0)

  const converted = convertMarkdownToLexical(rawMarkdown)
  const title = rawTitle || converted.title || ''

  if (!title) {
    return { error: '请填写文章标题。' }
  }
  if (!rawMarkdown.trim()) {
    return { error: '正文内容不能为空。' }
  }

  try {
    if (editArticleId) {
      const updateData = {
        title,
        excerpt: converted.excerpt || undefined,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        content: converted.lexical as any,
        category: categoryId ?? null,
        tags: tagIds.length > 0 ? tagIds : [],
        visibility: visibility as 'public' | 'private',
        isPinned,
      }
      const updated =
        intent === 'draft'
          ? await payload.update({
              collection: 'articles',
              id: editArticleId,
              overrideAccess: false,
              user,
              draft: true,
              data: {
                ...updateData,
                _status: 'draft',
              },
            })
          : await payload.update({
              collection: 'articles',
              id: editArticleId,
              overrideAccess: false,
              user,
              draft: false,
              data: {
                ...updateData,
                _status: 'published',
              },
            })

      revalidatePath('/')
      revalidatePath('/archive')
      if (updated.slug) {
        revalidatePath(`/posts/${encodeURIComponent(updated.slug)}`)
      }

      return {
        success: intent === 'draft' ? '已更新并存为草稿。' : '文章更新已发布！',
        articleSlug: updated.slug,
        articleId: updated.id,
        status: intent,
      }
    }

    const baseData = {
      title,
      slug: '',
      excerpt: converted.excerpt || undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      content: converted.lexical as any,
      category: categoryId,
      tags: tagIds.length > 0 ? tagIds : undefined,
      author: user.id,
      visibility: visibility as 'public' | 'private',
      isPinned,
      commentPolicy: 'all' as const,
      publishedAt: intent === 'published' ? new Date().toISOString() : undefined,
    }

    const created =
      intent === 'draft'
        ? await payload.create({
            collection: 'articles',
            overrideAccess: false,
            user,
            draft: true,
            data: {
              ...baseData,
              _status: 'draft',
            },
          })
        : await payload.create({
            collection: 'articles',
            overrideAccess: false,
            user,
            draft: false,
            data: {
              ...baseData,
              _status: 'published',
            },
          })

    revalidatePath('/')
    revalidatePath('/archive')

    return {
      success: intent === 'draft' ? '已保存为草稿。' : '文章已成功发布！',
      articleSlug: created.slug,
      articleId: created.id,
      status: intent,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '保存失败，请稍后重试。'
    return { error: msg }
  }
}
