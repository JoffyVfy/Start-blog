import { headers as getHeaders } from 'next/headers.js'
import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { getAiRuntimeConfig } from '@/lib/site-settings'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || user.role !== 'super-admin') {
    return NextResponse.json({ error: '仅超级管理员可拉取模型列表。' }, { status: 403 })
  }

  let body: { apiBaseUrl?: unknown; apiKey?: unknown } = {}
  try {
    body = (await request.json()) as { apiBaseUrl?: unknown; apiKey?: unknown }
  } catch {
    // Allow empty body -> fallback to saved settings
  }

  const saved = await getAiRuntimeConfig(payload)
  const rawBase =
    typeof body.apiBaseUrl === 'string' && body.apiBaseUrl.trim()
      ? body.apiBaseUrl.trim()
      : saved.apiBaseUrl
  const apiKey =
    typeof body.apiKey === 'string' && body.apiKey.trim() ? body.apiKey.trim() : saved.apiKey

  if (!/^https?:\/\//i.test(rawBase)) {
    return NextResponse.json({ error: 'API Base URL 格式无效。' }, { status: 400 })
  }
  if (!apiKey) {
    return NextResponse.json({ error: '请先填写 API Key 再拉取模型列表。' }, { status: 400 })
  }

  const baseUrl = rawBase.replace(/\/+$/, '')

  try {
    const res = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(15_000),
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return NextResponse.json(
        { error: `接口返回 ${res.status}：${text.slice(0, 140)}` },
        { status: 502 },
      )
    }

    const json = (await res.json()) as { data?: { id?: string }[] }
    const models = Array.from(
      new Set(
        (json.data ?? [])
          .map((item) => (typeof item?.id === 'string' ? item.id.trim() : ''))
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b))

    return NextResponse.json({ models })
  } catch (err) {
    const msg = err instanceof Error ? err.message : '网络请求失败'
    return NextResponse.json({ error: `拉取失败：${msg}` }, { status: 502 })
  }
}
