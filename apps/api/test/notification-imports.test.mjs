import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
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

const password = 'Temporary notification-imports test credential'
const emailA = `ni-test-a-${randomUUID()}@example.test`
const emailB = `ni-test-b-${randomUUID()}@example.test`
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
      await db.$executeRaw`DELETE FROM notification_imports WHERE user_id = ANY(${createdUserIds}::uuid[])`.catch(() => {})
      await db.$executeRaw`DELETE FROM transactions WHERE user_id = ANY(${createdUserIds}::uuid[])`.catch(() => {})
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }
  } finally {
    await db.$disconnect()
  }
})

function sha256(input) {
  return createHash('sha256').update(input, 'utf8').digest('hex')
}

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

async function createAccount(auth, { name, type = 'BANK', initialBalanceVnd = 1000000 }) {
  const res = await call('/api/accounts', {
    method: 'POST',
    body: { name, type, initialBalanceVnd },
    ...auth,
  })
  assert.equal(res.status, 201)
  return res.json()
}

async function getAccount(readAuth, accountId) {
  const res = await call('/api/accounts', readAuth)
  assert.equal(res.status, 200)
  const data = await res.json()
  const found = data.accounts.find((a) => a.id === accountId)
  assert.ok(found, `Account ${accountId} must exist`)
  return found
}

async function getSystemCategories(readAuth) {
  const res = await call('/api/categories', readAuth)
  assert.equal(res.status, 200)
  const data = await res.json()
  const salary = data.categories.find((c) => c.code === 'salary' && c.type === 'INCOME')
  const food = data.categories.find((c) => c.code === 'food' && c.type === 'EXPENSE')
  assert.ok(salary, 'salary system category must exist')
  assert.ok(food, 'food system category must exist')
  return { salary, food }
}

test('[ni-01] PostgreSQL schema defines notification_imports table, enums, unique(user_id, raw_hash), CHECK, FKs, and index', async () => {
  const cols = await db.$queryRaw`
    SELECT column_name, data_type, udt_name, character_maximum_length, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notification_imports'
  `
  const colMap = new Map(cols.map((c) => [c.column_name, c]))
  assert.ok(colMap.size > 0, 'notification_imports table must exist')

  const expectedCols = [
    ['id', 'uuid', null, 'NO'],
    ['user_id', 'uuid', null, 'NO'],
    ['package_name', 'character varying', 120, 'NO'],
    ['raw_hash', 'character', 64, 'NO'],
    ['parsed_amount_vnd', 'bigint', null, 'NO'],
    ['parsed_type', 'USER-DEFINED', null, 'NO'],
    ['parsed_merchant', 'character varying', 160, 'YES'],
    ['occurred_at', 'timestamp with time zone', null, 'NO'],
    ['status', 'USER-DEFINED', null, 'NO'],
    ['transaction_id', 'uuid', null, 'YES'],
    ['created_at', 'timestamp with time zone', null, 'NO'],
  ]
  for (const [col, dataType, maxLen, nullable] of expectedCols) {
    const actual = colMap.get(col)
    assert.ok(actual, `notification_imports.${col} must exist`)
    assert.equal(actual.data_type, dataType, `notification_imports.${col} data_type`)
    if (maxLen !== null) assert.equal(Number(actual.character_maximum_length), maxLen, `notification_imports.${col} max length`)
    assert.equal(actual.is_nullable, nullable, `notification_imports.${col} nullability`)
  }

  const statusRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${colMap.get('status').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(statusRows.map((r) => r.enumlabel).sort(), ['CONFIRMED', 'IGNORED', 'PENDING'])

  const parsedTypeRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${colMap.get('parsed_type').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(parsedTypeRows.map((r) => r.enumlabel).sort(), ['EXPENSE', 'INCOME'])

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
      AND src.relname = 'notification_imports'
  `
  const findFk = (col, refTable) => fks.find((row) => row.column_name === col && row.ref_table === refTable)

  const userFk = findFk('user_id', 'users')
  assert.ok(userFk, 'notification_imports.user_id FK -> users must exist')
  assert.equal(userFk.delete_action, 'c', 'notification_imports.user_id must ON DELETE CASCADE')

  const txFk = findFk('transaction_id', 'transactions')
  assert.ok(txFk, 'notification_imports.transaction_id FK -> transactions must exist')
  assert.equal(txFk.delete_action, 'n', 'notification_imports.transaction_id must ON DELETE SET NULL')

  const indexes = await db.$queryRaw`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'notification_imports'
  `
  const defs = indexes.map((i) => i.indexdef.toLowerCase())
  assert.ok(
    defs.some((d) => d.includes('unique') && d.includes('(user_id, raw_hash)')),
    `Expected UNIQUE index on (user_id, raw_hash), got: ${defs.join('; ')}`,
  )
  assert.ok(
    defs.some((d) => d.includes('(user_id, status, occurred_at desc')),
    `Expected index on (user_id, status, occurred_at DESC), got: ${defs.join('; ')}`,
  )

  await assert.rejects(() =>
    db.$executeRaw`
      INSERT INTO notification_imports (id, user_id, package_name, raw_hash, parsed_amount_vnd, parsed_type, occurred_at)
      VALUES (${randomUUID()}::uuid, ${userA.id}::uuid, 'com.vnpay.bidv', ${sha256('zero-check')}, 0, 'EXPENSE'::"CategoryType", NOW())
    `,
    'SQL CHECK (parsed_amount_vnd > 0) must reject 0',
  )
})

test('[ni-01] @so-tien/shared/notification-imports exports valid Zod v4 contracts', async () => {
  const shared = await import('@so-tien/shared/notification-imports')

  assert.deepEqual([...shared.SUPPORTED_BANK_PACKAGES], [
    'com.vnpay.bidv',
    'com.vietinbank.ipay',
    'vn.com.techcombank.bb.app',
    'com.mservice.momotransfer',
  ])

  const validHash = sha256('sample-hash')
  assert.equal(shared.rawHashSchema.safeParse(validHash).success, true)
  assert.equal(shared.rawHashSchema.safeParse(validHash.toUpperCase()).success, false)
  assert.equal(shared.rawHashSchema.safeParse('abc123').success, false)

  const nowIso = new Date().toISOString()
  assert.equal(
    shared.createNotificationImportRequestSchema.safeParse({
      packageName: 'com.vnpay.bidv',
      rawHash: validHash,
      parsedAmountVnd: 150000,
      parsedType: 'EXPENSE',
      parsedMerchant: 'Highlands Coffee',
      occurredAt: nowIso,
    }).success,
    true,
  )
  assert.equal(
    shared.createNotificationImportRequestSchema.safeParse({
      packageName: 'com.vnpay.bidv',
      rawHash: validHash,
      parsedAmountVnd: 150000,
      parsedType: 'EXPENSE',
      occurredAt: nowIso,
      unexpected: true,
    }).success,
    false,
  )

  const sampleItem = {
    id: randomUUID(),
    userId: randomUUID(),
    packageName: 'com.mservice.momotransfer',
    rawHash: validHash,
    parsedAmountVnd: 45000,
    parsedType: 'EXPENSE',
    parsedMerchant: 'Phúc Long',
    occurredAt: nowIso,
    status: 'PENDING',
    transactionId: null,
    createdAt: nowIso,
  }
  assert.equal(shared.notificationImportSchema.safeParse(sampleItem).success, true)
  assert.equal(
    shared.createNotificationImportResponseSchema.safeParse({ notificationImport: sampleItem, deduplicated: false }).success,
    true,
  )
  assert.equal(
    shared.notificationImportsListResponseSchema.safeParse({ notificationImports: [sampleItem] }).success,
    true,
  )
  assert.equal(
    shared.confirmNotificationImportRequestSchema.safeParse({ accountId: randomUUID(), categoryId: randomUUID() }).success,
    true,
  )
  assert.equal(
    shared.ignoreNotificationImportResponseSchema.safeParse({ notificationImport: { ...sampleItem, status: 'IGNORED' } }).success,
    true,
  )
  assert.equal(shared.notificationImportErrorCodeSchema.safeParse('CONFLICT').success, true)
})

test('[ni-01] POST/GET/confirm/ignore /api/notification-imports deduplicate idempotently and confirm atomically with balance update', async () => {
  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const authB = { token: tokenB }
  const { salary, food } = await getSystemCategories(readA)

  const accA = await createAccount(authA, { name: 'Bank Sync A', type: 'BANK', initialBalanceVnd: 3000000 })
  const sharedHash = sha256(`bidv-expense-${randomUUID()}`)

  const createPayload = {
    packageName: 'com.vnpay.bidv',
    rawHash: sharedHash,
    parsedAmountVnd: 180000,
    parsedType: 'EXPENSE',
    parsedMerchant: 'Highlands Coffee',
    occurredAt: '2026-05-10T08:30:00.000Z',
  }

  const create1 = await call('/api/notification-imports', { method: 'POST', body: createPayload, ...authA })
  assert.equal(create1.status, 201)
  assert.match(create1.headers.get('cache-control') ?? '', /no-store/i)
  const created1 = await create1.json()
  assert.equal(created1.deduplicated, false)
  assert.equal(created1.notificationImport.status, 'PENDING')
  assert.equal(created1.notificationImport.transactionId, null)
  assert.equal(created1.notificationImport.parsedAmountVnd, 180000)

  const createDup = await call('/api/notification-imports', { method: 'POST', body: createPayload, ...authA })
  assert.equal(createDup.status, 200, 'Duplicate (userId, rawHash) must return 200 instead of 500')
  const dupData = await createDup.json()
  assert.equal(dupData.deduplicated, true)
  assert.equal(dupData.notificationImport.id, created1.notificationImport.id)

  const createOtherUser = await call('/api/notification-imports', { method: 'POST', body: createPayload, ...authB })
  assert.equal(createOtherUser.status, 201, 'Same rawHash for a different user must insert independently')
  assert.equal((await createOtherUser.json()).deduplicated, false)

  const incomeImportRes = await call('/api/notification-imports', {
    method: 'POST',
    body: {
      packageName: 'vn.com.techcombank.bb.app',
      rawHash: sha256(`tcb-income-${randomUUID()}`),
      parsedAmountVnd: 500000,
      parsedType: 'INCOME',
      parsedMerchant: 'Hoàn tiền đối tác',
      occurredAt: '2026-05-10T09:00:00.000Z',
    },
    ...authA,
  })
  assert.equal(incomeImportRes.status, 201)
  const incomeImport = (await incomeImportRes.json()).notificationImport

  const ignoreImportRes = await call('/api/notification-imports', {
    method: 'POST',
    body: {
      packageName: 'com.mservice.momotransfer',
      rawHash: sha256(`momo-ignore-${randomUUID()}`),
      parsedAmountVnd: 50000,
      parsedType: 'EXPENSE',
      parsedMerchant: 'Giao dịch bỏ qua',
      occurredAt: '2026-05-10T09:15:00.000Z',
    },
    ...authA,
  })
  assert.equal(ignoreImportRes.status, 201)
  const ignoreImport = (await ignoreImportRes.json()).notificationImport

  const pendingListRes = await call('/api/notification-imports', readA)
  assert.equal(pendingListRes.status, 200)
  const pendingIds = (await pendingListRes.json()).notificationImports.map((i) => i.id)
  assert.ok(pendingIds.includes(created1.notificationImport.id))
  assert.ok(pendingIds.includes(incomeImport.id))
  assert.ok(pendingIds.includes(ignoreImport.id))

  const confirmExpRes = await call(`/api/notification-imports/${created1.notificationImport.id}/confirm`, {
    method: 'POST',
    body: { accountId: accA.id, categoryId: food.id, title: 'Cà phê sáng BIDV', note: 'Tự động nhập' },
    ...authA,
  })
  assert.equal(confirmExpRes.status, 200)
  const confirmedExp = await confirmExpRes.json()
  assert.equal(confirmedExp.notificationImport.status, 'CONFIRMED')
  assert.equal(confirmedExp.notificationImport.transactionId, confirmedExp.transaction.id)
  assert.equal(confirmedExp.transaction.source, 'BANK_NOTIFICATION')
  assert.equal(confirmedExp.transaction.type, 'EXPENSE')
  assert.equal(confirmedExp.transaction.amountVnd, 180000)
  assert.equal(confirmedExp.transaction.accountId, accA.id)
  assert.equal(confirmedExp.transaction.categoryId, food.id)
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 2820000)

  const confirmIncRes = await call(`/api/notification-imports/${incomeImport.id}/confirm`, {
    method: 'POST',
    body: { accountId: accA.id, categoryId: salary.id },
    ...authA,
  })
  assert.equal(confirmIncRes.status, 200)
  const confirmedInc = await confirmIncRes.json()
  assert.equal(confirmedInc.notificationImport.status, 'CONFIRMED')
  assert.equal(confirmedInc.transaction.source, 'BANK_NOTIFICATION')
  assert.equal(confirmedInc.transaction.type, 'INCOME')
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 3320000)

  const ignoreRes = await call(`/api/notification-imports/${ignoreImport.id}/ignore`, {
    method: 'POST',
    ...authA,
  })
  assert.equal(ignoreRes.status, 200)
  const ignored = await ignoreRes.json()
  assert.equal(ignored.notificationImport.status, 'IGNORED')
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 3320000)

  const confirmedList = await (await call('/api/notification-imports?status=CONFIRMED', readA)).json()
  assert.ok(confirmedList.notificationImports.some((i) => i.id === created1.notificationImport.id))
  const ignoredList = await (await call('/api/notification-imports?status=IGNORED', readA)).json()
  assert.ok(ignoredList.notificationImports.some((i) => i.id === ignoreImport.id))
  const pendingAfter = await (await call('/api/notification-imports', readA)).json()
  assert.ok(!pendingAfter.notificationImports.some((i) => i.id === created1.notificationImport.id))
  assert.ok(!pendingAfter.notificationImports.some((i) => i.id === ignoreImport.id))
})

test('[tx-02] Confirming or ignoring a non-PENDING notification import returns 409 CONFLICT without double balance update', async () => {
  const cookieA = await ensureUserASession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const { salary, food } = await getSystemCategories(readA)

  const accA = await createAccount(authA, { name: 'Conflict NI Acc', type: 'BANK', initialBalanceVnd: 1000000 })

  const item1 = (await (await call('/api/notification-imports', {
    method: 'POST',
    body: {
      packageName: 'com.vietinbank.ipay',
      rawHash: sha256(`conflict-confirm-${randomUUID()}`),
      parsedAmountVnd: 100000,
      parsedType: 'EXPENSE',
      parsedMerchant: 'GrabFood',
      occurredAt: '2026-05-11T12:00:00.000Z',
    },
    ...authA,
  })).json()).notificationImport

  await assertError(
    await call(`/api/notification-imports/${item1.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: salary.id },
      ...authA,
    }),
    400,
    'INVALID_REQUEST',
  )
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 1000000)

  const [c1, c2] = await Promise.all([
    call(`/api/notification-imports/${item1.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: food.id },
      ...authA,
    }),
    call(`/api/notification-imports/${item1.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: food.id },
      ...authA,
    }),
  ])
  assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [200, 409])
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 900000, 'Concurrent confirm must only apply balance once')

  await assertError(
    await call(`/api/notification-imports/${item1.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: food.id },
      ...authA,
    }),
    409,
    'CONFLICT',
  )
  await assertError(
    await call(`/api/notification-imports/${item1.id}/ignore`, { method: 'POST', ...authA }),
    409,
    'CONFLICT',
  )

  const item2 = (await (await call('/api/notification-imports', {
    method: 'POST',
    body: {
      packageName: 'com.vnpay.bidv',
      rawHash: sha256(`conflict-ignore-${randomUUID()}`),
      parsedAmountVnd: 70000,
      parsedType: 'EXPENSE',
      parsedMerchant: 'Ignore Once',
      occurredAt: '2026-05-11T13:00:00.000Z',
    },
    ...authA,
  })).json()).notificationImport

  assert.equal((await call(`/api/notification-imports/${item2.id}/ignore`, { method: 'POST', ...authA })).status, 200)
  await assertError(
    await call(`/api/notification-imports/${item2.id}/ignore`, { method: 'POST', ...authA }),
    409,
    'CONFLICT',
  )
  await assertError(
    await call(`/api/notification-imports/${item2.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: food.id },
      ...authA,
    }),
    409,
    'CONFLICT',
  )
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 900000)
})

test('[tx-03] Auth (401), Cookie CSRF (403), cross-user isolation (404), and foreign/deleted account or category rejection on notification imports', async () => {
  const dummyId = randomUUID()
  await assertError(await call('/api/notification-imports'), 401, 'UNAUTHENTICATED')
  await assertError(
    await call('/api/notification-imports', {
      method: 'POST',
      body: {
        packageName: 'com.vnpay.bidv',
        rawHash: sha256('unauth'),
        parsedAmountVnd: 10000,
        parsedType: 'EXPENSE',
        occurredAt: new Date().toISOString(),
      },
      origin: webOrigin,
    }),
    401,
    'UNAUTHENTICATED',
  )
  await assertError(
    await call(`/api/notification-imports/${dummyId}/confirm`, {
      method: 'POST',
      body: { accountId: dummyId },
      origin: webOrigin,
    }),
    401,
    'UNAUTHENTICATED',
  )
  await assertError(
    await call(`/api/notification-imports/${dummyId}/ignore`, { method: 'POST', origin: webOrigin }),
    401,
    'UNAUTHENTICATED',
  )

  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const authB = { token: tokenB }
  const { food } = await getSystemCategories(readA)

  const accA = await createAccount(authA, { name: 'NI Iso Acc A', type: 'BANK', initialBalanceVnd: 600000 })
  const accADeleted = await createAccount(authA, { name: 'NI Deleted Acc A', type: 'CASH', initialBalanceVnd: 100000 })
  assert.equal((await call(`/api/accounts/${accADeleted.id}`, { method: 'DELETE', ...authA })).status, 200)

  const accB = await createAccount(authB, { name: 'NI Iso Acc B', type: 'BANK', initialBalanceVnd: 700000 })
  const catB = await (await call('/api/categories', {
    method: 'POST',
    body: { name: 'Private Cat B NI', type: 'EXPENSE', icon: 'Tag', color: 'amber' },
    ...authB,
  })).json()

  const importA = (await (await call('/api/notification-imports', {
    method: 'POST',
    body: {
      packageName: 'com.vnpay.bidv',
      rawHash: sha256(`iso-a-${randomUUID()}`),
      parsedAmountVnd: 90000,
      parsedType: 'EXPENSE',
      parsedMerchant: 'Private Import A',
      occurredAt: '2026-05-12T10:00:00.000Z',
    },
    ...authA,
  })).json()).notificationImport

  for (const badOrigin of [undefined, 'https://evil.example']) {
    await assertError(
      await call('/api/notification-imports', {
        method: 'POST',
        body: {
          packageName: 'com.vnpay.bidv',
          rawHash: sha256(`csrf-${randomUUID()}`),
          parsedAmountVnd: 10000,
          parsedType: 'EXPENSE',
          occurredAt: '2026-05-12T10:00:00.000Z',
        },
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/notification-imports/${importA.id}/confirm`, {
        method: 'POST',
        body: { accountId: accA.id, categoryId: food.id },
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/notification-imports/${importA.id}/ignore`, {
        method: 'POST',
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
  }

  const listB = await (await call('/api/notification-imports', authB)).json()
  assert.ok(!listB.notificationImports.some((i) => i.id === importA.id), 'userB must not see userA notification import')

  await assertError(
    await call(`/api/notification-imports/${importA.id}/confirm`, {
      method: 'POST',
      body: { accountId: accB.id, categoryId: food.id },
      ...authB,
    }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/notification-imports/${importA.id}/ignore`, { method: 'POST', ...authB }),
    404,
    'NOT_FOUND',
  )

  await assertError(
    await call(`/api/notification-imports/${importA.id}/confirm`, {
      method: 'POST',
      body: { accountId: accB.id, categoryId: food.id },
      ...authA,
    }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/notification-imports/${importA.id}/confirm`, {
      method: 'POST',
      body: { accountId: accADeleted.id, categoryId: food.id },
      ...authA,
    }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/notification-imports/${importA.id}/confirm`, {
      method: 'POST',
      body: { accountId: accA.id, categoryId: catB.id },
      ...authA,
    }),
    404,
    'NOT_FOUND',
  )

  const pendingA = await (await call('/api/notification-imports', readA)).json()
  assert.ok(pendingA.notificationImports.some((i) => i.id === importA.id), 'Rejected confirms must leave importA PENDING')
  assert.equal((await getAccount(readA, accA.id)).currentBalanceVnd, 600000)
})
