import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CategoryColor, CategoryIcon, CategoryType } from '@so-tien/shared/categories'
import { createDatabase, type Database } from '../src/db.js'

export interface SystemCategorySeed {
  id: string
  code: string
  name: string
  type: CategoryType
  icon: CategoryIcon
  color: CategoryColor
  sortOrder: number
}

export const SYSTEM_CATEGORIES: readonly SystemCategorySeed[] = [
  { id: '00000000-0000-4000-8000-000000000101', code: 'salary', name: 'Lương', type: 'INCOME', icon: 'Banknote', color: 'green', sortOrder: 1 },
  { id: '00000000-0000-4000-8000-000000000102', code: 'freelance', name: 'Làm thêm', type: 'INCOME', icon: 'BriefcaseBusiness', color: 'green', sortOrder: 2 },
  { id: '00000000-0000-4000-8000-000000000103', code: 'housing', name: 'Nhà ở', type: 'EXPENSE', icon: 'House', color: 'green', sortOrder: 3 },
  { id: '00000000-0000-4000-8000-000000000104', code: 'food', name: 'Ăn uống', type: 'EXPENSE', icon: 'Utensils', color: 'amber', sortOrder: 4 },
  { id: '00000000-0000-4000-8000-000000000105', code: 'shopping', name: 'Mua sắm', type: 'EXPENSE', icon: 'ShoppingBag', color: 'blue', sortOrder: 5 },
  { id: '00000000-0000-4000-8000-000000000106', code: 'transport', name: 'Di chuyển', type: 'EXPENSE', icon: 'CarFront', color: 'green', sortOrder: 6 },
  { id: '00000000-0000-4000-8000-000000000107', code: 'utilities', name: 'Hóa đơn', type: 'EXPENSE', icon: 'Zap', color: 'blue', sortOrder: 7 },
  { id: '00000000-0000-4000-8000-000000000108', code: 'health', name: 'Sức khỏe', type: 'EXPENSE', icon: 'HeartPulse', color: 'rose', sortOrder: 8 },
  { id: '00000000-0000-4000-8000-000000000109', code: 'leisure', name: 'Giải trí', type: 'EXPENSE', icon: 'Clapperboard', color: 'amber', sortOrder: 9 },
] as const

export async function seedSystemCategories(db: Database): Promise<void> {
  for (const item of SYSTEM_CATEGORIES) {
    const existingByCode = await db.category.findFirst({
      where: { userId: null, code: item.code },
      select: { id: true },
    })
    if (existingByCode) {
      await db.category.update({
        where: { id: existingByCode.id },
        data: {
          name: item.name,
          type: item.type,
          icon: item.icon,
          color: item.color,
          isSystem: true,
          userId: null,
          sortOrder: item.sortOrder,
        },
      })
    } else {
      await db.category.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          userId: null,
          code: item.code,
          name: item.name,
          type: item.type,
          icon: item.icon,
          color: item.color,
          isSystem: true,
          sortOrder: item.sortOrder,
        },
        update: {
          userId: null,
          code: item.code,
          name: item.name,
          type: item.type,
          icon: item.icon,
          color: item.color,
          isSystem: true,
          sortOrder: item.sortOrder,
        },
      })
    }
  }
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required')
  }
  const db = createDatabase(databaseUrl)
  try {
    await seedSystemCategories(db)
    console.log(`Seeded ${SYSTEM_CATEGORIES.length} system categories`)
  } finally {
    await db.$disconnect()
  }
}
