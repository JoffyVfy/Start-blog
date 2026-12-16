'use client'

import { useEffect } from 'react'

/**
 * 保留初始双 media <link> 不动（兼容 Edge 独立边框主题）；
 * 仅当浏览器真正触发 prefers-color-scheme 变化事件时，立即同步更新 <link rel="icon">。
 */
export function FaviconThemeSync() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')

    const onChange = (e: MediaQueryListEvent) => {
      const targetHref = e.matches ? '/favicon-dark.svg' : '/favicon-light.svg'
      const links = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')
      links.forEach((link) => {
        link.removeAttribute('media')
        link.setAttribute('href', targetHref)
      })
    }

    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return null
}
