'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'

import { PasswordField } from '@/components/PasswordField'
import { loginAction } from './actions'
import './login.css'

const LAST_LOGIN_USER_KEY = 'qidian-last-login-user'

export function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, {})
  const [shakeKey, setShakeKey] = useState(0)
  const [username, setUsername] = useState('')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_LOGIN_USER_KEY)
      if (saved) setUsername(saved)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    if (state.error) {
      setShakeKey((k) => k + 1)
    }
  }, [state.error])

  const registerHref = redirectTo
    ? `/register?redirect=${encodeURIComponent(redirectTo)}`
    : '/register'

  return (
    <main className="auth-shell" data-hide-chrome="true">
      <header className="auth-nav">
        <div className="auth-nav-inner">
          <Link href="/" className="auth-nav-back">
            <span aria-hidden="true">←</span>
            <span>返回首页</span>
          </Link>
          <Link href="/welcome" className="auth-nav-link">
            欢迎页
          </Link>
        </div>
      </header>

      <div className="auth-stage">
        <section
          key={shakeKey > 0 ? `shake-${shakeKey}` : 'idle'}
          className={`auth-panel${shakeKey > 0 ? ' is-shaking' : ''}`}
          aria-labelledby="login-heading"
        >
          <div className="auth-header">
            <span className="auth-brand-mark" aria-hidden="true">
              起
            </span>
            <h1 id="login-heading" className="auth-title">
              登录
            </h1>
            <p className="auth-sub">登录你的账号，回到博客继续浏览与创作。</p>
          </div>

          {state.error && (
            <p className="auth-error" role="alert">
              {state.error}
            </p>
          )}

          <form
            action={formAction}
            method="post"
            autoComplete="on"
            className="auth-form"
            onSubmit={() => {
              try {
                if (username.trim()) {
                  window.localStorage.setItem(LAST_LOGIN_USER_KEY, username.trim())
                }
              } catch {
                // ignore
              }
            }}
          >
            {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
            <label className="auth-field" htmlFor="login-username">
              <span className="auth-label">邮箱或昵称</span>
              <input
                id="login-username"
                name="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="输入邮箱或显示昵称"
              />
            </label>
            <label className="auth-field" htmlFor="login-password">
              <span className="auth-label">密码</span>
              <PasswordField
                id="login-password"
                name="password"
                autoComplete="current-password"
                placeholder="输入登录密码"
              />
            </label>
            <button type="submit" className="auth-submit" disabled={isPending}>
              {isPending ? '登录中…' : '继续登录'}
            </button>
          </form>

          <footer className="auth-footer">
            <span>还没有账号？</span>
            <Link href={registerHref} className="auth-link">
              立即注册
            </Link>
            <span className="auth-dot" aria-hidden="true">
              ·
            </span>
            <Link href="/" className="auth-link-muted">
              游客访问
            </Link>
          </footer>
        </section>
      </div>
    </main>
  )
}
