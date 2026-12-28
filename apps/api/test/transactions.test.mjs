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

const password = 'Temporary transactions test credential'
const emailA = `tx-test-a-${randomUUID()}@example.test`
const emailB = `tx-test-b-${randomUUID()}@example.test`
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

test('[tx-01] PostgreSQL schema defines transactions table, enums, CHECK constraint, FKs, and indexes', async () => {
  const cols = await db.$queryRaw`
    SELECT column_name, data_type, udt_name, character_maximum_length, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'transactions'
  `
  const colMap = new Map(cols.map((c) => [c.column_name, c]))
  assert.ok(colMap.size > 0, 'transactions table must exist')

  const expectedCols = [
    ['id', 'uuid', null, 'NO'],
    ['user_id', 'uuid', null, 'NO'],
    ['type', 'USER-DEFINED', null, 'NO'],
    ['amount_vnd', 'bigint', null, 'NO'],
    ['title', 'character varying', 160, 'NO'],
    ['note', 'text', null, 'YES'],
    ['occurred_at', 'timestamp with time zone', null, 'NO'],
    ['category_id', 'uuid', null, 'YES'],
    ['account_id', 'uuid', null, 'NO'],
    ['destination_account_id', 'uuid', null, 'YES'],
    ['source', 'USER-DEFINED', null, 'NO'],
    ['exclude_from_ml', 'boolean', null, 'NO'],
    ['version', 'integer', null, 'NO'],
    ['updated_at', 'timestamp with time zone', null, 'NO'],
    ['deleted_at', 'timestamp with time zone', null, 'YES'],
  ]
  for (const [col, dataType, maxLen, nullable] of expectedCols) {
    const actual = colMap.get(col)
    assert.ok(actual, `transactions.${col} must exist`)
    assert.equal(actual.data_type, dataType, `transactions.${col} data_type`)
    if (maxLen !== null) assert.equal(Number(actual.character_maximum_length), maxLen, `transactions.${col} max length`)
    assert.equal(actual.is_nullable, nullable, `transactions.${col} nullability`)
  }

  const txTypeRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${colMap.get('type').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(txTypeRows.map((r) => r.enumlabel).sort(), ['EXPENSE', 'INCOME', 'TRANSFER'])

  const txSourceRows = await db.$queryRaw`
    SELECT e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = ${colMap.get('source').udt_name}
    ORDER BY e.enumsortorder
  `
  assert.deepEqual(txSourceRows.map((r) => r.enumlabel).sort(), [
    'BANK_NOTIFICATION',
    'DEBT_BORROW',
    'DEBT_LEND',
    'DEBT_REPAYMENT',
    'GROUP_SPLIT',
    'INSTANT_PHOTO',
    'MANUAL',
  ])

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
      AND src.relname = 'transactions'
  `
  const findFk = (col, refTable) => fks.find((row) => row.column_name === col && row.ref_table === refTable)

  const userFk = findFk('user_id', 'users')
  assert.ok(userFk, 'transactions.user_id FK -> users must exist')
  assert.equal(userFk.delete_action, 'c', 'transactions.user_id must ON DELETE CASCADE')

  const catFk = findFk('category_id', 'categories')
  assert.ok(catFk, 'transactions.category_id FK -> categories must exist')
  assert.equal(catFk.delete_action, 'r', 'transactions.category_id must ON DELETE RESTRICT')

  const accFk = findFk('account_id', 'accounts')
  assert.ok(accFk, 'transactions.account_id FK -> accounts must exist')
  assert.equal(accFk.delete_action, 'r', 'transactions.account_id must ON DELETE RESTRICT')

  const destFk = findFk('destination_account_id', 'accounts')
  assert.ok(destFk, 'transactions.destination_account_id FK -> accounts must exist')
  assert.equal(destFk.delete_action, 'r', 'transactions.destination_account_id must ON DELETE RESTRICT')

  const indexes = await db.$queryRaw`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'transactions'
  `
  const defs = indexes.map((i) => i.indexdef.toLowerCase())
  assert.ok(
    defs.some((d) => d.includes('(user_id, occurred_at desc')),
    `Expected index on (user_id, occurred_at DESC), got: ${defs.join('; ')}`,
  )
  assert.ok(
    defs.some((d) => d.includes('(user_id, category_id, occurred_at')),
    `Expected index on (user_id, category_id, occurred_at), got: ${defs.join('; ')}`,
  )
  assert.ok(
    defs.some((d) => d.includes('(user_id, updated_at')),
    `Expected index on (user_id, updated_at), got: ${defs.join('; ')}`,
  )

  const cookieA = await ensureUserASession()
  const acc = await createAccount({ cookie: cookieA, origin: webOrigin }, { name: 'Check Constraint Acc', initialBalanceVnd: 10000 })
  await assert.rejects(() =>
    db.$executeRaw`
      INSERT INTO transactions (id, user_id, type, amount_vnd, occurred_at, account_id)
      VALUES (${randomUUID()}::uuid, ${userA.id}::uuid, 'EXPENSE'::"TransactionType", 0, NOW(), ${acc.id}::uuid)
    `,
    'SQL CHECK (amount_vnd > 0) must reject 0',
  )
  await assert.rejects(() =>
    db.$executeRaw`
      INSERT INTO transactions (id, user_id, type, amount_vnd, occurred_at, account_id)
      VALUES (${randomUUID()}::uuid, ${userA.id}::uuid, 'EXPENSE'::"TransactionType", -500, NOW(), ${acc.id}::uuid)
    `,
    'SQL CHECK (amount_vnd > 0) must reject negative amount',
  )
})

test('[tx-01] @so-tien/shared/transactions exports valid Zod v4 contracts', async () => {
  const shared = await import('@so-tien/shared/transactions')

  assert.equal(shared.positiveVndAmountSchema.safeParse(1).success, true)
  assert.equal(shared.positiveVndAmountSchema.safeParse(Number.MAX_SAFE_INTEGER).success, true)
  assert.equal(shared.positiveVndAmountSchema.safeParse(0).success, false)
  assert.equal(shared.positiveVndAmountSchema.safeParse(-100).success, false)
  assert.equal(shared.positiveVndAmountSchema.safeParse(12.5).success, false)

  const acc1 = randomUUID()
  const acc2 = randomUUID()
  const catId = randomUUID()
  const nowIso = new Date().toISOString()

  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'EXPENSE',
      amountVnd: 50000,
      title: 'Phở bò',
      occurredAt: nowIso,
      accountId: acc1,
      categoryId: catId,
    }).success,
    true,
  )
  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'TRANSFER',
      amountVnd: 100000,
      title: 'Chuyển nội bộ',
      occurredAt: nowIso,
      accountId: acc1,
      destinationAccountId: acc2,
    }).success,
    true,
  )
  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'TRANSFER',
      amountVnd: 100000,
      occurredAt: nowIso,
      accountId: acc1,
      destinationAccountId: acc1,
    }).success,
    false,
  )
  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'TRANSFER',
      amountVnd: 100000,
      occurredAt: nowIso,
      accountId: acc1,
      destinationAccountId: acc2,
      categoryId: catId,
    }).success,
    false,
  )
  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'EXPENSE',
      amountVnd: 50000,
      occurredAt: nowIso,
      accountId: acc1,
      destinationAccountId: acc2,
    }).success,
    false,
  )
  assert.equal(
    shared.createTransactionRequestSchema.safeParse({
      type: 'EXPENSE',
      amountVnd: 50000,
      occurredAt: nowIso,
      accountId: acc1,
      unknownExtra: true,
    }).success,
    false,
  )

  assert.equal(shared.updateTransactionRequestSchema.safeParse({}).success, false)
  assert.equal(shared.updateTransactionRequestSchema.safeParse({ amountVnd: 25000 }).success, true)
  assert.equal(shared.updateTransactionRequestSchema.safeParse({ amountVnd: 25000, extra: 1 }).success, false)

  const parsedQuery = shared.transactionsQuerySchema.safeParse({})
  assert.equal(parsedQuery.success, true)
  assert.equal(parsedQuery.data.limit, 20)
  assert.equal(shared.transactionsQuerySchema.safeParse({ limit: 0 }).success, false)
  assert.equal(shared.transactionsQuerySchema.safeParse({ limit: 101 }).success, false)

  const sampleTx = {
    id: randomUUID(),
    userId: randomUUID(),
    type: 'INCOME',
    amountVnd: 12000000,
    title: 'Lương',
    note: null,
    occurredAt: nowIso,
    categoryId: catId,
    accountId: acc1,
    destinationAccountId: null,
    source: 'MANUAL',
    excludeFromMl: false,
    version: 1,
    updatedAt: nowIso,
    deletedAt: null,
  }
  assert.equal(shared.transactionSchema.safeParse(sampleTx).success, true)
  assert.equal(shared.transactionsListResponseSchema.safeParse({ transactions: [sampleTx], nextCursor: null }).success, true)
  assert.equal(shared.deleteTransactionResponseSchema.safeParse({ id: sampleTx.id, deletedAt: nowIso }).success, true)
  assert.equal(shared.transactionErrorCodeSchema.safeParse('INVALID_REQUEST').success, true)
})

test('[tx-01] POST/GET/PATCH/DELETE /api/transactions atomically update account balances for INCOME, EXPENSE, and TRANSFER', async () => {
  const cookieA = await ensureUserASession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const { salary, food } = await getSystemCategories(readA)

  const acc1 = await createAccount(authA, { name: 'Ví chính TX', type: 'BANK', initialBalanceVnd: 1000000 })
  const acc2 = await createAccount(authA, { name: 'Ví phụ TX', type: 'CASH', initialBalanceVnd: 500000 })

  const incomeRes = await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'INCOME',
      amountVnd: 500000,
      title: 'Thưởng tháng',
      note: 'Thưởng quý',
      occurredAt: '2026-05-01T09:00:00.000Z',
      categoryId: salary.id,
      accountId: acc1.id,
    },
    ...authA,
  })
  assert.equal(incomeRes.status, 201)
  assert.match(incomeRes.headers.get('cache-control') ?? '', /no-store/i)
  const incomeTx = await incomeRes.json()
  assert.equal(incomeTx.userId, userA.id)
  assert.equal(incomeTx.type, 'INCOME')
  assert.equal(incomeTx.amountVnd, 500000)
  assert.equal(incomeTx.source, 'MANUAL')
  assert.equal(incomeTx.version, 1)
  assert.equal(incomeTx.deletedAt, null)

  let acc1State = await getAccount(readA, acc1.id)
  assert.equal(acc1State.currentBalanceVnd, 1500000)
  assert.equal(acc1State.version, 2)

  const getOneRes = await call(`/api/transactions/${incomeTx.id}`, readA)
  assert.equal(getOneRes.status, 200)
  assert.equal((await getOneRes.json()).id, incomeTx.id)

  const expenseRes = await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'EXPENSE',
      amountVnd: 200000,
      title: 'Ăn trưa',
      occurredAt: '2026-05-02T12:00:00.000Z',
      categoryId: food.id,
      accountId: acc1.id,
    },
    ...authA,
  })
  assert.equal(expenseRes.status, 201)
  const expenseTx = await expenseRes.json()
  acc1State = await getAccount(readA, acc1.id)
  assert.equal(acc1State.currentBalanceVnd, 1300000)
  assert.equal(acc1State.version, 3)

  const transferRes = await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'TRANSFER',
      amountVnd: 300000,
      title: 'Rút tiền mặt',
      occurredAt: '2026-05-03T15:00:00.000Z',
      accountId: acc1.id,
      destinationAccountId: acc2.id,
    },
    ...authA,
  })
  assert.equal(transferRes.status, 201)
  const transferTx = await transferRes.json()
  assert.equal(transferTx.categoryId, null)
  assert.equal(transferTx.destinationAccountId, acc2.id)

  acc1State = await getAccount(readA, acc1.id)
  let acc2State = await getAccount(readA, acc2.id)
  assert.equal(acc1State.currentBalanceVnd, 1000000)
  assert.equal(acc2State.currentBalanceVnd, 800000)
  assert.equal(acc1State.version, 4)
  assert.equal(acc2State.version, 2)

  const patchExpenseRes = await call(`/api/transactions/${expenseTx.id}`, {
    method: 'PATCH',
    body: { amountVnd: 350000, title: 'Ăn trưa nâng cấp' },
    ...authA,
  })
  assert.equal(patchExpenseRes.status, 200)
  const patchedExpense = await patchExpenseRes.json()
  assert.equal(patchedExpense.amountVnd, 350000)
  assert.equal(patchedExpense.version, 2)
  acc1State = await getAccount(readA, acc1.id)
  assert.equal(acc1State.currentBalanceVnd, 850000)

  const patchToIncomeRes = await call(`/api/transactions/${expenseTx.id}`, {
    method: 'PATCH',
    body: { type: 'INCOME', amountVnd: 100000, accountId: acc2.id, categoryId: salary.id },
    ...authA,
  })
  assert.equal(patchToIncomeRes.status, 200)
  const patchedToIncome = await patchToIncomeRes.json()
  assert.equal(patchedToIncome.type, 'INCOME')
  assert.equal(patchedToIncome.version, 3)
  acc1State = await getAccount(readA, acc1.id)
  acc2State = await getAccount(readA, acc2.id)
  assert.equal(acc1State.currentBalanceVnd, 1200000)
  assert.equal(acc2State.currentBalanceVnd, 900000)

  const patchToTransferRes = await call(`/api/transactions/${expenseTx.id}`, {
    method: 'PATCH',
    body: {
      type: 'TRANSFER',
      amountVnd: 250000,
      accountId: acc2.id,
      destinationAccountId: acc1.id,
      categoryId: null,
    },
    ...authA,
  })
  assert.equal(patchToTransferRes.status, 200)
  const patchedToTransfer = await patchToTransferRes.json()
  assert.equal(patchedToTransfer.type, 'TRANSFER')
  assert.equal(patchedToTransfer.version, 4)
  acc1State = await getAccount(readA, acc1.id)
  acc2State = await getAccount(readA, acc2.id)
  assert.equal(acc1State.currentBalanceVnd, 1450000)
  assert.equal(acc2State.currentBalanceVnd, 550000)

  const delTransferRes = await call(`/api/transactions/${transferTx.id}`, { method: 'DELETE', ...authA })
  assert.equal(delTransferRes.status, 200)
  const delTransfer = await delTransferRes.json()
  assert.equal(delTransfer.id, transferTx.id)
  assert.ok(!Number.isNaN(Date.parse(delTransfer.deletedAt)))
  acc1State = await getAccount(readA, acc1.id)
  acc2State = await getAccount(readA, acc2.id)
  assert.equal(acc1State.currentBalanceVnd, 1750000)
  assert.equal(acc2State.currentBalanceVnd, 250000)

  await assertError(await call(`/api/transactions/${transferTx.id}`, readA), 404, 'NOT_FOUND')

  const delIncomeRes = await call(`/api/transactions/${incomeTx.id}`, { method: 'DELETE', ...authA })
  assert.equal(delIncomeRes.status, 200)
  acc1State = await getAccount(readA, acc1.id)
  assert.equal(acc1State.currentBalanceVnd, 1250000)

  const delConvertedRes = await call(`/api/transactions/${expenseTx.id}`, { method: 'DELETE', ...authA })
  assert.equal(delConvertedRes.status, 200)
  acc1State = await getAccount(readA, acc1.id)
  acc2State = await getAccount(readA, acc2.id)
  assert.equal(acc1State.currentBalanceVnd, 1000000)
  assert.equal(acc2State.currentBalanceVnd, 500000)
})

test('[tx-01] GET /api/transactions filters by from, to, type, categoryId, accountId, q and supports cursor pagination', async () => {
  const tokenB = await ensureUserBSession()
  const authB = { token: tokenB }
  const { salary, food } = await getSystemCategories(authB)

  const accMain = await createAccount(authB, { name: 'Filter Main', type: 'BANK', initialBalanceVnd: 5000000 })
  const accDest = await createAccount(authB, { name: 'Filter Dest', type: 'E_WALLET', initialBalanceVnd: 1000000 })

  const fixtures = [
    {
      type: 'INCOME',
      amountVnd: 1000000,
      title: 'Lương tháng 4',
      note: 'Công ty ABC',
      occurredAt: '2026-04-01T08:00:00.000Z',
      categoryId: salary.id,
      accountId: accMain.id,
    },
    {
      type: 'EXPENSE',
      amountVnd: 65000,
      title: 'Cà phê Highlands',
      note: 'Gặp đối tác',
      occurredAt: '2026-04-10T09:30:00.000Z',
      categoryId: food.id,
      accountId: accMain.id,
    },
    {
      type: 'EXPENSE',
      amountVnd: 120000,
      title: 'Cơm trưa văn phòng',
      note: 'HIGHLANDS voucher',
      occurredAt: '2026-04-10T09:30:00.000Z',
      categoryId: food.id,
      accountId: accDest.id,
    },
    {
      type: 'TRANSFER',
      amountVnd: 400000,
      title: 'Nạp ví MoMo',
      note: 'Chi tiêu tuần',
      occurredAt: '2026-04-15T14:00:00.000Z',
      accountId: accMain.id,
      destinationAccountId: accDest.id,
    },
    {
      type: 'EXPENSE',
      amountVnd: 200000,
      title: 'Siêu thị cuối tháng',
      note: null,
      occurredAt: '2026-04-28T18:00:00.000Z',
      categoryId: food.id,
      accountId: accDest.id,
    },
  ]

  const created = []
  for (const body of fixtures) {
    const res = await call('/api/transactions', { method: 'POST', body, ...authB })
    assert.equal(res.status, 201)
    created.push(await res.json())
  }

  const fromToRes = await call(
    `/api/transactions?from=${encodeURIComponent('2026-04-10T00:00:00.000Z')}&to=${encodeURIComponent('2026-04-15T23:59:59.000Z')}`,
    authB,
  )
  assert.equal(fromToRes.status, 200)
  const fromToIds = (await fromToRes.json()).transactions.map((t) => t.id)
  assert.equal(fromToIds.length, 3)

  const typeRes = await call('/api/transactions?type=TRANSFER', authB)
  assert.equal(typeRes.status, 200)
  const transferRows = (await typeRes.json()).transactions
  assert.equal(transferRows.length, 1)
  assert.equal(transferRows[0].id, created[3].id)

  const catRes = await call(`/api/transactions?categoryId=${salary.id}`, authB)
  assert.equal(catRes.status, 200)
  const catRows = (await catRes.json()).transactions
  assert.equal(catRows.length, 1)
  assert.equal(catRows[0].id, created[0].id)

  const destAccRes = await call(`/api/transactions?accountId=${accDest.id}`, authB)
  assert.equal(destAccRes.status, 200)
  const destAccIds = (await destAccRes.json()).transactions.map((t) => t.id)
  assert.ok(destAccIds.includes(created[2].id), 'accountId filter must include primary accountId match')
  assert.ok(destAccIds.includes(created[3].id), 'accountId filter must include destinationAccountId match for TRANSFER')
  assert.ok(destAccIds.includes(created[4].id))
  assert.equal(destAccIds.length, 3)

  const qRes = await call('/api/transactions?q=highlands', authB)
  assert.equal(qRes.status, 200)
  const qIds = (await qRes.json()).transactions.map((t) => t.id)
  assert.equal(qIds.length, 2, 'q must match case-insensitively across title and note')
  assert.ok(qIds.includes(created[1].id))
  assert.ok(qIds.includes(created[2].id))

  const pagedIds = []
  let cursor = null
  let pages = 0
  do {
    const qs = cursor ? `?limit=2&cursor=${encodeURIComponent(cursor)}` : '?limit=2'
    const pageRes = await call(`/api/transactions${qs}`, authB)
    assert.equal(pageRes.status, 200)
    const page = await pageRes.json()
    assert.ok(page.transactions.length <= 2)
    for (const item of page.transactions) pagedIds.push(item.id)
    cursor = page.nextCursor
    pages += 1
    assert.ok(pages <= 10, 'Cursor pagination must terminate')
  } while (cursor !== null)

  assert.equal(pagedIds.length, created.length, 'Cursor pagination must visit every transaction exactly once')
  assert.equal(new Set(pagedIds).size, created.length, 'Cursor pagination must not duplicate rows with identical occurredAt')

  await assertError(await call('/api/transactions?cursor=not-a-valid-cursor!!!', authB), 400, 'INVALID_REQUEST')
})

test('[tx-02] Integrity guards: double soft-delete, invalid TRANSFER/category mismatch, and DELETE category in use (409)', async () => {
  const cookieA = await ensureUserASession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const { salary, food } = await getSystemCategories(readA)

  const acc1 = await createAccount(authA, { name: 'Guard Acc 1', type: 'BANK', initialBalanceVnd: 2000000 })
  const acc2 = await createAccount(authA, { name: 'Guard Acc 2', type: 'CASH', initialBalanceVnd: 500000 })

  const txRes = await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'EXPENSE',
      amountVnd: 150000,
      title: 'Double delete guard',
      occurredAt: '2026-05-05T10:00:00.000Z',
      categoryId: food.id,
      accountId: acc1.id,
    },
    ...authA,
  })
  assert.equal(txRes.status, 201)
  const tx = await txRes.json()
  assert.equal((await getAccount(readA, acc1.id)).currentBalanceVnd, 1850000)

  const del1 = await call(`/api/transactions/${tx.id}`, { method: 'DELETE', ...authA })
  assert.equal(del1.status, 200)
  assert.equal((await getAccount(readA, acc1.id)).currentBalanceVnd, 2000000)

  const del2 = await call(`/api/transactions/${tx.id}`, { method: 'DELETE', ...authA })
  await assertError(del2, 404, 'NOT_FOUND')
  assert.equal((await getAccount(readA, acc1.id)).currentBalanceVnd, 2000000, 'Double delete must not double revert balance')

  const raceTx = await (await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'EXPENSE',
      amountVnd: 100000,
      title: 'Concurrent delete guard',
      occurredAt: '2026-05-05T11:00:00.000Z',
      categoryId: food.id,
      accountId: acc1.id,
    },
    ...authA,
  })).json()
  assert.equal((await getAccount(readA, acc1.id)).currentBalanceVnd, 1900000)

  const [r1, r2] = await Promise.all([
    call(`/api/transactions/${raceTx.id}`, { method: 'DELETE', ...authA }),
    call(`/api/transactions/${raceTx.id}`, { method: 'DELETE', ...authA }),
  ])
  const statuses = [r1.status, r2.status].sort((a, b) => a - b)
  assert.deepEqual(statuses, [200, 404], 'Concurrent double delete must return one 200 and one 404')
  assert.equal((await getAccount(readA, acc1.id)).currentBalanceVnd, 2000000, 'Concurrent double delete must revert balance once')

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'TRANSFER',
        amountVnd: 50000,
        title: 'Same account transfer',
        occurredAt: '2026-05-05T12:00:00.000Z',
        accountId: acc1.id,
        destinationAccountId: acc1.id,
      },
      ...authA,
    }),
    400,
    'INVALID_REQUEST',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'TRANSFER',
        amountVnd: 50000,
        title: 'Transfer with category',
        occurredAt: '2026-05-05T12:00:00.000Z',
        accountId: acc1.id,
        destinationAccountId: acc2.id,
        categoryId: food.id,
      },
      ...authA,
    }),
    400,
    'INVALID_REQUEST',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'EXPENSE',
        amountVnd: 50000,
        title: 'Expense with income category',
        occurredAt: '2026-05-05T12:00:00.000Z',
        accountId: acc1.id,
        categoryId: salary.id,
      },
      ...authA,
    }),
    400,
    'INVALID_REQUEST',
  )

  const usedCatRes = await call('/api/categories', {
    method: 'POST',
    body: { name: 'Danh mục đang dùng', type: 'EXPENSE', icon: 'Tag', color: 'amber' },
    ...authA,
  })
  assert.equal(usedCatRes.status, 201)
  const usedCat = await usedCatRes.json()

  const unusedCatRes = await call('/api/categories', {
    method: 'POST',
    body: { name: 'Danh mục chưa dùng', type: 'EXPENSE', icon: 'Tag', color: 'blue' },
    ...authA,
  })
  assert.equal(unusedCatRes.status, 201)
  const unusedCat = await unusedCatRes.json()

  const catTxRes = await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'EXPENSE',
      amountVnd: 40000,
      title: 'Ref category',
      occurredAt: '2026-05-05T13:00:00.000Z',
      categoryId: usedCat.id,
      accountId: acc1.id,
    },
    ...authA,
  })
  assert.equal(catTxRes.status, 201)

  await assertError(
    await call(`/api/categories/${usedCat.id}`, { method: 'DELETE', ...authA }),
    409,
    'CONFLICT',
  )

  const delUnusedRes = await call(`/api/categories/${unusedCat.id}`, { method: 'DELETE', ...authA })
  assert.equal(delUnusedRes.status, 200)
})

test('[tx-03] Auth (401), Cookie CSRF (403), cross-user isolation (404), and foreign/deleted account or foreign category rejection (404)', async () => {
  const dummyId = randomUUID()
  await assertError(await call('/api/transactions'), 401, 'UNAUTHENTICATED')
  await assertError(await call(`/api/transactions/${dummyId}`), 401, 'UNAUTHENTICATED')
  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: { type: 'EXPENSE', amountVnd: 1000, occurredAt: new Date().toISOString(), accountId: dummyId },
      origin: webOrigin,
    }),
    401,
    'UNAUTHENTICATED',
  )
  await assertError(
    await call(`/api/transactions/${dummyId}`, { method: 'PATCH', body: { title: 'NoAuth' }, origin: webOrigin }),
    401,
    'UNAUTHENTICATED',
  )
  await assertError(
    await call(`/api/transactions/${dummyId}`, { method: 'DELETE', origin: webOrigin }),
    401,
    'UNAUTHENTICATED',
  )

  const cookieA = await ensureUserASession()
  const tokenB = await ensureUserBSession()
  const authA = { cookie: cookieA, origin: webOrigin }
  const readA = { cookie: cookieA }
  const authB = { token: tokenB }
  const { food } = await getSystemCategories(readA)

  const accA = await createAccount(authA, { name: 'Iso Acc A', type: 'BANK', initialBalanceVnd: 900000 })
  const accADeleted = await createAccount(authA, { name: 'Deleted Acc A', type: 'CASH', initialBalanceVnd: 100000 })
  assert.equal((await call(`/api/accounts/${accADeleted.id}`, { method: 'DELETE', ...authA })).status, 200)

  const catA = await (await call('/api/categories', {
    method: 'POST',
    body: { name: 'Private Cat A TX', type: 'EXPENSE', icon: 'Tag', color: 'rose' },
    ...authA,
  })).json()

  const accB = await createAccount(authB, { name: 'Iso Acc B', type: 'BANK', initialBalanceVnd: 800000 })

  const txA = await (await call('/api/transactions', {
    method: 'POST',
    body: {
      type: 'EXPENSE',
      amountVnd: 75000,
      title: 'Private TX A',
      occurredAt: '2026-05-06T09:00:00.000Z',
      categoryId: catA.id,
      accountId: accA.id,
    },
    ...authA,
  })).json()
  assert.ok(txA.id)

  for (const badOrigin of [undefined, 'https://evil.example']) {
    await assertError(
      await call('/api/transactions', {
        method: 'POST',
        body: { type: 'EXPENSE', amountVnd: 1000, occurredAt: '2026-05-06T09:00:00.000Z', accountId: accA.id },
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/transactions/${txA.id}`, {
        method: 'PATCH',
        body: { title: 'CSRF' },
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
    await assertError(
      await call(`/api/transactions/${txA.id}`, {
        method: 'DELETE',
        cookie: cookieA,
        origin: badOrigin,
      }),
      403,
      'FORBIDDEN',
    )
  }

  const listB = await (await call('/api/transactions', authB)).json()
  assert.ok(!listB.transactions.some((t) => t.id === txA.id), 'userB must not see userA transaction in list')

  await assertError(await call(`/api/transactions/${txA.id}`, authB), 404, 'NOT_FOUND')
  await assertError(
    await call(`/api/transactions/${txA.id}`, { method: 'PATCH', body: { title: 'Stolen' }, ...authB }),
    404,
    'NOT_FOUND',
  )
  await assertError(
    await call(`/api/transactions/${txA.id}`, { method: 'DELETE', ...authB }),
    404,
    'NOT_FOUND',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'EXPENSE',
        amountVnd: 50000,
        title: 'Foreign account',
        occurredAt: '2026-05-06T10:00:00.000Z',
        categoryId: food.id,
        accountId: accA.id,
      },
      ...authB,
    }),
    404,
    'NOT_FOUND',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'TRANSFER',
        amountVnd: 50000,
        title: 'Foreign dest account',
        occurredAt: '2026-05-06T10:00:00.000Z',
        accountId: accB.id,
        destinationAccountId: accA.id,
      },
      ...authB,
    }),
    404,
    'NOT_FOUND',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'EXPENSE',
        amountVnd: 50000,
        title: 'Soft-deleted account',
        occurredAt: '2026-05-06T10:00:00.000Z',
        categoryId: food.id,
        accountId: accADeleted.id,
      },
      ...authA,
    }),
    404,
    'NOT_FOUND',
  )

  await assertError(
    await call('/api/transactions', {
      method: 'POST',
      body: {
        type: 'EXPENSE',
        amountVnd: 50000,
        title: 'Foreign category',
        occurredAt: '2026-05-06T10:00:00.000Z',
        categoryId: catA.id,
        accountId: accB.id,
      },
      ...authB,
    }),
    404,
    'NOT_FOUND',
  )

  const accAAfter = await getAccount(readA, accA.id)
  assert.equal(accAAfter.currentBalanceVnd, 825000, 'userA balance must remain intact after rejected attacks')
})
