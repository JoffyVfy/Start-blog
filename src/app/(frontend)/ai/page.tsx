import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { BlogNav } from '@/components/BlogNav'
import { getAiRuntimeConfig, getSiteSettings } from '@/lib/site-settings'
import config from '@/payload.config'
import { AiChatWorkspace } from './AiChatWorkspace'
import './ai.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'AI 知识库',
}

export default async function AiPage() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()

  const [{ user }, site, aiCfg, articlesRes] = await Promise.all([
    payload.auth({ headers: requestHeaders }),
    getSiteSettings(payload),
    getAiRuntimeConfig(payload),
    payload.find({
      collection: 'articles',
      overrideAccess: false,
      where: {
        and: [
          { _status: { equals: 'published' } },
          { deletedAt: { exists: false } },
          { visibility: { equals: 'public' } },
        ],
      },
      depth: 0,
      limit: 4,
      sort: ['-publishedAt', '-id'],
      select: { title: true },
    }),
  ])

  const isSuperAdmin = user?.role === 'super-admin'
  const recentTitles = articlesRes.docs.map((d) => d.title).filter(Boolean)
  const suggestedQuestions: string[] = [
    `「${site.siteName}」主要分享哪些主题的内容？`,
    ...recentTitles.slice(0, 3).map((t) => `帮我总结一下《${t}》的核心要点`),
  ]

  return (
    <>
      <BlogNav current="/ai" />
      <main className="content-shell ai-page" data-hide-footer="true">
        <header className="ai-header">
          <div>
            <p className="ai-eyebrow">KNOWLEDGE AI</p>
            <h1 className="ai-title">博客 AI 助手</h1>
            <p className="ai-subtitle">
              基于本博客所有公开文章实时检索与问答，每一条回答都附带原文参考链接。
            </p>
          </div>
        </header>

        <AiChatWorkspace
          siteName={site.siteName}
          articleCount={articlesRes.totalDocs}
          hasApiKey={Boolean(aiCfg.apiKey)}
          modelName={aiCfg.model}
          aiEnabled={aiCfg.enabled}
          isSuperAdmin={isSuperAdmin}
          suggestedQuestions={suggestedQuestions}
        />
      </main>
    </>
  )
}
