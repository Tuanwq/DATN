import { z } from 'zod'

export const SUPPORTED_BANK_PACKAGES = [
  'com.vnpay.bidv',
  'com.vietinbank.ipay',
  'vn.com.techcombank.bb.app',
  'com.mservice.momotransfer',
] as const

export const supportedBankPackageSchema = z.enum(SUPPORTED_BANK_PACKAGES)

export const notificationImportStatusSchema = z.enum(['PENDING', 'CONFIRMED', 'IGNORED'])

export const notificationImportParsedTypeSchema = z.enum(['INCOME', 'EXPENSE'])

export const rawHashSchema = z.string().regex(/^[0-9a-f]{64}$/)

const positiveVndAmountSchema = z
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

const confirmedTransactionSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  type: z.enum(['INCOME', 'EXPENSE', 'TRANSFER']),
  amountVnd: positiveVndAmountSchema,
  title: z.string().max(160),
  note: z.string().nullable(),
  occurredAt: z.iso.datetime(),
  categoryId: z.uuid().nullable(),
  accountId: z.uuid(),
  destinationAccountId: z.uuid().nullable(),
  source: z.enum([
    'MANUAL',
    'INSTANT_PHOTO',
    'BANK_NOTIFICATION',
    'GROUP_SPLIT',
    'DEBT_LEND',
    'DEBT_BORROW',
    'DEBT_REPAYMENT',
  ]),
  excludeFromMl: z.boolean(),
  version: z.number().int().min(1),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
})

export const notificationImportSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  packageName: z.string().min(1).max(120),
  rawHash: rawHashSchema,
  parsedAmountVnd: positiveVndAmountSchema,
  parsedType: notificationImportParsedTypeSchema,
  parsedMerchant: z.string().max(160).nullable(),
  occurredAt: z.iso.datetime(),
  status: notificationImportStatusSchema,
  transactionId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
})

export const createNotificationImportRequestSchema = z
  .object({
    id: z.uuid().optional(),
    packageName: supportedBankPackageSchema,
    rawHash: rawHashSchema,
    parsedAmountVnd: positiveVndAmountSchema,
    parsedType: notificationImportParsedTypeSchema,
    parsedMerchant: optionalNullableTrimmed(160),
    occurredAt: z.iso.datetime({ offset: true }),
  })
  .strict()

export const createNotificationImportResponseSchema = z.object({
  notificationImport: notificationImportSchema,
  deduplicated: z.boolean(),
})

export const notificationImportsQuerySchema = z.object({
  status: notificationImportStatusSchema.default('PENDING'),
})

export const notificationImportsListResponseSchema = z.object({
  notificationImports: z.array(notificationImportSchema),
})

export const confirmNotificationImportRequestSchema = z
  .object({
    accountId: z.uuid(),
    categoryId: z.uuid().nullable().optional(),
    title: z.string().trim().max(160).optional(),
    note: optionalNullableTrimmed(2000),
    occurredAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()

export const confirmNotificationImportResponseSchema = z.object({
  notificationImport: notificationImportSchema,
  transaction: confirmedTransactionSchema,
})

export const ignoreNotificationImportResponseSchema = z.object({
  notificationImport: notificationImportSchema,
})

export const notificationImportErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'SERVER_ERROR',
])

export const notificationImportErrorResponseSchema = z.object({
  error: notificationImportErrorCodeSchema,
})

export type SupportedBankPackage = (typeof SUPPORTED_BANK_PACKAGES)[number]
export type NotificationImportStatus = z.infer<typeof notificationImportStatusSchema>
export type NotificationImportParsedType = z.infer<typeof notificationImportParsedTypeSchema>
export type NotificationImport = z.infer<typeof notificationImportSchema>
export type CreateNotificationImportRequest = z.input<typeof createNotificationImportRequestSchema>
export type ParsedCreateNotificationImportRequest = z.output<typeof createNotificationImportRequestSchema>
export type CreateNotificationImportResponse = z.infer<typeof createNotificationImportResponseSchema>
export type NotificationImportsQuery = z.input<typeof notificationImportsQuerySchema>
export type ParsedNotificationImportsQuery = z.output<typeof notificationImportsQuerySchema>
export type NotificationImportsListResponse = z.infer<typeof notificationImportsListResponseSchema>
export type ConfirmNotificationImportRequest = z.input<typeof confirmNotificationImportRequestSchema>
export type ParsedConfirmNotificationImportRequest = z.output<typeof confirmNotificationImportRequestSchema>
export type ConfirmNotificationImportResponse = z.infer<typeof confirmNotificationImportResponseSchema>
export type IgnoreNotificationImportResponse = z.infer<typeof ignoreNotificationImportResponseSchema>
export type NotificationImportErrorCode = z.infer<typeof notificationImportErrorCodeSchema>
