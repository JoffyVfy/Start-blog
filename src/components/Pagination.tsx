'use client'

import Link from 'next/link'
import React from 'react'

type PaginationProps = {
  // 分页链接的基础路径，例如 "/" 或 "/categories/frontend"
  basePath: string
  page: number
  totalPages: number
  onPageChange?: (nextPage: number) => void
}

function pageHref(basePath: string, target: number): string {
  // 第一页保持原本路径，不额外拼接 page=1
  if (target === 1) {
    return basePath
  }

  // 如果基础路径里已经带了 ?（例如 /search?q=xxx），就用 & 连接页码参数
  const separator = basePath.includes('?') ? '&' : '?'
  return `${basePath}${separator}page=${target}`
}

export function Pagination({ basePath, page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) {
    return null
  }

  const hasPrev = page > 1
  const hasNext = page < totalPages

  return (
    <nav className="pager" aria-label="分页导航">
      {hasPrev ? (
        <Link
          className="pager-btn"
          href={pageHref(basePath, page - 1)}
          onClick={
            onPageChange
              ? (e) => {
                  e.preventDefault()
                  onPageChange(page - 1)
                }
              : undefined
          }
        >
          ← 上一页
        </Link>
      ) : (
        <span className="pager-btn pager-off">← 上一页</span>
      )}

      <span className="pager-info">
        第 {page} / {totalPages} 页
      </span>

      {hasNext ? (
        <Link
          className="pager-btn"
          href={pageHref(basePath, page + 1)}
          onClick={
            onPageChange
              ? (e) => {
                  e.preventDefault()
                  onPageChange(page + 1)
                }
              : undefined
          }
        >
          下一页 →
        </Link>
      ) : (
        <span className="pager-btn pager-off">下一页 →</span>
      )}
    </nav>
  )
}
