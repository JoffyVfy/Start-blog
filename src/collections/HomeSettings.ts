import type { GlobalConfig } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { isSafeHref } from '@/lib/safe-url'

export const HomeSettings: GlobalConfig = {
  slug: 'home-settings',
  label: '首页设置',
  admin: {
    group: '站点配置',
  },
  access: {
    read: () => true,
    update: isSuperAdmin,
  },
  fields: [
    {
      type: 'collapsible',
      label: '头图舞台（Hero）与按钮',
      admin: {
        initCollapsed: false,
        description: '控制首页上半部分的大标题、简介与行动按钮；保留默认值即可维持当前极客风格',
      },
      fields: [
        {
          name: 'heroEnabled',
          type: 'checkbox',
          defaultValue: true,
          label: '显示头图舞台',
        },
        {
          name: 'heroKicker',
          type: 'text',
          defaultValue: '起点 / FIELD NOTES',
          label: '顶部角标文案',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'heroTitleLine1',
              type: 'text',
              defaultValue: '写代码，',
              label: '主标题第一行',
              admin: { width: '40%' },
            },
            {
              name: 'heroTitleLine2',
              type: 'text',
              defaultValue: '也写字',
              label: '主标题第二行',
              admin: { width: '40%' },
            },
            {
              name: 'heroTitlePunctuation',
              type: 'text',
              defaultValue: '。',
              label: '强调标点',
              admin: { width: '20%' },
            },
          ],
        },
        {
          name: 'heroSummary',
          type: 'textarea',
          defaultValue: '技术笔记、阅读片段，以及一些还在调试中的想法。',
          label: '首页简介',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'primaryButtonLabel',
              type: 'text',
              defaultValue: '浏览文章',
              label: '主按钮文字',
              admin: { width: '40%' },
            },
            {
              name: 'primaryButtonHref',
              type: 'text',
              defaultValue: '#posts',
              label: '主按钮链接',
              validate: (val: unknown) => {
                if (typeof val !== 'string' || !val.trim()) {
                  return true
                }
                return isSafeHref(val, true)
                  ? true
                  : '请填写以 / 或 # 开头的站内地址，或 http(s):// 网址'
              },
              admin: {
                width: '60%',
                description: '例如 #posts 或 /categories；留空则不显示该按钮',
              },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'secondaryButtonLabel',
              type: 'text',
              defaultValue: '按时间浏览',
              label: '次按钮文字',
              admin: { width: '40%' },
            },
            {
              name: 'secondaryButtonHref',
              type: 'text',
              defaultValue: '/archive',
              label: '次按钮链接',
              validate: (val: unknown) => {
                if (typeof val !== 'string' || !val.trim()) {
                  return true
                }
                return isSafeHref(val, true)
                  ? true
                  : '请填写以 / 或 # 开头的站内地址，或 http(s):// 网址'
              },
              admin: {
                width: '60%',
                description: '例如 /archive 或 /pages/about；留空则不显示该按钮',
              },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: '右侧极客终端卡片',
      admin: {
        initCollapsed: false,
      },
      fields: [
        {
          name: 'terminalEnabled',
          type: 'checkbox',
          defaultValue: true,
          label: '显示右侧终端卡片',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'terminalTitle',
              type: 'text',
              defaultValue: 'qidian / notes',
              label: '终端标题栏',
              admin: { width: '50%' },
            },
            {
              name: 'terminalCommand',
              type: 'text',
              defaultValue: 'ls ./notes',
              label: '首行命令',
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'terminalEntries',
          type: 'array',
          label: '终端显示条目',
          maxRows: 8,
          defaultValue: [
            { code: '01', label: '技术笔记', href: '' },
            { code: '02', label: '阅读片段', href: '' },
            { code: '03', label: '粒子蛛网', href: '/demos/particles.html' },
          ],
          admin: {
            description: '留空链接则作为纯文本展示，填写链接则可点击跳转',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'code',
                  type: 'text',
                  defaultValue: '01',
                  label: '编号',
                  admin: { width: '20%' },
                },
                {
                  name: 'label',
                  type: 'text',
                  required: true,
                  label: '条目名称',
                  admin: { width: '35%' },
                },
                {
                  name: 'href',
                  type: 'text',
                  label: '可选跳转链接',
                  validate: (val: unknown) => {
                    if (typeof val !== 'string' || !val.trim()) {
                      return true
                    }
                    return isSafeHref(val, true)
                      ? true
                      : '请填写以 / 开头的站内地址，或 http(s):// 网址'
                  },
                  admin: {
                    width: '45%',
                    description: '例如 /demos/particles.html 或 /categories/tech',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: '置顶文章与板块排序',
      admin: {
        initCollapsed: false,
      },
      fields: [
        {
          name: 'pinnedSectionTitle',
          type: 'text',
          defaultValue: '置顶推荐',
          label: '置顶区标题',
        },
        {
          name: 'pinnedPosts',
          type: 'relationship',
          relationTo: 'articles',
          hasMany: true,
          maxRows: 1,
          label: '置顶文章',
          admin: {
            description:
              '仅超级管理员可配置，目前最多可置顶 1 篇文章。草稿和回收站不会在前台出现；私密文章仅在开启私密模式时展示。',
          },
        },
        {
          name: 'excludePinnedFromList',
          type: 'checkbox',
          defaultValue: false,
          label: '下方最新文章列表不再重复显示已置顶文章',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'postsSectionTitle',
              type: 'text',
              defaultValue: '文章',
              label: '最新列表标题',
              admin: { width: '40%' },
            },
            {
              name: 'sectionOrder',
              type: 'select',
              defaultValue: 'pinned-first',
              label: '板块顺序',
              options: [
                { label: '置顶文章在前，最新文章在后（默认）', value: 'pinned-first' },
                { label: '最新文章在前，置顶文章在后', value: 'latest-first' },
              ],
              admin: { width: '60%' },
            },
          ],
        },
        {
          name: 'showCategoriesBar',
          type: 'checkbox',
          defaultValue: true,
          label: '显示分类快捷筛选条',
        },
      ],
    },
    {
      type: 'collapsible',
      label: '大标题随机词库（可选）',
      admin: {
        initCollapsed: true,
        description: '非必填。留空时使用内置句子；填写后首页每次打开随机展示其中一句。',
      },
      fields: [
        {
          name: 'heroTitlePool',
          type: 'textarea',
          label: '候选句子列表（每行一句）',
          admin: {
            rows: 5,
            placeholder:
              '记录你的每一个想法\n所思即所得\n留住每个闪光的灵感\n记录折腾，也记录日常\n记录你的每一个收获',
            description: '每行写一句，空行会自动忽略；留空则使用默认词库。',
          },
        },
      ],
    },
  ],
}
