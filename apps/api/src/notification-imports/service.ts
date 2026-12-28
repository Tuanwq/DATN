import { randomUUID } from 'node:crypto'
import type {
  ConfirmNotificationImportResponse,
  CreateNotificationImportResponse,
  IgnoreNotificationImportResponse,
  NotificationImport,
  NotificationImportsListResponse,
  ParsedConfirmNotificationImportRequest,
  ParsedCreateNotificationImportRequest,
  ParsedNotificationImportsQuery,
} from '@so-tien/shared/notification-imports'
import type { Database } from '../db.js'
import { createTransactionInTx } from '../transactions/service.js'

type NotificationImportModel = Awaited<ReturnType<Database['notificationImport']['create']>>

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

function serializeNotificationImport(row: NotificationImportModel): NotificationImport {
  return {
    id: row.id,
    userId: row.userId,
    packageName: row.packageName,
    rawHash: row.rawHash,
    parsedAmountVnd: Number(row.parsedAmountVnd),
    parsedType: row.parsedType,
    parsedMerchant: row.parsedMerchant,
    occurredAt: row.occurredAt.toISOString(),
    status: row.status,
    transactionId: row.transactionId,
    createdAt: row.createdAt.toISOString(),
  }
}

class ConfirmRollbackError extends Error {
  constructor(public readonly reason: 'NOT_FOUND' | 'INVALID_REQUEST' | 'CONFLICT') {
    super(reason)
  }
}

export async function listNotificationImports(
  db: Database,
  userId: string,
  query: ParsedNotificationImportsQuery,
): Promise<NotificationImportsListResponse> {
  const rows = await db.notificationImport.findMany({
    where: { userId, status: query.status },
    orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
  })
  return { notificationImports: rows.map(serializeNotificationImport) }
}

export async function createNotificationImport(
  db: Database,
  userId: string,
  input: ParsedCreateNotificationImportRequest,
): Promise<
  | { status: 'CREATED'; data: CreateNotificationImportResponse }
  | { status: 'DEDUPLICATED'; data: CreateNotificationImportResponse }
  | { status: 'CONFLICT' }
> {
  const id = input.id ?? randomUUID()
  try {
    const created = await db.notificationImport.create({
      data: {
        id,
        userId,
        packageName: input.packageName,
        rawHash: input.rawHash,
        parsedAmountVnd: BigInt(input.parsedAmountVnd),
        parsedType: input.parsedType,
        parsedMerchant: input.parsedMerchant ?? null,
        occurredAt: new Date(input.occurredAt),
        status: 'PENDING',
      },
    })
    return {
      status: 'CREATED',
      data: {
        notificationImport: serializeNotificationImport(created),
        deduplicated: false,
      },
    }
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      const existing = await db.notificationImport.findUnique({
        where: { userId_rawHash: { userId, rawHash: input.rawHash } },
      })
      if (existing) {
        return {
          status: 'DEDUPLICATED',
          data: {
            notificationImport: serializeNotificationImport(existing),
            deduplicated: true,
          },
        }
      }
      return { status: 'CONFLICT' }
    }
    throw error
  }
}

export async function confirmNotificationImport(
  db: Database,
  userId: string,
  importId: string,
  input: ParsedConfirmNotificationImportRequest,
): Promise<
  | { status: 'OK'; data: ConfirmNotificationImportResponse }
  | { status: 'NOT_FOUND' }
  | { status: 'INVALID_REQUEST' }
  | { status: 'CONFLICT' }
> {
  try {
    const data = await db.$transaction(async (tx) => {
      const existing = await tx.notificationImport.findFirst({
        where: { id: importId, userId },
      })
      if (!existing) {
        throw new ConfirmRollbackError('NOT_FOUND')
      }

      const claimed = await tx.notificationImport.updateMany({
        where: { id: importId, userId, status: 'PENDING' },
        data: { status: 'CONFIRMED' },
      })
      if (claimed.count === 0) {
        throw new ConfirmRollbackError('CONFLICT')
      }

      const txResult = await createTransactionInTx(tx, userId, {
        type: existing.parsedType,
        amountVnd: Number(existing.parsedAmountVnd),
        title: input.title !== undefined ? input.title : (existing.parsedMerchant ?? ''),
        note: input.note ?? null,
        occurredAt: input.occurredAt ?? existing.occurredAt.toISOString(),
        categoryId: input.categoryId ?? null,
        accountId: input.accountId,
        destinationAccountId: null,
        source: 'BANK_NOTIFICATION',
        excludeFromMl: false,
      })
      if (txResult.status !== 'OK') {
        throw new ConfirmRollbackError(txResult.status)
      }

      const updated = await tx.notificationImport.update({
        where: { id: importId },
        data: { transactionId: txResult.transaction.id },
      })

      return {
        notificationImport: serializeNotificationImport(updated),
        transaction: txResult.transaction,
      }
    })
    return { status: 'OK', data }
  } catch (error) {
    if (error instanceof ConfirmRollbackError) {
      return { status: error.reason }
    }
    throw error
  }
}

export async function ignoreNotificationImport(
  db: Database,
  userId: string,
  importId: string,
): Promise<
  | { status: 'OK'; data: IgnoreNotificationImportResponse }
  | { status: 'NOT_FOUND' }
  | { status: 'CONFLICT' }
> {
  return db.$transaction(async (tx) => {
    const existing = await tx.notificationImport.findFirst({
      where: { id: importId, userId },
      select: { id: true },
    })
    if (!existing) {
      return { status: 'NOT_FOUND' as const }
    }

    const updated = await tx.notificationImport.updateMany({
      where: { id: importId, userId, status: 'PENDING' },
      data: { status: 'IGNORED' },
    })
    if (updated.count === 0) {
      return { status: 'CONFLICT' as const }
    }

    const row = await tx.notificationImport.findUnique({
      where: { id: importId },
    })
    if (!row) {
      return { status: 'NOT_FOUND' as const }
    }

    return {
      status: 'OK' as const,
      data: { notificationImport: serializeNotificationImport(row) },
    }
  })
}
