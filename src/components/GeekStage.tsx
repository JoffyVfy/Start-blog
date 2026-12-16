import type { ReactNode } from 'react'

import './GeekStage.css'

export function GeekStage({
  children,
  singleColumn = false,
}: {
  children: ReactNode
  singleColumn?: boolean
}) {
  return (
    <div className="geek-stage">
      <div className="geek-stage-grid" aria-hidden="true" />
      <div className="geek-stage-sweep" aria-hidden="true" />
      <div
        className={singleColumn ? 'geek-stage-inner geek-stage-inner-single' : 'geek-stage-inner'}
      >
        {children}
      </div>
      <label className="geek-motion-control">
        <input type="checkbox" />
        暂停动效
      </label>
    </div>
  )
}

export function TerminalPanel({
  children,
  title,
  decorative = true,
}: {
  children: ReactNode
  title: string
  decorative?: boolean
}) {
  return (
    <div className="geek-terminal" aria-hidden={decorative || undefined}>
      <div className="geek-terminal-bar" aria-hidden={!decorative || undefined}>
        <span className="geek-terminal-lights">
          <i />
          <i />
          <i />
        </span>
        {title}
      </div>
      <div className="geek-terminal-body">{children}</div>
    </div>
  )
}
