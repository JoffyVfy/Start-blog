export type ImageAlign = 'left' | 'center' | 'right'

export type ImageLayout = {
  align: ImageAlign
  /** null 表示保持图片原始尺寸（不超过容器宽度）；15..100 表示按容器宽度百分比占满 */
  width: number | null
}

export const DEFAULT_IMAGE_ALIGN: ImageAlign = 'center'
export const MIN_IMAGE_WIDTH = 15
export const MAX_IMAGE_WIDTH = 100

export function clampImageWidth(value: unknown): number | null {
  if (value === null || value === undefined || value === '' || value === 'auto') {
    return null
  }
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return null
  return Math.min(MAX_IMAGE_WIDTH, Math.max(MIN_IMAGE_WIDTH, Math.round(num)))
}

export function normalizeImageAlign(value: unknown): ImageAlign {
  if (value === 'left' || value === 'right' || value === 'center') {
    return value
  }
  return DEFAULT_IMAGE_ALIGN
}

/**
 * 从图片 URL 的 #fragment 中解析排版参数，例如：
 * /api/media/file/demo.png?mid=12#align=left&w=65
 */
export function parseImageLayoutFromUrl(rawUrl: string): {
  cleanUrl: string
  align: ImageAlign
  width: number | null
} {
  const hashIdx = rawUrl.indexOf('#')
  if (hashIdx === -1) {
    return {
      cleanUrl: rawUrl,
      align: DEFAULT_IMAGE_ALIGN,
      width: null,
    }
  }

  const cleanUrl = rawUrl.slice(0, hashIdx)
  const hash = rawUrl.slice(hashIdx + 1)
  const params = new URLSearchParams(hash)
  const align = normalizeImageAlign(params.get('align'))
  const widthParam = params.get('w')
  const width = widthParam !== null ? clampImageWidth(widthParam) : null

  return { cleanUrl, align, width }
}

/**
 * 将对齐与宽度写回 URL 的 #fragment；
 * width === null（原始大小）时省略 w，显式设定 15..100（包含 100%）时始终保留 w=...，保证 95% -> 100% 严格单调放大。
 */
export function applyImageLayoutToUrl(
  rawUrl: string,
  layout: Partial<ImageLayout>,
): string {
  const parsed = parseImageLayoutFromUrl(rawUrl)
  const align = layout.align ? normalizeImageAlign(layout.align) : parsed.align
  const width =
    layout.width !== undefined ? clampImageWidth(layout.width) : parsed.width

  const params = new URLSearchParams()
  if (align !== DEFAULT_IMAGE_ALIGN) {
    params.set('align', align)
  }
  if (width !== null) {
    params.set('w', String(width))
  }
  const qs = params.toString()
  return qs ? `${parsed.cleanUrl}#${qs}` : parsed.cleanUrl
}
