import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, Link } from 'react-router-dom'
import type { Location } from 'react-router-dom'
import { LanguagePicker } from '../../components/LanguagePicker'
import { useAuthStore } from '../../stores/authStore'

interface LoginShellProps {
  subtitle: string
  errorKey: string | null
  loading: boolean
  children: ReactNode
}

// 로그인 화면들(소셜·이메일)이 공유하는 카드 셸. 로그인되면 from 위치로 돌려보낸다.
export function LoginShell({ subtitle, errorKey, loading, children }: LoginShellProps) {
  const { t } = useTranslation()
  const account = useAuthStore(s => s.account)
  const location = useLocation()
  const fromLocation = (location.state as { from?: Location })?.from
  const from = fromLocation
    ? `${fromLocation.pathname}${fromLocation.search ?? ''}${fromLocation.hash ?? ''}`
    : '/'

  if (account) {
    return <Navigate to={from} replace />
  }

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-surface">
      <LanguagePicker variant="labeled" className="absolute right-4 top-4" />

      <div className="w-full max-w-sm p-8 bg-surface-elevated rounded-2xl shadow-md">
        <h1 className="text-2xl font-bold text-center text-fg mb-2">{t('login.title')}</h1>
        <p className="text-sm text-center text-fg-tertiary mb-8">{subtitle}</p>

        {errorKey && (
          <div role="alert" className="mb-4 p-3 text-sm text-danger bg-danger/10 rounded-lg">
            {t(errorKey)}
          </div>
        )}

        {loading ? (
          // #109: 로그인 시도 ~ authStore.account 세팅 → Navigate(메인) 사이의 시간 텀 동안 전환 로딩.
          // 같은 카드 안에서 입력 영역 자리만 spinner+message 로 swap → 사용자가 위치 변화 없이 진행 인지.
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-3 py-6"
          >
            <div
              aria-hidden="true"
              className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin"
            />
            <span className="text-sm text-fg-tertiary">{t('login.signing_in')}</span>
          </div>
        ) : (
          children
        )}
      </div>

      <footer className="mt-6 flex items-center gap-3 text-xs text-fg-tertiary">
        <Link to="/terms" data-testid="login-terms-link" className="hover:text-fg-secondary">
          {t('footer.terms')}
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacy" data-testid="login-privacy-link" className="hover:text-fg-secondary">
          {t('footer.privacy')}
        </Link>
      </footer>
    </div>
  )
}
