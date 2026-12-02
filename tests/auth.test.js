import test from 'node:test'
import assert from 'node:assert/strict'
import { authorizationHeaders, beginGoogleLogin, completeGoogleLogin, returnModeKey } from '../src/api/auth.js'

test('starts Google login at the backend and returns to the current lesson', (context) => {
  const originalLocation = globalThis.location
  const originalStorage = globalThis.sessionStorage
  const values = new Map()
  let loginUrl
  let returnUrl
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  globalThis.location = {
    pathname: '/journeys/html/fundamentals/text-intro',
    assign: (url) => { loginUrl = url },
  }
  context.after(() => {
    globalThis.location = originalLocation
    globalThis.sessionStorage = originalStorage
  })

  beginGoogleLogin('quiz')
  assert.equal(loginUrl, '/api/social/login/google')
  assert.equal(values.get(returnModeKey), 'quiz')

  globalThis.location = {
    pathname: '/auth/callback',
    search: '?token=sample-token',
    replace: (url) => { returnUrl = url },
  }
  completeGoogleLogin()

  assert.deepEqual(authorizationHeaders(), { Authorization: 'Bearer sample-token' })
  assert.equal(returnUrl, '/journeys/html/fundamentals/text-intro')
})

test('returns to the selected programming language after Google login', (context) => {
  const originalLocation = globalThis.location
  const originalStorage = globalThis.sessionStorage
  const values = new Map()
  let returnUrl
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  globalThis.location = {
    pathname: '/journeys/javascript/fundamentals/javascript-output',
    assign: () => {},
  }
  context.after(() => {
    globalThis.location = originalLocation
    globalThis.sessionStorage = originalStorage
  })

  beginGoogleLogin()
  globalThis.location = {
    pathname: '/auth/callback',
    search: '?token=sample-token',
    replace: (url) => { returnUrl = url },
  }
  completeGoogleLogin()

  assert.equal(returnUrl, '/journeys/javascript/fundamentals/javascript-output')
})

test('chooses the Google login start URL for each environment', async () => {
  const { googleLoginUrl } = await import('../src/api/auth.js')
  assert.equal(googleLoginUrl({}), '/api/social/login/google')
  assert.equal(googleLoginUrl({ DEV: true }), 'https://codegram.me/api/social/login/google')
  assert.equal(googleLoginUrl({ DEV: true, VITE_API_TARGET: 'http://localhost:3000' }), '/api/social/login/google')
  assert.equal(googleLoginUrl({ DEV: true, VITE_GOOGLE_LOGIN_URL: 'https://example.test/login' }), 'https://example.test/login')
})

test('redirects failed code exchanges to the error page and successful exchanges to the lesson', async (context) => {
  const original = { location: globalThis.location, sessionStorage: globalThis.sessionStorage, fetch: globalThis.fetch }
  context.after(() => Object.assign(globalThis, original))
  const values = new Map([['codegram-login-return-path', '/journeys/html/fundamentals/html-2-2']])
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  let destination
  globalThis.location = {
    pathname: '/auth/callback',
    search: '?code=sample-code',
    replace: (url) => { destination = url },
  }

  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) })
  await completeGoogleLogin()
  assert.equal(destination, '/auth/error?reason=invalid_callback')
  assert.deepEqual(authorizationHeaders(), {})

  globalThis.fetch = async () => { throw new Error('offline') }
  await completeGoogleLogin()
  assert.equal(destination, '/auth/error?reason=exchange_failed')

  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/social/login/exchange')
    assert.deepEqual(JSON.parse(options.body), { code: 'sample-code' })
    return { ok: true, status: 200, json: async () => ({ data: { token: 'sample-token' } }) }
  }
  await completeGoogleLogin()
  assert.equal(destination, '/journeys/html/fundamentals/html-2-2')
  assert.deepEqual(authorizationHeaders(), { Authorization: 'Bearer sample-token' })
})
