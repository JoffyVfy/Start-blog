import Link from 'next/link'
import { getPayload } from 'payload'

import { getSiteSettings } from '@/lib/site-settings'
import config from '@/payload.config'
import './welcome.css'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '欢迎',
}

export default async function WelcomePage() {
  const payload = await getPayload({ config })
  const site = await getSiteSettings(payload)
  const brandChar = site.siteName.trim().charAt(0) || '起'

  return (
    <main className="welcome-shell" data-hide-chrome="true">
      <header className="welcome-nav">
        <div className="welcome-nav-inner">
          <Link href="/" className="welcome-brand">
            <span className="welcome-brand-mark" aria-hidden="true">
              {brandChar}
            </span>
            <span className="welcome-brand-name">{site.siteName}</span>
          </Link>

          <nav className="welcome-nav-actions" aria-label="快捷入口">
            <Link href="/settings" className="welcome-nav-link">
              外观设置
            </Link>
            <Link href="/login" className="welcome-nav-pill">
              登录
            </Link>
          </nav>
        </div>
      </header>

      <div className="welcome-container">
        <section className="welcome-hero" aria-labelledby="welcome-heading">
          <div className="welcome-live-pill">
            <span className="welcome-live-dot" aria-hidden="true" />
            <span>在线 · 持续更新中</span>
          </div>

          <h1 id="welcome-heading" className="welcome-title">
            {site.siteTagline || '写代码，也写字。'}
          </h1>

          <p className="welcome-lede">
            技术笔记、阅读片段，以及一些还在调试中的想法。阅读已发布文章无需注册。
          </p>

          <div className="welcome-cta-row">
            <Link href="/" className="welcome-btn welcome-btn--primary">
              <span>进入博客</span>
              <span className="welcome-btn-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            <Link href="/login" className="welcome-btn welcome-btn--secondary">
              <span>登录账号</span>
            </Link>
          </div>
        </section>

        <section className="welcome-directory" aria-label="快速导航">
          <p className="welcome-section-label">开始探索</p>
          <div className="welcome-panel">
            <Link href="/" className="welcome-panel-row">
              <div className="welcome-row-copy">
                <span className="welcome-row-title">文章时间线</span>
                <span className="welcome-row-desc">浏览全部已发布的笔记、随笔与专题归档</span>
              </div>
              <span className="welcome-row-chevron" aria-hidden="true">
                →
              </span>
            </Link>

            <Link href="/settings" className="welcome-panel-row">
              <div className="welcome-row-copy">
                <span className="welcome-row-title">外观与主题</span>
                <span className="welcome-row-desc">切换纯白、暖色或极客终端风格，以及液态玻璃效果</span>
              </div>
              <span className="welcome-row-chevron" aria-hidden="true">
                →
              </span>
            </Link>

            <Link href="/login" className="welcome-panel-row">
              <div className="welcome-row-copy">
                <span className="welcome-row-title">账号登录</span>
                <span className="welcome-row-desc">管理员与作者进入写作后台，读者登录后参与互动</span>
              </div>
              <span className="welcome-row-chevron" aria-hidden="true">
                →
              </span>
            </Link>
          </div>
        </section>

        <footer className="welcome-footer">
          <span>{site.footerText || `${site.siteName} · 个人写作空间`}</span>
        </footer>
      </div>
    </main>
  )
}
