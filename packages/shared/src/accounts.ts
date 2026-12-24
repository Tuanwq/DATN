import { z } from 'zod'

export const accountTypeSchema = z.enum(['CASH', 'BANK', 'E_WALLET', 'SAVINGS'])

export const vndAmountSchema = z
  .number()
  .int()
  .min(-Number.MAX_SAFE_INTEGER)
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

export const accountSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string().min(1).max(80),
  type: accountTypeSchema,
  reference: z.string().max(64).nullable(),
  initialBalanceVnd: vndAmountSchema,
  currentBalanceVnd: vndAmountSchema,
  isArchived: z.boolean(),
  version: z.number().int().min(1),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
})

export const accountsListResponseSchema = z.object({
  accounts: z.array(accountSchema),
  totalBalanceVnd: vndAmountSchema,
})

export const createAccountRequestSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(80),
    type: accountTypeSchema,
    reference: optionalNullableTrimmed(64),
    initialBalanceVnd: vndAmountSchema.default(0),
  })
  .strict()

export const updateAccountRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    type: accountTypeSchema.optional(),
    reference: optionalNullableTrimmed(64),
    isArchived: z.boolean().optional(),
    currentBalanceVnd: vndAmountSchema.optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one field is required',
  })

export const deleteAccountResponseSchema = z.object({
  id: z.uuid(),
  deletedAt: z.iso.datetime(),
})

export const accountErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'SERVER_ERROR',
])

export const accountErrorResponseSchema = z.object({ error: accountErrorCodeSchema })

export type AccountType = z.infer<typeof accountTypeSchema>
export type Account = z.infer<typeof accountSchema>
export type AccountsListResponse = z.infer<typeof accountsListResponseSchema>
export type CreateAccountRequest = z.input<typeof createAccountRequestSchema>
export type ParsedCreateAccountRequest = z.output<typeof createAccountRequestSchema>
export type UpdateAccountRequest = z.input<typeof updateAccountRequestSchema>
export type ParsedUpdateAccountRequest = z.output<typeof updateAccountRequestSchema>
export type DeleteAccountResponse = z.infer<typeof deleteAccountResponseSchema>
export type AccountErrorCode = z.infer<typeof accountErrorCodeSchema>
