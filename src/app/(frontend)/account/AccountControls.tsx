'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState, useTransition } from 'react'

import { PasswordField } from '@/components/PasswordField'
import {
  type ActionFeedback,
  changePasswordAction,
  changePrivatePasswordAction,
  disablePrivateModeAction,
  enablePrivateModeAction,
  enablePrivateModeNoPasswordAction,
  toggleOpenNewUserAccessAction,
  updateProfileAction,
} from './actions'

type ModalKind = 'name' | 'password' | 'private' | 'private-password' | null

type Props = {
  initialName: string
  privateUnlocked: boolean
  hasPrivatePassword: boolean
  openNewUserAccess: boolean
  isSuperAdmin: boolean
}

export function AccountControls({
  initialName,
  privateUnlocked,
  hasPrivatePassword,
  openNewUserAccess,
  isSuperAdmin,
}: Props) {
  const router = useRouter()
  const [openModal, setOpenModal] = useState<ModalKind>(null)
  const [nameInput, setNameInput] = useState(initialName)
  const [closingPending, startDisableTransition] = useTransition()
  const [accessPending, startAccessTransition] = useTransition()
  const [openAccess, setOpenAccess] = useState(openNewUserAccess)

  useEffect(() => {
    setOpenAccess(openNewUserAccess)
  }, [openNewUserAccess])

  const [nameState, nameFormAction, isNamePending] = useActionState<ActionFeedback, FormData>(
    async (prev, formData) => {
      const res = await updateProfileAction(prev, formData)
      if (res.success) {
        router.refresh()
        setTimeout(() => setOpenModal(null), 650)
      }
      return res
    },
    {},
  )

  const [pwdState, pwdFormAction, isPwdPending] = useActionState<ActionFeedback, FormData>(
    async (prev, formData) => {
      const res = await changePasswordAction(prev, formData)
      if (res.success) {
        setTimeout(() => setOpenModal(null), 750)
      }
      return res
    },
    {},
  )

  const [privateState, privateFormAction, isPrivatePending] = useActionState<
    ActionFeedback,
    FormData
  >(async (prev, formData) => {
    const res = await enablePrivateModeAction(prev, formData)
    if (res.success) {
      router.refresh()
      setTimeout(() => setOpenModal(null), 550)
    }
    return res
  }, {})

  const [privatePwdState, privatePwdFormAction, isPrivatePwdPending] = useActionState<
    ActionFeedback,
    FormData
  >(async (prev, formData) => {
    const res = await changePrivatePasswordAction(prev, formData)
    if (res.success) {
      router.refresh()
      setTimeout(() => setOpenModal(null), 750)
    }
    return res
  }, {})

  useEffect(() => {
    if (!openModal) {
      return
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenModal(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openModal])

  const handleTogglePrivate = () => {
    if (privateUnlocked) {
      startDisableTransition(async () => {
        await disablePrivateModeAction()
        router.refresh()
      })
    } else if (!hasPrivatePassword) {
      startDisableTransition(async () => {
        await enablePrivateModeNoPasswordAction()
        router.refresh()
      })
    } else {
      setOpenModal('private')
    }
  }

  return (
    <>
      <div className="account-controls-bar">
        <button
          type="button"
          className="account-control-btn"
          onClick={() => setOpenModal('password')}
        >
          修改密码
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={privateUnlocked}
          className={privateUnlocked ? 'account-private-switch is-on' : 'account-private-switch'}
          disabled={closingPending}
          onClick={handleTogglePrivate}
          title={
            privateUnlocked
              ? '点击关闭私密文章'
              : hasPrivatePassword
                ? '点击输入密码开启私密文章'
                : '点击直接开启私密文章（未设密码）'
          }
        >
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
          <span className="switch-label">
            私密文章
            <em className="switch-state">{privateUnlocked ? '已开启' : '未开启'}</em>
          </span>
        </button>

        <button
          type="button"
          className="account-control-btn"
          onClick={() => setOpenModal('private-password')}
        >
          {hasPrivatePassword ? '修改私密密码' : '设置私密密码'}
        </button>

        {privateUnlocked && (
          <Link href="/?visibility=private" className="account-mini-link">
            查看私密文章 ↗
          </Link>
        )}

        {isSuperAdmin && (
          <button
            type="button"
            role="switch"
            aria-checked={openAccess}
            className={openAccess ? 'account-private-switch is-on' : 'account-private-switch'}
            disabled={accessPending}
            onClick={() => {
              const next = !openAccess
              setOpenAccess(next)
              startAccessTransition(async () => {
                const res = await toggleOpenNewUserAccessAction(next)
                if (res.error) {
                  setOpenAccess(!next)
                }
                router.refresh()
              })
            }}
            title={
              openAccess
                ? '已开启：新注册用户可直接发文与免审评论（点击关闭）'
                : '点击一键开启：允许新注册用户直接发文与免审评论'
            }
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span className="switch-label">
              新用户权限
              <em className="switch-state">{openAccess ? '已开启' : '未开启'}</em>
            </span>
          </button>
        )}
      </div>

      {openModal && (
        <div
          className="glass-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setOpenModal(null)
            }
          }}
        >
          <div
            className="glass-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-modal-title"
          >
            <div className="glass-modal-head">
              <div>
                <p className="glass-modal-eyebrow" aria-hidden="true">
                  {openModal === 'name'
                    ? 'PROFILE'
                    : openModal === 'password'
                      ? 'SECURITY'
                      : 'PRIVATE ACCESS'}
                </p>
                <h3 id="account-modal-title">
                  {openModal === 'name'
                    ? '修改显示昵称'
                    : openModal === 'password'
                      ? '修改登录密码'
                      : openModal === 'private-password'
                        ? hasPrivatePassword
                          ? '修改私密文章密码'
                          : '设置私密文章密码'
                        : '开启私密文章'}
                </h3>
              </div>
              <button
                type="button"
                className="glass-modal-close"
                onClick={() => setOpenModal(null)}
                aria-label="关闭弹窗"
              >
                ×
              </button>
            </div>

            {openModal === 'name' && (
              <form action={nameFormAction} className="account-form">
                {nameState.error && (
                  <p className="account-msg account-msg-error" role="alert">
                    {nameState.error}
                  </p>
                )}
                {nameState.success && (
                  <p className="account-msg account-msg-ok" role="status">
                    {nameState.success}
                  </p>
                )}
                <label className="account-label">
                  <span>显示昵称（全站仅展示此名称，邮箱不会公开）</span>
                  <input
                    name="name"
                    type="text"
                    maxLength={40}
                    required
                    autoFocus
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
                </label>
                <div className="glass-modal-actions">
                  <button
                    type="button"
                    className="account-pill-btn account-pill-btn--secondary"
                    onClick={() => setOpenModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="account-pill-btn account-pill-btn--primary"
                    disabled={isNamePending}
                  >
                    {isNamePending ? '保存中…' : '保存昵称'}
                  </button>
                </div>
              </form>
            )}

            {openModal === 'password' && (
              <form action={pwdFormAction} className="account-form">
                {pwdState.error && (
                  <p className="account-msg account-msg-error" role="alert">
                    {pwdState.error}
                  </p>
                )}
                {pwdState.success && (
                  <p className="account-msg account-msg-ok" role="status">
                    {pwdState.success}
                  </p>
                )}
                <label className="account-label">
                  <span>当前密码</span>
                  <PasswordField name="currentPassword" autoComplete="current-password" />
                </label>
                <label className="account-label">
                  <span>新密码（至少 6 位）</span>
                  <PasswordField name="newPassword" minLength={6} autoComplete="new-password" />
                </label>
                <label className="account-label">
                  <span>确认新密码</span>
                  <PasswordField name="confirmPassword" minLength={6} autoComplete="new-password" />
                </label>
                <div className="glass-modal-actions">
                  <button
                    type="button"
                    className="account-pill-btn account-pill-btn--secondary"
                    onClick={() => setOpenModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="account-pill-btn account-pill-btn--primary"
                    disabled={isPwdPending}
                  >
                    {isPwdPending ? '修改中…' : '确认修改'}
                  </button>
                </div>
              </form>
            )}

            {openModal === 'private-password' && (
              <form action={privatePwdFormAction} className="account-form">
                <p className="glass-modal-desc">
                  私密文章仅对你本人可见。设置密码后，开启「显示私密文章」需先验证此密码；不设密码则可直接开关。
                </p>
                {privatePwdState.error && (
                  <p className="account-msg account-msg-error" role="alert">
                    {privatePwdState.error}
                  </p>
                )}
                {privatePwdState.success && (
                  <p className="account-msg account-msg-ok" role="status">
                    {privatePwdState.success}
                  </p>
                )}
                {hasPrivatePassword && (
                  <label className="account-label">
                    <span>当前私密密码</span>
                    <PasswordField name="currentPassword" autoComplete="off" />
                  </label>
                )}
                <label className="account-label">
                  <span>{hasPrivatePassword ? '新私密密码（至少 4 位）' : '设置私密密码（至少 4 位）'}</span>
                  <PasswordField name="newPassword" minLength={4} autoComplete="new-password" />
                </label>
                <label className="account-label">
                  <span>确认私密密码</span>
                  <PasswordField name="confirmPassword" minLength={4} autoComplete="new-password" />
                </label>
                <div className="glass-modal-actions">
                  {hasPrivatePassword && (
                    <button
                      type="submit"
                      name="intent"
                      value="clear"
                      formNoValidate
                      className="account-pill-btn account-pill-btn--secondary"
                      disabled={isPrivatePwdPending}
                    >
                      清除密码
                    </button>
                  )}
                  <button
                    type="button"
                    className="account-pill-btn account-pill-btn--secondary"
                    onClick={() => setOpenModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    name="intent"
                    value="save"
                    className="account-pill-btn account-pill-btn--primary"
                    disabled={isPrivatePwdPending}
                  >
                    {isPrivatePwdPending ? '保存中…' : hasPrivatePassword ? '确认修改' : '确认设置'}
                  </button>
                </div>
              </form>
            )}

            {openModal === 'private' && (
              <form action={privateFormAction} className="account-form">
                <p className="glass-modal-desc">
                  输入你设置的私密文章密码后，你自己的私密文章将显示在首页与分类列表中；随时可免密关闭。
                </p>
                {privateState.error && (
                  <p className="account-msg account-msg-error" role="alert">
                    {privateState.error}
                  </p>
                )}
                {privateState.success && (
                  <p className="account-msg account-msg-ok" role="status">
                    {privateState.success}
                  </p>
                )}
                <label className="account-label">
                  <span>私密文章密码</span>
                  <PasswordField name="password" autoComplete="off" />
                </label>
                <div className="glass-modal-actions">
                  <button
                    type="button"
                    className="account-pill-btn account-pill-btn--secondary"
                    onClick={() => setOpenModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="account-pill-btn account-pill-btn--primary"
                    disabled={isPrivatePending}
                  >
                    {isPrivatePending ? '验证中…' : '验证并开启'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
