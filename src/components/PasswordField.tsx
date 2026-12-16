'use client'

import { useState } from 'react'

import './PasswordField.css'

type PasswordFieldProps = {
  id?: string
  name: string
  autoComplete?: string
  minLength?: number
  placeholder?: string
  required?: boolean
  onValueChange?: (value: string) => void
}

export function PasswordField({
  id,
  name,
  autoComplete,
  minLength,
  placeholder,
  required = true,
  onValueChange,
}: PasswordFieldProps) {
  const [showPassword, setShowPassword] = useState(false)

  return (
    <div className="password-field">
      <input
        id={id}
        name={name}
        className="password-input"
        type={showPassword ? 'text' : 'password'}
        autoComplete={autoComplete}
        minLength={minLength}
        placeholder={placeholder}
        required={required}
        onChange={onValueChange ? (e) => onValueChange(e.target.value) : undefined}
      />
      <button
        type="button"
        className={`password-toggle${showPassword ? ' is-visible' : ''}`}
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? '隐藏密码' : '显示密码'}
        aria-pressed={showPassword}
        title={showPassword ? '隐藏密码' : '显示密码'}
      >
        <svg
          className="pwd-eye-svg"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            className="pwd-eye-lid"
            d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z"
          />
          <circle className="pwd-eye-pupil" cx="12" cy="12" r="3" />
          <line className="pwd-eye-slash" x1="3" y1="3" x2="21" y2="21" />
        </svg>
      </button>
    </div>
  )
}
