import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import { getSiteSettings } from '@/lib/site-settings'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

/**
 * 生成标准 RSS 2.0 订阅源。
 * 只收录“已发布 + 公开 + 未进回收站”的文章，私密与密码保护文章绝不泄露。
 */
export async function GET() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const site = await getSiteSettings(payload)

  const envOrigin = process.env.SITE_URL?.trim().replace(/\/+$/, '')
  const host = requestHeaders.get('host') || 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'
  const origin = envOrigin || `${protocol}://${host}`

  const result = await payload.find({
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
    pagination: false,
    limit: 50,
    sort: ['-publishedAt', '-id'],
    select: {
      title: true,
      slug: true,
      excerpt: true,
      publishedAt: true,
      createdAt: true,
    },
  })

  const escapeXml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')

  const items = result.docs
    .map((doc) => {
      const url = `${origin}/posts/${encodeURIComponent(doc.slug)}`
      const date = doc.publishedAt ?? doc.createdAt
      const excerpt = (doc.excerpt ?? '').trim()

      return `    <item>
      <title>${escapeXml(doc.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <pubDate>${new Date(date).toUTCString()}</pubDate>
      ${excerpt ? `<description>${escapeXml(excerpt)}</description>` : ''}
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.siteName)}</title>
    <link>${escapeXml(origin)}</link>
    <description>${escapeXml(site.siteTagline || site.siteName)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600',
    },
  })
}
