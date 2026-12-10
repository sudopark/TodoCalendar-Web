import {
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  OAuthProvider,
} from 'firebase/auth'
import { getAuthInstance } from '../firebase'
import { AuthError } from '../domain/errors/AuthError'
import type { AuthFailReason } from '../domain/errors/AuthError'
import type { AuthFirebaseApi } from '../repositories/AuthRepository'

// Firebase 인증 동작을 AuthFirebaseApi 인터페이스로 감싼다.
// AuthRepository는 이 인터페이스에만 의존하므로 테스트 시 fake로 대체 가능하다.

// 이메일 열거 보호가 켜진 프로젝트는 invalid-credential 만, 꺼진 프로젝트는 나머지 코드를 낸다.
const INVALID_CREDENTIAL_CODES = new Set([
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-email',
])

function emailSignInFailReason(error: unknown): AuthFailReason {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code === 'string' && INVALID_CREDENTIAL_CODES.has(code)) return { type: 'invalid_credentials' }
  if (code === 'auth/network-request-failed') return { type: 'network' }
  return { type: 'unknown', raw: error }
}

export const firebaseAuthApi: AuthFirebaseApi = {
  async signInWithGoogle(): Promise<void> {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    await signInWithPopup(getAuthInstance(), provider)
  },

  async signInWithApple(): Promise<void> {
    const provider = new OAuthProvider('apple.com')
    provider.addScope('email')
    await signInWithPopup(getAuthInstance(), provider)
  },

  async signInWithEmail(email: string, password: string): Promise<void> {
    try {
      await signInWithEmailAndPassword(getAuthInstance(), email, password)
    } catch (e) {
      throw new AuthError(emailSignInFailReason(e))
    }
  },

  async signOut(): Promise<void> {
    await firebaseSignOut(getAuthInstance())
  },
}
