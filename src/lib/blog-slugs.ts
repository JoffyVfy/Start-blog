export function decodeBlogSlug(segment: string): string {//把编码还原回中文
  // The installed Next.js version exposes URL-encoded dynamic segments to server pages.
  try {
    return decodeURIComponent(segment)//解码
  } catch {
    return segment//解码失败返回原值
  }
}
