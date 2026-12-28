import { sha256Hex } from '../lib/sha256'

export const SUPPORTED_BANK_PACKAGES = [
  'com.vnpay.bidv',
  'com.vietinbank.ipay',
  'vn.com.techcombank.bb.app',
  'com.mservice.momotransfer',
] as const

export type SupportedBankPackage = (typeof SUPPORTED_BANK_PACKAGES)[number]

export const BANK_LABELS: Record<SupportedBankPackage, string> = {
  'com.vnpay.bidv': 'BIDV',
  'com.vietinbank.ipay': 'VietinBank',
  'vn.com.techcombank.bb.app': 'Techcombank',
  'com.mservice.momotransfer': 'MoMo',
}

export interface RawBankNotificationInput {
  packageName: string
  title?: string | null
  text?: string | null
  bigText?: string | null
  postTime?: number | string | Date | null
  notificationId?: string | number | null
}

export interface ParsedBankNotification {
  packageName: SupportedBankPackage
  rawHash: string
  parsedAmountVnd: number
  parsedType: 'INCOME' | 'EXPENSE'
  parsedMerchant: string | null
  occurredAt: string
}

const SUPPORTED_PACKAGE_SET = new Set<string>(SUPPORTED_BANK_PACKAGES)

const OTP_PATTERN =
  /\b(?:smart\s*otp|mã\s*otp|ma\s*otp|otp|mã\s*xác\s*thực|ma\s*xac\s*thuc|mã\s*xác\s*nhận|ma\s*xac\s*nhan|mã\s*kích\s*hoạt|ma\s*kich\s*hoat|không\s*chia\s*sẻ\s*mã|khong\s*chia\s*se\s*ma)\b/i

const PROMO_PATTERN =
  /(?:ưu\s*đãi|uu\s*dai|khuyến\s*mãi|khuyen\s*mai|khuyến\s*mại|voucher|mã\s*giảm\s*giá|ma\s*giam\s*gia|hoàn\s*tiền\s*lên\s*đến|hoan\s*tien\s*len\s*den|tặng\s*ngay|tang\s*ngay|nhận\s*ngay|nhan\s*ngay|giảm\s*ngay|giam\s*ngay|lên\s*đến|len\s*den|cơ\s*hội|co\s*hoi|trúng\s*thưởng|trung\s*thuong|mở\s*thẻ|mo\s*the|vay\s*nhanh|vay\s*tiêu\s*dùng|hạn\s*mức|han\s*muc|đăng\s*ký\s*ngay|dang\s*ky\s*ngay|khám\s*phá\s*ngay|săn\s*deal|flash\s*sale|quà\s*tặng|qua\s*tang|chương\s*trình|chuong\s*trinh|lãi\s*suất|lai\s*suat|miễn\s*phí\s*thường\s*niên)/i

const BALANCE_CLAUSE_PATTERN =
  /(?:\b(?:SDC|SD|Số\s*dư(?:\s+(?:hiện\s*tại|cuối|khả\s*dụng|ví))?|So\s*du(?:\s+(?:hien\s*tai|cuoi|kha\s*dung|vi))?)\s*[:\-]?\s*[+-]?\s*(?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]00)?\s*(?:VND|VNĐ|đ|d)?(?![a-zA-Z0-9\u00C0-\u1EF9]))/gi

const SIGNED_CURRENCY_PATTERN =
  /([+-])\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]00)?\s*(?:VND|VNĐ|đ|d)(?![a-zA-Z0-9\u00C0-\u1EF9])/i

const SIGNED_GD_PATTERN =
  /\b(?:GD|PS|Số\s*tiền(?:\s*GD|\s*giao\s*dịch)?|So\s*tien(?:\s*GD|\s*giao\s*dich)?)\s*[:\-]?\s*([+-])\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]00)?\b/i

const UNSIGNED_CURRENCY_PATTERN =
  /(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]00)?\s*(?:VND|VNĐ|đ|d)(?![a-zA-Z0-9\u00C0-\u1EF9])/i

const INCOME_VERB_PATTERN =
  /(?:bạn\s*(?:vừa|đã)\s*nhận|ban\s*(?:vua|da)\s*nhan|nhận\s*được|nhan\s*duoc|nhận\s*tiền|nhan\s*tien|được\s*cộng|duoc\s*cong|vừa\s*tăng|vua\s*tang|tăng\s*thêm|ghi\s*có|ghi\s*co|hoàn\s*tiền\s*thành\s*công|nạp\s*tiền\s*vào\s*ví|nap\s*tien\s*vao\s*vi)/i

const EXPENSE_VERB_PATTERN =
  /(?:bạn\s*(?:vừa|đã)\s*(?:thanh\s*toán|chuyển|trả|mua|rút|nạp)|ban\s*(?:vua|da)\s*(?:thanh\s*toan|chuyen|tra|mua|rut|nap)|thanh\s*toán|thanh\s*toan|chuyển\s*tiền|chuyen\s*tien|bị\s*trừ|bi\s*tru|đã\s*trừ|da\s*tru|vừa\s*giảm|vua\s*giam|ghi\s*nợ|ghi\s*no|rút\s*tiền|rut\s*tien|mua\s*thẻ|nạp\s*điện\s*thoại)/i

const NOTE_FIELD_PATTERN =
  /(?:Nội\s*dung(?:\s*giao\s*dịch)?|Noi\s*dung(?:\s*giao\s*dich)?|\bND\b|Lời\s*nhắn|Loi\s*nhan|Mô\s*tả|Mo\s*ta)\s*[:\-]\s*([^\n|]+)/i

const COUNTERPARTY_PATTERN =
  /(?:từ|tu|cho|tại|tai|đến|den|tới|toi|về|ve)\s+([^.\n|]+?)(?=\s*(?:thành\s*công|thanh\s*cong|vào\s*lúc|lúc|luc|số\s*dư|so\s*du|lời\s*nhắn|loi\s*nhan|$))/i

const MOMO_BILL_PATTERN =
  /(?:thanh\s*toán|thanh\s*toan)\s+((?:hóa\s*đơn|hoa\s*don|cước|cuoc|tiền|tien)\s+[^0-9.\n|]+?)(?=\s+\d|\s*$)/i

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function getEffectiveBody(input: RawBankNotificationInput): string {
  const bigText = input.bigText?.trim()
  if (bigText) return bigText
  return input.text?.trim() ?? ''
}

function resolvePostTimeMs(postTime: RawBankNotificationInput['postTime']): number | null {
  if (typeof postTime === 'number' && Number.isFinite(postTime)) {
    return postTime
  }
  if (postTime instanceof Date && !Number.isNaN(postTime.getTime())) {
    return postTime.getTime()
  }
  if (typeof postTime === 'string' && postTime.trim().length > 0) {
    const parsed = Date.parse(postTime)
    if (!Number.isNaN(parsed)) return parsed
  }
  return null
}

function parseVndNumber(rawAmount: string): number | null {
  const digits = rawAmount.replace(/[.,]/g, '')
  if (!/^\d+$/.test(digits)) return null
  const amount = Number(digits)
  if (!Number.isSafeInteger(amount) || amount <= 0) return null
  return amount
}

function stripNoteTail(text: string): string {
  const match = NOTE_FIELD_PATTERN.exec(text)
  if (!match || match.index === undefined) return text
  return text.slice(0, match.index)
}

function cleanMerchant(raw: string | null | undefined): string | null {
  if (!raw) return null
  const cleaned = normalizeWhitespace(
    raw
      .replace(BALANCE_CLAUSE_PATTERN, '')
      .replace(/(?:\b(?:thành\s*công|thanh\s*cong)\b)\.?$/i, '')
      .replace(/^[\s:|\-.,]+|[\s:|\-.,]+$/g, ''),
  )
  if (!cleaned) return null
  return cleaned.length > 160 ? cleaned.slice(0, 160).trim() : cleaned
}

function extractMerchant(packageName: SupportedBankPackage, text: string): string | null {
  if (packageName === 'com.mservice.momotransfer') {
    const counterparty = COUNTERPARTY_PATTERN.exec(text)
    if (counterparty?.[1]) {
      const candidate = cleanMerchant(counterparty[1])
      if (candidate) return candidate
    }
    const bill = MOMO_BILL_PATTERN.exec(text)
    if (bill?.[1]) {
      const candidate = cleanMerchant(bill[1])
      if (candidate) return candidate
    }
    const note = NOTE_FIELD_PATTERN.exec(text)
    if (note?.[1]) {
      const candidate = cleanMerchant(note[1])
      if (candidate) return candidate
    }
    return null
  }

  const note = NOTE_FIELD_PATTERN.exec(text)
  if (note?.[1]) {
    const candidate = cleanMerchant(note[1])
    if (candidate) return candidate
  }

  const counterparty = COUNTERPARTY_PATTERN.exec(text)
  if (counterparty?.[1]) {
    const candidate = cleanMerchant(counterparty[1])
    if (candidate) return candidate
  }

  return null
}

export function computeNotificationRawHash(input: RawBankNotificationInput): string {
  const pkg = input.packageName.trim().toLowerCase()
  const title = normalizeWhitespace(input.title ?? '')
  const body = normalizeWhitespace(getEffectiveBody(input))
  const notificationId =
    input.notificationId !== undefined && input.notificationId !== null
      ? String(input.notificationId).trim()
      : ''
  const postTimeMs = resolvePostTimeMs(input.postTime)
  const dedupKey = notificationId
    ? `id:${notificationId}`
    : `min:${postTimeMs !== null ? Math.floor(postTimeMs / 60_000) : 0}`

  return sha256Hex(`${pkg}|${title}|${body}|${dedupKey}`)
}

export function parseBankNotification(input: RawBankNotificationInput): ParsedBankNotification | null {
  const pkg = input.packageName.trim()
  if (!SUPPORTED_PACKAGE_SET.has(pkg)) return null
  const packageName = pkg as SupportedBankPackage

  const title = input.title?.trim() ?? ''
  const body = getEffectiveBody(input)
  const combined = [title, body].filter(Boolean).join('\n')
  if (!combined) return null

  if (OTP_PATTERN.test(combined)) return null

  const mainText = stripNoteTail(combined)
  if (PROMO_PATTERN.test(mainText)) return null

  const withoutBalances = combined.replace(BALANCE_CLAUSE_PATTERN, ' ')

  let parsedType: 'INCOME' | 'EXPENSE' | null = null
  let parsedAmountVnd: number | null = null

  const signedCurrency = SIGNED_CURRENCY_PATTERN.exec(withoutBalances)
  if (signedCurrency) {
    parsedType = signedCurrency[1] === '+' ? 'INCOME' : 'EXPENSE'
    parsedAmountVnd = parseVndNumber(signedCurrency[2])
  }

  if (parsedAmountVnd === null) {
    const signedGd = SIGNED_GD_PATTERN.exec(withoutBalances)
    if (signedGd) {
      parsedType = signedGd[1] === '+' ? 'INCOME' : 'EXPENSE'
      parsedAmountVnd = parseVndNumber(signedGd[2])
    }
  }

  if (parsedAmountVnd === null) {
    const hasIncomeCue = INCOME_VERB_PATTERN.test(mainText)
    const hasExpenseCue = EXPENSE_VERB_PATTERN.test(mainText)
    if (!hasIncomeCue && !hasExpenseCue) return null

    const unsignedCurrency = UNSIGNED_CURRENCY_PATTERN.exec(withoutBalances)
    if (!unsignedCurrency) return null

    parsedAmountVnd = parseVndNumber(unsignedCurrency[1])
    if (parsedAmountVnd === null) return null

    if (hasIncomeCue && !hasExpenseCue) {
      parsedType = 'INCOME'
    } else if (hasExpenseCue && !hasIncomeCue) {
      parsedType = 'EXPENSE'
    } else {
      const incomeIdx = mainText.search(INCOME_VERB_PATTERN)
      const expenseIdx = mainText.search(EXPENSE_VERB_PATTERN)
      parsedType = incomeIdx >= 0 && (expenseIdx < 0 || incomeIdx < expenseIdx) ? 'INCOME' : 'EXPENSE'
    }
  }

  if (!parsedType || parsedAmountVnd === null) return null

  const postTimeMs = resolvePostTimeMs(input.postTime) ?? Date.now()
  const occurredAt = new Date(postTimeMs).toISOString()
  const rawHash = computeNotificationRawHash({ ...input, packageName, postTime: postTimeMs })
  const parsedMerchant = extractMerchant(packageName, body || combined)

  return {
    packageName,
    rawHash,
    parsedAmountVnd,
    parsedType,
    parsedMerchant,
    occurredAt,
  }
}
