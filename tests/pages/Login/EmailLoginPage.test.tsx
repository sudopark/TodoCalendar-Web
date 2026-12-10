import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { EmailLoginPage } from '../../../src/pages/Login/EmailLoginPage'
import { AuthError } from '../../../src/domain/errors/AuthError'
import { useAuthStore } from '../../../src/stores/authStore'
import { useRepositories } from '../../../src/composition/RepositoriesProvider'

vi.mock('../../../src/stores/authStore', () => ({
  useAuthStore: vi.fn(),
}))

vi.mock('../../../src/composition/RepositoriesProvider', () => ({
  useRepositories: vi.fn(),
}))

/** 이동한 위치와 넘겨받은 from 상태를 그대로 보여 주는 헬퍼 */
function Dest() {
  const loc = useLocation()
  const from = (loc.state as { from?: { pathname: string; search?: string } } | null)?.from
  return (
    <div>
      <div data-testid="dest">{`${loc.pathname}${loc.search}${loc.hash}`}</div>
      <div data-testid="dest-from">{from ? `${from.pathname}${from.search ?? ''}` : ''}</div>
    </div>
  )
}

function renderEmailLoginPage(initialEntry: string | object = '/login/email') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login/email" element={<EmailLoginPage />} />
        <Route path="*" element={<Dest />} />
      </Routes>
    </MemoryRouter>
  )
}

function fillCredentials(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: password } })
}

function setAccount(account: { uid: string } | null) {
  const state = { account, loading: false, signInError: null, clearSignInError: () => {} }
  vi.mocked(useAuthStore).mockImplementation(((selector: (s: typeof state) => unknown) =>
    selector(state)) as unknown as typeof useAuthStore)
}

describe('EmailLoginPage', () => {
  const mockSignInWithEmail = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    setAccount(null)
    vi.mocked(useRepositories).mockReturnValue({
      authRepo: { signInWithEmail: mockSignInWithEmail },
    } as unknown as ReturnType<typeof useRepositories>)
  })

  it('이메일과 비밀번호를 다 입력하기 전에는 로그인 버튼을 누를 수 없다', () => {
    // given
    renderEmailLoginPage()

    // when
    fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'a@example.com' } })

    // then
    expect(screen.getByRole('button', { name: '로그인' })).toBeDisabled()
  })

  it('이메일과 비밀번호를 입력하고 로그인하면 로그인 중 화면으로 바뀐다', async () => {
    // given
    mockSignInWithEmail.mockReturnValue(new Promise(() => {}))
    renderEmailLoginPage()
    fillCredentials('a@example.com', 'pw')

    // when
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    // then
    expect(await screen.findByRole('status')).toHaveTextContent('로그인 중')
    expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument()
  })

  it('이메일이나 비밀번호가 맞지 않으면 안내가 뜨고 입력값은 그대로 남는다', async () => {
    // given
    mockSignInWithEmail.mockRejectedValue(new AuthError({ type: 'invalid_credentials' }))
    renderEmailLoginPage()
    fillCredentials('a@example.com', 'wrong')

    // when
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    // then
    expect(await screen.findByRole('alert')).toHaveTextContent('이메일 또는 비밀번호가 올바르지 않습니다')
    expect(screen.getByLabelText('이메일')).toHaveValue('a@example.com')
  })

  it('소셜 로그인으로 돌아가도 로그인 뒤 돌아갈 위치가 유지된다', async () => {
    // given
    renderEmailLoginPage({
      pathname: '/login/email',
      state: { from: { pathname: '/oauth/consent', search: '?challenge=abc' } },
    })

    // when
    fireEvent.click(screen.getByRole('link', { name: 'Google 또는 Apple로 로그인' }))

    // then
    await waitFor(() => expect(screen.getByTestId('dest')).toHaveTextContent('/login'))
    expect(screen.getByTestId('dest-from')).toHaveTextContent('/oauth/consent?challenge=abc')
  })

  it('로그인되면 원래 가려던 위치로 이동한다', async () => {
    // given
    setAccount({ uid: 'user-1' })

    // when
    renderEmailLoginPage({
      pathname: '/login/email',
      state: { from: { pathname: '/oauth/consent', search: '?challenge=abc' } },
    })

    // then
    await waitFor(() =>
      expect(screen.getByTestId('dest')).toHaveTextContent('/oauth/consent?challenge=abc')
    )
  })
})
