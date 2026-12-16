import type { Payload, Where } from 'payload'

export type HeatmapCell = {
  date: string
  count: number
  level: 0 | 1 | 2 | 3 | 4
}

export type ActivityHeatmapData = {
  weeks: HeatmapCell[][]
  totalItems: number
  activeDays: number
  monthLabels: { weekIndex: number; label: string }[]
}

function toShanghaiDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Shanghai',
  }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '01'
  const d = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${y}-${m}-${d}`
}

function getLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count === 1) return 1
  if (count === 2) return 2
  if (count === 3) return 3
  return 4
}

export async function buildActivityHeatmap(
  payload: Payload,
  includePrivate = false,
  weeksCount = 26,
  authorId?: number | string,
): Promise<ActivityHeatmapData> {
  const totalDays = weeksCount * 7
  const now = new Date()
  const todayKey = toShanghaiDateKey(now)
  const todayUtc = new Date(`${todayKey}T00:00:00Z`)

  // Align grid end to Saturday of current week so columns stay neat
  const dayOfWeek = todayUtc.getUTCDay() // 0=Sun..6=Sat
  const endDate = new Date(todayUtc)
  endDate.setUTCDate(endDate.getUTCDate() + (6 - dayOfWeek))
  const startDate = new Date(endDate)
  startDate.setUTCDate(startDate.getUTCDate() - (totalDays - 1))

  const countByDate = new Map<string, number>()

  try {
    const conditions: Where[] = [
      { _status: { equals: 'published' } },
      { deletedAt: { exists: false } },
    ]
    if (!includePrivate) {
      conditions.push({ visibility: { equals: 'public' } })
    }
    if (authorId !== undefined && authorId !== null && authorId !== '') {
      conditions.push({ author: { equals: authorId } })
    }

    const articlesRes = await payload.find({
      collection: 'articles',
      overrideAccess: includePrivate,
      where: { and: conditions },
      depth: 0,
      pagination: false,
      select: {
        publishedAt: true,
        createdAt: true,
      },
    })

    for (const doc of articlesRes.docs) {
      const iso = doc.publishedAt || doc.createdAt
      if (!iso) continue
      const parsed = new Date(iso)
      if (Number.isNaN(parsed.getTime())) continue
      const key = toShanghaiDateKey(parsed)
      countByDate.set(key, (countByDate.get(key) ?? 0) + 1)
    }
  } catch {
    // Graceful empty heatmap on query failure
  }

  const weeks: HeatmapCell[][] = []
  const monthLabels: { weekIndex: number; label: string }[] = []
  let lastMonth = -1
  let totalItems = 0
  let activeDays = 0

  for (let w = 0; w < weeksCount; w += 1) {
    const weekCells: HeatmapCell[] = []
    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(startDate)
      cellDate.setUTCDate(startDate.getUTCDate() + w * 7 + d)
      const key = cellDate.toISOString().slice(0, 10)
      const isFuture = key > todayKey
      const count = isFuture ? 0 : (countByDate.get(key) ?? 0)
      if (count > 0) {
        totalItems += count
        activeDays += 1
      }
      if (d === 0) {
        const monthNum = cellDate.getUTCMonth() + 1
        if (monthNum !== lastMonth) {
          monthLabels.push({ weekIndex: w, label: `${monthNum}月` })
          lastMonth = monthNum
        }
      }
      weekCells.push({
        date: key,
        count,
        level: getLevel(count),
      })
    }
    weeks.push(weekCells)
  }

  return {
    weeks,
    totalItems,
    activeDays,
    monthLabels,
  }
}
