import type { ParsedUpdateProfileRequest, UserProfile } from '@so-tien/shared/profile'
import type { Database } from '../db.js'

type UserProfileModel = Awaited<ReturnType<Database['userProfile']['upsert']>>
type UserProfileUpdateInput = Parameters<Database['userProfile']['update']>[0]['data']

function serializeProfile(row: UserProfileModel): UserProfile {
  return {
    userId: row.userId,
    displayName: row.displayName,
    phone: row.phone,
    incomeMode: row.incomeMode,
    paydayOfMonth: row.paydayOfMonth,
    dailyNetTargetVnd: row.dailyNetTargetVnd === null ? null : Number(row.dailyNetTargetVnd),
    defaultAccountId: row.defaultAccountId,
    bankBin: row.bankBin,
    bankAccountNo: row.bankAccountNo,
    bankAccountName: row.bankAccountName,
    themePreference: row.themePreference,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function getOrCreateProfile(db: Database, userId: string): Promise<UserProfile> {
  const row = await db.userProfile.upsert({
    where: { userId },
    create: { userId },
    update: {},
  })
  return serializeProfile(row)
}

export async function updateProfile(
  db: Database,
  userId: string,
  patch: ParsedUpdateProfileRequest,
): Promise<UserProfile> {
  const data: UserProfileUpdateInput = {
    version: { increment: 1 },
  }
  if (patch.displayName !== undefined) data.displayName = patch.displayName
  if (patch.phone !== undefined) data.phone = patch.phone
  if (patch.incomeMode !== undefined) data.incomeMode = patch.incomeMode
  if (patch.paydayOfMonth !== undefined) data.paydayOfMonth = patch.paydayOfMonth
  if (patch.dailyNetTargetVnd !== undefined) {
    data.dailyNetTargetVnd = patch.dailyNetTargetVnd === null ? null : BigInt(patch.dailyNetTargetVnd)
  }
  if (patch.defaultAccountId !== undefined) data.defaultAccountId = patch.defaultAccountId
  if (patch.bankBin !== undefined) data.bankBin = patch.bankBin
  if (patch.bankAccountNo !== undefined) data.bankAccountNo = patch.bankAccountNo
  if (patch.bankAccountName !== undefined) data.bankAccountName = patch.bankAccountName
  if (patch.themePreference !== undefined) data.themePreference = patch.themePreference

  return db.$transaction(async (tx) => {
    await tx.userProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
    })
    const updated = await tx.userProfile.update({
      where: { userId },
      data,
    })
    return serializeProfile(updated)
  })
}
