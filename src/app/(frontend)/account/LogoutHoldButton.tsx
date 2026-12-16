'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { logoutAction } from '@/app/(frontend)/login/actions'

const HOLD_MS = 620

export function LogoutHoldButton() {
  const [holding, setHolding] = useState(false)
  const [pending, startTransition] = useTransition()
  const timerRef = useRef<number | null>(null)

  const cancelHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setHolding(false)
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const startHold = () => {
    if (pending) return
    setHolding(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setHolding(false)
      startTransition(async () => {
        await logoutAction()
      })
    }, HOLD_MS)
  }

  return (
    <button
      type="button"
      className={`account-pill-btn account-pill-btn--danger logout-hold-btn${holding ? ' is-holding' : ''}`}
      disabled={pending}
      title="长按 0.6 秒确认退出登录"
      aria-label="长按确认退出登录"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault()
          startHold()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cancelHold()
        }
      }}
    >
      <span className="logout-hold-fill" aria-hidden="true" />
      <span className="logout-hold-label">{pending ? '退出中…' : '长按退出'}</span>
    </button>
  )
}
