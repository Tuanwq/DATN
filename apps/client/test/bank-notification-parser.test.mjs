import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'

const EXPECTED_PACKAGES = [
  'com.vnpay.bidv',
  'com.vietinbank.ipay',
  'vn.com.techcombank.bb.app',
  'com.mservice.momotransfer',
]

function nodeSha256(input) {
  return createHash('sha256').update(input, 'utf8').digest('hex')
}

test('[parser-01] Pure-TS sha256Hex matches NIST FIPS 180-4 and UTF-8 multi-block vectors', async () => {
  const { sha256Hex } = await import('../src/lib/sha256.ts')
  assert.equal(typeof sha256Hex, 'function')

  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.equal(
    sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  )

  const viText = 'Sổ Tiền — Thanh toán 150.000₫ tại Phúc Long Coffee & Tea lúc 08:30'
  assert.equal(sha256Hex(viText), nodeSha256(viText))

  const longText = 'com.vnpay.bidv|'.repeat(20) + 'Giao dịch chuyển khoản liên ngân hàng 24/7'
  assert.equal(sha256Hex(longText), nodeSha256(longText))
  assert.match(sha256Hex(longText), /^[0-9a-f]{64}$/)
})

test('[parser-01] Parser exports SUPPORTED_BANK_PACKAGES and BANK_LABELS for all 4 apps', async () => {
  const parser = await import('../src/services/bank-notification-parser.ts')

  assert.deepEqual([...parser.SUPPORTED_BANK_PACKAGES], EXPECTED_PACKAGES)
  for (const pkg of EXPECTED_PACKAGES) {
    assert.equal(typeof parser.BANK_LABELS[pkg], 'string', `BANK_LABELS must define label for ${pkg}`)
    assert.ok(parser.BANK_LABELS[pkg].trim().length > 0, `BANK_LABELS[${pkg}] must be non-empty`)
  }
})

test('[parser-01] BIDV (com.vnpay.bidv) parses EXPENSE & INCOME and ignores ads/OTP', async () => {
  const { parseBankNotification } = await import('../src/services/bank-notification-parser.ts')
  const postTime = Date.parse('2026-05-12T01:30:15.000Z')

  const exp = parseBankNotification({
    packageName: 'com.vnpay.bidv',
    title: 'BIDV SmartBanking',
    text: 'TK 1234567890 tai BIDV -150,000 VND luc 12/05/2026 08:30. So du: 4,850,000 VND. ND: Thanh toan Highlands Coffee',
    postTime,
  })
  assert.ok(exp, 'BIDV EXPENSE must parse')
  assert.equal(exp.packageName, 'com.vnpay.bidv')
  assert.equal(exp.parsedType, 'EXPENSE')
  assert.equal(exp.parsedAmountVnd, 150000)
  assert.match(exp.rawHash, /^[0-9a-f]{64}$/)
  assert.ok(!Number.isNaN(Date.parse(exp.occurredAt)))

  const inc = parseBankNotification({
    packageName: 'com.vnpay.bidv',
    title: 'BIDV SmartBanking',
    text: 'TK 1234567890 tai BIDV +12,500,000 VND luc 01/05/2026 09:00. So du: 17,350,000 VND. ND: Tra luong thang 5',
    postTime,
  })
  assert.ok(inc, 'BIDV INCOME must parse')
  assert.equal(inc.parsedType, 'INCOME')
  assert.equal(inc.parsedAmountVnd, 12500000)

  assert.equal(
    parseBankNotification({
      packageName: 'com.vnpay.bidv',
      title: 'BIDV SmartBanking',
      text: 'Ma OTP xac thuc giao dich BIDV SmartBanking la 482910. Hieu luc 60 giay.',
      postTime,
    }),
    null,
    'BIDV OTP must be ignored',
  )
  assert.equal(
    parseBankNotification({
      packageName: 'com.vnpay.bidv',
      title: 'Ưu đãi BIDV',
      text: 'Uu dai hoan tien den 500,000 VND khi mo the tin dung BIDV ngay hom nay!',
      postTime,
    }),
    null,
    'BIDV promotional ad must be ignored',
  )
})

test('[parser-01] VietinBank (com.vietinbank.ipay) parses EXPENSE & INCOME and ignores ads/OTP', async () => {
  const { parseBankNotification } = await import('../src/services/bank-notification-parser.ts')
  const postTime = Date.parse('2026-05-12T05:15:00.000Z')

  const exp = parseBankNotification({
    packageName: 'com.vietinbank.ipay',
    title: 'VietinBank iPay',
    text: 'TK 101876543210 | GD: -85,000 VND | 12/05/2026 12:15 | SD: 2,915,000 VND | ND: GrabFood don hang 8821',
    postTime,
  })
  assert.ok(exp, 'VietinBank EXPENSE must parse')
  assert.equal(exp.packageName, 'com.vietinbank.ipay')
  assert.equal(exp.parsedType, 'EXPENSE')
  assert.equal(exp.parsedAmountVnd, 85000)

  const inc = parseBankNotification({
    packageName: 'com.vietinbank.ipay',
    title: 'VietinBank iPay',
    text: 'TK 101876543210 | GD: +2,000,000 VND | 12/05/2026 14:20 | SD: 4,915,000 VND | ND: NGUYEN VAN A chuyen tien',
    postTime,
  })
  assert.ok(inc, 'VietinBank INCOME must parse')
  assert.equal(inc.parsedType, 'INCOME')
  assert.equal(inc.parsedAmountVnd, 2000000)

  assert.equal(
    parseBankNotification({
      packageName: 'com.vietinbank.ipay',
      title: 'VietinBank iPay',
      text: 'VietinBank iPay: Quy khach nhan ngay voucher 100,000 VND khi thanh toan QR.',
      postTime,
    }),
    null,
    'VietinBank ad must be ignored',
  )
  assert.equal(
    parseBankNotification({
      packageName: 'com.vietinbank.ipay',
      title: 'VietinBank iPay',
      text: 'Ma OTP: 991204. Khong chia se ma nay cho bat ky ai.',
      postTime,
    }),
    null,
    'VietinBank OTP must be ignored',
  )
})

test('[parser-01] Techcombank (vn.com.techcombank.bb.app) parses EXPENSE & INCOME and ignores ads/OTP', async () => {
  const { parseBankNotification } = await import('../src/services/bank-notification-parser.ts')
  const postTime = Date.parse('2026-05-12T10:00:00.000Z')

  const exp = parseBankNotification({
    packageName: 'vn.com.techcombank.bb.app',
    title: 'Techcombank Mobile',
    text: 'Tài khoản 19034567890011: -320,000 VND. Số dư: 8,180,000 VND. Nội dung: Thanh toan sieu thi WinMart',
    postTime,
  })
  assert.ok(exp, 'Techcombank EXPENSE must parse')
  assert.equal(exp.packageName, 'vn.com.techcombank.bb.app')
  assert.equal(exp.parsedType, 'EXPENSE')
  assert.equal(exp.parsedAmountVnd, 320000)

  const inc = parseBankNotification({
    packageName: 'vn.com.techcombank.bb.app',
    title: 'Techcombank Mobile',
    text: 'Tài khoản 19034567890011: +5,400,000 VND. Số dư: 13,580,000 VND. Nội dung: TRAN THI B chuyen khoan',
    postTime,
  })
  assert.ok(inc, 'Techcombank INCOME must parse')
  assert.equal(inc.parsedType, 'INCOME')
  assert.equal(inc.parsedAmountVnd, 5400000)

  assert.equal(
    parseBankNotification({
      packageName: 'vn.com.techcombank.bb.app',
      title: 'Techcombank Mobile',
      text: 'Sinh lời tự động Techcombank nhận lãi suất hấp dẫn đến 4.5%/năm!',
      postTime,
    }),
    null,
    'Techcombank ad must be ignored',
  )
  assert.equal(
    parseBankNotification({
      packageName: 'vn.com.techcombank.bb.app',
      title: 'Techcombank Mobile',
      text: 'Smart OTP Techcombank: 123456. Không cung cấp cho người khác.',
      postTime,
    }),
    null,
    'Techcombank OTP must be ignored',
  )
})

test('[parser-01] MoMo (com.mservice.momotransfer) parses EXPENSE & INCOME and ignores ads/OTP', async () => {
  const { parseBankNotification } = await import('../src/services/bank-notification-parser.ts')
  const postTime = Date.parse('2026-05-12T11:20:00.000Z')

  const exp1 = parseBankNotification({
    packageName: 'com.mservice.momotransfer',
    title: 'Thanh toán thành công',
    text: 'Bạn đã thanh toán 45.000đ cho Phúc Long Coffee & Tea thành công.',
    postTime,
  })
  assert.ok(exp1, 'MoMo EXPENSE must parse')
  assert.equal(exp1.packageName, 'com.mservice.momotransfer')
  assert.equal(exp1.parsedType, 'EXPENSE')
  assert.equal(exp1.parsedAmountVnd, 45000)

  const exp2 = parseBankNotification({
    packageName: 'com.mservice.momotransfer',
    title: 'Ví MoMo',
    text: 'Ví MoMo: -120.000đ chuyển tiền đến NGUYEN VAN C',
    postTime,
  })
  assert.ok(exp2, 'MoMo signed EXPENSE must parse')
  assert.equal(exp2.parsedType, 'EXPENSE')
  assert.equal(exp2.parsedAmountVnd, 120000)

  const inc = parseBankNotification({
    packageName: 'com.mservice.momotransfer',
    title: 'Bạn vừa nhận được tiền',
    text: 'Bạn vừa nhận được 350.000đ từ LÊ VĂN D. Lời nhắn: Tiền ăn trưa',
    postTime,
  })
  assert.ok(inc, 'MoMo INCOME must parse')
  assert.equal(inc.parsedType, 'INCOME')
  assert.equal(inc.parsedAmountVnd, 350000)

  assert.equal(
    parseBankNotification({
      packageName: 'com.mservice.momotransfer',
      title: 'Siêu hội hoàn tiền',
      text: 'Siêu hội hoàn tiền MoMo! Tặng ngay gói quà 200.000đ khi giới thiệu bạn bè.',
      postTime,
    }),
    null,
    'MoMo promo ad must be ignored',
  )
  assert.equal(
    parseBankNotification({
      packageName: 'com.mservice.momotransfer',
      title: 'MoMo',
      text: 'Mã xác thực OTP MoMo của bạn là 774411.',
      postTime,
    }),
    null,
    'MoMo OTP must be ignored',
  )
})

test('[parser-01] Unsupported apps return null and computeNotificationRawHash deduplicates cleanly', async () => {
  const { parseBankNotification, computeNotificationRawHash } = await import('../src/services/bank-notification-parser.ts')
  const baseTime = Date.parse('2026-05-12T08:15:05.120Z')

  for (const pkg of ['com.facebook.orca', 'com.VCB', 'com.android.systemui']) {
    assert.equal(
      parseBankNotification({
        packageName: pkg,
        title: 'Biến động số dư',
        text: 'TK 123456 -200,000 VND. So du: 1,000,000 VND.',
        postTime: baseTime,
      }),
      null,
      `Unsupported package ${pkg} must return null`,
    )
  }

  const inputA = {
    packageName: 'com.vnpay.bidv',
    title: 'BIDV SmartBanking',
    text: 'TK 1234567890 tai BIDV -150,000 VND. ND: Highlands Coffee',
    postTime: Date.parse('2026-05-12T08:15:05.120Z'),
  }
  const inputSameMinuteExtraSpace = {
    packageName: 'com.vnpay.bidv',
    title: '  BIDV   SmartBanking ',
    text: 'TK  1234567890   tai BIDV -150,000 VND.\nND: Highlands   Coffee ',
    postTime: Date.parse('2026-05-12T08:15:48.900Z'),
  }
  const inputNextMinute = {
    ...inputA,
    postTime: Date.parse('2026-05-12T08:16:02.000Z'),
  }

  const hashA = computeNotificationRawHash(inputA)
  const hashSameMin = computeNotificationRawHash(inputSameMinuteExtraSpace)
  const hashNextMin = computeNotificationRawHash(inputNextMinute)

  assert.match(hashA, /^[0-9a-f]{64}$/)
  assert.equal(hashA, hashSameMin, 'Whitespace normalization and 1-minute bucketing must produce identical rawHash')
  assert.notEqual(hashA, hashNextMin, 'Different 1-minute bucket must produce different rawHash')

  const parsedA = parseBankNotification(inputA)
  assert.ok(parsedA)
  assert.equal(parsedA.rawHash, hashA, 'parseBankNotification().rawHash must match computeNotificationRawHash()')

  const hashWithId1 = computeNotificationRawHash({ ...inputA, notificationId: 'notif-101' })
  const hashWithId1Later = computeNotificationRawHash({ ...inputNextMinute, notificationId: 'notif-101' })
  const hashWithId2 = computeNotificationRawHash({ ...inputA, notificationId: 'notif-102' })
  assert.equal(hashWithId1, hashWithId1Later, 'Explicit notificationId must keep rawHash stable across minute shifts')
  assert.notEqual(hashWithId1, hashWithId2, 'Distinct notificationId values must produce distinct rawHash')

  const hashDifferentPkg = computeNotificationRawHash({ ...inputA, packageName: 'com.vietinbank.ipay' })
  assert.notEqual(hashA, hashDifferentPkg, 'Different packageName must produce different rawHash')
})
