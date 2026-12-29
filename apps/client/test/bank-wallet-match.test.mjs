import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

function resolveClientSrcUrl(relPath) {
  const override = process.env.SO_TIEN_CLIENT_SRC
  if (override) {
    const base = path.resolve(override)
    return pathToFileURL(path.join(base, relPath)).href
  }
  return new URL(`../src/${relPath}`, import.meta.url).href
}

async function loadModule() {
  return import(resolveClientSrcUrl('lib/bank-wallet-match.ts'))
}

function makeAccount(overrides) {
  return {
    id: overrides.id,
    name: overrides.name,
    reference: overrides.reference ?? null,
    type: overrides.type ?? 'BANK',
    isArchived: overrides.isArchived ?? false,
    deletedAt: overrides.deletedAt ?? null,
  }
}

test('[c1-01] findMatchingAccountId auto-selects matching active wallet for all 4 packages over different defaultAccountId', async () => {
  const { findMatchingAccountId, getPrimaryAccountTypeForBrand, detectBankBrand } = await loadModule()
  assert.equal(typeof findMatchingAccountId, 'function')
  assert.equal(typeof getPrimaryAccountTypeForBrand, 'function')
  assert.equal(typeof detectBankBrand, 'function')

  assert.equal(getPrimaryAccountTypeForBrand('momo'), 'E_WALLET')
  assert.equal(getPrimaryAccountTypeForBrand('zalopay'), 'E_WALLET')
  for (const bankBrand of [
    'bidv',
    'vietinbank',
    'techcombank',
    'vietcombank',
    'mbbank',
    'acb',
    'vpbank',
    'tpbank',
    'agribank',
    'sacombank',
  ]) {
    assert.equal(
      getPrimaryAccountTypeForBrand(bankBrand),
      'BANK',
      `Primary type for ${bankBrand} must be BANK`,
    )
  }

  const accounts = [
    makeAccount({ id: 'acc-cash', name: 'Tiền mặt', type: 'CASH' }),
    makeAccount({ id: 'acc-vcb', name: 'Vietcombank', reference: 'VCB 0011', type: 'BANK' }),
    makeAccount({ id: 'acc-bidv', name: 'Tài khoản ĐẦU TƯ BIDV', type: 'BANK' }),
    makeAccount({ id: 'acc-vietin', name: 'Tài khoản lương', reference: 'iPay 10187654', type: 'BANK' }),
    makeAccount({ id: 'acc-tcb', name: 'Thẻ thanh toán', reference: 'TCB •••• 9911', type: 'BANK' }),
    makeAccount({ id: 'acc-momo', name: 'Ví điện tử MoMo', type: 'E_WALLET' }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts,
      defaultAccountId: 'acc-cash',
    }),
    'acc-bidv',
    'BIDV notification must auto-select BIDV wallet over default Tiền mặt',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vietinbank.ipay',
      accounts,
      defaultAccountId: 'acc-vcb',
    }),
    'acc-vietin',
    'VietinBank notification must auto-select wallet matched by reference over default VCB',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'vn.com.techcombank.bb.app',
      accounts,
      defaultAccountId: 'acc-cash',
    }),
    'acc-tcb',
    'Techcombank notification must auto-select wallet matched by TCB reference over default Tiền mặt',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.mservice.momotransfer',
      accounts,
      defaultAccountId: 'acc-vcb',
    }),
    'acc-momo',
    'MoMo notification must auto-select MoMo wallet over default VCB',
  )
})

test('[c1-01] detectBankBrand normalizes case, Vietnamese diacritics, and đ/Đ accurately', async () => {
  const { detectBankBrand } = await loadModule()

  assert.equal(detectBankBrand({ packageName: 'com.vnpay.bidv' }), 'bidv')
  assert.equal(detectBankBrand({ packageName: 'com.vietinbank.ipay' }), 'vietinbank')
  assert.equal(detectBankBrand({ packageName: 'vn.com.techcombank.bb.app' }), 'techcombank')
  assert.equal(detectBankBrand({ packageName: 'com.mservice.momotransfer' }), 'momo')

  assert.equal(detectBankBrand({ name: 'Ngân hàng Quân Đội' }), 'mbbank', 'Must normalize Đ/đ in Quân Đội')
  assert.equal(detectBankBrand({ name: 'quân đội nhân dân' }), 'mbbank', 'Must normalize lowercase đ')
  assert.equal(detectBankBrand({ name: 'Ngân hàng Á Châu' }), 'acb')
  assert.equal(detectBankBrand({ name: 'Ngân hàng Tiên Phong' }), 'tpbank')
  assert.equal(detectBankBrand({ name: 'Ví cá nhân', reference: 'vietin 1234' }), 'vietinbank')
  assert.equal(detectBankBrand({ name: 'Chi tiêu', reference: 'Techcom •••• 8888' }), 'techcombank')
  assert.equal(detectBankBrand({ name: 'VÍ MOMO ĐẶC BIỆT' }), 'momo')
  assert.equal(detectBankBrand({ name: 'Tiền mặt' }), null)
})

test('[c1-02] resolveNotificationAccountId honors active manualAccountId and ignores archived/deleted manual IDs', async () => {
  const { resolveNotificationAccountId } = await loadModule()
  assert.equal(typeof resolveNotificationAccountId, 'function')

  const accounts = [
    makeAccount({ id: 'acc-cash', name: 'Tiền mặt', type: 'CASH' }),
    makeAccount({ id: 'acc-bidv', name: 'BIDV SmartBanking', type: 'BANK' }),
    makeAccount({ id: 'acc-archived', name: 'Ví cũ', type: 'CASH', isArchived: true }),
    makeAccount({
      id: 'acc-deleted',
      name: 'Ví đã xóa',
      type: 'BANK',
      deletedAt: '2026-05-01T00:00:00.000Z',
    }),
  ]

  assert.equal(
    resolveNotificationAccountId({
      packageName: 'com.vnpay.bidv',
      manualAccountId: 'acc-cash',
      accounts,
      defaultAccountId: 'acc-bidv',
    }),
    'acc-cash',
    'Active manualAccountId must override brand match',
  )

  assert.equal(
    resolveNotificationAccountId({
      packageName: 'com.vnpay.bidv',
      manualAccountId: 'acc-archived',
      accounts,
      defaultAccountId: 'acc-cash',
    }),
    'acc-bidv',
    'Archived manualAccountId must be ignored and fall back to brand match',
  )

  assert.equal(
    resolveNotificationAccountId({
      packageName: 'com.vnpay.bidv',
      manualAccountId: 'acc-deleted',
      accounts,
      defaultAccountId: 'acc-cash',
    }),
    'acc-bidv',
    'Soft-deleted manualAccountId must be ignored and fall back to brand match',
  )

  assert.equal(
    resolveNotificationAccountId({
      packageName: 'com.mservice.momotransfer',
      manualAccountId: 'acc-archived',
      accounts,
      defaultAccountId: 'acc-cash',
    }),
    '',
    'Invalid manualAccountId with no brand match must return empty string',
  )

  assert.equal(
    resolveNotificationAccountId({
      packageName: 'com.mservice.momotransfer',
      manualAccountId: 'acc-cash',
      accounts,
      defaultAccountId: 'acc-bidv',
    }),
    'acc-cash',
    'Active manualAccountId must work even when package has no matching brand wallet',
  )
})

test('[c1-03] findMatchingAccountId returns empty string with no fallback when unmatched, archived/deleted, or unknown package', async () => {
  const { findMatchingAccountId } = await loadModule()

  const activeNonMatching = [
    makeAccount({ id: 'acc-cash', name: 'Tiền mặt', type: 'CASH' }),
    makeAccount({ id: 'acc-vcb', name: 'Vietcombank', type: 'BANK' }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: activeNonMatching,
      defaultAccountId: 'acc-cash',
    }),
    '',
    'Unmatched brand must return empty string, never default or first wallet',
  )

  const onlyInactiveMatches = [
    ...activeNonMatching,
    makeAccount({ id: 'acc-bidv-arch', name: 'BIDV cũ', type: 'BANK', isArchived: true }),
    makeAccount({
      id: 'acc-bidv-del',
      name: 'BIDV đã xóa',
      type: 'BANK',
      deletedAt: '2026-05-01T10:00:00.000Z',
    }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: onlyInactiveMatches,
      defaultAccountId: 'acc-bidv-arch',
    }),
    '',
    'Archived or soft-deleted matching wallets must be excluded',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.unknown.wallet',
      accounts: [makeAccount({ id: 'acc-bidv', name: 'BIDV', type: 'BANK' })],
      defaultAccountId: 'acc-bidv',
    }),
    '',
    'Unknown packageName must return empty string',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: [],
      defaultAccountId: null,
    }),
    '',
    'Empty accounts list must return empty string',
  )
})

test('[c1-04] findMatchingAccountId enforces tie-break priority among multiple matching active wallets', async () => {
  const { findMatchingAccountId } = await loadModule()

  const bidvAccounts = [
    makeAccount({ id: 'acc-cash', name: 'Tiền mặt', type: 'CASH' }),
    makeAccount({ id: 'bidv-sav', name: 'Tiết kiệm BIDV', type: 'SAVINGS' }),
    makeAccount({ id: 'bidv-bank-1', name: 'BIDV Thanh toán', type: 'BANK' }),
    makeAccount({ id: 'bidv-bank-2', name: 'BIDV Lương', type: 'BANK' }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: bidvAccounts,
      defaultAccountId: 'bidv-sav',
    }),
    'bidv-sav',
    'Priority 1: matching defaultAccountId wins even if SAVINGS',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: bidvAccounts,
      defaultAccountId: 'bidv-bank-2',
    }),
    'bidv-bank-2',
    'Priority 1: second BANK matching defaultAccountId wins over first BANK',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: bidvAccounts,
      defaultAccountId: 'acc-cash',
    }),
    'bidv-bank-1',
    'Priority 2: BANK beats earlier SAVINGS when defaultAccountId does not match brand',
  )

  const bidvSecondaryOnly = [
    makeAccount({ id: 'bidv-sav-1', name: 'Tiết kiệm BIDV 1', type: 'SAVINGS' }),
    makeAccount({ id: 'bidv-cash-2', name: 'BIDV Quỹ tiền mặt', type: 'CASH' }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.vnpay.bidv',
      accounts: bidvSecondaryOnly,
      defaultAccountId: null,
    }),
    'bidv-sav-1',
    'Priority 3: first matching active wallet wins when none has primary type',
  )

  const momoAccounts = [
    makeAccount({ id: 'momo-sav', name: 'Túi Thần Tài MoMo', type: 'SAVINGS' }),
    makeAccount({ id: 'momo-cash', name: 'MoMo Dự phòng', type: 'CASH' }),
    makeAccount({ id: 'momo-ewallet-1', name: 'Ví MoMo chính', type: 'E_WALLET' }),
    makeAccount({ id: 'momo-ewallet-2', name: 'Ví MoMo phụ', type: 'E_WALLET' }),
  ]

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.mservice.momotransfer',
      accounts: momoAccounts,
      defaultAccountId: 'momo-sav',
    }),
    'momo-sav',
    'MoMo Priority 1: matching defaultAccountId wins',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.mservice.momotransfer',
      accounts: momoAccounts,
      defaultAccountId: null,
    }),
    'momo-ewallet-1',
    'MoMo Priority 2: E_WALLET beats earlier SAVINGS/CASH wallets',
  )

  assert.equal(
    findMatchingAccountId({
      packageName: 'com.mservice.momotransfer',
      accounts: momoAccounts.slice(0, 2),
      defaultAccountId: null,
    }),
    'momo-sav',
    'MoMo Priority 3: first matching active wallet wins when no E_WALLET exists',
  )
})
