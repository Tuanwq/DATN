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

const password = 'Temporary accounts-categories test credential'
const emailA = `acct-cat-test-a-${randomUUID()}@example.test`
const emailB = `acct-cat-test-b-${randomUUID()}@example.test`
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

test('[CHK-01-01] PostgreSQL schema defines accounts, categories, enums, CASCADE FKs, and default_account_id ON DELETE SET NULL', async () => {
  const accountCols = await db.$queryRaw`
    SELECT column_name, data_type, udt_name, character_maximum_length, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'accounts'
  `
  const accMap = new Map(accountCols.map((c) => [c.column_name, c]))
  assert.ok(accMap.size > 0, 'accounts table must exist')

  const expectedAccCols = [
    ['id', 'uuid', null, 'NO'],
    ['user_id', 'uuid', null, 'NO'],
    ['name', 'character varying', 80, 'NO'],
    ['type', 'USER-DEFINED', null, 'NO'],
    ['reference', 'character varying', 64, 'YES'],
    ['initial_balance_vnd', 'bigint', null, 'NO'],
    ['current_balance_vnd', 'bigint', null, 'NO'],
    ['is_archived', 'boolean', null, 'NO'],
    ['version', 'integer', null, 'NO'],
    ['updated_at', 'timestamp with time zone', null, 'NO'],
    ['deleted_at', 'timestamp with time zone', null, 'YES'],
  ]
  for (const [col, dataType, maxLen, nullable] of expectedAccCols) {
    const actual = accMap.get(col)
    assert.ok(actual, `accounts.${col} must exist`)
    assert.equal(actual.data_type, dataType, `accounts.${col} data_type`)
    if (maxLen !== null) assert.equal(Number(actual.character_maximum_length), maxLen, `accounts.${col} max length`)
    assert.equal(actual.is_nullable, nullable, `accounts.${col} nullability`)
  }

  const categoryCols = await db.$queryRaw`
    SELECT column_name, data_type, udt_name, character_maximum_length, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'categories'
  `
  const catMap = new Map(categoryCols.map((c) => [c.column_name, c]))
  assert.ok(catMap.size > 0, 'categories table must exist')

  const expectedCatCols = [
    ['id', 'uuid', null, 'NO'],
    ['user_id', 'uuid', null, 'YES'],
    ['code', 'character varying', 40, 'NO'],
    ['name', 'character varying', 80, 'NO'],
    ['type', 'USER-DEFINED', null, 'NO'],
    ['icon', 'character varying', 40, 'NO'],
    ['color', 'character varying', 16, 'NO'],
    ['is_system', 'boolean', null, 'NO'],
    ['sort_order', 'integer', null, 'NO'],
  ]
  for (const [col, dataType, maxLen, nullable] of expectedCatCols) {
    const actual = catMap.get(col)
    assert.ok(actual, `categories.${col} must exist`)
    assert.equal(actual.data_type, dataType, `categories.${col} data_type`)
    if (maxLen !== null) assert.equal(Number(actual.character_maximum_length), maxLen, `categories.${col} max length`)
    assert.equal(actual.is_nullable, nullable, `categories.${col} nullability`)
  }

  const accountEnumRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${accMap.get('type').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(accountEnumRows.map((r) => r.enumlabel).sort(), ['BANK', 'CASH', 'E_WALLET', 'SAVINGS'])

  const categoryEnumRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${catMap.get('type').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(categoryEnumRows.map((r) => r.enumlabel).sort(), ['EXPENSE', 'INCOME'])

  const fks = await db.$queryRaw`
    SELECT
      src.relname AS table_name,
      a.attname AS column_name,
      ref.relname AS ref_table,
      con.confdeltype::text AS delete_action
    FROM pg_constraint con
    JOIN pg_class src ON src.oid = con.conrelid
    JOIN pg_class ref ON ref.oid = con.confrelid
    JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = ANY(con.conkey)
    WHERE con.contype = 'f'
      AND src.relname IN ('accounts', 'categories', 'user_profiles')
  `
  const findFk = (table, col, refTable) =>
    fks.find((row) => row.table_name === table && row.column_name === col && row.ref_table === refTable)

  const accUserFk = findFk('accounts', 'user_id', 'users')
  assert.ok(accUserFk, 'accounts.user_id FK -> users must exist')
  assert.equal(accUserFk.delete_action, 'c', 'accounts.user_id must ON DELETE CASCADE')

  const catUserFk = findFk('categories', 'user_id', 'users')
  assert.ok(catUserFk, 'categories.user_id FK -> users must exist')
  assert.equal(catUserFk.delete_action, 'c', 'categories.user_id must ON DELETE CASCADE')

  const profileDefaultAccFk = findFk('user_profiles', 'default_account_id', 'accounts')
  assert.ok(profileDefaultAccFk, 'user_profiles.default_account_id FK -> accounts must exist')
  assert.equal(profileDefaultAccFk.delete_action, 'n', 'user_profiles.default_account_id must ON DELETE SET NULL')

  const fkUser = await db.user.create({
    data: { email: `acct-cat-fk-${randomUUID()}@example.test`, passwordHash: null },
    select: { id: true },
  })
  createdUserIds.push(fkUser.id)

  await assert.rejects(() =>
    db.$executeRaw`
      INSERT INTO accounts (id, user_id, name, type)
      VALUES (${randomUUID()}::uuid, ${fkUser.id}::uuid, 'Invalid Enum', 'CRYPTO'::"AccountType")
    `,
  )
  await assert.rejects(() =>
    db.$executeRaw`
      INSERT INTO categories (id, user_id, code, name, type, icon, color)
      VALUES (${randomUUID()}::uuid, ${fkUser.id}::uuid, 'bad-enum', 'Bad', 'TRANSFER'::"CategoryType", 'Tag', 'green')
    `,
  )

  const tempAccId = randomUUID()
  await db.$executeRaw`
    INSERT INTO accounts (id, user_id, name, type, initial_balance_vnd, current_balance_vnd)
    VALUES (${tempAccId}::uuid, ${fkUser.id}::uuid, 'Temp Default', 'CASH'::"AccountType", 1000, 1000)
  `
  await db.$executeRaw`
    INSERT INTO user_profiles (user_id, default_account_id)
    VALUES (${fkUser.id}::uuid, ${tempAccId}::uuid)
  `
  await db.$executeRaw`DELETE FROM accounts WHERE id = ${tempAccId}::uuid`
  const profileAfterHardDelete = await db.$queryRaw`
    SELECT default_account_id FROM user_profiles WHERE user_id = ${fkUser.id}::uuid
  `
  assert.equal(profileAfterHardDelete[0].default_account_id, null)

  const cascadeAccId = randomUUID()
  const cascadeCatId = randomUUID()
  await db.$executeRaw`
    INSERT INTO accounts (id, user_id, name, type)
    VALUES (${cascadeAccId}::uuid, ${fkUser.id}::uuid, 'Cascade Acc', 'BANK'::"AccountType")
  `
  await db.$executeRaw`
    INSERT INTO categories (id, user_id, code, name, type, icon, color, is_system, sort_order)
    VALUES (${cascadeCatId}::uuid, ${fkUser.id}::uuid, 'cascade-cat', 'Cascade Cat', 'EXPENSE'::"CategoryType", 'Tag', 'blue', false, 15)
  `
  await db.user.delete({ where: { id: fkUser.id } })
  const remainingAcc = await db.$queryRaw`SELECT COUNT(*)::int AS cnt FROM accounts WHERE user_id = ${fkUser.id}::uuid`
  const remainingCat = await db.$queryRaw`SELECT COUNT(*)::int AS cnt FROM categories WHERE user_id = ${fkUser.id}::uuid`
  assert.equal(remainingAcc[0].cnt, 0)
  assert.equal(remainingCat[0].cnt, 0)
})

test('[CHK-01-02] Seeded categories table contains exactly 9 default system categories with zero duplicates', async () => {
  const rows = await db.$queryRaw`
    SELECT id::text AS id, user_id, code, name, type::text AS type, icon, color, is_system, sort_order
    FROM categories
    WHERE is_system = true AND user_id IS NULL
    ORDER BY sort_order ASC, code ASC
  `
  const allSystem = await db.$queryRaw`SELECT COUNT(*)::int AS cnt FROM categories WHERE is_system = true`
  assert.equal(allSystem[0].cnt, 9, 'Total is_system = true rows must be 9')
  assert.equal(rows.length, 9, 'Must have exactly 9 system categories with user_id IS NULL')

  const codes = rows.map((r) => r.code)
  assert.equal(new Set(codes).size, 9, 'System category codes must have zero duplicates')

  const expectedByCode = {
    salary: 'INCOME',
    freelance: 'INCOME',
    housing: 'EXPENSE',
    food: 'EXPENSE',
    shopping: 'EXPENSE',
    transport: 'EXPENSE',
    utilities: 'EXPENSE',
    health: 'EXPENSE',
    leisure: 'EXPENSE',
  }
  assert.deepEqual([...codes].sort(), Object.keys(expectedByCode).sort())
  for (const row of rows) {
    assert.equal(row.type, expectedByCode[row.code], `Type mismatch for system category ${row.code}`)
    assert.equal(row.is_system, true)
    assert.equal(row.user_id, null)
  }
})

test('[CHK-01-03] POST and GET /api/accounts support all 4 wallet types, client UUIDs, conflict detection, and totalBalanceVnd on Web Cookie and Android Bearer', async () => {
  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()

  const transports = [
    { label: 'Web Cookie', user: userA, auth: { cookie: cookieA, origin: webOrigin }, readAuth: { cookie: cookieA } },
    { label: 'Android Bearer', user: userB, auth: { token: tokenB }, readAuth: { token: tokenB } },
  ]

  for (const { label, user, auth, readAuth } of transports) {
    const clientUuid = randomUUID()
    const specs = [
      { id: clientUuid, name: `${label} Tiền mặt`, type: 'CASH', reference: 'Ví da', initialBalanceVnd: 150000 },
      { name: `${label} Ngân hàng`, type: 'BANK', reference: 'VCB 1234', initialBalanceVnd: 2000000 },
      { name: `${label} Ví điện tử`, type: 'E_WALLET', reference: 'MoMo', initialBalanceVnd: 500000 },
      { name: `${label} Tiết kiệm`, type: 'SAVINGS', reference: null, initialBalanceVnd: 1000000 },
    ]

    const createdIds = []
    for (const payload of specs) {
      const res = await call('/api/accounts', { method: 'POST', body: payload, ...auth })
      assert.equal(res.status, 201, `${label} create ${payload.type} status`)
      const created = await res.json()
      if (payload.id) assert.equal(created.id, payload.id)
      assert.equal(created.userId, user.id)
      assert.equal(created.name, payload.name)
      assert.equal(created.type, payload.type)
      assert.equal(created.reference, payload.reference)
      assert.equal(created.initialBalanceVnd, payload.initialBalanceVnd)
      assert.equal(created.currentBalanceVnd, payload.initialBalanceVnd)
      assert.equal(created.isArchived, false)
      assert.equal(created.version, 1)
      assert.equal(created.deletedAt, null)
      createdIds.push(created.id)
    }

    const dupRes = await call('/api/accounts', {
      method: 'POST',
      body: { id: clientUuid, name: 'Duplicate UUID', type: 'CASH', initialBalanceVnd: 0 },
      ...auth,
    })
    await assertError(dupRes, 409, 'CONFLICT')

    const listRes = await call('/api/accounts', readAuth)
    assert.equal(listRes.status, 200)
    const listData = await listRes.json()
    assert.ok(Array.isArray(listData.accounts))
    for (const id of createdIds) {
      assert.ok(listData.accounts.some((a) => a.id === id), `${label} GET /api/accounts must include ${id}`)
    }
    const expectedSum = listData.accounts.reduce((sum, item) => sum + item.currentBalanceVnd, 0)
    assert.equal(listData.totalBalanceVnd, expectedSum)
    assert.ok(Number.isSafeInteger(listData.totalBalanceVnd))
  }
})

test('[CHK-01-04] PATCH /api/accounts/:id updates fields, reconciles balances, increments version; DELETE soft-deletes and clears default_account_id', async () => {
  const cookieA = await ensureUserASession()

  const createRes = await call('/api/accounts', {
    method: 'POST',
    body: { name: 'Ví đối soát', type: 'CASH', reference: 'Ban đầu', initialBalanceVnd: 100000 },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(createRes.status, 201)
  const created = await createRes.json()
  assert.equal(created.version, 1)

  const patch1Res = await call(`/api/accounts/${created.id}`, {
    method: 'PATCH',
    body: { name: 'Ngân hàng đổi tên', type: 'BANK', reference: 'TCB 8888', isArchived: true },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(patch1Res.status, 200)
  const patch1 = await patch1Res.json()
  assert.equal(patch1.name, 'Ngân hàng đổi tên')
  assert.equal(patch1.type, 'BANK')
  assert.equal(patch1.reference, 'TCB 8888')
  assert.equal(patch1.isArchived, true)
  assert.equal(patch1.initialBalanceVnd, 100000)
  assert.equal(patch1.version, 2)

  const patch2Res = await call(`/api/accounts/${created.id}`, {
    method: 'PATCH',
    body: { currentBalanceVnd: -50000 },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(patch2Res.status, 200)
  const patch2 = await patch2Res.json()
  assert.equal(patch2.currentBalanceVnd, -50000)
  assert.equal(patch2.version, 3)

  const patch3Res = await call(`/api/accounts/${created.id}`, {
    method: 'PATCH',
    body: { currentBalanceVnd: 5000000000, isArchived: false },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(patch3Res.status, 200)
  const patch3 = await patch3Res.json()
  assert.equal(patch3.currentBalanceVnd, 5000000000)
  assert.equal(patch3.isArchived, false)
  assert.equal(patch3.version, 4)

  const profileBeforeRes = await call('/api/profile', { cookie: cookieA })
  assert.equal(profileBeforeRes.status, 200)
  await db.$executeRaw`
    UPDATE user_profiles SET default_account_id = ${created.id}::uuid WHERE user_id = ${userA.id}::uuid
  `
  const profileWithDefault = await (await call('/api/profile', { cookie: cookieA })).json()
  assert.equal(profileWithDefault.defaultAccountId, created.id)

  const deleteRes = await call(`/api/accounts/${created.id}`, {
    method: 'DELETE',
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(deleteRes.status, 200)
  const deleted = await deleteRes.json()
  assert.equal(deleted.id, created.id)
  assert.ok(!Number.isNaN(Date.parse(deleted.deletedAt)), 'deletedAt must be ISO datetime')

  const dbRow = await db.$queryRaw`
    SELECT deleted_at FROM accounts WHERE id = ${created.id}::uuid
  `
  assert.ok(dbRow[0]?.deleted_at !== null, 'deleted_at must be set in PostgreSQL')

  const listAfter = await (await call('/api/accounts', { cookie: cookieA })).json()
  assert.ok(!listAfter.accounts.some((a) => a.id === created.id), 'Soft-deleted account must be excluded from GET /api/accounts')

  const profileAfter = await (await call('/api/profile', { cookie: cookieA })).json()
  assert.equal(profileAfter.defaultAccountId, null, 'Soft-deleting default account must clear user_profiles.default_account_id')
})

test('[CHK-01-05] GET/POST/PATCH/DELETE /api/categories manage custom categories and protect system categories with 403', async () => {
  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()

  const listInitialRes = await call('/api/categories', { cookie: cookieA })
  assert.equal(listInitialRes.status, 200)
  const listInitial = await listInitialRes.json()
  const systemCats = listInitial.categories.filter((c) => c.isSystem)
  assert.equal(systemCats.length, 9, 'GET /api/categories must include all 9 system categories')

  const listBRes = await call('/api/categories', { token: tokenB })
  assert.equal(listBRes.status, 200)
  assert.equal((await listBRes.json()).categories.filter((c) => c.isSystem).length, 9)

  const createRes = await call('/api/categories', {
    method: 'POST',
    body: { name: 'Cà phê sáng', type: 'EXPENSE', icon: 'Coffee', color: 'amber' },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(createRes.status, 201)
  const custom = await createRes.json()
  assert.equal(custom.isSystem, false)
  assert.equal(custom.userId, userA.id)
  assert.equal(custom.name, 'Cà phê sáng')
  assert.equal(custom.type, 'EXPENSE')
  assert.equal(custom.icon, 'Coffee')
  assert.equal(custom.color, 'amber')
  assert.match(custom.code, /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/)
  assert.equal(typeof custom.sortOrder, 'number')

  const listAfterCreate = await (await call('/api/categories', { cookie: cookieA })).json()
  assert.ok(listAfterCreate.categories.some((c) => c.id === custom.id))

  const patchRes = await call(`/api/categories/${custom.id}`, {
    method: 'PATCH',
    body: { name: 'Thưởng dự án', type: 'INCOME', icon: 'Gift', color: 'blue', sortOrder: 42 },
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(patchRes.status, 200)
  const updated = await patchRes.json()
  assert.equal(updated.name, 'Thưởng dự án')
  assert.equal(updated.type, 'INCOME')
  assert.equal(updated.icon, 'Gift')
  assert.equal(updated.color, 'blue')
  assert.equal(updated.sortOrder, 42)

  const salaryCat = systemCats.find((c) => c.code === 'salary')
  assert.ok(salaryCat, 'salary system category must exist')

  await assertError(
    await call(`/api/categories/${salaryCat.id}`, {
      method: 'PATCH',
      body: { name: 'Hacked Salary' },
      cookie: cookieA,
      origin: webOrigin,
    }),
    403,
    'FORBIDDEN',
  )
  await assertError(
    await call(`/api/categories/${salaryCat.id}`, {
      method: 'DELETE',
      cookie: cookieA,
      origin: webOrigin,
    }),
    403,
    'FORBIDDEN',
  )

  const salaryInDb = await db.$queryRaw`SELECT name, is_system FROM categories WHERE id = ${salaryCat.id}::uuid`
  assert.equal(salaryInDb.length, 1)
  assert.equal(salaryInDb[0].name, salaryCat.name)
  assert.equal(salaryInDb[0].is_system, true)

  const deleteRes = await call(`/api/categories/${custom.id}`, {
    method: 'DELETE',
    cookie: cookieA,
    origin: webOrigin,
  })
  assert.equal(deleteRes.status, 200)
  assert.deepEqual(await deleteRes.json(), { id: custom.id })

  const listAfterDelete = await (await call('/api/categories', { cookie: cookieA })).json()
  assert.ok(!listAfterDelete.categories.some((c) => c.id === custom.id))
})

test('[CHK-01-06] Auth (401), Cookie Origin CSRF (403), and cross-user isolation (404) are enforced on /api/accounts* and /api/categories*', async () => {
  const dummyId = randomUUID()
  await assertError(await call('/api/accounts'), 401, 'UNAUTHENTICATED')
  await assertError(await call('/api/accounts', { method: 'POST', body: { name: 'NoAuth', type: 'CASH' }, origin: webOrigin }), 401, 'UNAUTHENTICATED')
  await assertError(await call(`/api/accounts/${dummyId}`, { method: 'PATCH', body: { name: 'NoAuth' }, origin: webOrigin }), 401, 'UNAUTHENTICATED')
  await assertError(await call(`/api/accounts/${dummyId}`, { method: 'DELETE', origin: webOrigin }), 401, 'UNAUTHENTICATED')
  await assertError(await call('/api/categories'), 401, 'UNAUTHENTICATED')
  await assertError(await call('/api/categories', { method: 'POST', body: { name: 'NoAuth', type: 'EXPENSE' }, origin: webOrigin }), 401, 'UNAUTHENTICATED')
  await assertError(await call(`/api/categories/${dummyId}`, { method: 'PATCH', body: { name: 'NoAuth' }, origin: webOrigin }), 401, 'UNAUTHENTICATED')
  await assertError(await call(`/api/categories/${dummyId}`, { method: 'DELETE', origin: webOrigin }), 401, 'UNAUTHENTICATED')

  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()

  const accA = await (await call('/api/accounts', {
    method: 'POST',
    body: { name: 'Private Wallet A', type: 'BANK', initialBalanceVnd: 777000 },
    cookie: cookieA,
    origin: webOrigin,
  })).json()
  assert.ok(accA.id)

  const catA = await (await call('/api/categories', {
    method: 'POST',
    body: { name: 'Private Category A', type: 'EXPENSE', icon: 'Tag', color: 'rose' },
    cookie: cookieA,
    origin: webOrigin,
  })).json()
  assert.ok(catA.id)

  const badOrigins = [undefined, 'https://evil.example']
  for (const origin of badOrigins) {
    await assertError(
      await call('/api/accounts', { method: 'POST', body: { name: 'CSRF', type: 'CASH' }, cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/accounts/${accA.id}`, { method: 'PATCH', body: { name: 'CSRF' }, cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/accounts/${accA.id}`, { method: 'DELETE', cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call('/api/categories', { method: 'POST', body: { name: 'CSRF', type: 'EXPENSE' }, cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/categories/${catA.id}`, { method: 'PATCH', body: { name: 'CSRF' }, cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/categories/${catA.id}`, { method: 'DELETE', cookie: cookieA, origin }),
      403,
      'FORBIDDEN',
    )
  }

  const listBAccounts = await (await call('/api/accounts', { token: tokenB })).json()
  assert.ok(!listBAccounts.accounts.some((a) => a.id === accA.id), 'userB must not see userA account')

  const listBCategories = await (await call('/api/categories', { token: tokenB })).json()
  assert.ok(!listBCategories.categories.some((c) => c.id === catA.id), 'userB must not see userA custom category')

  await assertError(
    await call(`/api/accounts/${accA.id}`, { method: 'PATCH', body: { name: 'Stolen' }, token: tokenB }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/accounts/${accA.id}`, { method: 'DELETE', token: tokenB }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/categories/${catA.id}`, { method: 'PATCH', body: { name: 'Stolen' }, token: tokenB }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/categories/${catA.id}`, { method: 'DELETE', token: tokenB }),
    404,
    'NOT_FOUND',
  )

  const listAAccountsAfter = await (await call('/api/accounts', { cookie: cookieA })).json()
  const intactAcc = listAAccountsAfter.accounts.find((a) => a.id === accA.id)
  assert.ok(intactAcc)
  assert.equal(intactAcc.name, 'Private Wallet A')

  const listACategoriesAfter = await (await call('/api/categories', { cookie: cookieA })).json()
  const intactCat = listACategoriesAfter.categories.find((c) => c.id === catA.id)
  assert.ok(intactCat)
  assert.equal(intactCat.name, 'Private Category A')
})

test('[CHK-01-07] @so-tien/shared/accounts and @so-tien/shared/categories export valid Zod schemas', async () => {
  const accountsShared = await import('@so-tien/shared/accounts')
  const categoriesShared = await import('@so-tien/shared/categories')

  const sampleAccount = {
    id: randomUUID(),
    userId: randomUUID(),
    name: 'Ví chính',
    type: 'BANK',
    reference: 'VCB',
    initialBalanceVnd: 1000000,
    currentBalanceVnd: 1200000,
    isArchived: false,
    version: 1,
    updatedAt: new Date().toISOString(),
    deletedAt: null,
  }
  assert.equal(accountsShared.accountSchema.safeParse(sampleAccount).success, true)
  assert.equal(accountsShared.accountsListResponseSchema.safeParse({ accounts: [sampleAccount], totalBalanceVnd: 1200000 }).success, true)
  assert.equal(accountsShared.createAccountRequestSchema.safeParse({ name: 'Tiền mặt', type: 'CASH', initialBalanceVnd: 50000 }).success, true)
  assert.equal(accountsShared.createAccountRequestSchema.safeParse({ name: 'Bad', type: 'CRYPTO' }).success, false)
  assert.equal(accountsShared.updateAccountRequestSchema.safeParse({ currentBalanceVnd: -1000 }).success, true)
  assert.equal(accountsShared.updateAccountRequestSchema.safeParse({}).success, false)

  const sampleCategory = {
    id: randomUUID(),
    userId: null,
    code: 'salary',
    name: 'Lương',
    type: 'INCOME',
    icon: 'Banknote',
    color: 'green',
    isSystem: true,
    sortOrder: 1,
  }
  assert.equal(categoriesShared.categorySchema.safeParse(sampleCategory).success, true)
  assert.equal(categoriesShared.categoriesListResponseSchema.safeParse({ categories: [sampleCategory] }).success, true)
  assert.equal(categoriesShared.createCategoryRequestSchema.safeParse({ name: 'Cà phê', type: 'EXPENSE', icon: 'Coffee', color: 'amber' }).success, true)
  assert.equal(categoriesShared.createCategoryRequestSchema.safeParse({ name: 'Bad', type: 'OTHER' }).success, false)
  assert.equal(categoriesShared.updateCategoryRequestSchema.safeParse({ name: 'Cà phê mới', sortOrder: 12 }).success, true)
  assert.equal(categoriesShared.updateCategoryRequestSchema.safeParse({}).success, false)
})
