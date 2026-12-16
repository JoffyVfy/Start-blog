import type { GlobalConfig } from 'payload'

import { isSuperAdmin, isSuperAdminField } from '@/access/roles'
import { hashArticlePassword } from '@/lib/article-password'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: '站点设置',
  admin: {
    group: '站点配置',
  },
  access: {
    read: () => true,
    update: isSuperAdmin,
  },
  fields: [
    {
      name: 'siteName',
      type: 'text',
      defaultValue: '起点博客',
      required: true,
      label: '站点名称',
      admin: {
        description: '显示在顶部导航与浏览器标签页',
      },
    },
    {
      name: 'siteTagline',
      type: 'text',
      label: '站点标语',
      admin: {
        description: '一句话介绍站点',
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      label: '站点 Logo',
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
      label: '站点图标 Favicon',
    },
    {
      name: 'footerText',
      type: 'text',
      defaultValue: '起点博客 · 个人写作空间',
      label: '页脚版权文字',
    },
    {
      name: 'footerNote',
      type: 'text',
      label: '页脚声明 / 备案信息',
      admin: {
        description: '可选，例如备案号或站点声明；不填则不显示',
      },
    },
    {
      name: 'githubUrl',
      type: 'text',
      label: 'GitHub 主页链接',
      admin: {
        description: '可选，例如 https://github.com/yourname；填写后将在页脚 RSS 旁显示 GitHub 图标',
      },
    },
    {
      name: 'xUrl',
      type: 'text',
      label: 'X (Twitter) 主页链接',
      admin: {
        description: '可选，例如 https://x.com/yourname；填写后将在页脚 RSS 旁显示 X 图标',
      },
    },
    {
      name: 'postsPerPage',
      type: 'number',
      defaultValue: 9,
      min: 3,
      max: 30,
      label: '每页文章数',
      admin: {
        description: '首页、分类页、标签页等列表每页显示的文章数量（3 ~ 30）',
      },
    },
    {
      name: 'defaultSeoTitle',
      type: 'text',
      label: '默认 SEO 标题',
      admin: {
        description: '留空时使用站点名称',
      },
    },
    {
      name: 'defaultSeoDescription',
      type: 'textarea',
      label: '默认 SEO 描述',
      admin: {
        description: '留空时使用站点标语',
      },
    },
    {
      name: 'privateArticlePassword',
      type: 'text',
      label: '私密文章访问密码',
      access: {
        read: isSuperAdminField,
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        condition: () => false,
        description:
          '已收口至前台个人中心 /account 修改，不在后台表单回显。',
      },
    },
    {
      name: 'privatePasswordVersion',
      type: 'text',
      label: '私密密码版本',
      access: {
        read: isSuperAdminField,
        create: isSuperAdminField,
        update: isSuperAdminField,
      },
      admin: {
        condition: () => false,
      },
    },
    {
      type: 'collapsible',
      label: 'AI 博客知识库助手',
      admin: {
        initCollapsed: true,
        description:
          '配置 OpenAI 兼容接口（如 DeepSeek / OpenAI / 硅基流动 / 本地 Ollama）后，/ai 页面即可基于公开文章回答问题；不填 API Key 时自动使用免费的本地文章检索模式。',
      },
      fields: [
        {
          name: 'aiEnabled',
          type: 'checkbox',
          defaultValue: true,
          label: '启用 AI 博客助手页面（/ai）',
        },
        {
          name: 'aiApiBaseUrl',
          type: 'text',
          defaultValue: 'https://api.deepseek.com/v1',
          label: 'API Base URL',
          admin: {
            description: 'OpenAI 兼容接口地址，例如 https://api.deepseek.com/v1 或 http://127.0.0.1:11434/v1',
          },
        },
        {
          name: 'aiApiKey',
          type: 'text',
          label: 'API Key',
          access: {
            read: isSuperAdminField,
            create: isSuperAdminField,
            update: isSuperAdminField,
          },
          admin: {
            description: '仅超级管理员可见与修改，绝不下发到前台浏览器；留空时自动降级为免费本地知识检索。',
          },
        },
        {
          name: 'aiModel',
          type: 'text',
          defaultValue: 'deepseek-chat',
          label: '模型名称',
          admin: {
            description: '可直接手填，或点击下方按钮从当前接口拉取并一键点选模型',
          },
        },
        {
          name: 'aiModelPicker',
          type: 'ui',
          admin: {
            components: {
              Field: '@/components/AdminAiModelPicker#AdminAiModelPicker',
            },
          },
        },
        {
          name: 'aiSystemPrompt',
          type: 'textarea',
          label: '自定义系统提示词（选填）',
          admin: {
            description: '留空使用内置的“克制、准确、基于博客内容回答”提示词。',
          },
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        if (typeof data.privateArticlePassword === 'string') {
          const input = data.privateArticlePassword.trim()
          const original = originalDoc?.privateArticlePassword
          if (!input) {
            data.privateArticlePassword = original ?? ''
            data.privatePasswordVersion = originalDoc?.privatePasswordVersion ?? ''
          } else if (input === original) {
            data.privateArticlePassword = original
            data.privatePasswordVersion = originalDoc?.privatePasswordVersion ?? ''
          } else {
            data.privateArticlePassword = hashArticlePassword(input)
            data.privatePasswordVersion = String(Date.now())
          }
        }
        return data
      },
    ],
  },
}
