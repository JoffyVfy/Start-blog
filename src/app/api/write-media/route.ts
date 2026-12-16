import { headers as getHeaders } from 'next/headers.js'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import config from '@/payload.config'

export async function POST(request: Request) {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user || !isStaffUser(user)) {
    return NextResponse.json({ error: '仅作者与管理员可以上传图片。' }, { status: 401 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: '无效的表单请求。' }, { status: 400 })
  }

  const file = formData.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: '请选择要上传的图片文件。' }, { status: 400 })
  }
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: '仅支持上传图片文件。' }, { status: 400 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: '图片大小不能超过 10MB。' }, { status: 400 })
  }

  const alt = String(formData.get('alt') || file.name.replace(/\.[^.]+$/, '') || '文章配图').trim()

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const created = await payload.create({
      collection: 'media',
      overrideAccess: false,
      user,
      data: {
        alt,
      },
      file: {
        data: buffer,
        mimetype: file.type,
        name: file.name || `image-${Date.now()}.png`,
        size: file.size,
      },
    })

    const baseUrl = created.url || `/api/media/file/${encodeURIComponent(created.filename || '')}`
    const urlWithMid = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}mid=${created.id}`
    return NextResponse.json({
      id: created.id,
      url: urlWithMid,
      alt: created.alt || alt,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : '图片上传失败，请稍后重试。' },
      { status: 500 },
    )
  }
}
