import { z } from 'zod'

export const incomeModeSchema = z.enum(['MONTHLY', 'DAILY'])
export const themePreferenceSchema = z.enum(['SYSTEM', 'LIGHT', 'DARK'])

export const userProfileSchema = z.object({
  userId: z.uuid(),
  displayName: z.string().max(100),
  phone: z.string().max(20).nullable(),
  incomeMode: incomeModeSchema,
  paydayOfMonth: z.number().int().min(1).max(31),
  dailyNetTargetVnd: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
  defaultAccountId: z.uuid().nullable(),
  bankBin: z.string().max(16).nullable(),
  bankAccountNo: z.string().max(32).nullable(),
  bankAccountName: z.string().max(120).nullable(),
  themePreference: themePreferenceSchema,
  version: z.number().int().min(1),
  updatedAt: z.iso.datetime(),
})

function optionalNullableTrimmed(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional()
}

export const updateProfileRequestSchema = z
  .object({
    displayName: z.string().trim().max(100).optional(),
    phone: optionalNullableTrimmed(20),
    incomeMode: incomeModeSchema.optional(),
    paydayOfMonth: z.number().int().min(1).max(31).optional(),
    dailyNetTargetVnd: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable().optional(),
    defaultAccountId: z.uuid().nullable().optional(),
    bankBin: optionalNullableTrimmed(16),
    bankAccountNo: optionalNullableTrimmed(32),
    bankAccountName: optionalNullableTrimmed(120),
    themePreference: themePreferenceSchema.optional(),
  })
  .strict()

export const profileErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'SERVER_ERROR',
])
export const profileErrorResponseSchema = z.object({ error: profileErrorCodeSchema })

export type IncomeMode = z.infer<typeof incomeModeSchema>
export type ThemePreference = z.infer<typeof themePreferenceSchema>
export type UserProfile = z.infer<typeof userProfileSchema>
export type UpdateProfileRequest = z.input<typeof updateProfileRequestSchema>
export type ParsedUpdateProfileRequest = z.output<typeof updateProfileRequestSchema>
export type ProfileErrorCode = z.infer<typeof profileErrorCodeSchema>
