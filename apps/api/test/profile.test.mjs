import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { createApp } from '../dist/app.js'
import { hashPassword } from '../dist/auth/password.js'
import { readConfig } from '../dist/config.js'
import { createDatabase } from '../dist/db.js'

const databaseUrl = process.env.AUTH_TEST_DATABASE_URL
if (!databaseUrl) throw new Error('Set AUTH_TEST_DATABASE_URL to a migrated PostgreSQL test database')

const webOrigin = 'https://sotien.example'
const config = readConfig({
  NODE_ENV: 'production',
  DATABASE_URL: databaseUrl,
  WEB_ORIGIN: webOrigin,
  GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'test-only',
  GOOGLE_REDIRECT_URI: `${webOrigin}/api/auth/google/callback`,
})

const password = 'Temporary profile test credential'
const emailA = `profile-test-a-${randomUUID()}@example.test`
const emailB = `profile-test-b-${randomUUID()}@example.test`
const createdUserIds = []
const db = createDatabase(databaseUrl)

let listener
let baseUrl
let userA
let userB
let userACookie
let userBToken

before(async () => {
  const passwordHash = await hashPassword(password)
  userA = await db.user.create({
    data: { email: emailA, passwordHash },
    select: { id: true, email: true },
  })
  createdUserIds.push(userA.id)

  userB = await db.user.create({
    data: { email: emailB, passwordHash },
    select: { id: true, email: true },
  })
  createdUserIds.push(userB.id)

  const app = createApp(config, db)
  await new Promise((resolve) => { listener = app.listen(0, '127.0.0.1', resolve) })
  baseUrl = `http://127.0.0.1:${listener.address().port}`
})

after(async () => {
  try {
    if (listener) await new Promise((resolve) => listener.close(resolve))
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }
  } finally {
    await db.$disconnect()
  }
})

function call(path, { method = 'GET', body, origin, cookie, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (origin) headers.Origin = origin
  if (cookie) headers.Cookie = cookie
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  })
}

async function assertError(response, status, error) {
  assert.equal(response.status, status)
  assert.deepEqual(await response.json(), { error })
}

async function loginWeb(email) {
  const response = await call('/api/auth/login', {
    method: 'POST',
    body: { email, password, platform: 'web' },
    origin: webOrigin,
  })
  assert.equal(response.status, 200)
  const setCookie = response.headers.getSetCookie().find((part) => part.startsWith('__Host-sotien_session='))
  assert.ok(setCookie, 'Expected __Host-sotien_session cookie')
  return setCookie.split(';')[0]
}

async function loginAndroid(email) {
  const response = await call('/api/auth/login', {
    method: 'POST',
    body: { email, password, platform: 'android' },
  })
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.equal(typeof data.token, 'string')
  return data.token
}

async function ensureUserASession() {
  if (!userACookie) userACookie = await loginWeb(emailA)
  return userACookie
}

async function ensureUserBSession() {
  if (!userBToken) userBToken = await loginAndroid(emailB)
  return userBToken
}

test('[CHK-01B-02-01] Unauthenticated GET and PATCH /api/profile return 401 UNAUTHENTICATED', async () => {
  await assertError(await call('/api/profile'), 401, 'UNAUTHENTICATED')
  await assertError(
    await call('/api/profile', { method: 'PATCH', body: { displayName: 'Anon' }, origin: webOrigin }),
    401,
    'UNAUTHENTICATED',
  )
  await assertError(
    await call('/api/profile', { token: 'invalid-token-value' }),
    401,
    'UNAUTHENTICATED',
  )
})

test('[CHK-01B-02-01] Web Cookie GET /api/profile auto-creates default profile idempotently for userA', async () => {
  const cookie = await ensureUserASession()
  const firstRes = await call('/api/profile', { cookie })
  assert.equal(firstRes.status, 200)
  const first = await firstRes.json()

  assert.equal(first.userId, userA.id)
  assert.equal(first.displayName, '')
  assert.equal(first.phone, null)
  assert.equal(first.incomeMode, 'MONTHLY')
  assert.equal(first.paydayOfMonth, 1)
  assert.equal(first.dailyNetTargetVnd, null)
  assert.equal(first.defaultAccountId, null)
  assert.equal(first.bankBin, null)
  assert.equal(first.bankAccountNo, null)
  assert.equal(first.bankAccountName, null)
  assert.equal(first.themePreference, 'SYSTEM')
  assert.equal(first.version, 1)
  assert.equal(typeof first.updatedAt, 'string')
  assert.ok(!Number.isNaN(Date.parse(first.updatedAt)), 'updatedAt must be a valid ISO datetime')

  const secondRes = await call('/api/profile', { cookie })
  assert.equal(secondRes.status, 200)
  const second = await secondRes.json()
  assert.deepEqual(second, first)
  assert.equal(second.version, 1)
})

test('[CHK-01B-02-01] Android Bearer GET /api/profile auto-creates default profile for userB and isolates users', async () => {
  const token = await ensureUserBSession()

  await assertError(
    await call('/api/profile', { token, origin: webOrigin }),
    401,
    'UNAUTHENTICATED',
  )

  const [res1, res2] = await Promise.all([
    call('/api/profile', { token }),
    call('/api/profile', { token }),
  ])
  assert.equal(res1.status, 200)
  assert.equal(res2.status, 200)
  const profile1 = await res1.json()
  const profile2 = await res2.json()

  assert.equal(profile1.userId, userB.id)
  assert.notEqual(profile1.userId, userA.id)
  assert.equal(profile1.displayName, '')
  assert.equal(profile1.incomeMode, 'MONTHLY')
  assert.equal(profile1.paydayOfMonth, 1)
  assert.equal(profile1.themePreference, 'SYSTEM')
  assert.equal(profile1.version, 1)
  assert.deepEqual(profile2, profile1)
})

test('[CHK-01B-02-02] PATCH /api/profile rejects invalid payloads with 400 INVALID_REQUEST without mutating DB', async () => {
  const cookie = await ensureUserASession()
  const beforeRes = await call('/api/profile', { cookie })
  assert.equal(beforeRes.status, 200)
  const beforeProfile = await beforeRes.json()

  const invalidPayloads = [
    { paydayOfMonth: 0 },
    { paydayOfMonth: 32 },
    { paydayOfMonth: 1.5 },
    { dailyNetTargetVnd: -1 },
    { incomeMode: 'WEEKLY' },
    { themePreference: 'SEPIA' },
    { displayName: 'A'.repeat(101) },
    { bankBin: '9'.repeat(17) },
    { hackerField: true },
  ]

  for (const payload of invalidPayloads) {
    const res = await call('/api/profile', {
      method: 'PATCH',
      body: payload,
      cookie,
      origin: webOrigin,
    })
    await assertError(res, 400, 'INVALID_REQUEST')
  }

  const afterRes = await call('/api/profile', { cookie })
  assert.equal(afterRes.status, 200)
  const afterProfile = await afterRes.json()
  assert.deepEqual(afterProfile, beforeProfile)
})

test('[CHK-01B-02-02] Web cookie PATCH /api/profile enforces Origin CSRF guard (403 FORBIDDEN)', async () => {
  const cookie = await ensureUserASession()
  const beforeProfile = await (await call('/api/profile', { cookie })).json()

  await assertError(
    await call('/api/profile', {
      method: 'PATCH',
      body: { displayName: 'No Origin Attack' },
      cookie,
    }),
    403,
    'FORBIDDEN',
  )

  await assertError(
    await call('/api/profile', {
      method: 'PATCH',
      body: { displayName: 'Cross Origin Attack' },
      cookie,
      origin: 'https://evil.example',
    }),
    403,
    'FORBIDDEN',
  )

  const afterProfile = await (await call('/api/profile', { cookie })).json()
  assert.deepEqual(afterProfile, beforeProfile)
})

test('[CHK-01B-02-02] Valid Web cookie PATCH /api/profile updates userA, increments version, refreshes updatedAt, and isolates userB', async () => {
  const cookie = await ensureUserASession()
  const tokenB = await ensureUserBSession()
  const beforeA = await (await call('/api/profile', { cookie })).json()
  const beforeB = await (await call('/api/profile', { token: tokenB })).json()

  const patchBody = {
    displayName: 'Nguyen Van A',
    phone: '0901234567',
    incomeMode: 'DAILY',
    paydayOfMonth: 31,
    dailyNetTargetVnd: 450000,
    bankBin: '970436',
    bankAccountNo: '0123456789',
    bankAccountName: 'NGUYEN VAN A',
    themePreference: 'DARK',
  }

  const patchRes = await call('/api/profile', {
    method: 'PATCH',
    body: patchBody,
    cookie,
    origin: webOrigin,
  })
  assert.equal(patchRes.status, 200)
  const updatedA = await patchRes.json()

  assert.equal(updatedA.userId, userA.id)
  assert.equal(updatedA.displayName, 'Nguyen Van A')
  assert.equal(updatedA.phone, '0901234567')
  assert.equal(updatedA.incomeMode, 'DAILY')
  assert.equal(updatedA.paydayOfMonth, 31)
  assert.equal(updatedA.dailyNetTargetVnd, 450000)
  assert.equal(updatedA.bankBin, '970436')
  assert.equal(updatedA.bankAccountNo, '0123456789')
  assert.equal(updatedA.bankAccountName, 'NGUYEN VAN A')
  assert.equal(updatedA.themePreference, 'DARK')
  assert.equal(updatedA.version, beforeA.version + 1)
  assert.ok(Date.parse(updatedA.updatedAt) >= Date.parse(beforeA.updatedAt))

  const fetchedA = await (await call('/api/profile', { cookie })).json()
  assert.deepEqual(fetchedA, updatedA)

  const fetchedB = await (await call('/api/profile', { token: tokenB })).json()
  assert.deepEqual(fetchedB, beforeB)
})

test('[CHK-01B-02-02] Valid Android Bearer PATCH /api/profile persists BigInt and clears optional fields to null', async () => {
  const tokenB = await ensureUserBSession()
  const beforeB = await (await call('/api/profile', { token: tokenB })).json()

  const firstPatch = await call('/api/profile', {
    method: 'PATCH',
    body: {
      displayName: 'Tran Thi B',
      phone: '0912345678',
      dailyNetTargetVnd: 5000000000,
      bankBin: '970422',
    },
    token: tokenB,
  })
  assert.equal(firstPatch.status, 200)
  const afterFirst = await firstPatch.json()
  assert.equal(afterFirst.displayName, 'Tran Thi B')
  assert.equal(afterFirst.phone, '0912345678')
  assert.equal(afterFirst.dailyNetTargetVnd, 5000000000)
  assert.equal(afterFirst.bankBin, '970422')
  assert.equal(afterFirst.version, beforeB.version + 1)

  const clearPatch = await call('/api/profile', {
    method: 'PATCH',
    body: {
      dailyNetTargetVnd: null,
      phone: '',
      bankBin: '   ',
    },
    token: tokenB,
  })
  assert.equal(clearPatch.status, 200)
  const afterClear = await clearPatch.json()
  assert.equal(afterClear.dailyNetTargetVnd, null)
  assert.equal(afterClear.phone, null)
  assert.equal(afterClear.bankBin, null)
  assert.equal(afterClear.version, afterFirst.version + 1)

  const persisted = await (await call('/api/profile', { token: tokenB })).json()
  assert.deepEqual(persisted, afterClear)
})

test('PostgreSQL CHECK constraints and ON DELETE CASCADE enforce user_profiles integrity', async () => {
  const cookie = await ensureUserASession()
  const profileRes = await call('/api/profile', { cookie })
  assert.equal(profileRes.status, 200)

  await assert.rejects(
    () => db.$executeRaw`UPDATE user_profiles SET payday_of_month = 0 WHERE user_id = ${userA.id}::uuid`,
  )
  await assert.rejects(
    () => db.$executeRaw`UPDATE user_profiles SET payday_of_month = 32 WHERE user_id = ${userA.id}::uuid`,
  )
  await assert.rejects(
    () => db.$executeRaw`UPDATE user_profiles SET daily_net_target_vnd = -100 WHERE user_id = ${userA.id}::uuid`,
  )

  const cascadeUser = await db.user.create({
    data: { email: `profile-cascade-${randomUUID()}@example.test`, passwordHash: null },
    select: { id: true },
  })
  createdUserIds.push(cascadeUser.id)

  await db.$executeRaw`INSERT INTO user_profiles (user_id) VALUES (${cascadeUser.id}::uuid)`
  const beforeCount = await db.$queryRaw`SELECT COUNT(*)::int AS cnt FROM user_profiles WHERE user_id = ${cascadeUser.id}::uuid`
  assert.equal(beforeCount[0].cnt, 1)

  await db.user.delete({ where: { id: cascadeUser.id } })
  const afterCount = await db.$queryRaw`SELECT COUNT(*)::int AS cnt FROM user_profiles WHERE user_id = ${cascadeUser.id}::uuid`
  assert.equal(afterCount[0].cnt, 0)
})
