/**
 * 判断链接是否安全：
 * - 站内路径：必须以 / 开头，拒绝协议相对路径（//evil.com）和反斜杠绕过
 * - 页内锚点（可选）：以 # 开头且不含空白字符
 * - 外部网址：只接受 http:// 或 https://
 */
export function isSafeHref(value: unknown, allowHash = false): boolean {
  if (typeof value !== 'string') {
    return false
  }
  const text = value.trim()
  if (!text) {
    return false
  }

  if (allowHash && text.startsWith('#')) {
    return text.length > 1 && !/\s/.test(text)
  }

  if (text.startsWith('/')) {
    return !text.startsWith('//') && !text.includes('\\')
  }

  try {
    const parsed = new URL(text)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function isExternalHttpHref(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false
  }
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * 本地互动页路径白名单校验：只允许站内 /demos/ 下的静态页面，
 * 防止填写任意外链或上级目录穿越。
 */
export function isSafeDemoPath(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false
  }
  const text = value.trim()
  if (!text.startsWith('/demos/')) {
    return false
  }
  if (text.includes('..') || text.includes('\\') || text.startsWith('//') || /\s/.test(text)) {
    return false
  }
  return /^\/demos\/[a-zA-Z0-9/_-]+(?:\.html)?(?:[?#][^\s]*)?$/.test(text)
}
