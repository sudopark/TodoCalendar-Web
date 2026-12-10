import { test, expect, type Page, type Route } from '@playwright/test'
import { TEST_USER } from './helpers/auth'

const VALID_CHALLENGE = 'valid-challenge-abc123def456'

async function signInWithEmail(page: Page, email: string, password: string) {
  await page.getByRole('link', { name: '이메일로 로그인' }).click()
  await expect(page).toHaveURL(/\/login\/email/)
  await page.getByLabel('이메일').fill(email)
  await page.getByLabel('비밀번호').fill(password)
  await page.getByRole('button', { name: '로그인', exact: true }).click()
}

test('로그인 화면에서 이메일로 로그인하면 메인 화면으로 들어간다', async ({ page }) => {
  await page.goto('/login')

  await signInWithEmail(page, TEST_USER.email, TEST_USER.password)

  await expect(page).toHaveURL('/')
  await expect(page.getByTestId('main-flex')).toBeVisible()
})

test('비밀번호가 틀리면 안내가 뜨고 이메일 로그인 화면에 머문다', async ({ page }) => {
  await page.goto('/login')

  await signInWithEmail(page, TEST_USER.email, 'wrong-password')

  await expect(page.getByRole('alert')).toContainText('이메일 또는 비밀번호가 올바르지 않습니다')
  await expect(page).toHaveURL(/\/login\/email/)
})

test('OAuth 동의 중 이메일로 로그인하면 동의 화면으로 돌아온다', async ({ page }) => {
  await page.route(`**/v1/oauth/consent/${VALID_CHALLENGE}`, (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        client_name: 'ChatGPT',
        redirect_uri_origin: 'https://chatgpt.com',
        scope: 'read:calendar',
        resource: 'https://mcp.todo-calendar.com/mcp',
        expires_at: Date.now() + 600_000,
      }),
    }),
  )
  await page.goto(`/oauth/consent?challenge=${VALID_CHALLENGE}`)
  await expect(page).toHaveURL(/\/login$/)

  await signInWithEmail(page, TEST_USER.email, TEST_USER.password)

  await expect(page).toHaveURL(`/oauth/consent?challenge=${VALID_CHALLENGE}`)
  await expect(page.getByRole('heading', { name: /ChatGPT/ })).toBeVisible()
})
