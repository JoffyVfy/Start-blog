import type { GlobalConfig } from 'payload'

import { isSuperAdmin } from '@/access/roles'

export const ThemeSettings: GlobalConfig = {
  slug: 'theme-settings',
  label: '主题与外观',
  admin: {
    group: '站点配置',
  },
  access: {
    read: () => true,
    update: isSuperAdmin,
  },
  fields: [
    {
      name: 'activeTheme',
      type: 'select',
      defaultValue: 'geek-dark',
      required: true,
      label: '当前主题',
      options: [
        { label: '极客终端暗黑（默认）', value: 'geek-dark' },
        { label: '纯白（左侧栏）', value: 'editorial-timeline' },
        { label: '暖色（左侧栏）', value: 'editorial-hybrid' },
      ],
      admin: {
        description: '切换主题只改变外观，不会修改任何文章、分类、标签或评论数据',
      },
    },
    {
      name: 'colorMode',
      type: 'select',
      defaultValue: 'theme',
      required: true,
      label: '默认明暗模式',
      options: [
        { label: '跟随主题', value: 'theme' },
        { label: '浅色', value: 'light' },
        { label: '深色', value: 'dark' },
        { label: '跟随访客系统', value: 'system' },
      ],
    },
    {
      name: 'accentColor',
      type: 'text',
      defaultValue: '',
      label: '强调色（可选）',
      admin: {
        description:
          '十六进制颜色，例如 #7cf5cb。留空时使用当前主题自带的强调色（推荐），填写则覆盖主题配色。',
      },
    },
    {
      name: 'fontStyle',
      type: 'select',
      defaultValue: 'system',
      required: true,
      label: '正文字体风格',
      options: [
        { label: '系统默认', value: 'system' },
        { label: '衬线（书卷感）', value: 'serif' },
        { label: '等宽（终端感）', value: 'mono' },
      ],
    },
    {
      name: 'contentWidth',
      type: 'number',
      defaultValue: 72,
      min: 48,
      max: 120,
      label: '内容区宽度（rem）',
    },
    {
      name: 'cardRadius',
      type: 'number',
      defaultValue: 9,
      min: 0,
      max: 28,
      label: '圆角大小（px）',
    },
    {
      name: 'motionEnabled',
      type: 'checkbox',
      defaultValue: true,
      label: '默认开启页面动效',
      admin: {
        description: '关闭后首页网格漂移、扫描线与光标动画默认静止（访客仍可自行暂停）',
      },
    },
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      label: '全站背景图',
      admin: {
        description: '可选，作为站点背景纹理；不影响文章阅读区',
      },
    },
    {
      name: 'backgroundMusic',
      type: 'upload',
      relationTo: 'media',
      label: '背景音乐文件',
      admin: {
        description: '可选，建议使用体积较小的 mp3 / ogg；仅在下方开关打开后才会出现播放器',
      },
    },
    {
      name: 'backgroundMusicEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: '启用背景音乐播放器',
      admin: {
        description:
          '开启后页面右下角出现一个小型播放控件；遵守浏览器策略，绝不自动播放，必须由访客手动点击',
      },
    },
  ],
}
