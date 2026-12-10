import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { LoginShell } from './LoginShell'
import { useEmailLoginViewModel } from './useEmailLoginViewModel'

const inputClassName =
  'w-full py-3 px-4 border border-line rounded-xl text-sm text-fg bg-surface placeholder:text-fg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'

export function EmailLoginPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const vm = useEmailLoginViewModel()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const canSubmit = email.trim() !== '' && password !== ''

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    void vm.signIn(email.trim(), password)
  }

  return (
    <LoginShell subtitle={t('login.email_subtitle')} errorKey={vm.errorKey} loading={vm.loading}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="text-sm font-medium text-fg-secondary">
            {t('login.email_label')}
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={inputClassName}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-password" className="text-sm font-medium text-fg-secondary">
            {t('login.password_label')}
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className={inputClassName}
          />
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-2 w-full py-3 px-4 rounded-xl text-sm font-medium text-white bg-brand hover:bg-brand/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2"
        >
          {t('login.email_submit')}
        </button>

        <Link
          to="/login"
          state={location.state}
          className="self-center rounded text-sm text-fg-tertiary underline-offset-4 hover:text-fg-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {t('login.back_to_social')}
        </Link>
      </form>
    </LoginShell>
  )
}
