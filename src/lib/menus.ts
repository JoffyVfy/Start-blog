import type { Payload, PayloadRequest } from 'payload'

export type MenuLinkType = 'internal' | 'page' | 'category' | 'series' | 'external'

export type MenuItemView = {
  id: string
  label: string
  href: string
  newTab: boolean
  order: number
}

export type MenuView = {
  key: string
  items: MenuItemView[]
}

const RELATION_PATHS: Record<string, string> = {
  pages: '/pages',
  categories: '/categories',
  series: '/series',
}

function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith('/')) {
    return false
  }
  // 禁止协议相对地址（//evil.com）与反斜杠绕过
  if (path.startsWith('//') || path.includes('\\')) {
    return false
  }
  return true
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * 读取后台配置的导航菜单，并逐项做链接安全校验：
 * 站内路径必须是 / 开头且不能是协议相对地址；外部网址必须为 http/https。
 */
export async function getMenu(payload: Payload, key: string, req?: PayloadRequest) {
  const empty: MenuView = { key, items: [] }

  try {
    const result = await payload.find({
      collection: 'menus',
      req,
      overrideAccess: true,
      where: { key: { equals: key } },
      depth: 2,
      limit: 1,
    })

    const doc = result.docs[0]
    if (!doc?.items?.length) {
      return empty
    }

    const items: MenuItemView[] = []

    for (const [index, item] of doc.items.entries()) {
      if (!item?.enabled || !item.label?.trim()) {
        continue
      }

      const label = item.label.trim()
      let href = ''

      if (item.linkType === 'external') {
        const url = item.externalUrl?.trim() ?? ''
        if (!isSafeExternalUrl(url)) {
          continue
        }
        href = url
      } else if (item.linkType === 'internal') {
        const path = item.internalPath?.trim() ?? ''
        if (!isSafeInternalPath(path)) {
          continue
        }
        href = path
      } else if (
        item.linkType === 'page' ||
        item.linkType === 'category' ||
        item.linkType === 'series'
      ) {
        const target = item.target
        if (!target || typeof target !== 'object') {
          continue
        }

        // Payload 多集合关联返回形如 { relationTo: 'pages', value: { slug, ... } }
        let prefix = ''
        let targetDoc: Record<string, unknown> | null = null

        if ('relationTo' in target && 'value' in target) {
          const relationTo = String((target as { relationTo?: unknown }).relationTo || '')
          prefix = RELATION_PATHS[relationTo] || ''
          const val = (target as { value?: unknown }).value
          if (val && typeof val === 'object') {
            targetDoc = val as Record<string, unknown>
          }
          if (
            relationTo === 'pages' &&
            targetDoc &&
            (targetDoc.status !== 'published' || Boolean(targetDoc.deletedAt))
          ) {
            continue
          }
        } else {
          // 兼容单集合扁平对象结构
          const fallbackPrefix: Record<string, string> = {
            page: '/pages',
            category: '/categories',
            series: '/series',
          }
          prefix = fallbackPrefix[item.linkType] || ''
          targetDoc = target as Record<string, unknown>
        }

        const slug = targetDoc?.slug
        if (!prefix || typeof slug !== 'string' || !slug.trim()) {
          continue
        }
        href = `${prefix}/${encodeURIComponent(slug.trim())}`
      } else {
        continue
      }

      items.push({
        id: `${item.id ?? index}`,
        label,
        href,
        newTab: item.linkType === 'external' ? Boolean(item.newTab) : false,
        order: typeof item.order === 'number' ? item.order : index,
      })
    }

    items.sort((a, b) => a.order - b.order)

    return { key, items }
  } catch {
    return empty
  }
}
