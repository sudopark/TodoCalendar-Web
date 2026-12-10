import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { createElement } from 'react'
import { RepositoriesProvider } from '../../../src/composition/RepositoriesProvider'
import { useEmailLoginViewModel } from '../../../src/pages/Login/useEmailLoginViewModel'
import { AuthError } from '../../../src/domain/errors/AuthError'
import { useAuthStore } from '../../../src/stores/authStore'
import type { Repositories } from '../../../src/composition/container'

// ── Firebase / API 부수 초기화 차단 ─────────────────────────────────
vi.mock('../../../src/api/firebaseAuthApi', () => ({ firebaseAuthApi: {} }))
vi.mock('../../../src/firebase', () => ({ getAuthInstance: vi.fn(() => ({})) }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn(() => () => {}),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  GoogleAuthProvider: vi.fn().mockImplementation(function (this: unknown) { return this }),
  OAuthProvider: vi.fn().mockImplementation(function (this: unknown) { return this }),
}))
vi.mock('../../../src/i18n', () => ({ default: { language: 'ko', on: vi.fn() } }))

function makeHook(signInWithEmail: (email: string, password: string) => Promise<void> = () => Promise.resolve()) {
  const repos = { authRepo: { signInWithEmail } } as unknown as Repositories
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    createElement(RepositoriesProvider, { value: repos }, children)
  return renderHook(() => useEmailLoginViewModel(), { wrapper })
}

describe('useEmailLoginViewModel', () => {
  beforeEach(() => {
    useAuthStore.setState({ account: null, loading: false, signInError: null })
  })

  it('처음에는 로딩 중이 아니고 에러도 없다', () => {
    // given / when
    const { result } = makeHook()

    // then
    expect(result.current.loading).toBe(false)
    expect(result.current.errorKey).toBeNull()
  })

  it('로그인에 성공하면 페이지가 전환될 때까지 로딩을 유지한다', async () => {
    // given
    const { result } = makeHook()

    // when
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })

    // then
    expect(result.current.loading).toBe(true)
    expect(result.current.errorKey).toBeNull()
  })

  it('이메일이나 비밀번호가 맞지 않으면 그 안내를 띄우고 다시 시도할 수 있게 된다', async () => {
    // given
    const { result } = makeHook(() => Promise.reject(new AuthError({ type: 'invalid_credentials' })))

    // when
    await act(async () => {
      await result.current.signIn('a@example.com', 'wrong')
    })

    // then
    expect(result.current.errorKey).toBe('error.auth.invalid_credentials')
    expect(result.current.loading).toBe(false)
  })

  it('네트워크 문제로 실패하면 연결 안내를 띄운다', async () => {
    // given
    const { result } = makeHook(() => Promise.reject(new AuthError({ type: 'network' })))

    // when
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })

    // then
    expect(result.current.errorKey).toBe('error.auth.network')
    expect(result.current.loading).toBe(false)
  })

  it('알 수 없는 이유로 실패하면 일반 오류 안내를 띄운다', async () => {
    // given
    const { result } = makeHook(() => Promise.reject(new AuthError({ type: 'unknown', raw: null })))

    // when
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })

    // then
    expect(result.current.errorKey).toBe('error.unknown')
    expect(result.current.loading).toBe(false)
  })

  it('Firebase 인증 뒤 계정 등록이 실패하면 로딩을 풀고 일반 오류 안내를 띄운다', async () => {
    // given
    const { result } = makeHook()
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })

    // when
    act(() => {
      useAuthStore.setState({ signInError: 'account_register_failed' })
    })

    // then
    expect(result.current.loading).toBe(false)
    expect(result.current.errorKey).toBe('error.unknown')
  })

  it('계정 등록 실패 뒤 다시 로그인하면 안내가 사라지고 로딩으로 돌아간다', async () => {
    // given
    const { result } = makeHook()
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })
    act(() => {
      useAuthStore.setState({ signInError: 'account_register_failed' })
    })

    // when
    await act(async () => {
      await result.current.signIn('a@example.com', 'pw')
    })

    // then
    expect(result.current.errorKey).toBeNull()
    expect(result.current.loading).toBe(true)
  })

  it('이전 화면에서 남은 계정 등록 실패 신호는 로그인 시도 전엔 안내로 띄우지 않는다', () => {
    // given
    useAuthStore.setState({ signInError: 'account_register_failed' })

    // when
    const { result } = makeHook()

    // then
    expect(result.current.errorKey).toBeNull()
    expect(result.current.loading).toBe(false)
  })
})
