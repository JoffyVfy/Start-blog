'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import type { MenuView } from '@/lib/menus'
import type { SiteSettingsView } from '@/lib/site-settings'
import { SiteFooter } from './SiteFooter'

/**
 * 页脚外壳：独立页面勾选「隐藏全站页眉与页脚」时，
 * 通过页面上标记的 data-hide-chrome 属性自动隐藏页脚。
 */
export function SiteFooterShell({
  site,
  footerMenu,
}: {
  site: SiteSettingsView
  footerMenu: MenuView
}) {
  const pathname = usePathname()
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const check = () => {
      setHidden(Boolean(document.querySelector('main[data-hide-chrome], main[data-hide-footer]')))
    }

    check()

    const observer = new MutationObserver(check)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [pathname])

  if (hidden) {
    return null
  }

  return <SiteFooter site={site} footerMenu={footerMenu} />
}
