import type { Payload, Where } from 'payload'

// 每页显示的文章数量的默认值（实际值由后台“站点设置 → 每页文章数”决定）
export const POST_PAGE_SIZE = 9

// 基础筛选条件：只允许查出“已发布”的文章，草稿与回收站彻底挡在门外；
// 除非当前浏览器已在个人控制面板开启了「私密文章模式」，否则只查公开文章
const publishedPublic: Where = {
  and: [
    { _status: { equals: 'published' } },
    { deletedAt: { exists: false } },
    { visibility: { equals: 'public' } },
  ],
}

const publishedWithPrivate: Where = {
  and: [{ _status: { equals: 'published' } }, { deletedAt: { exists: false } }],
}

export type PrivateScope = boolean | { unlocked: boolean; ownerId?: number | string | null }

function isPrivateEnabled(scope: PrivateScope): boolean {
  if (typeof scope === 'boolean') return scope
  return Boolean(scope.unlocked && scope.ownerId != null)
}

function getPublishedWhere(scope: PrivateScope = false): Where {
  if (typeof scope === 'object') {
    if (scope.unlocked && scope.ownerId != null) {
      return {
        and: [
          { _status: { equals: 'published' } },
          { deletedAt: { exists: false } },
          {
            or: [
              { visibility: { equals: 'public' } },
              {
                and: [
                  { visibility: { equals: 'private' } },
                  { author: { equals: scope.ownerId } },
                ],
              },
            ],
          },
        ],
      }
    }
    return publishedPublic
  }
  return scope ? publishedWithPrivate : publishedPublic
}

// 独立页面的公开筛选条件（无论是否提权查询，都严格排除草稿与回收站）
const publishedPage: Where = {
  and: [{ status: { equals: 'published' } }, { deletedAt: { exists: false } }],
}

/**
 * 把网址里的页码参数（例如 ?page=2）安全地转成正整数。
 * 只要格式不对（没传、负数、0、小数、乱码、数字过大溢出），一律按第 1 页处理。
 */
export function readPageNumber(value: string | string[] | undefined): number {
  // 如果不是单个字符串（比如没传参数，或地址里写了多个 ?page=1&page=2），返回第 1 页
  if (typeof value !== 'string') {
    return 1
  }

  // 只允许“1~9 开头、后面全是数字”的纯正整数，拦掉 0、负数、小数和字母
  const isPositiveInt = /^[1-9]\d*$/.test(value)
  if (!isPositiveInt) {
    return 1
  }

  const page = Number(value)

  // 防止访客输入超大数字导致计算溢出
  if (Number.isSafeInteger(page)) {
    return page
  }

  return 1
}

/**
 * 清理网址里的搜索关键词参数（例如 ?q=关键词）。
 * 去掉前后多余空格；没传或格式异常时返回空字符串。
 */
export function readSearchQuery(value: string | string[] | undefined): string {
  if (typeof value !== 'string') {
    return ''
  }
  return value.trim()
}

/**
 * 把用户输入里的 SQL 模糊匹配通配符（\、%、_）转义为普通字符，
 * 防止访客输入“%”时把全站所有文章都匹配出来。
 */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&')
}

/**
 * 按标题或摘要模糊搜索已发布文章（不区分英文大小写，草稿不会出现在结果中）。
 */
export async function searchPublishedPosts(
  payload: Payload,
  query: string,
  pageParam: string | string[] | undefined,
  pageSize: number = POST_PAGE_SIZE,
  includePrivate: PrivateScope = false,
) {
  const safeQuery = escapeLikePattern(query)

  const searchFilter: Where = {
    or: [{ title: { contains: safeQuery } }, { excerpt: { contains: safeQuery } }],
  }

  return findPublishedPosts(payload, pageParam, searchFilter, pageSize, includePrivate)
}

/**
 * 分页查询公开文章列表（供首页、分类页、标签页复用）。
 * @param payload Payload 管家实例
 * @param pageParam 网址里的 page 参数
 * @param filter 可选的额外筛选条件（例如按某个分类或某个标签过滤）
 */
async function attachAuthorNames<T extends { author?: unknown }>(
  payload: Payload,
  docs: T[],
): Promise<T[]> {
  const idSet = new Set<number>()
  for (const doc of docs) {
    if (typeof doc.author === 'number') {
      idSet.add(doc.author)
    } else if (doc.author && typeof doc.author === 'object' && 'id' in doc.author) {
      const id = (doc.author as { id?: unknown }).id
      if (typeof id === 'number') idSet.add(id)
    }
  }
  if (idSet.size === 0) return docs

  try {
    const usersRes = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { id: { in: Array.from(idSet) } },
      depth: 0,
      pagination: false,
      select: { name: true },
    })
    const nameMap = new Map<number, string>()
    for (const u of usersRes.docs) {
      const trimmed = typeof u.name === 'string' ? u.name.trim() : ''
      if (trimmed) nameMap.set(u.id, trimmed)
    }
    return docs.map((doc) => {
      const rawId =
        typeof doc.author === 'number'
          ? doc.author
          : doc.author && typeof doc.author === 'object' && 'id' in doc.author
            ? (doc.author as { id?: unknown }).id
            : null
      if (typeof rawId === 'number' && nameMap.has(rawId)) {
        return { ...doc, author: { id: rawId, name: nameMap.get(rawId)! } }
      }
      return doc
    })
  } catch {
    return docs
  }
}

export async function findAllPublishedPostsForHome(
  payload: Payload,
  includePrivate: PrivateScope = false,
) {
  const result = await payload.find({
    collection: 'articles',
    overrideAccess: isPrivateEnabled(includePrivate),
    where: getPublishedWhere(includePrivate),
    depth: 1,
    limit: 200,
    sort: ['-publishedAt', '-id'],
  })
  return {
    ...result,
    docs: await attachAuthorNames(payload, result.docs),
  }
}

export async function findPublishedPosts(
  payload: Payload,
  pageParam: string | string[] | undefined,
  filter?: Where,
  pageSize: number = POST_PAGE_SIZE,
  includePrivate: PrivateScope = false,
) {
  // 1. 组装查询条件：不管外面传没传 filter，都必须同时满足“已发布”规则
  const baseWhere = getPublishedWhere(includePrivate)
  const allowOverride = isPrivateEnabled(includePrivate)
  let where: Where = baseWhere
  if (filter) {
    where = { and: [baseWhere, filter] }
  }

  // 每页数量做安全兜底，避免后台配置异常时把数据库拖垮
  const size =
    Number.isFinite(pageSize) && pageSize >= 3 && pageSize <= 30
      ? Math.round(pageSize)
      : POST_PAGE_SIZE

  // 2. 先解析访客想看的页码
  let page = readPageNumber(pageParam)

  // 3. 当页码大于 1 时，先查一下总篇数，防止访客手改 ?page=99 越界
  // （PostgreSQL 适配器在页码越界查不到数据时，不会返回真实的总页数）
  if (page > 1) {
    const countResult = await payload.count({
      collection: 'articles',
      overrideAccess: allowOverride,
      where,
    })

    // 算出总共有几页，最少算作 1 页
    const totalPages = Math.max(1, Math.ceil(countResult.totalDocs / size))

    // 如果请求的页码超过了最后一页，就自动压回最后一页
    if (page > totalPages) {
      page = totalPages
    }
  }

  // 4. 真正去数据库查询这一页的文章
  const res = await payload.find({
    collection: 'articles', // 查 articles 这张表
    overrideAccess: allowOverride, // 未开私密模式时强制按访客权限检查；开启私密模式时仍严格限制为已发布非回收站且仅本人私密文章
    where, // 筛选条件
    page, // 当前第几页
    limit: size, // 每页显示多少篇（由后台站点设置决定）
    depth: 1, // 展开 1 层关联：把封面图网址、分类名称顺便查出来
    sort: ['-publishedAt', '-id'], // 优先按发布时间倒序（新的在前），同时间按 id 倒序
    select: {
      // 白名单：只拿列表卡片真正需要的字段，减少传输也不泄露多余信息
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      coverImage: true,
      category: true,
      author: true,
      publishedAt: true,
      visibility: true,
    },
  })

  const docsWithAuthor = await attachAuthorNames(payload, res.docs)
  return { ...res, docs: docsWithAuthor }
}

/**
 * 查询归档页所需的全部已发布文章（不分页，按时间从新到旧排好）。
 */
export async function findArchiveEntries(payload: Payload, includePrivate: PrivateScope = false) {
  // 1. 查出所有已发布文章，只要归档需要的轻量字段
  const result = await payload.find({
    collection: 'articles',
    overrideAccess: isPrivateEnabled(includePrivate),
    where: getPublishedWhere(includePrivate),
    depth: 0, // 归档页不显示封面图和分类名，设为 0 不必关联查别的表，更快
    pagination: false, // 归档页要展示全站历史，关闭分页一次拿全
    select: {
      title: true,
      slug: true,
      publishedAt: true,
      createdAt: true,
      visibility: true,
    },
  })

  // 2. 整理每一篇文章的展示日期，计算用于排序的时间戳
  const entries = []
  for (const doc of result.docs) {
    // 优先用“发布时间”；早期文章如果没填发布时间，就用“创建时间”兜底
    let date = doc.createdAt
    if (doc.publishedAt != null) {
      date = doc.publishedAt
    }

    entries.push({
      id: doc.id,
      title: doc.title,
      slug: doc.slug,
      date,
      timestamp: Date.parse(date),
      isPrivate: doc.visibility === 'private',
    })
  }

  // 3. 按时间从新到旧排序（返回正数时 b 排在 a 前面）
  entries.sort((a, b) => {
    const timeDiff = b.timestamp - a.timestamp
    if (timeDiff) {
      return timeDiff
    }
    // 如果两篇文章时间完全相同，id 更大的排在前面
    return b.id - a.id
  })

  return entries
}

/**
 * 查询某个系列下所有已发布文章，按“系列内顺序（从小到大）→ 发布时间（从早到晚）”排好。
 */
export async function findSeriesPosts(
  payload: Payload,
  seriesId: number,
  includePrivate: PrivateScope = false,
) {
  const result = await payload.find({
    collection: 'articles',
    overrideAccess: isPrivateEnabled(includePrivate),
    where: {
      and: [getPublishedWhere(includePrivate), { series: { equals: seriesId } }],
    },
    depth: 1,
    pagination: false,
    select: {
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      coverImage: true,
      category: true,
      publishedAt: true,
      createdAt: true,
      seriesOrder: true,
      visibility: true,
    },
  })

  const posts = [...result.docs]
  posts.sort((a, b) => {
    const aHasOrder = typeof a.seriesOrder === 'number'
    const bHasOrder = typeof b.seriesOrder === 'number'

    // 有手动序号的排在没有序号的前面
    if (aHasOrder && !bHasOrder) {
      return -1
    }
    if (!aHasOrder && bHasOrder) {
      return 1
    }
    if (aHasOrder && bHasOrder && a.seriesOrder !== b.seriesOrder) {
      return (a.seriesOrder as number) - (b.seriesOrder as number)
    }

    // 序号相同或都没填序号时，按发布时间（或创建时间）从早到晚排，方便顺着连载读
    const aDate = a.publishedAt ?? a.createdAt
    const bDate = b.publishedAt ?? b.createdAt
    const timeDiff = Date.parse(aDate) - Date.parse(bDate)
    if (timeDiff) {
      return timeDiff
    }

    return a.id - b.id
  })

  return posts
}

/**
 * 计算当前文章在所属系列里的位置，以及相邻的“上一篇 / 下一篇”（只包含已发布文章）。
 */
export async function findSeriesNavigation(
  payload: Payload,
  seriesId: number,
  currentPostId: number,
  includePrivate: PrivateScope = false,
) {
  const posts = await findSeriesPosts(payload, seriesId, includePrivate)
  const index = posts.findIndex((item) => item.id === currentPostId)

  if (index === -1) {
    return null
  }

  const prev = index > 0 ? { title: posts[index - 1].title, slug: posts[index - 1].slug } : null
  const next =
    index < posts.length - 1 ? { title: posts[index + 1].title, slug: posts[index + 1].slug } : null

  return {
    total: posts.length,
    position: index + 1,
    prev,
    next,
  }
}

/**
 * 统计每个系列分别有多少篇已发布文章（用于系列目录页展示篇数）。
 */
export async function findSeriesArticleCounts(
  payload: Payload,
  includePrivate: PrivateScope = false,
): Promise<Map<number, number>> {
  const result = await payload.find({
    collection: 'articles',
    overrideAccess: isPrivateEnabled(includePrivate),
    where: getPublishedWhere(includePrivate),
    depth: 0,
    pagination: false,
    select: {
      series: true,
    },
  })

  const counts = new Map<number, number>()
  for (const doc of result.docs) {
    if (typeof doc.series === 'number') {
      const current = counts.get(doc.series) ?? 0
      counts.set(doc.series, current + 1)
    }
  }

  return counts
}

/**
 * 统计每个分类分别有多少篇已发布文章（用于分类目录页展示篇数）。
 */
export async function findCategoryArticleCounts(
  payload: Payload,
  includePrivate: PrivateScope = false,
): Promise<Map<number, number>> {
  const result = await payload.find({
    collection: 'articles',
    overrideAccess: isPrivateEnabled(includePrivate),
    where: getPublishedWhere(includePrivate),
    depth: 0,
    pagination: false,
    select: {
      category: true,
    },
  })

  const counts = new Map<number, number>()
  for (const doc of result.docs) {
    if (typeof doc.category === 'number') {
      const current = counts.get(doc.category) ?? 0
      counts.set(doc.category, current + 1)
    }
  }

  return counts
}

/**
 * 查询需要展示在顶部导航栏中的已发布独立页面。
 */
export async function findNavPages(payload: Payload) {
  const result = await payload.find({
    collection: 'pages',
    overrideAccess: false,
    where: {
      and: [publishedPage, { showInNav: { equals: true } }],
    },
    depth: 0,
    pagination: false,
    sort: ['navOrder', 'id'],
    select: {
      title: true,
      slug: true,
    },
  })

  return result.docs
}

/**
 * 按网址别名查询单个已发布的独立页面（草稿与回收站不会返回）。
 */
export async function findPublishedPageBySlug(
  payload: Payload,
  slug: string,
  includePrivate: boolean = false,
) {
  const result = await payload.find({
    collection: 'pages',
    overrideAccess: includePrivate,
    where: {
      and: [publishedPage, { slug: { equals: slug } }],
    },
    depth: 2,
    limit: 1,
  })

  return result.docs[0] ?? null
}

/**
 * 在服务端安全获取作者的前台显示昵称（只查 name，绝不读取或暴露邮箱）。
 */
export async function findAuthorDisplayName(payload: Payload, author: unknown): Promise<string> {
  if (author && typeof author === 'object' && 'name' in author) {
    const name = (author as { name?: unknown }).name
    if (typeof name === 'string' && name.trim()) {
      return name.trim()
    }
  }

  const authorId =
    typeof author === 'number'
      ? author
      : author &&
          typeof author === 'object' &&
          'id' in author &&
          typeof (author as { id?: unknown }).id === 'number'
        ? (author as { id: number }).id
        : null

  if (authorId == null) {
    return '匿名'
  }

  try {
    const doc = await payload.findByID({
      collection: 'users',
      id: authorId,
      depth: 0,
      overrideAccess: true,
      select: { name: true },
    })
    return doc?.name?.trim() ? doc.name.trim() : '匿名'
  } catch {
    return '匿名'
  }
}
