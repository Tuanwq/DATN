import { z } from 'zod'

export const categoryTypeSchema = z.enum(['INCOME', 'EXPENSE'])

export const categoryColorSchema = z.enum(['green', 'amber', 'blue', 'rose'])

export const categoryIconSchema = z.enum([
  'Banknote',
  'BriefcaseBusiness',
  'House',
  'Utensils',
  'ShoppingBag',
  'CarFront',
  'Zap',
  'HeartPulse',
  'Clapperboard',
  'Tag',
  'Gift',
  'GraduationCap',
  'Plane',
  'Coffee',
  'Smartphone',
  'PiggyBank',
])

export const categoryCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/)

export const categorySchema = z.object({
  id: z.uuid(),
  userId: z.uuid().nullable(),
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(80),
  type: categoryTypeSchema,
  icon: z.string().min(1).max(40),
  color: categoryColorSchema,
  isSystem: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
})

export const categoriesListResponseSchema = z.object({
  categories: z.array(categorySchema),
})

export const createCategoryRequestSchema = z
  .object({
    id: z.uuid().optional(),
    code: categoryCodeSchema.optional(),
    name: z.string().trim().min(1).max(80),
    type: categoryTypeSchema,
    icon: categoryIconSchema.default('Tag'),
    color: categoryColorSchema.default('green'),
    sortOrder: z.number().int().min(0).max(10000).optional(),
  })
  .strict()

export const updateCategoryRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    type: categoryTypeSchema.optional(),
    icon: categoryIconSchema.optional(),
    color: categoryColorSchema.optional(),
    sortOrder: z.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((v) => v !== undefined), {
    message: 'At least one field is required',
  })

export const deleteCategoryResponseSchema = z.object({
  id: z.uuid(),
})

export const categoryErrorCodeSchema = z.enum([
  'INVALID_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'SERVER_ERROR',
])

export const categoryErrorResponseSchema = z.object({ error: categoryErrorCodeSchema })

export type CategoryType = z.infer<typeof categoryTypeSchema>
export type CategoryColor = z.infer<typeof categoryColorSchema>
export type CategoryIcon = z.infer<typeof categoryIconSchema>
export type Category = z.infer<typeof categorySchema>
export type CategoriesListResponse = z.infer<typeof categoriesListResponseSchema>
export type CreateCategoryRequest = z.input<typeof createCategoryRequestSchema>
export type ParsedCreateCategoryRequest = z.output<typeof createCategoryRequestSchema>
export type UpdateCategoryRequest = z.input<typeof updateCategoryRequestSchema>
export type ParsedUpdateCategoryRequest = z.output<typeof updateCategoryRequestSchema>
export type DeleteCategoryResponse = z.infer<typeof deleteCategoryResponseSchema>
export type CategoryErrorCode = z.infer<typeof categoryErrorCodeSchema>
