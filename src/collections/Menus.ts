import type { CollectionConfig } from 'payload'

import { isSuperAdmin } from '@/access/roles'

export const Menus: CollectionConfig = {
  slug: 'menus',
  labels: {
    singular: '导航菜单',
    plural: '导航菜单',
  },
  admin: {
    group: '分类与导航',
    useAsTitle: 'name',
    defaultColumns: ['name', 'key', 'updatedAt'],
  },
  access: {
    read: () => true,
    create: isSuperAdmin,
    update: isSuperAdmin,
    delete: isSuperAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: '菜单名称',
      admin: {
        description: '仅后台辨识用，例如「顶部扩展菜单」「页脚链接」',
      },
    },    {
      name: 'key',
      type: 'select',
      required: true,
      unique: true,
      label: '显示位置',
      options: [
        {
          label: '顶部导航（附加在首页/分类/连载…之后）',
          value: 'header',
        },
        {
          label: '页脚链接（显示在页面底部）',
          value: 'footer',
        },
      ],
      admin: {
        description:
          '决定这组菜单显示在哪里。顶部导航用于放「关于我」「友链」等额外入口；页脚用于放备案信息、订阅等链接。',
      },
    },
    {
      name: 'items',
      type: 'array',
      label: '菜单项',
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
          label: '显示文字',
        },
        {
          name: 'linkType',
          type: 'select',
          defaultValue: 'internal',
          required: true,
          label: '链接类型',
          options: [
            { label: '站内路径', value: 'internal' },
            { label: '独立页面', value: 'page' },
            { label: '分类', value: 'category' },
            { label: '连载', value: 'series' },
            { label: '外部网址', value: 'external' },
          ],
        },
        {
          name: 'internalPath',
          type: 'text',
          label: '站内路径',
          validate: (val: unknown, { siblingData }: { siblingData?: { linkType?: string } }) => {
            if (siblingData?.linkType !== 'internal') {
              return true
            }
            const text = typeof val === 'string' ? val.trim() : ''
            if (!text || !text.startsWith('/') || text.startsWith('//') || text.includes('\\')) {
              return '请填写以 / 开头的站内路径，例如 /archive 或 /welcome'
            }
            return true
          },
          admin: {
            condition: (_, siblingData) => siblingData?.linkType === 'internal',
            description: '必须以 / 开头，例如 /archive',
          },
        },
        {
          name: 'target',
          type: 'relationship',
          relationTo: ['pages', 'categories', 'series'],
          label: '关联内容',
          validate: (val: unknown, { siblingData }: { siblingData?: { linkType?: string } }) => {
            const lt = siblingData?.linkType
            if (lt !== 'page' && lt !== 'category' && lt !== 'series') {
              return true
            }
            if (!val || typeof val !== 'object' || !('value' in val) || !(val as { value?: unknown }).value) {
              return '请选择要关联的内容'
            }
            return true
          },
          admin: {
            condition: (_, siblingData) =>
              siblingData?.linkType === 'page' ||
              siblingData?.linkType === 'category' ||
              siblingData?.linkType === 'series',
          },
        },
        {
          name: 'externalUrl',
          type: 'text',
          label: '外部网址',
          validate: (val: unknown, { siblingData }: { siblingData?: { linkType?: string } }) => {
            if (siblingData?.linkType !== 'external') {
              return true
            }
            const text = typeof val === 'string' ? val.trim() : ''
            try {
              const parsed = new URL(text)
              if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                return true
              }
            } catch {
              // ignore
            }
            return '请填写以 http:// 或 https:// 开头的完整网址'
          },
          admin: {
            condition: (_, siblingData) => siblingData?.linkType === 'external',
            description: '必须以 http:// 或 https:// 开头，否则前台不会渲染',
          },
        },
        {
          name: 'newTab',
          type: 'checkbox',
          defaultValue: true,
          label: '在新标签页打开',
          admin: {
            condition: (_, siblingData) => siblingData?.linkType === 'external',
          },
        },
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: true,
          label: '启用',
        },
        {
          name: 'order',
          type: 'number',
          defaultValue: 0,
          label: '排序',
          admin: {
            description: '数字越小越靠前',
          },
        },
      ],
    },
  ],
  timestamps: true,
}
