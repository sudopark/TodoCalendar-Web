import { describe, it, expect, vi, beforeEach } from 'vitest'

const signInWithEmailAndPasswordMock = vi.fn()

vi.mock('../../src/firebase', () => ({ getAuthInstance: vi.fn(() => ({})) }))
vi.mock('firebase/auth', () => ({
  signInWithPopup: vi.fn(),
  signInWithEmailAndPassword: (...args: unknown[]) => signInWithEmailAndPasswordMock(...args),
  signOut: vi.fn(),
  GoogleAuthProvider: vi.fn().mockImplementation(function (this: unknown) { return this }),
  OAuthProvider: vi.fn().mockImplementation(function (this: unknown) { return this }),
}))

import { firebaseAuthApi } from '../../src/api/firebaseAuthApi'
import { AuthError } from '../../src/domain/errors/AuthError'

function firebaseError(code: string): Error {
  return Object.assign(new Error(code), { code })
}

async function failureReasonOf(code: string) {
  signInWithEmailAndPasswordMock.mockRejectedValueOnce(firebaseError(code))
  const error = await firebaseAuthApi.signInWithEmail('a@example.com', 'pw').catch(e => e)
  return error instanceof AuthError ? error.reason.type : error
}

describe('firebaseAuthApi.signInWithEmail', () => {
  beforeEach(() => {
    signInWithEmailAndPasswordMock.mockReset()
  })

  it('Firebase 가 로그인에 성공하면 에러 없이 완료된다', async () => {
    // given
    signInWithEmailAndPasswordMock.mockResolvedValueOnce({ user: { uid: 'u1' } })

    // when / then
    await expect(firebaseAuthApi.signInWithEmail('a@example.com', 'pw')).resolves.toBeUndefined()
  })

  it.each([
    'auth/invalid-credential',
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/invalid-email',
  ])('이메일·비밀번호가 맞지 않아 %s 로 실패하면 invalid_credentials 로 실패한다', async (code) => {
    // when
    const reason = await failureReasonOf(code)

    // then
    expect(reason).toBe('invalid_credentials')
  })

  it('네트워크 문제로 실패하면 network 로 실패한다', async () => {
    // when
    const reason = await failureReasonOf('auth/network-request-failed')

    // then
    expect(reason).toBe('network')
  })

  it('그 밖의 이유로 실패하면 unknown 으로 실패한다', async () => {
    // when
    const reason = await failureReasonOf('auth/too-many-requests')

    // then
    expect(reason).toBe('unknown')
  })
})
