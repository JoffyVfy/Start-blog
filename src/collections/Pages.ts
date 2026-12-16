import type { Block, CollectionConfig, Where } from 'payload'

import { isStaff, isStaffUser } from '@/access/roles'
import { buildSlugFromTitle, ensureUniquePageSlug } from '@/lib/article-auto'
import { isSafeDemoPath, isSafeHref } from '@/lib/safe-url'

const publicPageWhere: Where = {
  and: [{ status: { equals: 'published' } }, { deletedAt: { exists: false } }],
}

const richTextBlock: Block = {
  slug: 'richTextBlock',
  labels: {
    singular: '富文本区块',
    plural: '富文本区块',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: '区块标题（选填）',
    },
    {
      name: 'body',
      type: 'richText',
      required: true,
      label: '正文内容',
    },
  ],
}

const imageBlock: Block = {
  slug: 'imageBlock',
  labels: {
    singular: '图片展示区块',
    plural: '图片展示区块',
  },
  fields: [
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
      label: '选择图片',
    },
    {
      name: 'caption',
      type: 'text',
      label: '图片说明（选填）',
    },
    {
      name: 'width',
      type: 'select',
      defaultValue: 'standard',
      label: '展示宽度',
      options: [
        { label: '标准宽度', value: 'standard' },
        { label: '突出宽幅', value: 'wide' },
      ],
    },
  ],
}

const featuredPostsBlock: Block = {
  slug: 'featuredPostsBlock',
  labels: {
    singular: '精选文章区块',
    plural: '精选文章区块',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      defaultValue: '精选文章',
      label: '区块标题',
    },
    {
      name: 'description',
      type: 'textarea',
      label: '区块导语（选填）',
    },
    {
      name: 'posts',
      type: 'relationship',
      relationTo: 'articles',
      hasMany: true,
      required: true,
      label: '选择文章',
      admin: {
        description: '仅会展示已发布文章；私密文章只有在访客开启私密模式后才会显示',
      },
    },
  ],
}

const linkCardsBlock: Block = {
  slug: 'linkCardsBlock',
  labels: {
    singular: '链接卡片组',
    plural: '链接卡片组',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: '区块标题（选填）',
    },
    {
      name: 'description',
      type: 'textarea',
      label: '区块导语（选填）',
    },
    {
      name: 'cards',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 24,
      label: '链接卡片',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              label: '名称',
              admin: { width: '55%' },
            },
            {
              name: 'badge',
              type: 'text',
              label: '标签 / 徽标',
              admin: { width: '45%', description: '例如 友链 / 工具 / 推荐' },
            },
          ],
        },
        {
          name: 'description',
          type: 'text',
          label: '一句话简介',
        },
        {
          name: 'href',
          type: 'text',
          required: true,
          label: '跳转链接',
          validate: (val: unknown) =>
            isSafeHref(val, true) ? true : '请填写以 / 开头的站内路径，或 http(s):// 网址',
          admin: {
            description: '支持站内路径（如 /posts/hello）或外部网址（https://...）',
          },
        },
        {
          name: 'newTab',
          type: 'checkbox',
          defaultValue: true,
          label: '外部网址在新标签页打开',
        },
      ],
    },
  ],
}

const localDemoBlock: Block = {
  slug: 'localDemoBlock',
  labels: {
    singular: '本地互动展示框',
    plural: '本地互动展示框',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: '标题（选填）',
    },
    {
      name: 'description',
      type: 'text',
      label: '说明（选填）',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'demoPath',
          type: 'text',
          required: true,
          defaultValue: '/demos/particles.html',
          label: '本地页面路径',
          validate: (val: unknown) =>
            isSafeDemoPath(val) ? true : '只允许填写 /demos/ 开头的本地页面路径，例如 /demos/particles.html',
          admin: {
            width: '70%',
            description: '仅限站内 /demos/ 目录下的本地静态页面，在沙箱 iframe 中安全隔离运行',
          },
        },
        {
          name: 'height',
          type: 'number',
          defaultValue: 460,
          min: 240,
          max: 900,
          label: '展示高度（px）',
          admin: { width: '30%' },
        },
      ],
    },
  ],
}

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: '独立页面',
    plural: '独立页面',
  },
  admin: {
    group: '内容创作',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status', 'showInNav', 'navOrder'],
  },
  access: {
    read: ({ req: { user } }) => {
      if (isStaffUser(user)) {
        return true
      }
      return publicPageWhere
    },
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  trash: true,
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        if (!data) {
          return data
        }

        const rawSlug = typeof data.slug === 'string' ? data.slug.trim() : ''
        if (!rawSlug) {
          const titleSource = data.title ?? originalDoc?.title
          const base = buildSlugFromTitle(titleSource)
          data.slug = await ensureUniquePageSlug(payloadSafe(req), base, originalDoc?.id, req)
        } else {
          data.slug = rawSlug
        }

        return data
      },
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      label: '页面标题',
    },
    {
      name: 'content',
      type: 'richText',
      required: false,
      label: '正文（可选）',
      admin: {
        description: '可直接写正文，也可以留空并完全使用下方的「页面积木区块」自由组合排版',
      },
    },
    {
      name: 'blocks',
      type: 'blocks',
      label: '页面积木区块',
      blocks: [richTextBlock, imageBlock, featuredPostsBlock, linkCardsBlock, localDemoBlock],
      admin: {
        description: '按需添加并拖拽排序：富文本、图片、精选文章、友链/链接卡片组、本地互动展示框',
      },
    },
    {
      type: 'collapsible',
      label: '高级设置（网址别名、全屏模式与 SEO）',
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'slug',
          type: 'text',
          required: true,
          unique: true,
          label: '网址别名',
          admin: {
            description: '访问地址为 /pages/{别名}，留空将根据标题自动生成并查重',
          },
        },
        {
          name: 'seoTitle',
          type: 'text',
          label: 'SEO 标题',
          admin: {
            description: '留空时使用页面标题',
          },
        },
        {
          name: 'seoDescription',
          type: 'textarea',
          label: 'SEO 描述',
        },
        {
          name: 'socialImage',
          type: 'upload',
          relationTo: 'media',
          label: '社交分享图',
        },
        {
          name: 'hideChrome',
          type: 'checkbox',
          defaultValue: false,
          label: '隐藏全站页眉与页脚',
          admin: {
            description: '勾选后该页面不显示顶部导航与页脚，适合做全屏展示页',
          },
        },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      label: '发布状态',
      options: [
        { label: '草稿', value: 'draft' },
        { label: '已发布', value: 'published' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'showInNav',
      type: 'checkbox',
      defaultValue: false,
      label: '显示在顶部导航',
      admin: {
        position: 'sidebar',
        description: '勾选且已发布时，会自动出现在顶部导航栏',
      },
    },
    {
      name: 'navOrder',
      type: 'number',
      defaultValue: 0,
      label: '导航排序',
      admin: {
        position: 'sidebar',
        description: '数字越小越靠前',
      },
    },
  ],
  timestamps: true,
}

function payloadSafe(req: { payload: Parameters<typeof ensureUniquePageSlug>[0] }) {
  return req.payload
}

