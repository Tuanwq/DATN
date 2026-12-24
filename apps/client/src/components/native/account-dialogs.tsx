import type { Account, AccountType } from '@so-tien/shared/accounts'
import {
  Banknote,
  Check,
  ChevronDown,
  CreditCard,
  PiggyBank,
  Scale,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { useTheme } from '@/hooks/use-appearance'
import { formatVnd } from '@/lib/format'
import { AccountsApiError, createAccount, deleteAccount, updateAccount } from '@/services/accounts-api'
import { BottomSheet } from '@/ui/bottom-sheet'
import { ConfirmDialog, Dialog } from '@/ui/dialog'
import { AppText, Button, Input, MutedText } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

export function InlineSelect<Value extends string>({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  disabled = false,
}: {
  label: string
  value: Value
  options: readonly { value: Value; label: string }[]
  onChange: (value: Value) => void
  icon?: LucideIcon
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { colors } = useTheme()
  const selected = options.find((option) => option.value === value)?.label ?? label

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected}`}
        aria-expanded={open}
        disabled={disabled}
        onPress={() => setOpen((prev) => !prev)}
        className="min-h-11 flex-row items-center justify-between gap-2 rounded-full border border-border bg-card px-4 hover:bg-muted active:opacity-75 focus:border-ring"
      >
        <View className="flex-row items-center gap-2">
          {Icon && <Icon size={16} color={colors['muted-foreground']} aria-hidden />}
          <AppText className="shrink font-semibold">{selected}</AppText>
        </View>
        <ChevronDown size={16} color={colors['muted-foreground']} aria-hidden />
      </Pressable>
      {open && (
        <View className="mt-1.5 gap-1 rounded-2xl border border-border bg-card p-1.5">
          {options.map((option) => {
            const isSelected = value === option.value
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                aria-checked={isSelected}
                onPress={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
                className={`min-h-11 flex-row items-center justify-between gap-2 rounded-xl px-3 hover:bg-muted active:opacity-75 ${isSelected ? 'bg-nav-selected' : ''}`}
              >
                <AppText tone={isSelected ? 'selected' : 'default'} className={isSelected ? 'font-semibold' : ''}>
                  {option.label}
                </AppText>
                {isSelected && <Check size={17} color={colors['nav-ink']} aria-hidden />}
              </Pressable>
            )
          })}
        </View>
      )}
    </View>
  )
}

export const ACCOUNT_TYPE_OPTIONS: readonly { value: AccountType; label: string }[] = [
  { value: 'CASH', label: 'Tiền mặt' },
  { value: 'BANK', label: 'Ngân hàng' },
  { value: 'E_WALLET', label: 'Ví điện tử' },
  { value: 'SAVINGS', label: 'Tài khoản tiết kiệm' },
]

const ACCOUNT_TYPE_TILES: readonly { value: AccountType; label: string; shortLabel: string; icon: LucideIcon }[] = [
  { value: 'CASH', label: 'Tiền mặt', shortLabel: 'Tiền mặt', icon: Banknote },
  { value: 'BANK', label: 'Ngân hàng', shortLabel: 'Ngân hàng', icon: CreditCard },
  { value: 'E_WALLET', label: 'Ví điện tử', shortLabel: 'Ví điện tử', icon: Wallet },
  { value: 'SAVINGS', label: 'Tài khoản tiết kiệm', shortLabel: 'Tiết kiệm', icon: PiggyBank },
]

function parseVndInput(raw: string, allowEmptyZero: boolean): number | null {
  const trimmed = raw.trim().replace(/\s+/g, '')
  if (!trimmed) return allowEmptyZero ? 0 : null
  const normalized = /^-?\d{1,3}([.,]\d{3})+$/.test(trimmed)
    ? trimmed.replace(/[.,]/g, '')
    : trimmed
  if (!/^-?\d+$/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isSafeInteger(value)) return null
  return value
}

function getAccountErrorMessage(error: unknown): string {
  if (error instanceof AccountsApiError) {
    switch (error.code) {
      case 'INVALID_REQUEST':
        return 'Dữ liệu tài khoản không hợp lệ. Vui lòng kiểm tra lại.'
      case 'UNAUTHENTICATED':
        return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      case 'FORBIDDEN':
        return 'Bạn không có quyền thực hiện thao tác này.'
      case 'NOT_FOUND':
        return 'Không tìm thấy tài khoản.'
      case 'CONFLICT':
        return 'Tài khoản đã tồn tại hoặc bị trùng dữ liệu.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
      default:
        return 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.'
    }
  }
  return 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'
}

export function AccountFormDialog({
  open,
  account,
  onClose,
  onSaved,
}: {
  open: boolean
  account: Account | null
  onClose: () => void
  onSaved: () => Promise<void> | void
}) {
  const { colors } = useTheme()
  const { showToast } = useToast()
  const isEdit = account !== null
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('CASH')
  const [reference, setReference] = useState('')
  const [initialBalanceText, setInitialBalanceText] = useState('0')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(account?.name ?? '')
    setType(account?.type ?? 'CASH')
    setReference(account?.reference ?? '')
    setInitialBalanceText('0')
    setError(null)
    setSubmitting(false)
  }, [open, account])

  async function handleSubmit() {
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Vui lòng nhập tên tài khoản.')
      return
    }
    if (trimmedName.length > 80) {
      setError('Tên tài khoản tối đa 80 ký tự.')
      return
    }
    const trimmedRef = reference.trim()
    if (trimmedRef.length > 64) {
      setError('Ghi chú tham chiếu tối đa 64 ký tự.')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      if (isEdit) {
        await updateAccount(account.id, {
          name: trimmedName,
          type,
          reference: trimmedRef.length > 0 ? trimmedRef : null,
        })
      } else {
        const parsedBalance = parseVndInput(initialBalanceText, true)
        if (parsedBalance === null) {
          setError('Số dư ban đầu phải là số nguyên VND hợp lệ.')
          setSubmitting(false)
          return
        }
        await createAccount({
          name: trimmedName,
          type,
          reference: trimmedRef.length > 0 ? trimmedRef : null,
          initialBalanceVnd: parsedBalance,
        })
      }
      await onSaved()
      showToast({
        tone: isEdit ? 'info' : 'success',
        title: isEdit ? `Đã cập nhật ví ${trimmedName}` : `Đã thêm ví ${trimmedName}`,
      })
      onClose()
    } catch (err) {
      setError(getAccountErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const title = isEdit ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản'
  const isNative = Platform.OS !== 'web'
  const tileMinHeight = isNative ? 'min-h-12' : 'min-h-11'
  const actionButtonClass = isNative ? 'min-h-12 flex-1' : 'min-h-11'

  const content = (
    <View className="gap-4">
      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Tên tài khoản</AppText>
        <Input
          testID="input-account-name"
          value={name}
          onChangeText={setName}
          placeholder="Ví dụ: Ví tiền mặt, Vietcombank..."
          maxLength={80}
          editable={!submitting}
        />
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Loại tài khoản</AppText>
        <View testID="select-account-type" className="-mx-1 flex-row flex-wrap">
          {ACCOUNT_TYPE_TILES.map((item) => {
            const Icon = item.icon
            const selected = type === item.value
            return (
              <View key={item.value} className="w-1/2 px-1 pb-2">
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={item.label}
                  aria-checked={selected}
                  accessibilityState={{ selected, disabled: submitting }}
                  disabled={submitting}
                  onPress={() => setType(item.value)}
                  className={`${tileMinHeight} flex-row items-center gap-2 rounded-xl border px-3 py-2 active:opacity-80 ${
                    selected
                      ? 'border-primary bg-nav-selected'
                      : 'border-border bg-input hover:bg-muted'
                  }`}
                >
                  <Icon
                    size={16}
                    color={selected ? colors['nav-ink'] : colors['muted-foreground']}
                    aria-hidden
                  />
                  <AppText
                    tone={selected ? 'selected' : 'default'}
                    className={`shrink text-xs ${selected ? 'font-bold text-nav-ink' : 'font-semibold'}`}
                    numberOfLines={1}
                  >
                    {item.shortLabel}
                  </AppText>
                </Pressable>
              </View>
            )
          })}
        </View>
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Tham chiếu / Số tài khoản</AppText>
        <Input
          testID="input-account-reference"
          value={reference}
          onChangeText={setReference}
          placeholder="Ví dụ: VCB •••• 1234 (không bắt buộc)"
          maxLength={64}
          editable={!submitting}
        />
      </View>

      {!isEdit && (
        <View className="gap-1.5">
          <AppText className="text-sm font-semibold">Số dư ban đầu (VND)</AppText>
          <Input
            testID="input-account-initial-balance"
            value={initialBalanceText}
            onChangeText={setInitialBalanceText}
            placeholder="0"
            keyboardType="numeric"
            editable={!submitting}
          />
        </View>
      )}

      {error && (
        <View className="rounded-xl bg-rose-tile px-3 py-2.5">
          <AppText tone="danger" className="text-sm font-medium">{error}</AppText>
        </View>
      )}

      <View className="flex-row justify-end gap-2 pt-1">
        <Button
          label="Hủy"
          variant="outline"
          className={actionButtonClass}
          onPress={onClose}
          disabled={submitting}
        />
        <Button
          testID="btn-submit-account"
          label={submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
          variant={isEdit ? 'edit' : 'primary'}
          className={actionButtonClass}
          onPress={() => void handleSubmit()}
          disabled={submitting}
        />
      </View>
    </View>
  )

  if (Platform.OS !== 'web') {
    return (
      <BottomSheet open={open} title={title} onClose={onClose}>
        {content}
      </BottomSheet>
    )
  }

  return (
    <Dialog title={title} open={open} onClose={onClose}>
      {content}
    </Dialog>
  )
}

export function ReconcileAccountDialog({
  open,
  account,
  onClose,
  onSaved,
}: {
  open: boolean
  account: Account | null
  onClose: () => void
  onSaved: () => Promise<void> | void
}) {
  const { showToast } = useToast()
  const [balanceText, setBalanceText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !account) return
    setBalanceText(String(account.currentBalanceVnd))
    setError(null)
    setSubmitting(false)
  }, [open, account])

  const parsedPreview = parseVndInput(balanceText, false)
  const deltaVnd = account && parsedPreview !== null ? parsedPreview - account.currentBalanceVnd : null
  const deltaLabel = deltaVnd === null
    ? '—'
    : deltaVnd === 0
      ? formatVnd(0)
      : `${deltaVnd > 0 ? '+' : '-'}${formatVnd(Math.abs(deltaVnd))}`
  const deltaContainerClass = deltaVnd === null || deltaVnd === 0
    ? 'bg-muted'
    : deltaVnd > 0
      ? 'bg-nav-selected'
      : 'bg-rose-tile'
  const deltaTextClass = deltaVnd === null || deltaVnd === 0
    ? 'text-muted-foreground'
    : deltaVnd > 0
      ? 'text-nav-ink'
      : 'text-rose-ink'

  async function handleSubmit() {
    if (!account) return
    const parsedBalance = parseVndInput(balanceText, false)
    if (parsedBalance === null) {
      setError('Số dư thực tế phải là số nguyên VND hợp lệ.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await updateAccount(account.id, { currentBalanceVnd: parsedBalance })
      await onSaved()
      showToast({
        tone: 'info',
        title: `Đã đối chiếu ${account.name}`,
        message: `Số dư mới: ${formatVnd(parsedBalance)}`,
      })
      onClose()
    } catch (err) {
      setError(getAccountErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const actionButtonClass = Platform.OS !== 'web' ? 'min-h-12 flex-1' : 'min-h-11'

  const content = account && (
    <View className="gap-4">
      <View className="flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-card-elevated p-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <AppText className="text-sm font-bold" numberOfLines={1}>{account.name}</AppText>
          <MutedText className="text-xs">Số dư hiện tại</MutedText>
        </View>
        <AppText className="text-sm font-extrabold tabular-nums">
          {formatVnd(account.currentBalanceVnd)}
        </AppText>
      </View>

      <View className="gap-1.5">
        <AppText className="text-sm font-semibold">Số dư thực tế mới (VND)</AppText>
        <Input
          testID="input-reconcile-balance"
          value={balanceText}
          onChangeText={setBalanceText}
          placeholder="Nhập số dư VND"
          keyboardType="numeric"
          editable={!submitting}
        />
      </View>

      <View
        testID="reconcile-delta-box"
        className={`flex-row items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ${deltaContainerClass}`}
      >
        <Text className={`text-xs font-bold ${deltaTextClass}`}>
          Chênh lệch điều chỉnh
        </Text>
        <Text className={`text-sm font-extrabold tabular-nums ${deltaTextClass}`}>
          {deltaLabel}
        </Text>
      </View>

      {error && (
        <View className="rounded-xl bg-rose-tile px-3 py-2.5">
          <AppText tone="danger" className="text-sm font-medium">{error}</AppText>
        </View>
      )}

      <View className="flex-row justify-end gap-2 pt-1">
        <Button
          label="Hủy"
          variant="outline"
          className={actionButtonClass}
          onPress={onClose}
          disabled={submitting}
        />
        <Button
          testID="btn-submit-reconcile"
          label={submitting ? 'Đang cập nhật...' : 'Cập nhật số dư'}
          variant="warning"
          className={actionButtonClass}
          onPress={() => void handleSubmit()}
          disabled={submitting}
        />
      </View>
    </View>
  )

  if (Platform.OS !== 'web') {
    return (
      <BottomSheet open={open && account !== null} title="Đối chiếu số dư" onClose={onClose}>
        {content}
      </BottomSheet>
    )
  }

  return (
    <Dialog
      title="Đối chiếu số dư"
      tone="warning"
      headerIcon={Scale}
      open={open && account !== null}
      onClose={onClose}
    >
      {content}
    </Dialog>
  )
}

export function DeleteAccountDialog({
  open,
  account,
  onClose,
  onDeleted,
}: {
  open: boolean
  account: Account | null
  onClose: () => void
  onDeleted: () => Promise<void> | void
}) {
  const { showToast } = useToast()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSubmitting(false)
  }, [open, account])

  async function handleConfirm() {
    if (!account) return
    setError(null)
    setSubmitting(true)
    try {
      await deleteAccount(account.id)
      await onDeleted()
      showToast({ tone: 'danger', title: `Đã xóa ví ${account.name}` })
      onClose()
    } catch (err) {
      setError(getAccountErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ConfirmDialog
      open={open && account !== null}
      title={account ? `Xóa tài khoản ${account.name}?` : 'Xóa tài khoản'}
      message={
        account
          ? `Bạn có chắc muốn xóa tài khoản ${account.name} (${formatVnd(account.currentBalanceVnd)})? Tài khoản sẽ bị ẩn khỏi danh sách đang dùng và gỡ khỏi tài khoản mặc định nếu đang được chọn.`
          : ''
      }
      confirmLabel={submitting ? 'Đang xóa...' : 'Xác nhận xóa'}
      confirmTestID="btn-confirm-delete-account"
      loading={submitting}
      error={error}
      onClose={onClose}
      onConfirm={() => void handleConfirm()}
    />
  )
}
