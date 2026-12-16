'use client'

import { type ReactNode, useState } from 'react'

type CollapsibleCardProps = {
  title: string
  headingId: string
  badgeText?: string | null
  badgeHighlight?: boolean
  headerExtra?: ReactNode
  defaultOpen: boolean
  children: ReactNode
}

export function CollapsibleCard({
  title,
  headingId,
  badgeText,
  badgeHighlight = false,
  headerExtra,
  defaultOpen,
  children,
}: CollapsibleCardProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section
      className={open ? 'account-panel is-open' : 'account-panel is-collapsed'}
      aria-labelledby={headingId}
    >
      <div className="account-panel-head">
        <div className="account-panel-title-group">
          <h3 id={headingId} className="account-panel-title">
            <span>{title}</span>
            {badgeText && (
              <span
                className={
                  badgeHighlight ? 'account-count-pill is-highlight' : 'account-count-pill'
                }
              >
                {badgeText}
              </span>
            )}
          </h3>
        </div>

        <div className="account-panel-ops">
          {open && headerExtra}
          <button
            type="button"
            className="account-collapse-btn"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          >
            {open ? '收起' : '展开'}
            <span className="account-collapse-chevron" aria-hidden="true">
              {open ? '▴' : '▾'}
            </span>
          </button>
        </div>
      </div>

      {open && <div className="account-panel-body">{children}</div>}
    </section>
  )
}
