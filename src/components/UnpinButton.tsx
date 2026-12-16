'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { unpinArticleAction } from '@/app/(frontend)/pin-actions'

export function UnpinButton({ articleId }: { articleId: number | string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleClick = () => {
    if (isPending) return
    startTransition(async () => {
      const res = await unpinArticleAction(articleId)
      if (res.ok) {
        router.refresh()
      }
    })
  }

  return (
    <button
      type="button"
      className="minimal-unpin-btn"
      disabled={isPending}
      onClick={handleClick}
      title="取消首页置顶"
    >
      {isPending ? '取消中…' : '取消置顶'}
    </button>
  )
}
