import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64

/**
 * 使用 scrypt + 随机盐生成密码摘要（存储格式：salt:hash）。
 * 与 Payload 用户密码完全隔离，避免任何形式的密码复用。
 */
export function hashArticlePassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, KEY_LENGTH).toString('hex')
  return `${salt}:${derived}`
}

/**
 * 校验密码是否与已保存的摘要匹配（使用恒定时间比较，避免时序侧信道）。
 */
export function verifyArticlePassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) {
    return false
  }

  const [salt, hash] = stored.split(':')
  if (!salt || !hash) {
    return false
  }

  try {
    const derived = scryptSync(password, salt, KEY_LENGTH)
    const expected = Buffer.from(hash, 'hex')
    if (derived.length !== expected.length) {
      return false
    }
    return timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}
