import Link from 'next/link'

import type { MenuView } from '@/lib/menus'
import type { SiteSettingsView } from '@/lib/site-settings'
import './SiteFooter.css'

export function SiteFooter({
  site,
  footerMenu,
}: {
  site: SiteSettingsView
  footerMenu: MenuView
}) {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <span className="site-mark" aria-hidden="true">
            <svg
              className="footer-brand-svg"
              width="22"
              height="22"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
            >
              <path
                className="footer-brand-top"
                d="M41.5 2 L24 2 A18 18 0 0 0 24 38 L25.7 38 L33.7 26 L24 26 A6 6 0 0 1 24 14 L37 14 Z"
              />
              <path
                className="footer-brand-bot"
                d="M38.3 26 L40 26 A18 18 0 0 1 40 62 L7 62 L11.5 50 L40 50 A6 6 0 0 0 40 38 L30.3 38 Z"
              />
              <path
                className="footer-brand-star"
                d="M51.5 1.5 C52.9 7.8 55.2 10.1 61.5 11.5 C55.2 12.9 52.9 15.2 51.5 21.5 C50.1 15.2 47.8 12.9 41.5 11.5 C47.8 10.1 50.1 7.8 51.5 1.5 Z"
              />
            </svg>
          </span>
          <div>
            <strong>{site.siteName}</strong>
            {site.siteTagline && <p className="site-footer-tagline">{site.siteTagline}</p>}
          </div>
        </div>

        <div className="site-footer-right">
          <nav className="site-footer-nav" aria-label="页脚导航">
            {(() => {
              const filtered = footerMenu.items
                .filter((item) => item.href !== '/rss.xml')
                .map((item) =>
                  item.label.includes('关于') ? { ...item, href: '/about' } : item,
                )
              const hasAbout = filtered.some((item) => item.href === '/about')
              const navItems = hasAbout
                ? filtered
                : [...filtered, { id: 'about-link', label: '关于本站', href: '/about', newTab: false }]
              return navItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="site-footer-link"
                  {...(item.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {item.label}
                </Link>
              ))
            })()}
          </nav>

          <div className="site-footer-socials" aria-label="社交与订阅">
            {site.githubUrl && (
              <a
                href={site.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="site-social-icon"
                aria-label="GitHub"
                title="GitHub"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
              </a>
            )}
            {site.xUrl && (
              <a
                href={site.xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="site-social-icon"
                aria-label="X (Twitter)"
                title="X (Twitter)"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            )}
            <a
              href="/rss.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="site-social-icon site-social-icon--rss"
              aria-label="RSS 订阅"
              title="RSS 订阅"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 11a9 9 0 0 1 9 9" />
                <path d="M4 4a16 16 0 0 1 16 16" />
                <circle cx="5" cy="19" r="1.2" fill="currentColor" />
              </svg>
            </a>
          </div>
        </div>
      </div>

      <div className="site-footer-bottom">
        <span>
          © {year} {process.env.NEXT_PUBLIC_SITE_DOMAIN || site.footerText}
        </span>
        {(process.env.NEXT_PUBLIC_ICP_BEIAN || process.env.NEXT_PUBLIC_POLICE_BEIAN) ? (
          <div className="site-footer-beian">
            {process.env.NEXT_PUBLIC_ICP_BEIAN && (
              <a
                href="https://beian.miit.gov.cn/"
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-beian-link"
              >
                {process.env.NEXT_PUBLIC_ICP_BEIAN}
              </a>
            )}
            {process.env.NEXT_PUBLIC_POLICE_BEIAN && (
              <a
                href={`https://beian.mps.gov.cn/#/query/webSearch?code=${encodeURIComponent(
                  process.env.NEXT_PUBLIC_POLICE_CODE || '',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-beian-link site-footer-police"
              >
                <span>{process.env.NEXT_PUBLIC_POLICE_BEIAN}</span>
              </a>
            )}
          </div>
        ) : (
          site.footerNote && <span className="site-footer-note">{site.footerNote}</span>
        )}
      </div>
    </footer>
  )
}
