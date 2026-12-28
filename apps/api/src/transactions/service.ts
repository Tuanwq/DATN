import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type {
  DeleteTransactionResponse,
  ParsedCreateTransactionRequest,
  ParsedTransactionsQuery,
  ParsedUpdateTransactionRequest,
  Transaction,
  TransactionsListResponse,
  TransactionType,
} from '@so-tien/shared/transactions'
import type { Database } from '../db.js'

export type DbTransactionClient = Parameters<Parameters<Database['$transaction']>[0]>[0]

type TransactionModel = Awaited<ReturnType<Database['transaction']['create']>>
type TransactionWhereInput = NonNullable<
  Parameters<Database['transaction']['findMany']>[0]
>['where']

const cursorPayloadSchema = z
  .object({
    occurredAt: z.iso.datetime(),
    id: z.uuid(),
  })
  .strict()

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

export function serializeTransaction(row: TransactionModel): Transaction {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    amountVnd: Number(row.amountVnd),
    title: row.title,
    note: row.note,
    occurredAt: row.occurredAt.toISOString(),
    categoryId: row.categoryId,
    accountId: row.accountId,
    destinationAccountId: row.destinationAccountId,
    source: row.source,
    excludeFromMl: row.excludeFromMl,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt === null ? null : row.deletedAt.toISOString(),
  }
}

function encodeCursor(occurredAt: Date, id: string): string {
  return Buffer.from(
    JSON.stringify({ occurredAt: occurredAt.toISOString(), id }),
    'utf8',
  ).toString('base64url')
}

function decodeCursor(cursor: string): { occurredAt: Date; id: string } | null {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) {
    return null
  }
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8')
    const parsedJson: unknown = JSON.parse(raw)
    const parsed = cursorPayloadSchema.safeParse(parsedJson)
    if (!parsed.success) {
      return null
    }
    const occurredAt = new Date(parsed.data.occurredAt)
    if (Number.isNaN(occurredAt.getTime())) {
      return null
    }
    return { occurredAt, id: parsed.data.id }
  } catch {
    return null
  }
}

interface BalanceSpec {
  type: TransactionType
  amountVnd: bigint
  accountId: string
  destinationAccountId: string | null
}

function addDelta(deltas: Map<string, bigint>, accountId: string, delta: bigint) {
  const next = (deltas.get(accountId) ?? 0n) + delta
  if (next === 0n) {
    deltas.delete(accountId)
  } else {
    deltas.set(accountId, next)
  }
}

function accumulateBalanceDeltas(deltas: Map<string, bigint>, spec: BalanceSpec, sign: 1n | -1n) {
  if (spec.type === 'INCOME') {
    addDelta(deltas, spec.accountId, sign * spec.amountVnd)
  } else if (spec.type === 'EXPENSE') {
    addDelta(deltas, spec.accountId, -sign * spec.amountVnd)
  } else {
    addDelta(deltas, spec.accountId, -sign * spec.amountVnd)
    if (spec.destinationAccountId !== null) {
      addDelta(deltas, spec.destinationAccountId, sign * spec.amountVnd)
    }
  }
}

async function applyBalanceDeltas(tx: DbTransactionClient, deltas: Map<string, bigint>) {
  const ordered = [...deltas.entries()].sort(([a], [b]) => a.localeCompare(b))
  for (const [accountId, delta] of ordered) {
    if (delta === 0n) continue
    await tx.account.update({
      where: { id: accountId },
      data: {
        currentBalanceVnd: { increment: delta },
        version: { increment: 1 },
      },
    })
  }
}

function hasValidInvariants(spec: {
  type: TransactionType
  amountVnd: bigint
  categoryId: string | null
  accountId: string
  destinationAccountId: string | null
}): boolean {
  if (spec.amountVnd <= 0n) {
    return false
  }
  if (spec.type === 'TRANSFER') {
    return (
      spec.categoryId === null &&
      spec.destinationAccountId !== null &&
      spec.destinationAccountId !== spec.accountId
    )
  }
  return spec.destinationAccountId === null
}

async function validateAccountsAndCategory(
  tx: DbTransactionClient,
  userId: string,
  spec: {
    type: TransactionType
    categoryId: string | null
    accountId: string
    destinationAccountId: string | null
  },
): Promise<'OK' | 'NOT_FOUND' | 'INVALID_REQUEST'> {
  const sourceAccount = await tx.account.findFirst({
    where: { id: spec.accountId, userId, deletedAt: null },
    select: { id: true },
  })
  if (!sourceAccount) {
    return 'NOT_FOUND'
  }

  if (spec.destinationAccountId !== null) {
    const destAccount = await tx.account.findFirst({
      where: { id: spec.destinationAccountId, userId, deletedAt: null },
      select: { id: true },
    })
    if (!destAccount) {
      return 'NOT_FOUND'
    }
  }

  if (spec.categoryId !== null) {
    const category = await tx.category.findFirst({
      where: {
        id: spec.categoryId,
        OR: [{ isSystem: true, userId: null }, { userId }],
      },
      select: { id: true, type: true },
    })
    if (!category) {
      return 'NOT_FOUND'
    }
    if (category.type !== spec.type) {
      return 'INVALID_REQUEST'
    }
  }

  return 'OK'
}

export async function listTransactions(
  db: Database,
  userId: string,
  query: ParsedTransactionsQuery,
): Promise<{ status: 'OK'; data: TransactionsListResponse } | { status: 'INVALID_REQUEST' }> {
  let decodedCursor: { occurredAt: Date; id: string } | null = null
  if (query.cursor !== undefined) {
    decodedCursor = decodeCursor(query.cursor)
    if (!decodedCursor) {
      return { status: 'INVALID_REQUEST' }
    }
  }

  const andConditions: NonNullable<TransactionWhereInput>[] = [{ userId, deletedAt: null }]

  if (query.from !== undefined) {
    andConditions.push({ occurredAt: { gte: new Date(query.from) } })
  }
  if (query.to !== undefined) {
    andConditions.push({ occurredAt: { lte: new Date(query.to) } })
  }
  if (query.type !== undefined) {
    andConditions.push({ type: query.type })
  }
  if (query.categoryId !== undefined) {
    andConditions.push({ categoryId: query.categoryId })
  }
  if (query.accountId !== undefined) {
    andConditions.push({
      OR: [{ accountId: query.accountId }, { destinationAccountId: query.accountId }],
    })
  }
  if (query.q !== undefined) {
    andConditions.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { note: { contains: query.q, mode: 'insensitive' } },
      ],
    })
  }
  if (decodedCursor !== null) {
    andConditions.push({
      OR: [
        { occurredAt: { lt: decodedCursor.occurredAt } },
        { occurredAt: decodedCursor.occurredAt, id: { lt: decodedCursor.id } },
      ],
    })
  }

  const rows = await db.transaction.findMany({
    where: { AND: andConditions },
    orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
  })

  const hasMore = rows.length > query.limit
  const pageRows = hasMore ? rows.slice(0, query.limit) : rows
  const lastRow = hasMore ? pageRows[pageRows.length - 1] : undefined
  const nextCursor = lastRow ? encodeCursor(lastRow.occurredAt, lastRow.id) : null

  return {
    status: 'OK',
    data: {
      transactions: pageRows.map(serializeTransaction),
      nextCursor,
    },
  }
}

export async function getTransaction(
  db: Database,
  userId: string,
  transactionId: string,
): Promise<{ status: 'OK'; transaction: Transaction } | { status: 'NOT_FOUND' }> {
  const row = await db.transaction.findFirst({
    where: { id: transactionId, userId, deletedAt: null },
  })
  if (!row) {
    return { status: 'NOT_FOUND' }
  }
  return { status: 'OK', transaction: serializeTransaction(row) }
}

export type CreateTransactionInTxResult =
  | { status: 'OK'; transaction: Transaction }
  | { status: 'NOT_FOUND' }
  | { status: 'INVALID_REQUEST' }

export async function createTransactionInTx(
  tx: DbTransactionClient,
  userId: string,
  input: ParsedCreateTransactionRequest,
): Promise<CreateTransactionInTxResult> {
  const id = input.id ?? randomUUID()
  const amountVnd = BigInt(input.amountVnd)
  const categoryId = input.categoryId ?? null
  const destinationAccountId = input.destinationAccountId ?? null
  const occurredAt = input.occurredAt !== undefined ? new Date(input.occurredAt) : new Date()

  if (
    !hasValidInvariants({
      type: input.type,
      amountVnd,
      categoryId,
      accountId: input.accountId,
      destinationAccountId,
    })
  ) {
    return { status: 'INVALID_REQUEST' }
  }

  const validation = await validateAccountsAndCategory(tx, userId, {
    type: input.type,
    categoryId,
    accountId: input.accountId,
    destinationAccountId,
  })
  if (validation !== 'OK') {
    return { status: validation }
  }

  const created = await tx.transaction.create({
    data: {
      id,
      userId,
      type: input.type,
      amountVnd,
      title: input.title,
      note: input.note ?? null,
      occurredAt,
      categoryId,
      accountId: input.accountId,
      destinationAccountId,
      source: input.source,
      excludeFromMl: input.excludeFromMl,
      version: 1,
    },
  })

  const deltas = new Map<string, bigint>()
  accumulateBalanceDeltas(
    deltas,
    {
      type: created.type,
      amountVnd: created.amountVnd,
      accountId: created.accountId,
      destinationAccountId: created.destinationAccountId,
    },
    1n,
  )
  await applyBalanceDeltas(tx, deltas)

  return { status: 'OK', transaction: serializeTransaction(created) }
}

export async function createTransaction(
  db: Database,
  userId: string,
  input: ParsedCreateTransactionRequest,
): Promise<CreateTransactionInTxResult | { status: 'CONFLICT' }> {
  try {
    return await db.$transaction((tx) => createTransactionInTx(tx, userId, input))
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      return { status: 'CONFLICT' }
    }
    throw error
  }
}

export type UpdateTransactionInTxResult =
  | { status: 'OK'; transaction: Transaction }
  | { status: 'NOT_FOUND' }
  | { status: 'INVALID_REQUEST' }

export async function updateTransactionInTx(
  tx: DbTransactionClient,
  userId: string,
  transactionId: string,
  patch: ParsedUpdateTransactionRequest,
): Promise<UpdateTransactionInTxResult> {
  const existing = await tx.transaction.findFirst({
    where: { id: transactionId, userId, deletedAt: null },
  })
  if (!existing) {
    return { status: 'NOT_FOUND' }
  }

  const nextType = patch.type ?? existing.type
  const nextAmountVnd = patch.amountVnd !== undefined ? BigInt(patch.amountVnd) : existing.amountVnd
  const nextTitle = patch.title !== undefined ? patch.title : existing.title
  const nextNote = patch.note !== undefined ? patch.note : existing.note
  const nextOccurredAt =
    patch.occurredAt !== undefined ? new Date(patch.occurredAt) : existing.occurredAt
  const nextCategoryId = patch.categoryId !== undefined ? patch.categoryId : existing.categoryId
  const nextAccountId = patch.accountId ?? existing.accountId
  const nextDestinationAccountId =
    patch.destinationAccountId !== undefined
      ? patch.destinationAccountId
      : existing.destinationAccountId
  const nextExcludeFromMl =
    patch.excludeFromMl !== undefined ? patch.excludeFromMl : existing.excludeFromMl

  if (
    !hasValidInvariants({
      type: nextType,
      amountVnd: nextAmountVnd,
      categoryId: nextCategoryId,
      accountId: nextAccountId,
      destinationAccountId: nextDestinationAccountId,
    })
  ) {
    return { status: 'INVALID_REQUEST' }
  }

  const validation = await validateAccountsAndCategory(tx, userId, {
    type: nextType,
    categoryId: nextCategoryId,
    accountId: nextAccountId,
    destinationAccountId: nextDestinationAccountId,
  })
  if (validation !== 'OK') {
    return { status: validation }
  }

  const deltas = new Map<string, bigint>()
  accumulateBalanceDeltas(
    deltas,
    {
      type: existing.type,
      amountVnd: existing.amountVnd,
      accountId: existing.accountId,
      destinationAccountId: existing.destinationAccountId,
    },
    -1n,
  )
  accumulateBalanceDeltas(
    deltas,
    {
      type: nextType,
      amountVnd: nextAmountVnd,
      accountId: nextAccountId,
      destinationAccountId: nextDestinationAccountId,
    },
    1n,
  )
  await applyBalanceDeltas(tx, deltas)

  const updated = await tx.transaction.update({
    where: { id: transactionId },
    data: {
      type: nextType,
      amountVnd: nextAmountVnd,
      title: nextTitle,
      note: nextNote,
      occurredAt: nextOccurredAt,
      categoryId: nextCategoryId,
      accountId: nextAccountId,
      destinationAccountId: nextDestinationAccountId,
      excludeFromMl: nextExcludeFromMl,
      version: { increment: 1 },
    },
  })

  return { status: 'OK', transaction: serializeTransaction(updated) }
}

export async function updateTransaction(
  db: Database,
  userId: string,
  transactionId: string,
  patch: ParsedUpdateTransactionRequest,
): Promise<UpdateTransactionInTxResult> {
  return db.$transaction((tx) => updateTransactionInTx(tx, userId, transactionId, patch))
}

export type DeleteTransactionInTxResult =
  | { status: 'OK'; result: DeleteTransactionResponse }
  | { status: 'NOT_FOUND' }

export async function deleteTransactionInTx(
  tx: DbTransactionClient,
  userId: string,
  transactionId: string,
): Promise<DeleteTransactionInTxResult> {
  const deletedAt = new Date()
  const updated = await tx.transaction.updateMany({
    where: { id: transactionId, userId, deletedAt: null },
    data: {
      deletedAt,
      version: { increment: 1 },
    },
  })
  if (updated.count === 0) {
    return { status: 'NOT_FOUND' }
  }

  const row = await tx.transaction.findUnique({
    where: { id: transactionId },
    select: {
      type: true,
      amountVnd: true,
      accountId: true,
      destinationAccountId: true,
    },
  })
  if (!row) {
    return { status: 'NOT_FOUND' }
  }

  const deltas = new Map<string, bigint>()
  accumulateBalanceDeltas(deltas, row, -1n)
  await applyBalanceDeltas(tx, deltas)

  return {
    status: 'OK',
    result: { id: transactionId, deletedAt: deletedAt.toISOString() },
  }
}

export async function deleteTransaction(
  db: Database,
  userId: string,
  transactionId: string,
): Promise<DeleteTransactionInTxResult> {
  return db.$transaction((tx) => deleteTransactionInTx(tx, userId, transactionId))
}
