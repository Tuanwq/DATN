import { randomUUID } from 'node:crypto'
import type {
  Account,
  AccountsListResponse,
  DeleteAccountResponse,
  ParsedCreateAccountRequest,
  ParsedUpdateAccountRequest,
} from '@so-tien/shared/accounts'
import type { Database } from '../db.js'

type AccountModel = Awaited<ReturnType<Database['account']['create']>>
type AccountUpdateInput = Parameters<Database['account']['update']>[0]['data']

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

function serializeAccount(row: AccountModel): Account {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    type: row.type,
    reference: row.reference,
    initialBalanceVnd: Number(row.initialBalanceVnd),
    currentBalanceVnd: Number(row.currentBalanceVnd),
    isArchived: row.isArchived,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt === null ? null : row.deletedAt.toISOString(),
  }
}

export async function listAccounts(db: Database, userId: string): Promise<AccountsListResponse> {
  const rows = await db.account.findMany({
    where: { userId, deletedAt: null },
    orderBy: [{ isArchived: 'asc' }, { updatedAt: 'desc' }, { name: 'asc' }],
  })
  const accounts = rows.map(serializeAccount)
  const totalBalanceVnd = accounts.reduce((sum, item) => sum + item.currentBalanceVnd, 0)
  return { accounts, totalBalanceVnd }
}

export async function createAccount(
  db: Database,
  userId: string,
  input: ParsedCreateAccountRequest,
): Promise<{ status: 'OK'; account: Account } | { status: 'CONFLICT' }> {
  const id = input.id ?? randomUUID()
  const initialBalance = BigInt(input.initialBalanceVnd)
  try {
    const created = await db.account.create({
      data: {
        id,
        userId,
        name: input.name,
        type: input.type,
        reference: input.reference ?? null,
        initialBalanceVnd: initialBalance,
        currentBalanceVnd: initialBalance,
        isArchived: false,
        version: 1,
      },
    })
    return { status: 'OK', account: serializeAccount(created) }
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      return { status: 'CONFLICT' }
    }
    throw error
  }
}

export async function updateAccount(
  db: Database,
  userId: string,
  accountId: string,
  patch: ParsedUpdateAccountRequest,
): Promise<{ status: 'OK'; account: Account } | { status: 'NOT_FOUND' }> {
  return db.$transaction(async (tx) => {
    const existing = await tx.account.findFirst({
      where: { id: accountId, userId, deletedAt: null },
      select: { id: true },
    })
    if (!existing) {
      return { status: 'NOT_FOUND' as const }
    }

    const data: AccountUpdateInput = {
      version: { increment: 1 },
    }
    if (patch.name !== undefined) data.name = patch.name
    if (patch.type !== undefined) data.type = patch.type
    if (patch.reference !== undefined) data.reference = patch.reference
    if (patch.isArchived !== undefined) data.isArchived = patch.isArchived
    if (patch.currentBalanceVnd !== undefined) {
      data.currentBalanceVnd = BigInt(patch.currentBalanceVnd)
    }

    const updated = await tx.account.update({
      where: { id: accountId },
      data,
    })
    return { status: 'OK' as const, account: serializeAccount(updated) }
  })
}

export async function deleteAccount(
  db: Database,
  userId: string,
  accountId: string,
): Promise<{ status: 'OK'; result: DeleteAccountResponse } | { status: 'NOT_FOUND' }> {
  return db.$transaction(async (tx) => {
    const existing = await tx.account.findFirst({
      where: { id: accountId, userId, deletedAt: null },
      select: { id: true },
    })
    if (!existing) {
      return { status: 'NOT_FOUND' as const }
    }

    const deletedAt = new Date()
    await tx.account.update({
      where: { id: accountId },
      data: {
        deletedAt,
        version: { increment: 1 },
      },
    })
    await tx.userProfile.updateMany({
      where: { userId, defaultAccountId: accountId },
      data: {
        defaultAccountId: null,
        version: { increment: 1 },
      },
    })
    return {
      status: 'OK' as const,
      result: { id: accountId, deletedAt: deletedAt.toISOString() },
    }
  })
}
