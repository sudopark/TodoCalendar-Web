import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LoginPage } from '../../../src/pages/Login/LoginPage'
import { useAuthStore } from '../../../src/stores/authStore'
import { useRepositories } from '../../../src/composition/RepositoriesProvider'

vi.mock('../../../src/stores/authStore', () => ({
  useAuthStore: vi.fn(),
}))

vi.mock('../../../src/composition/RepositoriesProvider', () => ({
  useRepositories: vi.fn(),
}))

/** Navigate 대상 위치를 data-testid="dest" 에 렌더링하는 헬퍼 컴포넌트 */
function Dest() {
  const loc = useLocation()
  return <div data-testid="dest">{`${loc.pathname}${loc.search}${loc.hash}`}</div>
}

function renderLoginPage() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>
  )
}

function renderLoginPageWithRouter(initialEntry: string | object) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Dest />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  const mockSignInWithGoogle = vi.fn()
  const mockSignInWithApple = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    // LoginPage는 useAuthStore(s => s.account) 셀렉터 형태로 호출한다
    vi.mocked(useAuthStore).mockImplementation((selector: any) =>
      selector({ account: null, loading: false })
    )
    vi.mocked(useRepositories).mockReturnValue({
      authRepo: {
        signInWithGoogle: mockSignInWithGoogle,
        signInWithApple: mockSignInWithApple,
      },
    } as any)
  })

  it('로그인 전에도 현재 언어가 표기된 트리거로 언어를 바꿀 수 있다', () => {
    // given / when
    renderLoginPage()

    // then: 화면을 읽지 못해도 알아볼 수 있게 자국어 명칭이 트리거에 노출된다
    expect(screen.getByRole('button', { name: /한국어/ })).toBeInTheDocument()
  })

  it('Google 로그인 버튼이 표시된다', () => {
    renderLoginPage()
    expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument()
  })

  it('Apple 로그인 버튼이 표시된다', () => {
    renderLoginPage()
    expect(screen.getByRole('button', { name: /apple/i })).toBeInTheDocument()
  })

  it('Google 버튼 클릭 시 Google 로그인을 시도한다', async () => {
    mockSignInWithGoogle.mockResolvedValue(undefined)
    renderLoginPage()

    fireEvent.click(screen.getByRole('button', { name: /google/i }))

    await waitFor(() => expect(mockSignInWithGoogle).toHaveBeenCalledOnce())
  })

  it('Apple 버튼 클릭 시 Apple 로그인을 시도한다', async () => {
    mockSignInWithApple.mockResolvedValue(undefined)
    renderLoginPage()

    fireEvent.click(screen.getByRole('button', { name: /apple/i }))

    await waitFor(() => expect(mockSignInWithApple).toHaveBeenCalledOnce())
  })

  it('로그인 실패 시 에러 메시지가 표시된다', async () => {
    mockSignInWithGoogle.mockRejectedValue(new Error('로그인 실패'))
    renderLoginPage()

    fireEvent.click(screen.getByRole('button', { name: /google/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
  })

  it('팝업을 닫으면 에러 메시지가 표시되지 않는다', async () => {
    const popupClosedError = Object.assign(new Error('auth/popup-closed-by-user'), {
      code: 'auth/popup-closed-by-user',
    })
    mockSignInWithGoogle.mockRejectedValue(popupClosedError)
    renderLoginPage()

    fireEvent.click(screen.getByRole('button', { name: /google/i }))

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  // #109: 로그인 → 메인화면 진입 사이 시간 텀 동안 사용자에게 진행 중 상태를 보여준다.
  // useLoginViewModel 은 성공 시 loading=true 를 유지해 LoginPage 가 unmount(account 세팅 → Navigate)
  // 될 때까지 전환 로딩 화면을 그릴 수 있게 한다.
  describe('#109 로그인 전환 로딩 표시', () => {
    it('로그인 시도 중에는 status 역할의 로딩 인디케이터가 표시된다', async () => {
      mockSignInWithGoogle.mockReturnValue(new Promise(() => {})) // never resolves
      renderLoginPage()

      fireEvent.click(screen.getByRole('button', { name: /google/i }))

      // 로딩 상태로 들어가면 status (role=status) 인디케이터가 노출
      const status = await screen.findByRole('status')
      expect(status).toBeInTheDocument()
    })

    it('로그인 시도 중에는 google/apple 버튼이 DOM 에서 사라진다 (전환 화면)', async () => {
      mockSignInWithGoogle.mockReturnValue(new Promise(() => {})) // never resolves
      renderLoginPage()

      fireEvent.click(screen.getByRole('button', { name: /google/i }))

      await waitFor(() => {
        expect(screen.queryByRole('button', { name: /google/i })).toBeNull()
        expect(screen.queryByRole('button', { name: /apple/i })).toBeNull()
      })
    })

    it('로그인 시도 실패(cancelled) 후에는 로그인 버튼이 다시 노출된다', async () => {
      // 팝업 닫힘 — 에러 메시지는 안 표시되지만 다시 시도할 수 있어야 함
      const cancelledError = Object.assign(new Error('popup closed'), {
        code: 'auth/popup-closed-by-user',
      })
      mockSignInWithGoogle.mockRejectedValue(cancelledError)
      renderLoginPage()

      fireEvent.click(screen.getByRole('button', { name: /google/i }))

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /google/i })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /apple/i })).toBeInTheDocument()
      })
    })
  })

  describe('법적 고지 링크', () => {
    it('미로그인 화면 하단에서 약관과 개인정보처리방침으로 갈 수 있다', () => {
      // given / when
      renderLoginPage()

      // then
      expect(screen.getByTestId('login-terms-link')).toHaveAttribute('href', '/terms')
      expect(screen.getByTestId('login-privacy-link')).toHaveAttribute('href', '/privacy')
    })
  })

  describe('이메일 로그인 진입', () => {
    it('이메일로 로그인을 누르면 이메일 로그인 화면으로 가고 로그인 뒤 돌아갈 위치가 유지된다', async () => {
      // given
      function EmailDest() {
        const loc = useLocation()
        const from = (loc.state as { from?: { pathname: string; search?: string } } | null)?.from
        return <div data-testid="dest">{`${loc.pathname} from=${from?.pathname ?? ''}${from?.search ?? ''}`}</div>
      }
      render(
        <MemoryRouter
          initialEntries={[{ pathname: '/login', state: { from: { pathname: '/oauth/consent', search: '?challenge=abc' } } }]}
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/login/email" element={<EmailDest />} />
          </Routes>
        </MemoryRouter>
      )

      // when
      fireEvent.click(screen.getByRole('link', { name: '이메일로 로그인' }))

      // then
      await waitFor(() =>
        expect(screen.getByTestId('dest')).toHaveTextContent('/login/email from=/oauth/consent?challenge=abc')
      )
    })
  })

  describe('from-state 복귀 시 search/hash 보존', () => {
    it('account가 있고 from이 pathname만 있으면 그 pathname으로 navigate', async () => {
      vi.mocked(useAuthStore).mockImplementation((selector: any) =>
        selector({ account: { uid: 'test-user' }, loading: false })
      )

      renderLoginPageWithRouter({ pathname: '/login', state: { from: { pathname: '/settings' } } })

      await waitFor(() =>
        expect(screen.getByTestId('dest')).toHaveTextContent('/settings')
      )
    })

    it('from에 search가 있으면 search까지 보존해 navigate', async () => {
      vi.mocked(useAuthStore).mockImplementation((selector: any) =>
        selector({ account: { uid: 'test-user' }, loading: false })
      )

      renderLoginPageWithRouter({
        pathname: '/login',
        state: { from: { pathname: '/oauth/consent', search: '?challenge=abc-123' } },
      })

      await waitFor(() =>
        expect(screen.getByTestId('dest')).toHaveTextContent('/oauth/consent?challenge=abc-123')
      )
    })

    it('from에 hash가 있으면 hash까지 보존해 navigate', async () => {
      vi.mocked(useAuthStore).mockImplementation((selector: any) =>
        selector({ account: { uid: 'test-user' }, loading: false })
      )

      renderLoginPageWithRouter({
        pathname: '/login',
        state: { from: { pathname: '/settings', hash: '#account' } },
      })

      await waitFor(() =>
        expect(screen.getByTestId('dest')).toHaveTextContent('/settings#account')
      )
    })

    it('from이 없으면 /로 navigate', async () => {
      vi.mocked(useAuthStore).mockImplementation((selector: any) =>
        selector({ account: { uid: 'test-user' }, loading: false })
      )

      renderLoginPageWithRouter('/login')

      await waitFor(() =>
        expect(screen.getByTestId('dest')).toHaveTextContent('/')
      )
    })
  })
})
