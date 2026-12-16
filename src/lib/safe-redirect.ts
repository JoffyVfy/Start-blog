/**
 * 校验站内跳转路径，拦掉外部域名（如 https://...、//evil.com）和反斜杠/控制字符绕过，
 * 只允许干净的站内相对路径，防止开放重定向漏洞。
 */
export function getSafeInternalRedirect(candidate: unknown): string {
  if (typeof candidate !== 'string') {
    return ''
  }

  const trimmed = candidate.trim()
  if (!trimmed.startsWith('/')) {
    return ''
  }

  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i)
    if (code <= 31 || code === 127) {
      return ''
    }
  }

  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /^\/%(?:25)*(?:09|0a|0d|2f|5c)/i.test(trimmed) ||
    trimmed.toLowerCase().startsWith('/javascript:') ||
    trimmed.toLowerCase().startsWith('/http')
  ) {
    return ''
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') {
      return ''
    }
  } catch {
    return ''
  }

  if (trimmed.startsWith('/login') || trimmed.startsWith('/admin/login')) {
    return ''
  }

  return trimmed
}
