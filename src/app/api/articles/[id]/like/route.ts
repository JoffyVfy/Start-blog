import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'

import config from '@/payload.config'

export const dynamic = 'force-dynamic'

const RATE_WINDOW_MS = 30_000
const RATE_MAX = 20
const rateMap = new Map<string, number[]>()

function allowLike(ip: string): boolean {
  const now = Date.now()
  const list = (rateMap.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (list.length >= RATE_MAX) {
    rateMap.set(ip, list)
    return false
  }
  list.push(now)
  rateMap.set(ip, list)
  return true
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'local'

  if (!allowLike(ip)) {
    return NextResponse.json({ error: '操作太快啦，请稍后再试。' }, { status: 429 })
  }

  const { id: rawId } = await params
  const articleId = Number(rawId)
  if (!Number.isInteger(articleId) || articleId <= 0) {
    return NextResponse.json({ error: '无效的文章编号。' }, { status: 400 })
  }

  let action: 'like' | 'unlike' = 'like'
  try {
    const body = (await request.json()) as { action?: unknown }
    if (body.action === 'unlike') {
      action = 'unlike'
    }
  } catch {
    // default like
  }

  const payload = await getPayload({ config })
  try {
    const existing = await payload.findByID({
      collection: 'articles',
      id: articleId,
      overrideAccess: true,
      depth: 0,
      select: {
        likeCount: true,
        _status: true,
        deletedAt: true,
      },
    })

    if (!existing || existing._status !== 'published' || existing.deletedAt) {
      return NextResponse.json({ error: '文章不存在或未发布。' }, { status: 404 })
    }

    const current =
      typeof (existing as { likeCount?: unknown }).likeCount === 'number'
        ? (existing as { likeCount: number }).likeCount
        : 0
    const nextCount = action === 'unlike' ? Math.max(0, current - 1) : current + 1

    await payload.update({
      collection: 'articles',
      id: articleId,
      overrideAccess: true,
      data: {
        likeCount: nextCount,
      },
    })

    return NextResponse.json({ likeCount: nextCount })
  } catch {
    return NextResponse.json({ error: '更新点赞失败。' }, { status: 500 })
  }
}
