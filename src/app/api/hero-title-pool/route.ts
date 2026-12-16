import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { DEFAULT_HERO_TITLE_POOL } from '@/lib/home-settings'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

const RATE_WINDOW_MS = 60_000
const RATE_MAX = 8
const rateMap = new Map<string, number[]>()

function allowSubmit(ip: string): boolean {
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

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'unknown'

  if (!allowSubmit(ip)) {
    return NextResponse.json({ error: '提交太快啦，请稍后再试' }, { status: 429 })
  }

  let body: { sentence?: unknown }
  try {
    body = (await request.json()) as { sentence?: unknown }
  } catch {
    return NextResponse.json({ error: '请求格式无效' }, { status: 400 })
  }

  const raw = typeof body.sentence === 'string' ? body.sentence : ''
  const sentence = raw.replace(/[\r\n]+/g, ' ').trim()

  if (sentence.length < 2) {
    return NextResponse.json({ error: '至少写 2 个字吧' }, { status: 400 })
  }
  if (sentence.length > 36) {
    return NextResponse.json({ error: '最多 36 个字，太长会撑破标题哦' }, { status: 400 })
  }

  try {
    const payload = await getPayload({ config })
    const doc = await payload.findGlobal({
      slug: 'home-settings',
      depth: 0,
      overrideAccess: true,
    })

    const existingRaw = typeof doc?.heroTitlePool === 'string' ? doc.heroTitlePool : ''
    const existingLines = existingRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    const basePool = existingLines.length > 0 ? existingLines : [...DEFAULT_HERO_TITLE_POOL]
    const existingIndex = basePool.indexOf(sentence)

    if (existingIndex >= 0) {
      return NextResponse.json({
        pool: basePool,
        index: existingIndex,
        added: false,
      })
    }

    const nextPool = [...basePool, sentence]
    await payload.updateGlobal({
      slug: 'home-settings',
      data: {
        heroTitlePool: nextPool.join('\n'),
      },
      overrideAccess: true,
    })

    return NextResponse.json({
      pool: nextPool,
      index: nextPool.length - 1,
      added: true,
    })
  } catch {
    return NextResponse.json({ error: '保存失败，请稍后重试' }, { status: 500 })
  }
}
