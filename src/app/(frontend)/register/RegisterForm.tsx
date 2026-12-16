'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'

import { PasswordField } from '@/components/PasswordField'
import { registerAction } from './actions'
import '../login/login.css'

function evaluatePasswordStrength(pwd: string): { level: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pwd) return { level: 0, label: '' }
  let score = 0
  if (pwd.length >= 6) score += 1
  if (pwd.length >= 10) score += 1
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1
  if (/\d/.test(pwd)) score += 1
  if (/[^a-zA-Z0-9]/.test(pwd)) score += 1
  if (pwd.length < 6) return { level: 1, label: '较弱（至少 6 位）' }
  if (score <= 2) return { level: 2, label: '一般' }
  if (score === 3) return { level: 3, label: '良好' }
  return { level: 4, label: '强' }
}

export function RegisterForm({ redirectTo }: { redirectTo?: string }) {
  const [state, formAction, isPending] = useActionState(registerAction, {})
  const [passwordVal, setPasswordVal] = useState('')
  const [shakeKey, setShakeKey] = useState(0)

  useEffect(() => {
    if (state.error) {
      setShakeKey((k) => k + 1)
    }
  }, [state.error])

  const strength = evaluatePasswordStrength(passwordVal)
  const loginHref = redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login'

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
          aria-labelledby="register-heading"
        >
          <div className="auth-header">
            <span className="auth-brand-mark" aria-hidden="true">
              起
            </span>
            <h1 id="register-heading" className="auth-title">
              创建账号
            </h1>
            <p className="auth-sub">注册后可使用昵称参与互动；邮箱仅用于登录，不会公开。</p>
          </div>

          {state.error && (
            <p className="auth-error" role="alert">
              {state.error}
            </p>
          )}

          <form action={formAction} className="auth-form">
            {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
            <label className="auth-field">
              <span className="auth-label">显示昵称</span>
              <input
                name="name"
                type="text"
                maxLength={40}
                required
                autoComplete="nickname"
                placeholder="前台展示用的称呼"
              />
            </label>
            <label className="auth-field">
              <span className="auth-label">邮箱</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
              />
            </label>
            <label className="auth-field">
              <span className="auth-label">密码</span>
              <PasswordField
                name="password"
                minLength={6}
                autoComplete="new-password"
                placeholder="至少 6 位字符"
                onValueChange={setPasswordVal}
              />
              {strength.level > 0 && (
                <div className={`pwd-strength level-${strength.level}`} aria-live="polite">
                  <div className="pwd-strength-bars" aria-hidden="true">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={step <= strength.level ? 'is-filled' : ''}
                      />
                    ))}
                  </div>
                  <span className="pwd-strength-label">{strength.label}</span>
                </div>
              )}
            </label>
            <label className="auth-field">
              <span className="auth-label">确认密码</span>
              <PasswordField
                name="confirmPassword"
                minLength={6}
                autoComplete="new-password"
                placeholder="再次输入密码"
              />
            </label>
            <button type="submit" className="auth-submit" disabled={isPending}>
              {isPending ? '注册中…' : '注册并登录'}
            </button>
          </form>

          <footer className="auth-footer">
            <span>已有账号？</span>
            <Link href={loginHref} className="auth-link">
              立即登录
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
