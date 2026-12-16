import { cookies as getCookies, headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { getPayload } from 'payload'

import { isStaffUser } from '@/access/roles'
import { NavNotificationBell } from '@/components/NavNotificationBell'
import { NavSettingsGear } from '@/components/NavSettingsGear'
import { findNavPages } from '@/lib/blog-posts'
import { findRecentNotifications } from '@/lib/comments'
import { getMenu } from '@/lib/menus'
import { getSiteSettings } from '@/lib/site-settings'
import {
  getThemeSettings,
  isSidebarTheme,
  resolveThemeWithOverride,
  THEME_COOKIE_NAME,
} from '@/lib/theme-settings'
import config from '@/payload.config'

const baseItems = [
  { href: '/', label: '首页' },
  { href: '/tasks', label: '便签' },
  { href: '/ai', label: 'AI 助手' },
  { href: '/categories', label: '分类' },
  { href: '/series', label: '连载' },
  { href: '/tags', label: '标签' },
  { href: '/archive', label: '归档' },
  { href: '/search', label: '搜索' },
] as const

function formatSidebarDate(): string {
  const now = new Date()
  const monthDay = new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(now)
  const weekday = new Intl.DateTimeFormat('zh-CN', {
    weekday: 'long',
    timeZone: 'Asia/Shanghai',
  }).format(now)
  return `${monthDay} · ${weekday}`
}

export async function BlogNav({ current }: { current?: string }) {
  const payload = await getPayload({ config })
  const [requestHeaders, cookieStore] = await Promise.all([getHeaders(), getCookies()])
  const [navPages, { user }, site, headerMenu, baseTheme] = await Promise.all([
    findNavPages(payload),
    payload.auth({ headers: requestHeaders }),
    getSiteSettings(payload),
    getMenu(payload, 'header'),
    getThemeSettings(payload),
  ])

  const effectiveTheme = resolveThemeWithOverride(
    baseTheme,
    cookieStore.get(THEME_COOKIE_NAME)?.value,
  )
  const sidebarMode = isSidebarTheme(effectiveTheme.activeTheme)
  const siteMarkChar = Array.from(site.siteName.trim())[0]?.toUpperCase() || 'B'

  const visibleBaseItems = sidebarMode
    ? baseItems.filter((item) => item.href === '/' || item.href === '/tasks' || item.href === '/ai')
    : baseItems

  const items: { href: string; label: string; newTab?: boolean }[] = [...visibleBaseItems]
  if (isStaffUser(user)) {
    items.splice(1, 0, { href: '/write', label: '写作' })
  }
  for (const page of navPages) {
    items.push({
      href: `/pages/${encodeURIComponent(page.slug)}`,
      label: page.title,
    })
  }
  for (const item of headerMenu.items) {
    items.push({ href: item.href, label: item.label, newTab: item.newTab })
  }

  const displayName = user?.name?.trim() ? user.name.trim() : '已登录'
  const avatarChar = Array.from(displayName)[0]?.toUpperCase() || 'U'
  const recentNotifs = user
    ? await findRecentNotifications(payload, user.id, 10)
    : { unreadCount: 0, items: [] }

  const mobileDockItems: {
    href: string
    label: string
    icon: 'home' | 'write' | 'tasks' | 'ai' | 'user'
  }[] = [
    { href: '/', label: '首页', icon: 'home' },
    ...(isStaffUser(user) ? [{ href: '/write', label: '写作', icon: 'write' as const }] : []),
    { href: '/tasks', label: '便签', icon: 'tasks' },
    { href: '/ai', label: 'AI', icon: 'ai' },
    { href: user ? '/account' : '/login', label: user ? '我的' : '登录', icon: 'user' },
  ]

  return (
    <>
      <header className={`site-bar${sidebarMode ? ' site-bar--sidebar' : ''}`}>
      <div className="site-bar-top">
        <Link href="/" className="site-brand">
          <span className="site-mark" aria-hidden="true">
            {sidebarMode ? (
              <svg
                className="brand-nib-svg"
                width="22"
                height="22"
                viewBox="0 0 64 64"
                fill="none"
                aria-hidden="true"
              >
                <path className="brand-nib-tl" d="M30.6 1.2 L8.5 33 L27.2 33 A4.8 4.8 0 0 1 30.6 28.4 Z" />
                <path className="brand-nib-tr" d="M33.4 1.2 L55.5 33 L36.8 33 A4.8 4.8 0 0 0 33.4 28.4 Z" />
                <path className="brand-nib-bl" d="M8.5 33 L18 54.5 L30.6 54.5 L30.6 37.6 A4.8 4.8 0 0 1 27.2 33 Z" />
                <path className="brand-nib-br" d="M55.5 33 L46 54.5 L33.4 54.5 L33.4 37.6 A4.8 4.8 0 0 0 36.8 33 Z" />
                <rect className="brand-nib-bar" x="18" y="58" width="28" height="4.8" rx="2.4" />
              </svg>
            ) : (
              '>_'
            )}
          </span>
          <span className="site-brand-meta">
            <span className="site-brand-name">{site.siteName}</span>
            {sidebarMode && <span className="site-brand-date">{formatSidebarDate()}</span>}
          </span>
        </Link>
        {sidebarMode && (
          <div className="sidebar-status-pill" aria-label="站点状态">
            <span className="sidebar-status-dot" aria-hidden="true" />
            <span>在线 · 博客更新中</span>
          </div>
        )}
      </div>

      <nav className="site-nav" aria-label="站点导航">
        {items.map(({ href, label, newTab }, index) =>
          newTab ? (
            <a
              key={`${index}-${href}`}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {label}
            </a>
          ) : (
            <Link
              key={`${index}-${href}`}
              href={href}
              aria-current={href === current ? 'page' : undefined}
            >
              {label}
            </Link>
          ),
        )}
      </nav>

      <div className="site-user">
        {user ? (
          <Link
            href="/account"
            className="nav-user nav-user-link"
            aria-current={current === '/account' ? 'page' : undefined}
            title="个人控制面板"
          >
            <span className="nav-avatar" aria-hidden="true">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt={displayName} className="nav-avatar-img" />
              ) : (
                avatarChar
              )}
            </span>
            <span className="nav-user-name">{displayName}</span>
          </Link>
        ) : (
          <Link href="/login" className="nav-login">
            登录
          </Link>
        )}

        <div className="site-user-icons">
          {user && (
            <NavNotificationBell
              unreadCount={recentNotifs.unreadCount}
              notifications={recentNotifs.items}
              sidebarMode={sidebarMode}
            />
          )}

          <NavSettingsGear />
        </div>
      </div>
      </header>

      <nav className="mobile-bottom-dock" aria-label="移动端底部导航">
        {mobileDockItems.map((item) => {
          const active = current === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`mobile-dock-item${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className="mobile-dock-icon" aria-hidden="true">
                {item.icon === 'home' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 10.5L12 3l9 7.5" />
                    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                  </svg>
                )}
                {item.icon === 'write' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                )}
                {item.icon === 'tasks' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" />
                    <path d="M15 3v6h6" />
                    <path d="M8 13h8" />
                    <path d="M8 17h5" />
                  </svg>
                )}
                {item.icon === 'ai' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
                    <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
                  </svg>
                )}
                {item.icon === 'user' && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20a8 8 0 0 1 16 0" />
                  </svg>
                )}
              </span>
              <span className="mobile-dock-label">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
