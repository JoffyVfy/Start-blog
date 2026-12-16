import React from 'react'

function FountainPenMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <path fill="#ffffff" d="M30.6 1.2 L8.5 33 L27.2 33 A4.8 4.8 0 0 1 30.6 28.4 Z" />
      <path fill="#cbd5e1" d="M33.4 1.2 L55.5 33 L36.8 33 A4.8 4.8 0 0 0 33.4 28.4 Z" />
      <path fill="#cbd5e1" d="M8.5 33 L18 54.5 L30.6 54.5 L30.6 37.6 A4.8 4.8 0 0 1 27.2 33 Z" />
      <path fill="#64748b" d="M55.5 33 L46 54.5 L33.4 54.5 L33.4 37.6 A4.8 4.8 0 0 0 36.8 33 Z" />
      <rect fill="#ffffff" x="18" y="58" width="28" height="4.8" rx="2.4" />
    </svg>
  )
}

export function AdminIcon() {
  return (
    <span className="qd-admin-icon" aria-label="起点博客">
      <FountainPenMark size={17} />
    </span>
  )
}

export function AdminLogo() {
  return (
    <div className="qd-admin-logo">
      <span className="qd-admin-logo-mark" aria-hidden="true">
        <FountainPenMark size={20} />
      </span>
      <div className="qd-admin-logo-text">
        <span className="qd-admin-logo-title">起点博客</span>
        <span className="qd-admin-logo-sub">内容创作与站点管理</span>
      </div>
    </div>
  )
}
