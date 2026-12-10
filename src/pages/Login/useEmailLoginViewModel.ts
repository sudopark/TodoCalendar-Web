import { useState, useCallback } from 'react'
import { useRepositories } from '../../composition/RepositoriesProvider'
import { AuthError } from '../../domain/errors/AuthError'
import { useAuthStore } from '../../stores/authStore'

// MARK: - Interface

export interface EmailLoginViewModel {
  loading: boolean
  errorKey: string | null
  signIn: (email: string, password: string) => Promise<void>
}

// MARK: - Hook

function emailSignInErrorKey(error: unknown): string {
  if (!(error instanceof AuthError)) return 'error.unknown'
  switch (error.reason.type) {
    case 'invalid_credentials':
    case 'network':
      return `error.auth.${error.reason.type}`
    case 'cancelled':
    case 'unknown':
      return 'error.unknown'
  }
}

export function useEmailLoginViewModel(): EmailLoginViewModel {
  const { authRepo } = useRepositories()
  const [attempted, setAttempted] = useState(false)
  const [failureKey, setFailureKey] = useState<string | null>(null)

  // #109: Firebase 인증은 됐지만 백엔드 account 등록이 실패하면 페이지가 unmount 되지 않는다.
  // 이 신호를 실패로 취급해야 로딩이 풀려 재시도할 수 있다.
  const signInError = useAuthStore(s => s.signInError)
  const clearSignInError = useAuthStore(s => s.clearSignInError)
  const accountRegisterFailed = attempted && signInError !== null

  // 성공 시 loading 을 풀지 않는다 — account 세팅 후 페이지가 Navigate 로 unmount 될 때까지 유지.
  const loading = attempted && failureKey === null && !accountRegisterFailed
  const errorKey = failureKey ?? (accountRegisterFailed ? 'error.unknown' : null)

  const signIn = useCallback(async (email: string, password: string) => {
    clearSignInError()
    setFailureKey(null)
    setAttempted(true)
    try {
      await authRepo.signInWithEmail(email, password)
    } catch (e) {
      setFailureKey(emailSignInErrorKey(e))
    }
  }, [authRepo, clearSignInError])

  return { loading, errorKey, signIn }
}
