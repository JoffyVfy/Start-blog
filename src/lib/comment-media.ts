export const COMMENT_IMAGE_MAX_BYTES = 2 * 1024 * 1024 // 2 MB

export type DetectedCommentImage = {
  mimetype: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  ext: 'png' | 'jpg' | 'gif' | 'webp'
}

/**
 * 通过文件真实魔数识别图片类型，不轻信客户端扩展名或 Content-Type。
 */
export function detectSafeCommentImage(buffer: Buffer): DetectedCommentImage | null {
  if (buffer.length < 12) {
    return null
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimetype: 'image/png', ext: 'png' }
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimetype: 'image/jpeg', ext: 'jpg' }
  }

  // GIF87a / GIF89a
  const gifHeader = buffer.subarray(0, 6).toString('ascii')
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { mimetype: 'image/gif', ext: 'gif' }
  }

  // WEBP: RIFF....WEBP
  const riff = buffer.subarray(0, 4).toString('ascii')
  const webp = buffer.subarray(8, 12).toString('ascii')
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { mimetype: 'image/webp', ext: 'webp' }
  }

  return null
}

export function buildSafeCommentImageName(ext: DetectedCommentImage['ext']): string {
  const random = Math.random().toString(36).slice(2, 8)
  return `comment-${Date.now()}-${random}.${ext}`
}
