import Link from 'next/link'
import React from 'react'

export function AdminHomeLink() {
  return (
    <Link href="/" className="qd-admin-home-pill">
      <span aria-hidden="true">←</span>
      <span>返回前台</span>
    </Link>
  )
}
