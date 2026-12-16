import type { Payload } from 'payload'

import { extractRelationId, getUserId, getUserRole } from '@/access/roles'
import { summarizeCommentText } from '@/lib/comment-format'
import type { Comment, Notification, User } from '@/payload-types'

export type CommentStatus = 'pending' | 'approved' | 'rejected'

export type CommentItemView = {
  id: number
  authorId: number | null
  authorName: string
  authorRole: 'super-admin' | 'author' | 'visitor' | null
  isArticleAuthor: boolean
  status: CommentStatus
  moderationNote: string | null
  content: string
  image: {
    url: string
    alt: string
    width: number | null
    height: number | null
  } | null
  createdAt: string
  replyToName: string | null
  replies: CommentItemView[]
}

export type ArticleCommentPermission = {
  policy: 'all' | 'allowlist' | 'closed'
  canComment: boolean
  reason?: string
}

export async function findUserPublicMetaMap(
  payload: Payload,
  userIds: number[],
): Promise<Map<number, { name: string; role: 'super-admin' | 'author' | 'visitor' | null }>> {
  const uniqueIds = Array.from(new Set(userIds.filter((id) => Number.isFinite(id))))
  const map = new Map<number, { name: string; role: 'super-admin' | 'author' | 'visitor' | null }>()
  if (uniqueIds.length === 0) {
    return map
  }

  const res = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: { id: { in: uniqueIds } },
    depth: 0,
    pagination: false,
    select: {
      name: true,
      role: true,
    },
  })

  for (const u of res.docs) {
    map.set(u.id, {
      name: u.name?.trim() || '匿名用户',
      role: u.role ?? null,
    })
  }
  return map
}

export async function checkArticleCommentPermission(
  payload: Payload,
  articleId: number,
  user: User | null | undefined,
): Promise<ArticleCommentPermission> {
  const article = await payload.findByID({
    collection: 'articles',
    id: articleId,
    depth: 0,
    overrideAccess: true,
    select: {
      _status: true,
      deletedAt: true,
      author: true,
      commentPolicy: true,
      commentAllowedUsers: true,
    },
  })

  if (!article || article._status !== 'published' || article.deletedAt) {
    return { policy: 'closed', canComment: false, reason: '文章未发布，暂不可评论。' }
  }

  const policy = article.commentPolicy || 'all'
  if (policy === 'closed') {
    return { policy: 'closed', canComment: false, reason: '本文已关闭评论。' }
  }

  const userId = getUserId(user)
  if (userId == null) {
    return { policy, canComment: false, reason: '请先登录后发表评论或回复。' }
  }

  if (policy === 'allowlist') {
    const role = getUserRole(user)
    const articleAuthorId = extractRelationId(article.author)
    const allowedIds = Array.isArray(article.commentAllowedUsers)
      ? article.commentAllowedUsers
          .map((item) => extractRelationId(item))
          .filter((id): id is number => id != null)
      : []

    if (
      role !== 'super-admin' &&
      articleAuthorId !== userId &&
      typeof userId === 'number' &&
      !allowedIds.includes(userId)
    ) {
      return {
        policy: 'allowlist',
        canComment: false,
        reason: '本文当前仅允许指定用户发表评论。',
      }
    }
  }

  return { policy, canComment: true }
}

function extractImageView(image: Comment['image']): CommentItemView['image'] {
  if (!image || typeof image !== 'object' || !image.url) {
    return null
  }
  return {
    url: image.url,
    alt: image.alt || '评论配图',
    width: typeof image.width === 'number' ? image.width : null,
    height: typeof image.height === 'number' ? image.height : null,
  }
}

export async function findArticleComments(
  payload: Payload,
  articleId: number,
  articleAuthorId: number | null,
  viewer: User | null | undefined,
): Promise<{
  approvedCount: number
  topComments: CommentItemView[]
}> {
  const result = await payload.find({
    collection: 'comments',
    overrideAccess: false,
    user: viewer ?? undefined,
    where: { article: { equals: articleId } },
    depth: 1,
    pagination: false,
    sort: ['createdAt', 'id'],
  })

  const authorIds: number[] = []
  for (const doc of result.docs) {
    const id = extractRelationId(doc.author)
    if (id != null) {
      authorIds.push(id)
    }
  }
  const userMetaMap = await findUserPublicMetaMap(payload, authorIds)

  const itemMap = new Map<number, CommentItemView>()
  let approvedCount = 0

  for (const doc of result.docs) {
    if (doc.status === 'approved') {
      approvedCount += 1
    }
    const authorId = extractRelationId(doc.author)
    const meta = authorId != null ? userMetaMap.get(authorId) : undefined
    const authorName = meta?.name || doc.authorDisplayName?.trim() || '匿名用户'

    itemMap.set(doc.id, {
      id: doc.id,
      authorId,
      authorName,
      authorRole: meta?.role ?? null,
      isArticleAuthor: articleAuthorId != null && authorId === articleAuthorId,
      status: doc.status,
      moderationNote: doc.moderationNote?.trim() || null,
      content: doc.content,
      image: extractImageView(doc.image),
      createdAt: doc.createdAt,
      replyToName: null,
      replies: [],
    })
  }

  const topComments: CommentItemView[] = []

  for (const doc of result.docs) {
    const view = itemMap.get(doc.id)
    if (!view) {
      continue
    }

    const parentId = extractRelationId(doc.parent)
    const rootId = extractRelationId(doc.rootComment) ?? parentId

    if (parentId != null) {
      const immediateParent = itemMap.get(parentId)
      if (immediateParent) {
        view.replyToName = immediateParent.authorName
      }
    }

    if (rootId != null) {
      const rootItem = itemMap.get(rootId)
      if (rootItem && rootItem.id !== view.id) {
        rootItem.replies.push(view)
        continue
      }
    }

    topComments.push(view)
  }

  return { approvedCount, topComments }
}

export async function findUnreadNotificationCount(
  payload: Payload,
  userId: number,
): Promise<number> {
  try {
    const res = await payload.count({
      collection: 'notifications',
      overrideAccess: true,
      where: {
        and: [{ recipient: { equals: userId } }, { isRead: { equals: false } }],
      },
    })
    return res.totalDocs
  } catch {
    return 0
  }
}

export async function findRecentNotifications(
  payload: Payload,
  userId: number,
  limit = 10,
): Promise<{ unreadCount: number; items: AccountNotificationItem[] }> {
  try {
    const [unreadCount, listRes] = await Promise.all([
      findUnreadNotificationCount(payload, userId),
      payload.find({
        collection: 'notifications',
        overrideAccess: true,
        where: { recipient: { equals: userId } },
        depth: 0,
        limit,
        sort: ['-createdAt', '-id'],
      }),
    ])
    return {
      unreadCount,
      items: listRes.docs.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link?.trim() || null,
        isRead: Boolean(n.isRead),
        createdAt: n.createdAt,
      })),
    }
  } catch {
    return { unreadCount: 0, items: [] }
  }
}

export type AccountNotificationItem = {
  id: number
  type: Notification['type']
  title: string
  message: string
  link: string | null
  isRead: boolean
  createdAt: string
}

export type AccountOwnCommentItem = {
  id: number
  articleTitle: string
  articleSlug: string | null
  snippet: string
  status: CommentStatus
  moderationNote: string | null
  createdAt: string
}

export type AccountPendingModerationItem = {
  id: number
  articleTitle: string
  articleSlug: string | null
  authorName: string
  snippet: string
  createdAt: string
}

export async function findAccountActivityData(
  payload: Payload,
  user: User,
): Promise<{
  unreadCount: number
  notifications: AccountNotificationItem[]
  ownComments: AccountOwnCommentItem[]
  pendingModeration: AccountPendingModerationItem[]
}> {
  const [notifRes, ownCommentsRes, unreadCount] = await Promise.all([
    payload.find({
      collection: 'notifications',
      overrideAccess: false,
      user,
      where: { recipient: { equals: user.id } },
      depth: 0,
      limit: 30,
      sort: ['-createdAt', '-id'],
    }),
    payload.find({
      collection: 'comments',
      overrideAccess: false,
      user,
      where: { author: { equals: user.id } },
      depth: 0,
      limit: 20,
      sort: ['-createdAt', '-id'],
    }),
    findUnreadNotificationCount(payload, user.id),
  ])

  let pendingDocs: Comment[] = []
  const role = getUserRole(user)
  if (role === 'super-admin') {
    const pendingRes = await payload.find({
      collection: 'comments',
      overrideAccess: false,
      user,
      where: { status: { equals: 'pending' } },
      depth: 0,
      limit: 15,
      sort: ['createdAt', 'id'],
    })
    pendingDocs = pendingRes.docs
  } else if (role === 'author') {
    const ownedArticles = await payload.find({
      collection: 'articles',
      overrideAccess: true,
      where: { author: { equals: user.id } },
      depth: 0,
      pagination: false,
      select: {},
    })
    const ownedIds = ownedArticles.docs.map((a) => a.id)
    if (ownedIds.length > 0) {
      const pendingRes = await payload.find({
        collection: 'comments',
        overrideAccess: false,
        user,
        where: {
          and: [{ status: { equals: 'pending' } }, { article: { in: ownedIds } }],
        },
        depth: 0,
        limit: 15,
        sort: ['createdAt', 'id'],
      })
      pendingDocs = pendingRes.docs
    }
  }

  const articleIds = new Set<number>()
  for (const c of ownCommentsRes.docs) {
    const aid = extractRelationId(c.article)
    if (aid != null) articleIds.add(aid)
  }
  for (const c of pendingDocs) {
    const aid = extractRelationId(c.article)
    if (aid != null) articleIds.add(aid)
  }

  const articleMeta = new Map<number, { title: string; slug: string | null }>()
  if (articleIds.size > 0) {
    const articlesRes = await payload.find({
      collection: 'articles',
      overrideAccess: true,
      where: { id: { in: Array.from(articleIds) } },
      depth: 0,
      pagination: false,
      select: {
        title: true,
        slug: true,
        _status: true,
        deletedAt: true,
      },
    })
    for (const a of articlesRes.docs) {
      const canLink = a._status === 'published' && !a.deletedAt
      articleMeta.set(a.id, {
        title: a.title,
        slug: canLink ? a.slug : null,
      })
    }
  }

  const pendingAuthorIds = pendingDocs
    .map((c) => extractRelationId(c.author))
    .filter((id): id is number => id != null)
  const pendingUserMeta = await findUserPublicMetaMap(payload, pendingAuthorIds)

  return {
    unreadCount,
    notifications: notifRes.docs.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link?.trim() || null,
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    })),
    ownComments: ownCommentsRes.docs.map((c) => {
      const aid = extractRelationId(c.article)
      const meta = aid != null ? articleMeta.get(aid) : undefined
      return {
        id: c.id,
        articleTitle: meta?.title || '已删除或未知文章',
        articleSlug: meta?.slug ?? null,
        snippet: summarizeCommentText(c.content),
        status: c.status,
        moderationNote: c.moderationNote?.trim() || null,
        createdAt: c.createdAt,
      }
    }),
    pendingModeration: pendingDocs.map((c) => {
      const aid = extractRelationId(c.article)
      const articleInfo = aid != null ? articleMeta.get(aid) : undefined
      const authorId = extractRelationId(c.author)
      const authorName =
        (authorId != null ? pendingUserMeta.get(authorId)?.name : null) ||
        c.authorDisplayName?.trim() ||
        '匿名用户'
      return {
        id: c.id,
        articleTitle: articleInfo?.title || '文章',
        articleSlug: articleInfo?.slug ?? null,
        authorName,
        snippet: summarizeCommentText(c.content, 100),
        createdAt: c.createdAt,
      }
    }),
  }
}
