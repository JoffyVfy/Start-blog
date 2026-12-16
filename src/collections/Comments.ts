import type { CollectionConfig, PayloadRequest, Where } from 'payload'
import { APIError } from 'payload'

import {
  extractRelationId,
  getUserId,
  getUserRole,
  isStaffField,
  isSuperAdminField,
  shouldAutoApproveUser,
} from '@/access/roles'
import { MAX_COMMENT_LENGTH, summarizeCommentText } from '@/lib/comment-format'
import { getAutoApproveNormalVisitors } from '@/lib/comment-settings'

const RATE_LIMIT_WINDOW_MS = 30_000
const RATE_LIMIT_MAX_COMMENTS = 3

async function findOwnedArticleIds(req: PayloadRequest, userId: number | string): Promise<number[]> {
  const result = await req.payload.find({
    collection: 'articles',
    req,
    overrideAccess: true,
    where: { author: { equals: userId } },
    depth: 0,
    pagination: false,
    select: {},
  })
  return result.docs.map((doc) => doc.id)
}

async function createUniqueNotification(
  req: PayloadRequest,
  input: {
    recipient: number
    type:
      | 'comment_reply'
      | 'article_comment'
      | 'admin_comment'
      | 'comment_approved'
      | 'comment_rejected'
    title: string
    message: string
    link: string
    article: number
    comment: number
    dedupeKey: string
  },
) {
  const existing = await req.payload.find({
    collection: 'notifications',
    req,
    overrideAccess: true,
    where: { dedupeKey: { equals: input.dedupeKey } },
    depth: 0,
    limit: 1,
    select: {},
  })
  if (existing.docs.length > 0) {
    return
  }

  // 必须传入同一个 req，复用评论创建/审核的数据库事务，避免外键引用未提交评论报错
  await req.payload.create({
    collection: 'notifications',
    req,
    overrideAccess: true,
    data: {
      recipient: input.recipient,
      type: input.type,
      title: input.title,
      message: input.message,
      link: input.link,
      article: input.article,
      comment: input.comment,
      isRead: false,
      dedupeKey: input.dedupeKey,
    },
  })
}

export const Comments: CollectionConfig = {
  slug: 'comments',
  labels: {
    singular: '评论',
    plural: '评论',
  },
  admin: {
    group: '互动与用户',
    useAsTitle: 'authorDisplayName',
    defaultColumns: ['authorDisplayName', 'article', 'status', 'createdAt'],
    components: {
      beforeListTable: ['@/components/CommentsModerationPanel#CommentsModerationPanel'],
    },
  },
  endpoints: [
    {
      path: '/moderation/visitor-trust',
      method: 'post',
      handler: async (req) => {
        if (getUserRole(req.user) !== 'super-admin') {
          return Response.json({ error: '仅超级管理员可调整访客免审分类' }, { status: 403 })
        }

        let body: { userId?: unknown; trustLevel?: unknown } = {}
        try {
          body = (await req.json?.()) ?? {}
        } catch {
          return Response.json({ error: '请求格式无效' }, { status: 400 })
        }

        const userId = extractRelationId(body.userId)
        const trustLevel = body.trustLevel
        if (userId == null || (trustLevel !== 'normal' && trustLevel !== 'trusted')) {
          return Response.json({ error: '参数无效' }, { status: 400 })
        }

        const targetUser = await req.payload.findByID({
          collection: 'users',
          id: userId,
          req,
          overrideAccess: true,
          depth: 0,
          select: { role: true },
        })
        if (!targetUser) {
          return Response.json({ error: '用户不存在' }, { status: 404 })
        }
        if (targetUser.role !== 'visitor') {
          return Response.json(
            { error: '作者与超级管理员默认免审，无需加入普通访客审核分类' },
            { status: 400 },
          )
        }

        await req.payload.update({
          collection: 'users',
          id: userId,
          req,
          overrideAccess: true,
          data: { trustLevel },
        })

        return Response.json({ ok: true, userId, trustLevel })
      },
    },
    {
      path: '/moderation/settings',
      method: 'post',
      handler: async (req) => {
        if (getUserRole(req.user) !== 'super-admin') {
          return Response.json({ error: '仅超级管理员可切换全员放审策略' }, { status: 403 })
        }

        let body: { autoApproveNormalVisitors?: unknown } = {}
        try {
          body = (await req.json?.()) ?? {}
        } catch {
          return Response.json({ error: '请求格式无效' }, { status: 400 })
        }

        if (typeof body.autoApproveNormalVisitors !== 'boolean') {
          return Response.json({ error: '参数无效' }, { status: 400 })
        }

        await req.payload.updateGlobal({
          slug: 'comment-settings',
          req,
          overrideAccess: true,
          data: { autoApproveNormalVisitors: body.autoApproveNormalVisitors },
        })

        return Response.json({
          ok: true,
          autoApproveNormalVisitors: body.autoApproveNormalVisitors,
        })
      },
    },
    {
      path: '/moderation/bulk-approve',
      method: 'post',
      handler: async (req) => {
        if (getUserRole(req.user) !== 'super-admin') {
          return Response.json({ error: '仅超级管理员可执行一键放审' }, { status: 403 })
        }

        const pending = await req.payload.find({
          collection: 'comments',
          req,
          overrideAccess: true,
          where: { status: { equals: 'pending' } },
          depth: 0,
          pagination: false,
          select: {},
        })

        for (const comment of pending.docs) {
          await req.payload.update({
            collection: 'comments',
            id: comment.id,
            req,
            overrideAccess: true,
            data: { status: 'approved' },
          })
        }

        return Response.json({ ok: true, approvedCount: pending.docs.length })
      },
    },
  ],
  access: {
    read: async ({ req }): Promise<boolean | Where> => {
      const role = getUserRole(req.user)
      if (role === 'super-admin') {
        return true
      }

      const userId = getUserId(req.user)
      if (role === 'author' && userId != null) {
        const ownedIds = await findOwnedArticleIds(req, userId)
        const branches: Where[] = [{ status: { equals: 'approved' } }, { author: { equals: userId } }]
        if (ownedIds.length > 0) {
          branches.push({ article: { in: ownedIds } })
        }
        return { or: branches }
      }

      if (userId != null) {
        return { or: [{ status: { equals: 'approved' } }, { author: { equals: userId } }] }
      }

      return { status: { equals: 'approved' } }
    },
    create: ({ req: { user } }) => getUserId(user) != null,
    update: async ({ req }): Promise<boolean | Where> => {
      const role = getUserRole(req.user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(req.user)
      if (role === 'author' && userId != null) {
        const ownedIds = await findOwnedArticleIds(req, userId)
        if (ownedIds.length === 0) {
          return false
        }
        return { article: { in: ownedIds } }
      }
      return false
    },
    delete: async ({ req }): Promise<boolean | Where> => {
      const role = getUserRole(req.user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(req.user)
      if (role === 'author' && userId != null) {
        const ownedIds = await findOwnedArticleIds(req, userId)
        if (ownedIds.length > 0) {
          return { or: [{ article: { in: ownedIds } }, { author: { equals: userId } }] }
        }
        return { author: { equals: userId } }
      }
      if (userId != null) {
        return { author: { equals: userId } }
      }
      return false
    },
  },
  fields: [
    {
      name: 'article',
      type: 'relationship',
      relationTo: 'articles',
      required: true,
      index: true,
      label: '所属文章',
      access: {
        update: isSuperAdminField,
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      label: '评论作者',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
    },
    {
      name: 'authorDisplayName',
      type: 'text',
      label: '评论者昵称',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        readOnly: true,
        description: '仅用于后台与前台展示，不暴露邮箱',
      },
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'comments',
      index: true,
      label: '回复目标评论',
      access: {
        update: isSuperAdminField,
      },
    },
    {
      name: 'rootComment',
      type: 'relationship',
      relationTo: 'comments',
      index: true,
      label: '所属主评论',
      access: {
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'content',
      type: 'textarea',
      required: true,
      label: '评论内容',
      access: {
        update: isSuperAdminField,
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: '评论配图',
      access: {
        update: isSuperAdminField,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      index: true,
      label: '审核状态',
      options: [
        { label: '待审核', value: 'pending' },
        { label: '已通过', value: 'approved' },
        { label: '已拒绝 / 下架', value: 'rejected' },
      ],
      access: {
        create: isSuperAdminField,
        update: isStaffField,
      },
    },
    {
      name: 'moderationNote',
      type: 'text',
      label: '审核备注',
      access: {
        create: isSuperAdminField,
        update: isStaffField,
      },
    },
  ],
  timestamps: true,
  hooks: {
    beforeValidate: [
      async ({ data, operation, req }) => {
        if (!data || operation !== 'create') {
          return data
        }

        const reqUserId = getUserId(req.user)
        if (reqUserId != null && !req.context?.skipAuthorEnforcement) {
          data.author = reqUserId
        }

        const authorId = extractRelationId(data.author)
        if (authorId != null && !data.authorDisplayName) {
          try {
            const userDoc = await req.payload.findByID({
              collection: 'users',
              id: authorId,
              req,
              depth: 0,
              overrideAccess: true,
              select: { name: true, role: true, trustLevel: true },
            })
            data.authorDisplayName = userDoc?.name?.trim() || '匿名用户'
            const autoApproveAll = await getAutoApproveNormalVisitors(req.payload, req)
            // 新建评论的审核状态只由服务端按“评论者身份”判定，绝不接受客户端传入的 status
            if (!req.context?.skipStatusEnforcement) {
              data.status = shouldAutoApproveUser(userDoc, autoApproveAll) ? 'approved' : 'pending'
            }
          } catch {
            // 后续 beforeChange 会统一拦截无效作者
          }
        }

        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation !== 'create') {
          return data
        }

        const content = typeof data.content === 'string' ? data.content.trim() : ''
        if (!content) {
          throw new APIError('请输入评论内容。', 400)
        }
        if (Array.from(content).length > MAX_COMMENT_LENGTH) {
          throw new APIError(`评论内容不能超过 ${MAX_COMMENT_LENGTH} 字。`, 400)
        }
        data.content = content

        const authorId = extractRelationId(data.author)
        if (authorId == null) {
          throw new APIError('请先登录后再发表评论。', 401)
        }

        const authorDoc = await req.payload.findByID({
          collection: 'users',
          id: authorId,
          req,
          depth: 0,
          overrideAccess: true,
          select: { name: true, role: true, trustLevel: true },
        })
        if (!authorDoc) {
          throw new APIError('评论账号不存在。', 400)
        }

        data.authorDisplayName = authorDoc.name?.trim() || '匿名用户'

        const autoApproveAll = await getAutoApproveNormalVisitors(req.payload, req)
        // 同样强制按“评论者身份”判定，防止任何客户端伪造 status 绕过审核
        if (!req.context?.skipStatusEnforcement) {
          data.status = shouldAutoApproveUser(authorDoc, autoApproveAll) ? 'approved' : 'pending'
        }

        const articleId = extractRelationId(data.article)
        if (articleId == null) {
          throw new APIError('未指定目标文章。', 400)
        }

        let articleDoc
        try {
          articleDoc = await req.payload.findByID({
            collection: 'articles',
            id: articleId,
            req,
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
        } catch {
          articleDoc = null
        }

        if (!articleDoc || articleDoc._status !== 'published' || articleDoc.deletedAt) {
          throw new APIError('该文章尚未发布或不存在，暂不能评论。', 404)
        }

        const policy = articleDoc.commentPolicy || 'all'
        if (policy === 'closed') {
          throw new APIError('本文已关闭评论。', 403)
        }
        if (policy === 'allowlist') {
          const articleAuthorId = extractRelationId(articleDoc.author)
          const allowedIds = Array.isArray(articleDoc.commentAllowedUsers)
            ? articleDoc.commentAllowedUsers
                .map((item) => extractRelationId(item))
                .filter((id): id is number => id != null)
            : []
          const isSuper = authorDoc.role === 'super-admin'
          const isArticleAuthor = articleAuthorId != null && articleAuthorId === authorId
          if (!isSuper && !isArticleAuthor && !allowedIds.includes(authorId)) {
            throw new APIError('本文仅允许指定用户发表评论。', 403)
          }
        }

        // 频率限制：同一账号 30 秒内最多发 3 条评论，防止刷屏
        if (!req.context?.skipRateLimit) {
          const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
          const recent = await req.payload.count({
            collection: 'comments',
            req,
            overrideAccess: true,
            where: {
              and: [
                { author: { equals: authorId } },
                { createdAt: { greater_than_equal: windowStart } },
              ],
            },
          })
          if (recent.totalDocs >= RATE_LIMIT_MAX_COMMENTS) {
            throw new APIError('发表评论过于频繁，请稍等片刻再试。', 429)
          }
        }

        // 校验父评论（回复）
        const parentId = extractRelationId(data.parent)
        if (parentId != null) {
          let parentDoc
          try {
            parentDoc = await req.payload.findByID({
              collection: 'comments',
              id: parentId,
              req,
              depth: 0,
              overrideAccess: true,
              select: { article: true, status: true, rootComment: true },
            })
          } catch {
            parentDoc = null
          }

          if (!parentDoc) {
            throw new APIError('要回复的评论不存在或已删除。', 400)
          }
          if (extractRelationId(parentDoc.article) !== articleId) {
            throw new APIError('不能跨文章回复评论。', 400)
          }
          if (parentDoc.status !== 'approved') {
            throw new APIError('只能回复已审核通过的评论。', 400)
          }

          const parentRootId = extractRelationId(parentDoc.rootComment)
          data.rootComment = parentRootId ?? parentDoc.id
        } else {
          data.rootComment = null
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, previousDoc, req }) => {
        if (req.context?.skipNotifications) {
          return doc
        }

        const articleId = extractRelationId(doc.article)
        const commentAuthorId = extractRelationId(doc.author)
        if (articleId == null || commentAuthorId == null) {
          return doc
        }

        let articleDoc
        try {
          articleDoc = await req.payload.findByID({
            collection: 'articles',
            id: articleId,
            req,
            depth: 0,
            overrideAccess: true,
            select: { title: true, slug: true, author: true },
          })
        } catch {
          return doc
        }
        if (!articleDoc) {
          return doc
        }

        const articleTitle = articleDoc.title || '文章'
        const articleLink = `/posts/${encodeURIComponent(articleDoc.slug)}#comment-${doc.id}`
        const snippet = summarizeCommentText(typeof doc.content === 'string' ? doc.content : '')
        const authorName = doc.authorDisplayName?.trim() || '有用户'

        if (operation === 'create') {
          type PendingNotice = {
            type: 'comment_reply' | 'article_comment' | 'admin_comment'
            title: string
            message: string
          }
          // 按接收者去重：同一个人同时身兼多种身份时只收到最贴近的一条提醒
          const recipients = new Map<number, PendingNotice>()

          const parentId = extractRelationId(doc.parent)
          if (parentId != null) {
            try {
              const parentComment = await req.payload.findByID({
                collection: 'comments',
                id: parentId,
                req,
                depth: 0,
                overrideAccess: true,
                select: { author: true },
              })
              const parentAuthorId = extractRelationId(parentComment?.author)
              if (parentAuthorId != null && parentAuthorId !== commentAuthorId) {
                recipients.set(parentAuthorId, {
                  type: 'comment_reply',
                  title: `${authorName} 回复了你的评论`,
                  message: `在《${articleTitle}》中回复：“${snippet}”${doc.status === 'pending' ? '（当前待审核）' : ''}`,
                })
              }
            } catch {
              // 忽略父评论读取失败
            }
          }

          const articleAuthorId = extractRelationId(articleDoc.author)
          if (
            articleAuthorId != null &&
            articleAuthorId !== commentAuthorId &&
            !recipients.has(articleAuthorId)
          ) {
            recipients.set(articleAuthorId, {
              type: 'article_comment',
              title: `《${articleTitle}》收到新评论`,
              message: `${authorName} 说：“${snippet}”${doc.status === 'pending' ? '（待你审核）' : ''}`,
            })
          }

          const admins = await req.payload.find({
            collection: 'users',
            req,
            overrideAccess: true,
            where: { role: { equals: 'super-admin' } },
            depth: 0,
            pagination: false,
            select: {},
          })
          for (const admin of admins.docs) {
            if (admin.id !== commentAuthorId && !recipients.has(admin.id)) {
              recipients.set(admin.id, {
                type: 'admin_comment',
                title: `新评论提醒：${articleTitle}`,
                message: `${authorName} 发表评论：“${snippet}”${doc.status === 'pending' ? '（待审核）' : ''}`,
              })
            }
          }

          for (const [recipientId, notice] of recipients.entries()) {
            await createUniqueNotification(req, {
              recipient: recipientId,
              type: notice.type,
              title: notice.title,
              message: notice.message,
              link: articleLink,
              article: articleId,
              comment: doc.id,
              dedupeKey: `comment-create:${doc.id}:${recipientId}`,
            })
          }

          return doc
        }

        if (
          operation === 'update' &&
          previousDoc?.status !== doc.status &&
          (doc.status === 'approved' || doc.status === 'rejected')
        ) {
          const moderatorId = getUserId(req.user)
          const resolutionLabel = doc.status === 'approved' ? '（已通过）' : '（已拒绝）'

          // 审核通过或拒绝后，自动把该评论对应的待处理/审核通知标为已读并更新状态说明
          const relatedNotifications = await req.payload.find({
            collection: 'notifications',
            req,
            overrideAccess: true,
            where: {
              and: [
                { comment: { equals: doc.id } },
                { type: { in: ['article_comment', 'admin_comment', 'comment_reply'] } },
              ],
            },
            depth: 0,
            pagination: false,
          })

          for (const notif of relatedNotifications.docs) {
            const recipientId = extractRelationId(notif.recipient)
            const shouldMarkRead =
              !notif.isRead &&
              (doc.status === 'rejected' ||
                notif.type === 'article_comment' ||
                notif.type === 'admin_comment' ||
                (moderatorId != null && recipientId === moderatorId))

            const nextMessage =
              typeof notif.message === 'string'
                ? notif.message.replace(/（(?:待你审核|待审核|当前待审核)）$/, resolutionLabel)
                : notif.message

            if (shouldMarkRead || nextMessage !== notif.message) {
              await req.payload.update({
                collection: 'notifications',
                id: notif.id,
                req,
                overrideAccess: true,
                data: {
                  ...(shouldMarkRead ? { isRead: true } : {}),
                  ...(nextMessage !== notif.message ? { message: nextMessage } : {}),
                },
              })
            }
          }

          if (moderatorId === commentAuthorId) {
            return doc
          }
          if (doc.status === 'approved') {
            await createUniqueNotification(req, {
              recipient: commentAuthorId,
              type: 'comment_approved',
              title: '你的评论已通过审核',
              message: `你在《${articleTitle}》下的评论“${snippet}”已公开展示。`,
              link: articleLink,
              article: articleId,
              comment: doc.id,
              dedupeKey: `comment-mod:${doc.id}:approved:${Date.now()}`,
            })
          } else {
            const note =
              typeof doc.moderationNote === 'string' && doc.moderationNote.trim()
                ? `（备注：${doc.moderationNote.trim()}）`
                : ''
            await createUniqueNotification(req, {
              recipient: commentAuthorId,
              type: 'comment_rejected',
              title: '你的评论未通过审核或已被下架',
              message: `你在《${articleTitle}》下的评论“${snippet}”暂不可公开展示${note}。`,
              link: `/posts/${encodeURIComponent(articleDoc.slug)}#comments`,
              article: articleId,
              comment: doc.id,
              dedupeKey: `comment-mod:${doc.id}:rejected:${Date.now()}`,
            })
          }
        }

        return doc
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        // 清理关联的通知与子回复，避免 PostgreSQL 外键约束报错或残留孤儿回复
        await req.payload.delete({
          collection: 'notifications',
          req,
          overrideAccess: true,
          where: { comment: { equals: id } },
        })

        if (req.context?.deletingChildComments) {
          return
        }

        const children = await req.payload.find({
          collection: 'comments',
          req,
          overrideAccess: true,
          where: {
            or: [{ parent: { equals: id } }, { rootComment: { equals: id } }],
          },
          depth: 0,
          pagination: false,
          select: {},
        })

        for (const child of children.docs) {
          if (child.id === id) {
            continue
          }
          await req.payload.delete({
            collection: 'comments',
            id: child.id,
            req,
            overrideAccess: true,
            context: { ...req.context, deletingChildComments: true },
          })
        }
      },
    ],
  },
}
