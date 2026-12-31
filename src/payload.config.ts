import { postgresAdapter } from '@payloadcms/db-postgres'
import { BlocksFeature, EXPERIMENTAL_TableFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { zh } from '@payloadcms/translations/languages/zh'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Articles } from './collections/Articles'
import { Categories } from './collections/Categories'
import { Comments } from './collections/Comments'
import { CommentSettings } from './collections/CommentSettings'
import { HomeSettings } from './collections/HomeSettings'
import { Menus } from './collections/Menus'
import { Notifications } from './collections/Notifications'
import { Pages } from './collections/Pages'
import { Series } from './collections/Series'
import { SiteSettings } from './collections/SiteSettings'
import { Tags } from './collections/Tags'
import { Tasks } from './collections/Tasks'
import { ThemeSettings } from './collections/ThemeSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    avatar: 'default',
    user: Users.slug,
    meta: {
      titleSuffix: ' · 起点博客后台',
    },
    // 浏览器扩展（如沉浸式翻译）会给 <html> 注入属性，导致后台出现 hydration 警告；功能不受影响
    suppressHydrationWarning: true,
    timezones: {
      defaultTimezone: 'Asia/Shanghai',
    },
    components: {
      graphics: {
        Logo: '@/components/AdminBrand#AdminLogo',
        Icon: '@/components/AdminBrand#AdminIcon',
      },
      beforeDashboard: ['@/components/AdminDashboardWelcome#AdminDashboardWelcome'],
      actions: ['@/components/AdminHomeLink#AdminHomeLink'],
      afterNavLinks: ['@/components/AdminHomeLink#AdminHomeLink'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  i18n: {
    fallbackLanguage: 'zh',
    supportedLanguages: {
      zh,
      en,
    },
  },
  collections: [
    Users,
    Media,
    Articles,
    Categories,
    Tags,
    Series,
    Pages,
    Tasks,
    Comments,
    Notifications,
    Menus,
  ],
  globals: [CommentSettings, SiteSettings, ThemeSettings, HomeSettings],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      EXPERIMENTAL_TableFeature(),
      BlocksFeature({
        blocks: [
          {
            slug: 'code',
            labels: {
              singular: '代码块',
              plural: '代码块',
            },
            fields: [
              {
                name: 'language',
                type: 'select',
                label: '语言',
                defaultValue: 'plaintext',
                options: [
                  { label: '纯文本 / Plaintext', value: 'plaintext' },
                  { label: 'TypeScript', value: 'typescript' },
                  { label: 'JavaScript', value: 'javascript' },
                  { label: 'C++', value: 'cpp' },
                  { label: 'C', value: 'c' },
                  { label: 'Python', value: 'python' },
                  { label: 'Java', value: 'java' },
                  { label: 'Bash / Shell', value: 'bash' },
                  { label: 'PowerShell', value: 'powershell' },
                  { label: 'JSON', value: 'json' },
                  { label: 'HTML', value: 'html' },
                  { label: 'CSS / SCSS', value: 'css' },
                  { label: 'SQL', value: 'sql' },
                  { label: 'Markdown', value: 'markdown' },
                  { label: 'YAML', value: 'yaml' },
                ],
              },
              {
                name: 'code',
                type: 'code',
                label: '代码内容',
                required: true,
              },
            ],
          },
        ],
      }),
    ],
  }),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
  }),
  jobs: {
    autoRun: [
      {
        cron: '* * * * *',
        queue: 'default',
        limit: 10,
      },
    ],
  },
  sharp,
  plugins: [],
})
