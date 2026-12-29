export type BankBrandId =
  | 'momo'
  | 'bidv'
  | 'vietinbank'
  | 'techcombank'
  | 'vietcombank'
  | 'mbbank'
  | 'acb'
  | 'vpbank'
  | 'tpbank'
  | 'zalopay'
  | 'agribank'
  | 'sacombank'

export type MatchableAccountType = 'CASH' | 'BANK' | 'E_WALLET' | 'SAVINGS'

export interface MatchableAccount {
  id: string
  name: string
  reference?: string | null
  type: MatchableAccountType
  isArchived: boolean
  deletedAt: string | null
}

const PACKAGE_TO_BRAND: Record<string, BankBrandId> = {
  'com.mservice.momotransfer': 'momo',
  'com.vnpay.bidv': 'bidv',
  'com.vietinbank.ipay': 'vietinbank',
  'vn.com.techcombank.bb.app': 'techcombank',
}

function normalizeMatchText(value: string): string {
  return value
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function isActiveAccount(account: MatchableAccount): boolean {
  return !account.isArchived && account.deletedAt === null
}

export function detectBankBrand(input: {
  packageName?: string | null
  name?: string | null
  reference?: string | null
}): BankBrandId | null {
  const pkg = input.packageName?.trim().toLowerCase()
  if (pkg && pkg in PACKAGE_TO_BRAND) {
    return PACKAGE_TO_BRAND[pkg]
  }
  const hay = normalizeMatchText(`${input.name ?? ''} ${input.reference ?? ''}`)

  if (/\bmomo\b/.test(hay)) return 'momo'
  if (/\bbidv\b/.test(hay)) return 'bidv'
  if (/vietin|ipay|\bctg\b/.test(hay)) return 'vietinbank'
  if (/techcom|\btcb\b/.test(hay)) return 'techcombank'
  if (/vietcom|\bvcb\b/.test(hay)) return 'vietcombank'
  if (/\bmb\b|mbbank|quan doi/.test(hay)) return 'mbbank'
  if (/\bacb\b|a chau/.test(hay)) return 'acb'
  if (/vpbank|\bvpb\b/.test(hay)) return 'vpbank'
  if (/tpbank|\btpb\b|tien phong/.test(hay)) return 'tpbank'
  if (/zalopay|zalo pay/.test(hay)) return 'zalopay'
  if (/agribank|agri/.test(hay)) return 'agribank'
  if (/sacombank|\bstb\b/.test(hay)) return 'sacombank'
  return null
}

export function getPrimaryAccountTypeForBrand(brand: BankBrandId): 'BANK' | 'E_WALLET' {
  return brand === 'momo' || brand === 'zalopay' ? 'E_WALLET' : 'BANK'
}

export function findMatchingAccountId(input: {
  packageName: string
  accounts: readonly MatchableAccount[]
  defaultAccountId?: string | null
}): string {
  const brand = detectBankBrand({ packageName: input.packageName })
  if (!brand) return ''

  const matching = input.accounts.filter(
    (account) =>
      isActiveAccount(account) &&
      detectBankBrand({ name: account.name, reference: account.reference }) === brand,
  )
  if (matching.length === 0) return ''

  if (input.defaultAccountId) {
    const defaultMatch = matching.find((account) => account.id === input.defaultAccountId)
    if (defaultMatch) return defaultMatch.id
  }

  const primaryType = getPrimaryAccountTypeForBrand(brand)
  const primaryMatch = matching.find((account) => account.type === primaryType)
  if (primaryMatch) return primaryMatch.id

  return matching[0].id
}

export function resolveNotificationAccountId(input: {
  packageName: string
  manualAccountId?: string | null
  accounts: readonly MatchableAccount[]
  defaultAccountId?: string | null
}): string {
  if (input.manualAccountId) {
    const manualAccount = input.accounts.find(
      (account) => account.id === input.manualAccountId && isActiveAccount(account),
    )
    if (manualAccount) return manualAccount.id
  }

  return findMatchingAccountId({
    packageName: input.packageName,
    accounts: input.accounts,
    defaultAccountId: input.defaultAccountId,
  })
}
