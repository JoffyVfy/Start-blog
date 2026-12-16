import type { ReactNode } from 'react'

import './CollectionHeader.css'

export function CollectionHeader({
  label,
  title,
  description,
  children,
}: {
  label: string
  title: string
  description?: string | null
  children?: ReactNode
}) {
  return (
    <header className="collection-header">
      <p className="geek-kicker" aria-hidden="true">
        {label}
      </p>
      <h1>{title}</h1>
      {description && <p className="collection-description">{description}</p>}
      {children && <div className="collection-meta">{children}</div>}
    </header>
  )
}
