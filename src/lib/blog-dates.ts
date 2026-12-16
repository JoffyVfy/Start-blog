const blogDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})//记录时间

const blogDateTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatBlogDate(value: string): string {
  const parts = blogDate.formatToParts(new Date(value))
  const part = (type: 'year' | 'month' | 'day') => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`//"2026-10-23"
}

export function formatBlogDateTime(value: string): string {
  const parts = blogDateTime.formatToParts(new Date(value))
  const part = (type: 'year' | 'month' | 'day' | 'hour' | 'minute') =>
    parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`
}
