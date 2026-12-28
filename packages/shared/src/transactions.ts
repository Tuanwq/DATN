import { z } from 'zod'

export const transactionTypeSchema = z.enum(['INCOME', 'EXPENSE', 'TRANSFER'])

export const transactionSourceSchema = z.enum([
  'MANUAL',
  'INSTANT_PHOTO',
  'BANK_NOTIFICATION',
  'GROUP_SPLIT',
  'DEBT_LEND',
  'DEBT_BORROW',
  'DEBT_REPAYMENT',
])

export const positiveVndAmountSchema = z
  .number()
  .int()
  .min(1)
  .max(Number.MAX_SAFE_INTEGER)

function optionalNullableTrimmed(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional()
}

export const transactionSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  type: transactionTypeSchema,
  amountVnd: positiveVndAmountSchema,
  title: z.string().max(160),
  note: z.string().nullable(),
  occurredAt: z.iso.datetime(),
  categoryId: z.uuid().nullable(),
  accountId: z.uuid(),
  destinationAccountId: z.uuid().nullable(),
  source: transactionSourceSchema,
  excludeFromMl: z.boolean(),
  version: z.number().int().min(1),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
})

export const createTransactionRequestSchema = z
  .object({
    id: z.uuid().optional(),
    type: transactionTypeSchema,
    amountVnd: positiveVndAmountSchema,
    title: z.string().trim().max(160).default(''),
    note: optionalNullableTrimmed(2000),
    occurredAt: z.iso.datetime({ offset: true }).optional(),
    categoryId: z.uuid().nullable().optional(),
    accountId: z.uuid(),
    destinationAccountId: z.uuid().nullable().optional(),
    source: transactionSourceSchema.default('MANUAL'),
    excludeFromMl: z.boolean().default(false),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.type === 'TRANSFER') {
      if (value.categoryId !== undefined && value.categoryId !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['categoryId'],
          message: 'categoryId must be null for TRANSFER transactions',
        })
      }
      if (value.destinationAccountId === undefined || value.destinationAccountId === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['destinationAccountId'],
          message: 'destinationAccountId is required for TRANSFER transactions',
        })
      } else if (value.destinationAccountId === value.accountId) {
        ctx.addIssue({
          code: 'custom',
          path: ['destinationAccountId'],
          message: 'destinationAccountId must differ from accountId',
        })
      }
    } else if (value.destinationAccountId !== undefined && value.destinationAccountId !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['destinationAccountId'],
        message: 'destinationAccountId must be null for non-TRANSFER transactions',
      })
    }
  })

export const updateTransactionRequestSchema = z
  .object({
    type: transactionTypeSchema.optional(),
    amountVnd: positiveVndAmountSchema.optional(),
    title: z.string().trim().max(160).optional(),
    note: optionalNullableTrimmed(2000),
    occurredAt: z.iso.datetime({ offset: true }).optional(),
    categoryId: z.uuid().nullable().optional(),
    accountId: z.uuid().optional(),
    destinationAccountId: z.uuid().nullable().optional(),
    excludeFromMl: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one field is required',
  })

export const transactionsQuerySchema = z.object({
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  type: transactionTypeSchema.optional(),
  categoryId: z.uuid().optional(),
  accountId: z.uuid().optional(),
  q: z
    .string()
    .trim()
    .max(160)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional(),
  cursor: z.string().trim().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const transactionsListResponseSchema = z.object({
  transactions: z.array(transactionSchema),
  nextCursor: z.string().min(1).nullable(),
})

export const deleteTransactionResponseSchema = z.object({
  id: z.uuid(),
  deletedAt: z.iso.datetime(),
})

export const transactionErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'SERVER_ERROR',
])

export const transactionErrorResponseSchema = z.object({ error: transactionErrorCodeSchema })

export type TransactionType = z.infer<typeof transactionTypeSchema>
export type TransactionSource = z.infer<typeof transactionSourceSchema>
export type Transaction = z.infer<typeof transactionSchema>
export type CreateTransactionRequest = z.input<typeof createTransactionRequestSchema>
export type ParsedCreateTransactionRequest = z.output<typeof createTransactionRequestSchema>
export type UpdateTransactionRequest = z.input<typeof updateTransactionRequestSchema>
export type ParsedUpdateTransactionRequest = z.output<typeof updateTransactionRequestSchema>
export type TransactionsQuery = z.input<typeof transactionsQuerySchema>
export type ParsedTransactionsQuery = z.output<typeof transactionsQuerySchema>
export type TransactionsListResponse = z.infer<typeof transactionsListResponseSchema>
export type DeleteTransactionResponse = z.infer<typeof deleteTransactionResponseSchema>
export type TransactionErrorCode = z.infer<typeof transactionErrorCodeSchema>
