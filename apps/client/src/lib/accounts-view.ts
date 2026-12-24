import type { Account } from '@so-tien/shared/accounts'
import type { Category, CategoryType } from '@so-tien/shared/categories'

export const MASKED_VND = '•••••••• ₫'

export function computeHeroSummary(
  accounts: readonly Pick<Account, 'type' | 'currentBalanceVnd'>[],
  totalBalanceVnd: number,
): { totalBalanceVnd: number; liquidBalanceVnd: number; savingsBalanceVnd: number } {
  let savingsBalanceVnd = 0
  let liquidBalanceVnd = 0
  for (const account of accounts) {
    if (account.type === 'SAVINGS') {
      savingsBalanceVnd += account.currentBalanceVnd
    } else {
      liquidBalanceVnd += account.currentBalanceVnd
    }
  }
  return { totalBalanceVnd, liquidBalanceVnd, savingsBalanceVnd }
}

export function formatHeroUpdatedMeta(
  accounts: readonly Pick<Account, 'updatedAt'>[],
  now: Date = new Date(),
): string {
  const monthSuffix = `T${now.getMonth() + 1}/${now.getFullYear()}`
  let latestMs = Number.NEGATIVE_INFINITY
  for (const account of accounts) {
    const parsed = Date.parse(account.updatedAt)
    if (!Number.isNaN(parsed) && parsed > latestMs) {
      latestMs = parsed
    }
  }
  if (!Number.isFinite(latestMs)) {
    return `Cuối ${monthSuffix}`
  }

  const diffMs = Math.max(0, now.getTime() - latestMs)
  const diffMin = Math.floor(diffMs / 60000)

  let label: string
  if (diffMin < 1) {
    label = 'Vừa xong'
  } else if (diffMin < 60) {
    label = `${diffMin} phút trước`
  } else if (diffMin < 1440) {
    label = `${Math.floor(diffMin / 60)} giờ trước`
  } else {
    const d = new Date(latestMs)
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    label = `${dd}/${mm}/${d.getFullYear()}`
  }

  return `Cập nhật: ${label} • ${monthSuffix}`
}

export function formatAccountSubtitle(
  reference: string | null | undefined,
  isDefault: boolean,
): string {
  const trimmed = reference?.trim() ?? ''
  const base = trimmed.length > 0 ? trimmed : 'Ví cá nhân'
  return isDefault ? `${base} • Mặc định` : base
}

export function moveCustomCategoryInDraft<
  T extends Pick<Category, 'id' | 'type' | 'isSystem' | 'sortOrder'>,
>(
  draft: readonly T[],
  tab: CategoryType,
  categoryId: string,
  direction: -1 | 1,
): T[] {
  const customInTab = draft.filter((item) => !item.isSystem && item.type === tab)
  const customIndex = customInTab.findIndex((item) => item.id === categoryId)
  const targetCustomIndex = customIndex + direction
  if (
    customIndex === -1 ||
    targetCustomIndex < 0 ||
    targetCustomIndex >= customInTab.length
  ) {
    return [...draft]
  }

  const swapped = [...customInTab]
  const temp = swapped[customIndex]
  swapped[customIndex] = swapped[targetCustomIndex]
  swapped[targetCustomIndex] = temp

  const sorted = customInTab
    .map((item) => Math.max(0, Math.min(10000, Math.trunc(item.sortOrder))))
    .sort((a, b) => a - b)

  const next: number[] = new Array(sorted.length)
  for (let i = 0; i < sorted.length; i++) {
    const minVal = i === 0 ? sorted[0] : next[i - 1] + 1
    next[i] = Math.min(10000, Math.max(sorted[i], minVal))
  }
  for (let i = next.length - 2; i >= 0; i--) {
    if (next[i] >= next[i + 1]) {
      next[i] = Math.max(0, next[i + 1] - 1)
    }
  }

  const reordered = swapped.map((item, idx) => ({
    ...item,
    sortOrder: next[idx],
  }))

  let cursor = 0
  return draft.map((item) => {
    if (!item.isSystem && item.type === tab) {
      return reordered[cursor++]
    }
    return item
  })
}

export function computeCategoryReorderPatches<
  T extends Pick<Category, 'id' | 'isSystem' | 'sortOrder'>,
>(
  original: readonly T[],
  draft: readonly T[],
): Array<{ id: string; sortOrder: number }> {
  const originalById = new Map<string, T>()
  for (const item of original) {
    originalById.set(item.id, item)
  }

  const patches: Array<{ id: string; sortOrder: number }> = []
  for (const item of draft) {
    if (item.isSystem) continue
    const orig = originalById.get(item.id)
    if (orig && orig.sortOrder !== item.sortOrder) {
      patches.push({ id: item.id, sortOrder: item.sortOrder })
    }
  }
  return patches
}
