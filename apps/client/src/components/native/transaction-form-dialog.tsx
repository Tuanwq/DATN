import type { Account } from '@so-tien/shared/accounts'
import type { Category, CategoryIcon } from '@so-tien/shared/categories'
import {
  createTransactionRequestSchema,
  updateTransactionRequestSchema,
  type Transaction,
  type TransactionType,
} from '@so-tien/shared/transactions'
import {
  ArrowDownRight,
  ArrowLeftRight,
  Banknote,
  BriefcaseBusiness,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Clock,
  Coffee,
  FileText,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  PiggyBank,
  Plane,
  ShoppingBag,
  Smartphone,
  SquarePen,
  Tag,
  TrendingUp,
  Utensils,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react-native'
import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BankBrandIcon } from '@/components/native/bank-brand-icon'
import { useTheme } from '@/hooks/use-appearance'
import { useKeyboardHeight } from '@/hooks/use-keyboard-height'
import { formatVnd } from '@/lib/format'
import { computeModalKeyboardLayout } from '@/lib/keyboard-avoidance'
import { pickNativeDate, pickNativeTime } from '@/services/native-datetime-picker'
import {
  TransactionsApiError,
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from '@/services/transactions-api'
import { BottomSheet } from '@/ui/bottom-sheet'
import { ConfirmDialog, Dialog } from '@/ui/dialog'
import { AppScrollView, AppText, Button, Input, MutedText } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

const NO_CATEGORY_VALUE = '__none__'

const CATEGORY_ICON_MAP: Record<CategoryIcon, LucideIcon> = {
  Banknote,
  BriefcaseBusiness,
  House,
  Utensils,
  ShoppingBag,
  CarFront,
  Zap,
  HeartPulse,
  Clapperboard,
  Tag,
  Gift,
  GraduationCap,
  Plane,
  Coffee,
  Smartphone,
  PiggyBank,
}

const QUICK_ADD_AMOUNTS = [
  { label: '+50k', value: 50_000 },
  { label: '+100k', value: 100_000 },
  { label: '+200k', value: 200_000 },
  { label: '+500k', value: 500_000 },
] as const

export interface DropdownOption<Value extends string> {
  value: Value
  label: string
  renderIcon?: () => ReactNode
}

export function DropdownSelect<Value extends string>({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  disabled = false,
  compact = false,
  fieldLabel,
  placeholder,
  testID,
}: {
  label: string
  value: Value
  options: readonly DropdownOption<Value>[]
  onChange: (value: Value) => void
  icon?: LucideIcon
  disabled?: boolean
  compact?: boolean
  fieldLabel?: string
  placeholder?: string
  testID?: string
}) {
  const { colors, themeStyle } = useTheme()
  const { width: winWidth, height: winHeight } = useWindowDimensions()
  const triggerRef = useRef<View>(null)
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(
    null,
  )

  const selectedOption = options.find((option) => option.value === value)
  const selectedLabel = selectedOption?.label ?? placeholder ?? label

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  function handleToggle() {
    if (disabled) return
    if (open) {
      setOpen(false)
      return
    }
    if (triggerRef.current && typeof triggerRef.current.measureInWindow === 'function') {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        setAnchor({ x, y, width, height })
        setOpen(true)
      })
    } else {
      setAnchor(null)
      setOpen(true)
    }
  }

  const menuMaxHeight = 248
  const margin = 12
  const menuWidth = anchor
    ? Math.min(Math.max(anchor.width, compact ? 188 : 210), winWidth - margin * 2)
    : Math.min(280, winWidth - margin * 2)
  const left = anchor
    ? Math.max(margin, Math.min(anchor.x, winWidth - menuWidth - margin))
    : (winWidth - menuWidth) / 2
  const spaceBelow = anchor ? winHeight - (anchor.y + anchor.height) - margin : menuMaxHeight
  const openAbove = anchor !== null && spaceBelow < 160 && anchor.y > spaceBelow
  const top = anchor
    ? openAbove
      ? Math.max(margin, anchor.y - Math.min(menuMaxHeight, options.length * 44 + 16) - 6)
      : anchor.y + anchor.height + 6
    : Math.max(80, winHeight * 0.25)

  return (
    <View ref={triggerRef} collapsable={false}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selectedLabel}`}
        aria-expanded={open}
        disabled={disabled}
        onPress={handleToggle}
        className={
          fieldLabel
            ? 'min-h-[60px] flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3.5 py-2 hover:bg-muted/40 active:opacity-75'
            : compact
              ? 'min-h-10 flex-row items-center justify-between gap-2 rounded-full border border-border bg-card px-3.5 hover:bg-muted active:opacity-75'
              : 'min-h-11 flex-row items-center justify-between gap-2 rounded-xl border border-border bg-input px-3 hover:bg-muted active:opacity-75'
        }
        style={disabled ? { opacity: 0.55 } : undefined}
      >
        {fieldLabel ? (
          <View className="min-w-0 flex-1 gap-1">
            <MutedText className="text-[11px] font-medium" numberOfLines={1}>
              {fieldLabel}
            </MutedText>
            <View className="flex-row items-center gap-2">
              {selectedOption?.renderIcon ? (
                selectedOption.renderIcon()
              ) : Icon ? (
                <Icon size={16} color={colors['muted-foreground']} aria-hidden />
              ) : null}
              <AppText className="min-w-0 flex-1 text-sm font-semibold" numberOfLines={1}>
                {selectedLabel}
              </AppText>
            </View>
          </View>
        ) : (
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            {selectedOption?.renderIcon ? (
              selectedOption.renderIcon()
            ) : Icon ? (
              <Icon size={15} color={colors['muted-foreground']} aria-hidden />
            ) : null}
            <AppText
              className={compact ? 'shrink text-xs font-semibold' : 'shrink text-sm font-medium'}
              numberOfLines={1}
            >
              {selectedLabel}
            </AppText>
          </View>
        )}
        <ChevronDown
          size={16}
          color={colors['muted-foreground']}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          aria-hidden
        />
      </Pressable>

      <Modal
        transparent
        visible={open}
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={[StyleSheet.absoluteFill, themeStyle]}>
          <Pressable
            accessibilityLabel={`Đóng danh sách ${label}`}
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />
          <View
            style={[
              popupStyles.dropdownMenu,
              {
                top,
                left,
                width: menuWidth,
                maxHeight: menuMaxHeight,
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
              <View className="gap-0.5 p-1.5">
                {options.map((option) => {
                  const isSelected = option.value === value
                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="radio"
                      aria-checked={isSelected}
                      onPress={() => {
                        onChange(option.value)
                        setOpen(false)
                      }}
                      className={`min-h-11 flex-row items-center justify-between gap-2.5 rounded-xl px-3 py-2 active:opacity-75 ${
                        isSelected ? 'bg-nav-selected' : 'hover:bg-muted'
                      }`}
                    >
                      <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                        {option.renderIcon ? option.renderIcon() : null}
                        <AppText
                          tone={isSelected ? 'selected' : 'default'}
                          className={`min-w-0 flex-1 text-sm ${isSelected ? 'font-semibold' : 'font-normal'}`}
                          numberOfLines={1}
                        >
                          {option.label}
                        </AppText>
                      </View>
                      {isSelected ? (
                        <Check size={15} color={colors['nav-ink']} aria-hidden />
                      ) : null}
                    </Pressable>
                  )
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  )
}

function resolveCategoryIcon(iconName: string): LucideIcon {
  if (iconName in CATEGORY_ICON_MAP) {
    return CATEGORY_ICON_MAP[iconName as CategoryIcon]
  }
  return Tag
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatSmartDateLabel(date: Date): string {
  const now = new Date()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (isSameCalendarDay(date, now)) return 'Hôm nay'
  if (isSameCalendarDay(date, yesterday)) return 'Hôm qua'
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`
}

function formatTimeLabel(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function toIsoDateValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function toDisplayDateValue(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`
}

function formatGroupedDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function parsePositiveVndInput(raw: string): number | null {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return null
  const value = Number(digits)
  if (!Number.isSafeInteger(value) || value < 1) return null
  return value
}

function FallbackDateTimeDialog({
  open,
  value,
  onClose,
  onConfirm,
}: {
  open: boolean
  value: Date
  onClose: () => void
  onConfirm: (next: Date) => void
}) {
  const { colors } = useTheme()
  const [isoDate, setIsoDate] = useState(toIsoDateValue(value))
  const [dateDisplay, setDateDisplay] = useState(toDisplayDateValue(value))
  const [timeText, setTimeText] = useState(formatTimeLabel(value))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const safe = Number.isNaN(value.getTime()) ? new Date() : value
    setIsoDate(toIsoDateValue(safe))
    setDateDisplay(toDisplayDateValue(safe))
    setTimeText(formatTimeLabel(safe))
    setError(null)
  }, [open, value])

  function handleApply() {
    const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(timeText.trim())
    if (!timeMatch) {
      setError('Nhập giờ hợp lệ (HH:mm).')
      return
    }
    const hour = Number(timeMatch[1])
    const minute = Number(timeMatch[2])
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      setError('Giờ phải từ 00:00 đến 23:59.')
      return
    }

    let year: number
    let month: number
    let day: number
    if (Platform.OS === 'web') {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
      if (!m) {
        setError('Chọn ngày hợp lệ.')
        return
      }
      year = Number(m[1])
      month = Number(m[2])
      day = Number(m[3])
    } else {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateDisplay.trim())
      if (!m) {
        setError('Nhập ngày DD/MM/YYYY.')
        return
      }
      day = Number(m[1])
      month = Number(m[2])
      year = Number(m[3])
    }

    const next = new Date(year, month - 1, day, hour, minute, 0, 0)
    if (
      Number.isNaN(next.getTime()) ||
      next.getFullYear() !== year ||
      next.getMonth() !== month - 1 ||
      next.getDate() !== day
    ) {
      setError('Ngày không tồn tại.')
      return
    }
    onConfirm(next)
    onClose()
  }

  const webInputStyle = {
    width: '100%',
    height: 44,
    padding: '0 12px',
    borderRadius: 12,
    border: `1px solid ${colors.border}`,
    backgroundColor: colors.input,
    color: colors.foreground,
    fontSize: 14,
    fontFamily: 'inherit',
    boxSizing: 'border-box',
  }

  const body = (
    <View className="gap-3.5">
      <View className="flex-row gap-2.5">
        <View className="min-w-0 flex-1 gap-1.5">
          <MutedText className="text-xs font-medium">Ngày</MutedText>
          {Platform.OS === 'web' ? (
            createElement('input', {
              type: 'date',
              value: isoDate,
              onChange: (e: { target: { value: string } }) => setIsoDate(e.target.value),
              style: webInputStyle,
            })
          ) : (
            <Input
              value={dateDisplay}
              onChangeText={setDateDisplay}
              placeholder="DD/MM/YYYY"
              maxLength={10}
            />
          )}
        </View>
        <View className="w-[132px] gap-1.5">
          <MutedText className="text-xs font-medium">Giờ</MutedText>
          {Platform.OS === 'web' ? (
            createElement('input', {
              type: 'time',
              value: timeText,
              onChange: (e: { target: { value: string } }) => setTimeText(e.target.value),
              style: webInputStyle,
            })
          ) : (
            <Input
              value={timeText}
              onChangeText={setTimeText}
              placeholder="HH:mm"
              maxLength={5}
            />
          )}
        </View>
      </View>

      {error ? (
        <AppText tone="danger" className="text-xs font-medium">
          {error}
        </AppText>
      ) : null}

      <View className="flex-row justify-end pt-1">
        <Button label="Áp dụng" variant="primary" size="sm" onPress={handleApply} />
      </View>
    </View>
  )

  if (Platform.OS !== 'web') {
    return (
      <BottomSheet open={open} title="Chọn ngày & giờ" onClose={onClose}>
        {body}
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} title="Chọn ngày & giờ" onClose={onClose}>
      {body}
    </Dialog>
  )
}

function getTransactionErrorMessage(error: unknown): string {
  if (error instanceof TransactionsApiError) {
    switch (error.code) {
      case 'INVALID_REQUEST':
        return 'Thông tin giao dịch chưa hợp lệ.'
      case 'UNAUTHENTICATED':
        return 'Phiên đăng nhập đã hết hạn.'
      case 'FORBIDDEN':
        return 'Bạn không có quyền thực hiện thao tác này.'
      case 'NOT_FOUND':
        return 'Không tìm thấy giao dịch, ví hoặc danh mục đã chọn.'
      case 'CONFLICT':
        return 'Dữ liệu thay đổi cùng lúc. Tải lại rồi thử lại.'
      case 'API_NOT_CONFIGURED':
        return 'Chưa cấu hình máy chủ API.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối máy chủ.'
      default:
        return 'Không thể lưu giao dịch lúc này.'
    }
  }
  return 'Không thể lưu giao dịch lúc này.'
}

export interface TransactionFormDialogProps {
  open: boolean
  transaction: Transaction | null
  accounts: readonly Account[]
  categories: readonly Category[]
  defaultAccountId?: string | null
  onClose: () => void
  onSaved: (saved: Transaction) => Promise<void> | void
}

export function TransactionFormDialog({
  open,
  transaction,
  accounts,
  categories,
  defaultAccountId,
  onClose,
  onSaved,
}: TransactionFormDialogProps) {
  const { colors, themeStyle } = useTheme()
  const { height: winHeight } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { keyboardHeight } = useKeyboardHeight()
  const { showToast } = useToast()
  const isEdit = transaction !== null
  const scrollRef = useRef<ScrollView>(null)
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lowerFieldFocusedRef = useRef(false)
  const modalLayout = computeModalKeyboardLayout({
    windowHeight: winHeight,
    keyboardHeight,
    topInset: insets.top,
    bottomInset: insets.bottom,
    maxHeightRatio: 0.9,
    platform: Platform.OS,
  })

  const selectableAccounts = useMemo(() => {
    const active = accounts.filter((account) => !account.isArchived && account.deletedAt === null)
    if (!transaction) return active
    const extra = accounts.filter(
      (account) =>
        (account.id === transaction.accountId || account.id === transaction.destinationAccountId) &&
        !active.some((item) => item.id === account.id),
    )
    return [...active, ...extra]
  }, [accounts, transaction])

  const defaultSourceAccountId = useMemo(() => {
    if (defaultAccountId && selectableAccounts.some((account) => account.id === defaultAccountId)) {
      return defaultAccountId
    }
    return selectableAccounts[0]?.id ?? ''
  }, [defaultAccountId, selectableAccounts])

  const [type, setType] = useState<TransactionType>('EXPENSE')
  const [amountText, setAmountText] = useState('')
  const [accountId, setAccountId] = useState('')
  const [destinationAccountId, setDestinationAccountId] = useState('')
  const [categoryId, setCategoryId] = useState(NO_CATEGORY_VALUE)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [occurredAt, setOccurredAt] = useState<Date>(() => new Date())
  const [fallbackPickerOpen, setFallbackPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    if (transaction) {
      const parsedDate = new Date(transaction.occurredAt)
      setType(transaction.type)
      setAmountText(formatGroupedDigits(String(transaction.amountVnd)))
      setAccountId(transaction.accountId)
      setDestinationAccountId(transaction.destinationAccountId ?? '')
      setCategoryId(
        transaction.type === 'TRANSFER'
          ? NO_CATEGORY_VALUE
          : (transaction.categoryId ?? NO_CATEGORY_VALUE),
      )
      setTitle(transaction.title)
      setNote(transaction.note ?? '')
      setShowNote(Boolean(transaction.note && transaction.note.trim().length > 0))
      setOccurredAt(Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate)
    } else {
      setType('EXPENSE')
      setAmountText('')
      setAccountId(defaultSourceAccountId)
      const secondAccount = selectableAccounts.find((account) => account.id !== defaultSourceAccountId)
      setDestinationAccountId(secondAccount?.id ?? '')
      setCategoryId(NO_CATEGORY_VALUE)
      setTitle('')
      setNote('')
      setShowNote(false)
      setOccurredAt(new Date())
    }
    setFallbackPickerOpen(false)
    setError(null)
    setSubmitting(false)
    lowerFieldFocusedRef.current = false
  }, [open, transaction, defaultSourceAccountId, selectableAccounts])

  function scheduleScrollToBottom() {
    if (Platform.OS === 'web') return
    if (scrollTimerRef.current !== null) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true })
    }, 120)
  }

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) clearTimeout(scrollTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!open || !showNote || Platform.OS === 'web') return
    scheduleScrollToBottom()
  }, [open, showNote])

  useEffect(() => {
    if (!open || !modalLayout.isKeyboardVisible || !lowerFieldFocusedRef.current) return
    scheduleScrollToBottom()
  }, [open, modalLayout.isKeyboardVisible])

  const accountOptions = useMemo<DropdownOption<string>[]>(
    () =>
      selectableAccounts.map((account) => ({
        value: account.id,
        label: account.isArchived ? `${account.name} (Đã lưu trữ)` : account.name,
        renderIcon: () => (
          <BankBrandIcon
            name={account.name}
            reference={account.reference}
            accountType={account.type}
            size={20}
          />
        ),
      })),
    [selectableAccounts],
  )

  const destinationAccountOptions = useMemo<DropdownOption<string>[]>(
    () =>
      selectableAccounts
        .filter((account) => account.id !== accountId)
        .map((account) => ({
          value: account.id,
          label: account.isArchived ? `${account.name} (Đã lưu trữ)` : account.name,
          renderIcon: () => (
            <BankBrandIcon
              name={account.name}
              reference={account.reference}
              accountType={account.type}
              size={20}
            />
          ),
        })),
    [selectableAccounts, accountId],
  )

  const categoryOptions = useMemo<DropdownOption<string>[]>(() => {
    if (type === 'TRANSFER') return []
    return [
      {
        value: NO_CATEGORY_VALUE,
        label: 'Chọn danh mục',
        renderIcon: () => <Tag size={15} color={colors['muted-foreground']} aria-hidden />,
      },
      ...categories
        .filter((category) => category.type === type)
        .map((category) => {
          const CatIcon = resolveCategoryIcon(category.icon)
          return {
            value: category.id,
            label: category.name,
            renderIcon: () => <CatIcon size={15} color={colors['muted-foreground']} aria-hidden />,
          }
        }),
    ]
  }, [categories, type, colors])

  const isTransfer = type === 'TRANSFER'
  const hasEnoughTransferAccounts = destinationAccountOptions.length > 0

  function handleChangeType(nextType: TransactionType) {
    if (submitting) return
    setType(nextType)
    setError(null)
    if (nextType === 'TRANSFER') {
      setCategoryId(NO_CATEGORY_VALUE)
      if (!destinationAccountId || destinationAccountId === accountId) {
        const distinct = selectableAccounts.find((account) => account.id !== accountId)
        setDestinationAccountId(distinct?.id ?? '')
      }
    } else {
      const validCategory = categories.some(
        (category) => category.id === categoryId && category.type === nextType,
      )
      if (!validCategory) {
        setCategoryId(NO_CATEGORY_VALUE)
      }
    }
  }

  function handleChangeAccount(nextAccountId: string) {
    setAccountId(nextAccountId)
    if (type === 'TRANSFER' && destinationAccountId === nextAccountId) {
      const fallbackDest = selectableAccounts.find((account) => account.id !== nextAccountId)
      setDestinationAccountId(fallbackDest?.id ?? '')
    }
  }

  function handleAmountChange(raw: string) {
    setAmountText(formatGroupedDigits(raw))
    if (error) setError(null)
  }

  function handleQuickAddAmount(delta: number) {
    const current = parsePositiveVndInput(amountText) ?? 0
    const next = current + delta
    if (Number.isSafeInteger(next)) {
      setAmountText(formatGroupedDigits(String(next)))
      if (error) setError(null)
    }
  }

  async function handlePickDate() {
    if (submitting) return
    const result = await pickNativeDate(occurredAt)
    if (result.action === 'set') {
      setOccurredAt(
        (prev) =>
          new Date(result.year, result.month, result.day, prev.getHours(), prev.getMinutes(), 0, 0),
      )
      return
    }
    if (result.action === 'unavailable') {
      setFallbackPickerOpen(true)
    }
  }

  async function handlePickTime() {
    if (submitting) return
    const result = await pickNativeTime(occurredAt)
    if (result.action === 'set') {
      setOccurredAt(
        (prev) =>
          new Date(
            prev.getFullYear(),
            prev.getMonth(),
            prev.getDate(),
            result.hour,
            result.minute,
            0,
            0,
          ),
      )
      return
    }
    if (result.action === 'unavailable') {
      setFallbackPickerOpen(true)
    }
  }

  async function handleSubmit() {
    const parsedAmount = parsePositiveVndInput(amountText)
    if (parsedAmount === null) {
      setError('Nhập số tiền lớn hơn 0.')
      return
    }
    if (!accountId) {
      setError('Chọn ví trước khi ghi sổ.')
      return
    }
    if (isTransfer) {
      if (!destinationAccountId) {
        setError('Chọn ví đích.')
        return
      }
      if (destinationAccountId === accountId) {
        setError('Ví đích phải khác ví nguồn.')
        return
      }
    }
    const trimmedTitle = title.trim()
    if (trimmedTitle.length > 160) {
      setError('Nội dung tối đa 160 ký tự.')
      return
    }
    const trimmedNote = note.trim()
    if (trimmedNote.length > 2000) {
      setError('Ghi chú tối đa 2000 ký tự.')
      return
    }
    if (Number.isNaN(occurredAt.getTime())) {
      setError('Thời gian không hợp lệ.')
      return
    }

    const normalizedCategoryId = isTransfer || categoryId === NO_CATEGORY_VALUE ? null : categoryId
    const normalizedDestinationId = isTransfer ? destinationAccountId : null

    setError(null)
    setSubmitting(true)
    try {
      const payload = {
        type,
        amountVnd: parsedAmount,
        title: trimmedTitle,
        note: trimmedNote.length > 0 ? trimmedNote : null,
        occurredAt: occurredAt.toISOString(),
        categoryId: normalizedCategoryId,
        accountId,
        destinationAccountId: normalizedDestinationId,
      }
      let saved: Transaction
      if (isEdit) {
        const validated = updateTransactionRequestSchema.safeParse(payload)
        if (!validated.success) {
          setError('Thông tin cập nhật chưa hợp lệ.')
          setSubmitting(false)
          return
        }
        saved = await updateTransaction(transaction.id, payload)
      } else {
        const validated = createTransactionRequestSchema.safeParse(payload)
        if (!validated.success) {
          setError('Thông tin giao dịch chưa hợp lệ.')
          setSubmitting(false)
          return
        }
        saved = await createTransaction(payload)
      }
      await onSaved(saved)
      showToast({
        tone: isEdit ? 'info' : 'success',
        title: isEdit ? 'Đã cập nhật giao dịch' : 'Đã ghi sổ',
        message: `${trimmedTitle || (isTransfer ? 'Chuyển ví' : type === 'INCOME' ? 'Thu nhập' : 'Chi tiêu')} · ${formatVnd(parsedAmount)}`,
      })
      onClose()
    } catch (err) {
      setError(getTransactionErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const submitLabel = submitting
    ? 'Đang lưu...'
    : isEdit
      ? 'Lưu thay đổi'
      : type === 'INCOME'
        ? 'Ghi thu nhập'
        : type === 'TRANSFER'
          ? 'Chuyển tiền'
          : 'Ghi chi tiêu'

  const detailSectionTitle =
    type === 'INCOME'
      ? 'Chi tiết thu nhập'
      : type === 'TRANSFER'
        ? 'Chi tiết chuyển ví'
        : 'Chi tiết chi tiêu'

  const submitDisabled =
    submitting ||
    accountOptions.length === 0 ||
    (isTransfer && !hasEnoughTransferAccounts)

  const signSymbol = type === 'INCOME' ? '+' : type === 'EXPENSE' ? '−' : ''
  const signColor =
    type === 'INCOME' ? colors.positive : type === 'EXPENSE' ? colors.danger : colors.info

  const typeTabs: {
    value: TransactionType
    label: string
    icon: LucideIcon
    activeBg: string
    activeInk: string
    inactiveIconColor: string
    testID: string
  }[] = [
    {
      value: 'EXPENSE',
      label: 'Chi tiêu',
      icon: ArrowDownRight,
      activeBg: colors.danger,
      activeInk: colors['danger-foreground'],
      inactiveIconColor: colors.danger,
      testID: 'tx-type-expense',
    },
    {
      value: 'INCOME',
      label: 'Thu nhập',
      icon: TrendingUp,
      activeBg: colors.primary,
      activeInk: colors['primary-foreground'],
      inactiveIconColor: colors.positive,
      testID: 'tx-type-income',
    },
    {
      value: 'TRANSFER',
      label: 'Chuyển ví',
      icon: ArrowLeftRight,
      activeBg: colors.info,
      activeInk: '#ffffff',
      inactiveIconColor: colors['muted-foreground'],
      testID: 'tx-type-transfer',
    },
  ]

  return (
    <Modal
      transparent
      visible
      aria-label={isEdit ? 'Sửa giao dịch' : 'Ghi thu/chi'}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        className="flex-1 items-center justify-center px-3.5"
        style={[
          themeStyle,
          {
            paddingTop: modalLayout.paddingTop,
            paddingBottom: modalLayout.paddingBottom,
          },
        ]}
      >
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessible={false}
          focusable={false}
          aria-hidden
        />

        <View
          testID="transaction-form-popup"
          className="w-full max-w-[440px] rounded-[28px] border border-border bg-card"
          style={[popupStyles.popupCard, { maxHeight: modalLayout.cardMaxHeight }]}
        >
          <View className="items-center pt-2.5" aria-hidden>
            <View className="h-1 w-10 rounded-full bg-border" />
          </View>

          <View className="flex-row items-center gap-2.5 px-4 pb-2 pt-3">
            <View
              testID="select-transaction-type"
              role="tablist"
              className="min-w-0 flex-1 flex-row items-center rounded-full bg-input p-1"
            >
              {typeTabs.map((tab) => {
                const active = type === tab.value
                const TabIcon = tab.icon
                return (
                  <Pressable
                    key={tab.value}
                    testID={tab.testID}
                    accessibilityRole="tab"
                    aria-selected={active}
                    onPress={() => handleChangeType(tab.value)}
                    className="min-h-9 min-w-0 flex-1 flex-row items-center justify-center gap-1 rounded-full px-2 active:opacity-80"
                    style={active ? { backgroundColor: tab.activeBg } : undefined}
                  >
                    <TabIcon
                      size={14}
                      color={active ? tab.activeInk : tab.inactiveIconColor}
                      strokeWidth={2.2}
                      aria-hidden
                    />
                    <Text
                      numberOfLines={1}
                      className="text-xs font-bold"
                      style={{ color: active ? tab.activeInk : colors.foreground }}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={onClose}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-input hover:bg-muted active:opacity-75"
            >
              <X size={17} color={colors.foreground} aria-hidden />
            </Pressable>
          </View>

          <AppScrollView ref={scrollRef} keyboardShouldPersistTaps="handled">
            <View className="gap-4 px-5 pb-5 pt-2">
              <View className="items-center gap-3 py-1">
                <View className="w-full flex-row items-baseline justify-center gap-1.5">
                  {signSymbol ? (
                    <Text
                      className="text-[36px] font-bold tabular-nums"
                      style={{ color: signColor }}
                    >
                      {signSymbol}
                    </Text>
                  ) : null}
                  <TextInput
                    testID="input-transaction-amount"
                    value={amountText}
                    onChangeText={handleAmountChange}
                    placeholder="0"
                    placeholderTextColor={colors['muted-foreground']}
                    keyboardType="number-pad"
                    editable={!submitting}
                    autoFocus={!isEdit}
                    textAlign="center"
                    className="min-w-[88px] shrink py-0 text-center text-[38px] font-extrabold tracking-tight tabular-nums"
                    style={{ color: colors.foreground }}
                  />
                  <Text
                    className="text-xl font-bold"
                    style={{
                      color: colors['muted-foreground'],
                      textDecorationLine: 'underline',
                    }}
                  >
                    ₫
                  </Text>
                </View>

                <View className="flex-row flex-wrap items-center justify-center gap-2">
                  {QUICK_ADD_AMOUNTS.map((item) => (
                    <Pressable
                      key={item.value}
                      accessibilityRole="button"
                      accessibilityLabel={`Cộng thêm ${formatVnd(item.value)}`}
                      disabled={submitting}
                      onPress={() => handleQuickAddAmount(item.value)}
                      className="min-h-8 items-center justify-center rounded-full border border-border bg-input/70 px-3.5 py-1 hover:bg-muted active:opacity-75"
                    >
                      <AppText className="text-xs font-semibold tabular-nums">
                        {item.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View className="gap-2">
                <AppText className="text-xs font-bold">
                  {isTransfer ? 'Ví nguồn & Ví đích' : 'Tài khoản & Danh mục'}
                </AppText>
                <View className="flex-row gap-2.5">
                  <View className="min-w-0 flex-1">
                    {accountOptions.length > 0 ? (
                      <DropdownSelect
                        testID="select-transaction-account"
                        label={isTransfer ? 'Ví nguồn' : 'Nguồn tiền'}
                        fieldLabel={isTransfer ? 'Ví nguồn' : 'Nguồn tiền'}
                        value={accountId}
                        options={accountOptions}
                        disabled={submitting}
                        onChange={handleChangeAccount}
                      />
                    ) : (
                      <View className="min-h-[60px] justify-center rounded-2xl border border-border bg-card px-3.5">
                        <AppText tone="warning" className="text-xs font-medium">
                          Chưa có ví hoạt động.
                        </AppText>
                      </View>
                    )}
                  </View>

                  {isTransfer ? (
                    <View className="min-w-0 flex-1" testID="transfer-destination-field">
                      {hasEnoughTransferAccounts ? (
                        <DropdownSelect
                          testID="select-transaction-destination"
                          label="Ví đích"
                          fieldLabel="Ví đích"
                          value={destinationAccountId}
                          options={destinationAccountOptions}
                          disabled={submitting}
                          onChange={setDestinationAccountId}
                        />
                      ) : (
                        <View className="min-h-[60px] justify-center rounded-2xl border border-border bg-card px-3.5">
                          <AppText tone="warning" className="text-xs font-medium">
                            Cần tối thiểu 2 ví.
                          </AppText>
                        </View>
                      )}
                    </View>
                  ) : (
                    <View className="min-w-0 flex-1" testID="transaction-category-field">
                      <DropdownSelect
                        testID="select-transaction-category"
                        label="Danh mục"
                        fieldLabel="Danh mục"
                        value={categoryId}
                        options={categoryOptions}
                        disabled={submitting}
                        onChange={setCategoryId}
                      />
                    </View>
                  )}
                </View>
              </View>

              <View className="gap-2">
                <AppText className="text-xs font-bold">{detailSectionTitle}</AppText>
                <View className="min-h-12 flex-row items-center gap-2.5 rounded-2xl border border-border bg-card px-3.5">
                  <SquarePen size={16} color={colors['muted-foreground']} aria-hidden />
                  <TextInput
                    testID="input-transaction-title"
                    accessibilityLabel={detailSectionTitle}
                    value={title}
                    onChangeText={setTitle}
                    placeholder={
                      isTransfer
                        ? 'Nội dung chuyển (vd: Tiết kiệm)'
                        : type === 'INCOME'
                          ? 'Nguồn thu (vd: Lương tháng, thưởng)'
                          : 'Chi cho việc gì? (vd: Cơm trưa, cà phê)'
                    }
                    placeholderTextColor={colors['muted-foreground']}
                    maxLength={160}
                    editable={!submitting}
                    onFocus={() => {
                      lowerFieldFocusedRef.current = true
                      scheduleScrollToBottom()
                    }}
                    onBlur={() => {
                      lowerFieldFocusedRef.current = false
                    }}
                    className="min-w-0 flex-1 py-2.5 text-sm text-foreground"
                    style={{ color: colors.foreground }}
                  />
                </View>
              </View>

              <View className="gap-2">
                <AppText className="text-xs font-bold">Thời gian & Ghi chú</AppText>
                <View className="flex-row gap-2.5">
                  <View className="min-h-12 min-w-0 flex-1 flex-row items-center rounded-2xl border border-border bg-card px-2.5">
                    <Pressable
                      testID="btn-pick-date"
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ngày: ${formatSmartDateLabel(occurredAt)}`}
                      disabled={submitting}
                      onPress={() => void handlePickDate()}
                      className="min-h-11 min-w-0 flex-1 flex-row items-center gap-1.5 px-1 active:opacity-70"
                    >
                      <CalendarDays size={15} color={colors['muted-foreground']} aria-hidden />
                      <AppText className="shrink text-xs font-semibold tabular-nums" numberOfLines={1}>
                        {formatSmartDateLabel(occurredAt)}
                      </AppText>
                    </Pressable>
                    <View className="h-4 w-px bg-divider" aria-hidden />
                    <Pressable
                      testID="btn-pick-time"
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn giờ: ${formatTimeLabel(occurredAt)}`}
                      disabled={submitting}
                      onPress={() => void handlePickTime()}
                      className="min-h-11 flex-row items-center gap-1 pl-2 pr-0.5 active:opacity-70"
                    >
                      <AppText className="text-xs font-semibold tabular-nums">
                        {formatTimeLabel(occurredAt)}
                      </AppText>
                      <Clock size={13} color={colors['muted-foreground']} aria-hidden />
                    </Pressable>
                  </View>

                  <Pressable
                    testID="btn-toggle-note"
                    accessibilityRole="button"
                    accessibilityLabel="Thêm ghi chú"
                    disabled={submitting}
                    onPress={() => setShowNote((prev) => !prev)}
                    className={`min-h-12 min-w-0 flex-1 flex-row items-center gap-2 rounded-2xl border px-3.5 active:opacity-75 ${
                      showNote || note.trim().length > 0
                        ? 'border-primary bg-nav-selected'
                        : 'border-border bg-card hover:bg-muted/40'
                    }`}
                  >
                    <FileText
                      size={15}
                      color={
                        showNote || note.trim().length > 0
                          ? colors['nav-ink']
                          : colors['muted-foreground']
                      }
                      aria-hidden
                    />
                    <AppText
                      tone={showNote || note.trim().length > 0 ? 'selected' : 'muted'}
                      className="min-w-0 flex-1 text-xs font-medium"
                      numberOfLines={1}
                    >
                      {note.trim().length > 0 ? note.trim() : 'Thêm ghi chú'}
                    </AppText>
                  </Pressable>
                </View>

                {showNote ? (
                  <Input
                    testID="input-transaction-note"
                    accessibilityLabel="Ghi chú"
                    value={note}
                    onChangeText={setNote}
                    placeholder="Nhập ghi chú thêm..."
                    maxLength={2000}
                    editable={!submitting}
                    onFocus={() => {
                      lowerFieldFocusedRef.current = true
                      scheduleScrollToBottom()
                    }}
                    onBlur={() => {
                      lowerFieldFocusedRef.current = false
                    }}
                  />
                ) : null}
              </View>

              {error ? (
                <AppText tone="danger" className="text-xs font-medium">
                  {error}
                </AppText>
              ) : null}

              <Pressable
                testID="btn-submit-transaction"
                accessibilityRole="button"
                accessibilityLabel={submitLabel}
                disabled={submitDisabled}
                onPress={() => void handleSubmit()}
                className="min-h-[52px] w-full flex-row items-center justify-center gap-1.5 rounded-2xl px-5 active:opacity-80"
                style={{
                  backgroundColor: isEdit ? colors.info : colors.primary,
                  opacity: submitDisabled ? 0.55 : 1,
                }}
              >
                <Text
                  className="text-base font-bold"
                  style={{ color: isEdit ? '#ffffff' : colors['primary-foreground'] }}
                >
                  {submitLabel}
                </Text>
                {!submitting ? (
                  <ChevronRight
                    size={18}
                    color={isEdit ? '#ffffff' : colors['primary-foreground']}
                    strokeWidth={2.4}
                    aria-hidden
                  />
                ) : null}
              </Pressable>
            </View>
          </AppScrollView>
        </View>

        <FallbackDateTimeDialog
          open={fallbackPickerOpen}
          value={occurredAt}
          onClose={() => setFallbackPickerOpen(false)}
          onConfirm={(next) => setOccurredAt(next)}
        />
      </View>
    </Modal>
  )
}

const popupStyles = StyleSheet.create({
  popupCard: {
    overflow: 'hidden',
    elevation: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  dropdownMenu: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
})

export interface DeleteTransactionDialogProps {
  open: boolean
  transaction: Transaction | null
  onClose: () => void
  onDeleted: (deletedId: string) => Promise<void> | void
}

export function DeleteTransactionDialog({
  open,
  transaction,
  onClose,
  onDeleted,
}: DeleteTransactionDialogProps) {
  const { showToast } = useToast()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSubmitting(false)
  }, [open, transaction])

  async function handleConfirm() {
    if (!transaction) return
    setError(null)
    setSubmitting(true)
    try {
      await deleteTransaction(transaction.id)
      await onDeleted(transaction.id)
      showToast({
        tone: 'danger',
        title: 'Đã xóa giao dịch',
        message: 'Số dư ví đã được hoàn lại.',
      })
      onClose()
    } catch (err) {
      setError(getTransactionErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const label = transaction
    ? transaction.title || (transaction.type === 'TRANSFER' ? 'Chuyển ví' : 'giao dịch này')
    : ''

  return (
    <ConfirmDialog
      open={open && transaction !== null}
      title="Xóa giao dịch?"
      message={
        transaction
          ? `Xóa "${label}" (${formatVnd(transaction.amountVnd)})? Số dư ví liên quan sẽ tự hoàn lại.`
          : ''
      }
      confirmLabel={submitting ? 'Đang xóa...' : 'Xóa'}
      confirmTestID="btn-confirm-delete-transaction"
      loading={submitting}
      error={error}
      onClose={onClose}
      onConfirm={() => void handleConfirm()}
    />
  )
}
