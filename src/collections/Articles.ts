import type { CollectionConfig, Where } from 'payload'

import { getUserId, getUserRole, isStaff, isStaffField, isSuperAdminField } from '@/access/roles'
import {
  buildSlugFromTitle,
  ensureUniqueArticleSlug,
  extractExcerptFromLexical,
} from '@/lib/article-auto'

const publicArticleWhere: Where = {
  and: [
    { _status: { equals: 'published' } },
    { deletedAt: { exists: false } },
    { visibility: { equals: 'public' } },
  ],
}

const authorFieldAccess = {
  create: () => false,
  update: () => false,
}

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: {
    singular: '文章',
    plural: '文章',
  },
  admin: {
    group: '内容创作',
    useAsTitle: 'title',
    defaultColumns: ['title', '_status', 'visibility', 'category', 'author', 'publishedAt'],
    preview: (doc) => {
      if (typeof doc?.slug === 'string' && doc.slug.trim()) {
        return `/preview/posts/${encodeURIComponent(doc.slug.trim())}`
      }
      if (doc?.id != null) {
        return `/preview/posts/${doc.id}`
      }
      return null
    },
  },
  access: {
    read: ({ req: { user } }) => {
      const role = getUserRole(user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (role === 'author' && userId != null) {
        return { or: [publicArticleWhere, { author: { equals: userId } }] }
      }
      return publicArticleWhere
    },
    readVersions: ({ req: { user } }) => {
      const role = getUserRole(user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (role === 'author' && userId != null) {
        return { 'version.author': { equals: userId } }
      }
      return false
    },
    create: isStaff,
    update: ({ req: { user } }) => {
      const role = getUserRole(user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (role === 'author' && userId != null) {
        return { author: { equals: userId } }
      }
      return false
    },
    delete: ({ req: { user } }) => {
      const role = getUserRole(user)
      if (role === 'super-admin') {
        return true
      }
      const userId = getUserId(user)
      if (role === 'author' && userId != null) {
        return { author: { equals: userId } }
      }
      return false
    },
  },
  trash: true,
  versions: {
    maxPerDoc: 50,
    drafts: {
      autosave: {
        interval: 5000,
      },
      schedulePublish: true,
    },
  },
  fields: [
    // 1. 核心写作区：标题与正文最先出现
    {
      name: 'title',
      type: 'text',
      required: true,
      label: '标题',
    },
    {
      name: 'markdownImporter',
      type: 'ui',
      admin: {
        components: {
          Field: '@/components/AdminMarkdownImporter#AdminMarkdownImporter',
        },
      },
    },
    {
      name: 'content',
      type: 'richText',
      required: true,
      label: '正文',
    },
    // 2. 配图与归类：封面图、分类、标签（全部选填）
    {
      name: 'coverImage',
      type: 'upload',
      relationTo: 'media',
      label: '封面图',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          type: 'relationship',
          relationTo: 'categories',
          label: '分类',
          admin: {
            width: '50%',
          },
        },
        {
          name: 'tags',
          type: 'relationship',
          relationTo: 'tags',
          hasMany: true,
          label: '标签',
          admin: {
            width: '50%',
          },
        },
      ],
    },
    // 3. 辅助与 SEO：默认折叠收起，留空会自动生成别名与摘要
    {
      type: 'collapsible',
      label: '高级设置（网址别名、摘要与 SEO）',
      admin: {
        initCollapsed: true,
        description: '写完可直接发布；网址别名与摘要留空时会自动根据标题和正文生成',
      },
      fields: [
        {
          name: 'slug',
          type: 'text',
          required: true,
          unique: true,
          label: '网址别名',
          admin: {
            description: '留空将根据标题自动生成并查重；已发布文章请勿随意更改',
          },
        },
        {
          name: 'excerpt',
          type: 'textarea',
          label: '摘要',
          admin: {
            description: '留空将自动从正文提取前 120 字纯文本',
          },
        },
        {
          name: 'seoTitle',
          type: 'text',
          label: 'SEO 标题',
          admin: {
            description: '留空时使用文章标题',
          },
        },
        {
          name: 'seoDescription',
          type: 'textarea',
          label: 'SEO 描述',
          admin: {
            description: '留空时使用文章摘要',
          },
        },
        {
          name: 'socialImage',
          type: 'upload',
          relationTo: 'media',
          label: '社交分享图',
          admin: {
            description: '留空时使用封面图',
          },
        },
      ],
    },
    // 右侧栏属性
    {
      name: 'isPinned',
      type: 'checkbox',
      label: '置顶到首页',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: '勾选后该文章会优先置顶展示在首页顶部',
      },
    },
    {
      name: 'likeCount',
      type: 'number',
      label: '点赞数',
      defaultValue: 0,
      min: 0,
      admin: {
        position: 'sidebar',
        description: '读者在前台文章底部点击点赞时自动累计',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: '发布时间',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'series',
      type: 'relationship',
      relationTo: 'series',
      label: '所属连载',
      admin: {
        position: 'sidebar',
        description: '仅成套连载教程需要填写；普通单篇文章留空即可',
      },
    },
    {
      name: 'seriesOrder',
      type: 'number',
      label: '连载内顺序',
      admin: {
        position: 'sidebar',
        description: '数字越小越靠前，例如 1、2、3',
      },
    },
    {
      name: 'visibility',
      type: 'select',
      label: '可见范围',
      defaultValue: 'public',
      required: true,
      options: [
        { label: '公开（所有人可读）', value: 'public' },
        { label: '私密（需在控制面板输入密码开启）', value: 'private' },
      ],
      admin: {
        position: 'sidebar',
        description: '私密文章不会出现在普通首页、搜索、RSS 与站点地图中',
      },
    },
    {
      name: 'commentPolicy',
      type: 'select',
      label: '评论权限',
      defaultValue: 'all',
      required: true,
      options: [
        { label: '允许所有已登录用户评论', value: 'all' },
        { label: '仅允许指定用户评论', value: 'allowlist' },
        { label: '关闭评论', value: 'closed' },
      ],
      admin: {
        position: 'sidebar',
        description: '控制访客是否可在本文章下方发表评论',
      },
    },
    {
      name: 'commentAllowedUsers',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      label: '允许评论的指定用户',
      access: {
        read: isStaffField,
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        position: 'sidebar',
        condition: (data) => data?.commentPolicy === 'allowlist',
        description: '仅当评论权限为“仅允许指定用户评论”时生效（为保护用户邮箱隐私，仅超级管理员可指定）',
      },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      label: '作者',
      access: authorFieldAccess,
      admin: {
        condition: () => false,
      },
    },
    // 保留已废弃字段的列映射，避免开发模式自动同步表结构时因删除旧列弹出交互式确认卡住服务
    {
      name: 'accessPassword',
      type: 'text',
      access: authorFieldAccess,
      admin: {
        condition: () => false,
      },
    },
  ],
  timestamps: true,
  hooks: {
    beforeValidate: [
      async ({ data, operation, originalDoc, req }) => {
        if (!data) {
          return data
        }

        const rawSlug = typeof data.slug === 'string' ? data.slug.trim() : ''
        const shouldGenerateSlug =
          operation === 'create'
            ? !rawSlug
            : typeof data.slug === 'string'
              ? !rawSlug
              : !originalDoc?.slug

        if (shouldGenerateSlug) {
          const titleSource = data.title ?? originalDoc?.title
          const base = buildSlugFromTitle(titleSource)
          data.slug = await ensureUniqueArticleSlug(req.payload, base, originalDoc?.id, req)
        } else if (rawSlug) {
          data.slug = rawSlug
        }

        return data
      },
    ],
    beforeChange: [
      ({ data, originalDoc, req }) => {
        // 作者：若文章没有作者（创建时、或老数据漏填），且当前已登录，自动填为当前用户
        const hasAuthor = Boolean(data.author) || Boolean(originalDoc?.author)
        if (!hasAuthor && req?.user) {
          data.author = req.user.id
        }
        // 发布时间：若状态为“已发布”且尚未填写，自动补为当前时间
        if (data._status === 'published' && !originalDoc?.publishedAt && !data.publishedAt) {
          data.publishedAt = new Date().toISOString()
        }
        // 摘要：留空时轻量提取正文前 120 字纯文本
        const hasExplicitExcerpt = typeof data.excerpt === 'string' && data.excerpt.trim().length > 0
        const hasExistingExcerpt =
          typeof originalDoc?.excerpt === 'string' && originalDoc.excerpt.trim().length > 0
        const shouldAutoExcerpt =
          typeof data.excerpt === 'string'
            ? !data.excerpt.trim()
            : data.excerpt === undefined && !hasExistingExcerpt

        if (!hasExplicitExcerpt && shouldAutoExcerpt) {
          const autoExcerpt = extractExcerptFromLexical(data.content ?? originalDoc?.content)
          if (autoExcerpt) {
            data.excerpt = autoExcerpt
          }
        }
        return data
      },
    ],
  },
}
