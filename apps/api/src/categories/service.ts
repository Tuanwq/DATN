import { randomBytes, randomUUID } from 'node:crypto'
import type {
  CategoriesListResponse,
  Category,
  CategoryColor,
  DeleteCategoryResponse,
  ParsedCreateCategoryRequest,
  ParsedUpdateCategoryRequest,
} from '@so-tien/shared/categories'
import type { Database } from '../db.js'

type CategoryModel = Awaited<ReturnType<Database['category']['create']>>
type CategoryUpdateInput = Parameters<Database['category']['update']>[0]['data']

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

function isPrismaForeignKeyViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2003'
  )
}

function serializeCategory(row: CategoryModel): Category {
  return {
    id: row.id,
    userId: row.userId,
    code: row.code,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: row.color as CategoryColor,
    isSystem: row.isSystem,
    sortOrder: row.sortOrder,
  }
}

function slugifyCategoryName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return normalized.length > 0 ? normalized : 'cat'
}

function appendHexSuffix(base: string): string {
  const suffix = randomBytes(3).toString('hex')
  const trimmedBase = base.slice(0, 40 - suffix.length - 1).replace(/-+$/g, '')
  return trimmedBase.length > 0 ? `${trimmedBase}-${suffix}` : `cat-${suffix}`
}

export async function listCategories(db: Database, userId: string): Promise<CategoriesListResponse> {
  const rows = await db.category.findMany({
    where: {
      OR: [
        { isSystem: true, userId: null },
        { userId },
      ],
    },
    orderBy: [{ sortOrder: 'asc' }, { isSystem: 'desc' }, { name: 'asc' }],
  })
  return { categories: rows.map(serializeCategory) }
}

export async function createCategory(
  db: Database,
  userId: string,
  input: ParsedCreateCategoryRequest,
): Promise<{ status: 'OK'; category: Category } | { status: 'CONFLICT' }> {
  const id = input.id ?? randomUUID()

  let sortOrder = input.sortOrder
  if (sortOrder === undefined) {
    const agg = await db.category.aggregate({
      where: {
        OR: [
          { isSystem: true, userId: null },
          { userId },
        ],
      },
      _max: { sortOrder: true },
    })
    sortOrder = Math.min(10000, Math.max(10, (agg._max.sortOrder ?? 9) + 1))
  }

  let code = input.code
  if (code === undefined) {
    const base = slugifyCategoryName(input.name)
    const existing = await db.category.findFirst({
      where: { userId, code: base },
      select: { id: true },
    })
    code = existing ? appendHexSuffix(base) : base
  }

  try {
    const created = await db.category.create({
      data: {
        id,
        userId,
        code,
        name: input.name,
        type: input.type,
        icon: input.icon,
        color: input.color,
        isSystem: false,
        sortOrder,
      },
    })
    return { status: 'OK', category: serializeCategory(created) }
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      return { status: 'CONFLICT' }
    }
    throw error
  }
}

export async function updateCategory(
  db: Database,
  userId: string,
  categoryId: string,
  patch: ParsedUpdateCategoryRequest,
): Promise<{ status: 'OK'; category: Category } | { status: 'NOT_FOUND' } | { status: 'FORBIDDEN' }> {
  const existing = await db.category.findUnique({
    where: { id: categoryId },
    select: { id: true, userId: true, isSystem: true },
  })
  if (!existing) {
    return { status: 'NOT_FOUND' }
  }
  if (existing.isSystem) {
    return { status: 'FORBIDDEN' }
  }
  if (existing.userId !== userId) {
    return { status: 'NOT_FOUND' }
  }

  const data: CategoryUpdateInput = {}
  if (patch.name !== undefined) data.name = patch.name
  if (patch.type !== undefined) data.type = patch.type
  if (patch.icon !== undefined) data.icon = patch.icon
  if (patch.color !== undefined) data.color = patch.color
  if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder

  const updated = await db.category.update({
    where: { id: categoryId },
    data,
  })
  return { status: 'OK', category: serializeCategory(updated) }
}

export async function deleteCategory(
  db: Database,
  userId: string,
  categoryId: string,
): Promise<
  | { status: 'OK'; result: DeleteCategoryResponse }
  | { status: 'NOT_FOUND' }
  | { status: 'FORBIDDEN' }
  | { status: 'CONFLICT' }
> {
  const existing = await db.category.findUnique({
    where: { id: categoryId },
    select: { id: true, userId: true, isSystem: true },
  })
  if (!existing) {
    return { status: 'NOT_FOUND' }
  }
  if (existing.isSystem) {
    return { status: 'FORBIDDEN' }
  }
  if (existing.userId !== userId) {
    return { status: 'NOT_FOUND' }
  }

  const referencingTx = await db.transaction.findFirst({
    where: { categoryId },
    select: { id: true },
  })
  if (referencingTx) {
    return { status: 'CONFLICT' }
  }

  try {
    await db.category.delete({ where: { id: categoryId } })
    return { status: 'OK', result: { id: categoryId } }
  } catch (error) {
    if (isPrismaForeignKeyViolation(error)) {
      return { status: 'CONFLICT' }
    }
    throw error
  }
}
