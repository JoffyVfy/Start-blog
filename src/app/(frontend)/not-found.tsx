import Link from 'next/link'

import './not-found.css'

export default function NotFound() {
  return (
    <main className="content-shell not-found">
      <p className="geek-kicker" aria-hidden="true">
        &gt;_ NOT FOUND
      </p>
      <h1>404 · 页面不存在</h1>
      <p>没有找到这篇内容，它可能还没发布，或已被移除。</p>
      <Link href="/" className="geek-button geek-button-primary">
        去首页看看 <span aria-hidden="true">→</span>
      </Link>
    </main>
  )
}
