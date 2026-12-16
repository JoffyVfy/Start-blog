import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'

import config from '@/payload.config'

export const dynamic = 'force-dynamic'

/**
 * 生成站点地图。
 * 只收录公开内容：已发布且公开的文章、独立页面，以及分类 / 连载 / 标签目录。
 * 草稿、回收站、私密与密码保护内容，以及后台、预览、账号等页面一律不收录。
 */
export async function GET() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()

  const envOrigin = process.env.SITE_URL?.trim().replace(/\/+$/, '')
  const host = requestHeaders.get('host') || 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'
  const origin = envOrigin || `${protocol}://${host}`

  const [articles, pages, categories, series, tags] = await Promise.all([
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
      pagination: false,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: {
        and: [{ status: { equals: 'published' } }, { deletedAt: { exists: false } }],
      },
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({
      collection: 'categories',
      overrideAccess: false,
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({
      collection: 'series',
      overrideAccess: false,
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
    }),
    payload.find({
      collection: 'tags',
      overrideAccess: false,
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
    }),
  ])

  const escapeXml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')

  const entries: { loc: string; lastmod?: string; priority: string; changefreq: string }[] = [
    { loc: `${origin}/`, priority: '1.0', changefreq: 'daily' },
    { loc: `${origin}/categories`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${origin}/series`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${origin}/tags`, priority: '0.6', changefreq: 'weekly' },
    { loc: `${origin}/archive`, priority: '0.6', changefreq: 'weekly' },
  ]

  for (const doc of articles.docs) {
    entries.push({
      loc: `${origin}/posts/${encodeURIComponent(doc.slug)}`,
      lastmod: doc.updatedAt,
      priority: '0.8',
      changefreq: 'monthly',
    })
  }

  for (const doc of pages.docs) {
    entries.push({
      loc: `${origin}/pages/${encodeURIComponent(doc.slug)}`,
      lastmod: doc.updatedAt,
      priority: '0.5',
      changefreq: 'monthly',
    })
  }

  for (const doc of categories.docs) {
    entries.push({
      loc: `${origin}/categories/${encodeURIComponent(doc.slug)}`,
      lastmod: doc.updatedAt,
      priority: '0.5',
      changefreq: 'weekly',
    })
  }

  for (const doc of series.docs) {
    entries.push({
      loc: `${origin}/series/${encodeURIComponent(doc.slug)}`,
      lastmod: doc.updatedAt,
      priority: '0.5',
      changefreq: 'weekly',
    })
  }

  for (const doc of tags.docs) {
    entries.push({
      loc: `${origin}/tags/${encodeURIComponent(doc.slug)}`,
      lastmod: doc.updatedAt,
      priority: '0.4',
      changefreq: 'weekly',
    })
  }

  const urls = entries
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${
      entry.lastmod ? `\n    <lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>` : ''
    }
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600',
    },
  })
}
