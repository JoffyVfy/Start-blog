import { headers as getHeaders } from 'next/headers.js'

export const dynamic = 'force-dynamic'

/**
 * robots.txt：明确禁止搜索引擎抓取后台、接口、预览与账号相关页面，
 * 并指向站点地图。
 */
export async function GET() {
  const requestHeaders = await getHeaders()
  const envOrigin = process.env.SITE_URL?.trim().replace(/\/+$/, '')
  const host = requestHeaders.get('host') || 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'
  const origin = envOrigin || `${protocol}://${host}`

  const body = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /api/
Disallow: /preview/
Disallow: /account
Disallow: /login
Disallow: /register
Disallow: /search

Sitemap: ${origin}/sitemap.xml
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600',
    },
  })
}
