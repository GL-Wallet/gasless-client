// Run: npm run test:node (node --test, Node 22.6+ strips the types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initTelegramAnalytics } from './tg-insights.ts'

function quiet() {
  const warn = console.warn
  console.warn = () => {}
  return () => {
    console.warn = warn
  }
}

test('a blocked SDK import (blocker) resolves false and does not throw', async () => {
  const restore = quiet()
  try {
    const blocked = () => Promise.reject(new TypeError('error loading dynamically imported module: /deps/@telegram-apps_analytics.js'))
    assert.equal(await initTelegramAnalytics('token', blocked), false)
  }
  finally {
    restore()
  }
})

test('an init that throws resolves false', async () => {
  const restore = quiet()
  try {
    const throwing = async () => ({
      default: {
        init: () => {
          throw new Error('Token is not provided')
        },
      },
    })
    assert.equal(await initTelegramAnalytics('token', throwing), false)
  }
  finally {
    restore()
  }
})

test('no token: the SDK is not loaded', async () => {
  let loaded = false
  const load = async () => {
    loaded = true
    return { default: { init: () => {} } }
  }
  assert.equal(await initTelegramAnalytics(undefined, load), false)
  assert.equal(loaded, false)
})

test('loads and inits with the token', async () => {
  const calls: unknown[] = []
  const load = async () => ({
    default: {
      init: (o: unknown) => {
        calls.push(o)
      },
    },
  })
  assert.equal(await initTelegramAnalytics('abc', load), true)
  assert.deepEqual(calls, [{ token: 'abc', appName: 'gasless_wallet' }])
})
