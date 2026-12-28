import type { Account } from '@so-tien/shared/accounts'
import type { Category, CategoryIcon } from '@so-tien/shared/categories'
import type {
  Transaction,
  TransactionSource,
  TransactionType,
  TransactionsQuery,
} from '@so-tien/shared/transactions'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  ArrowLeftRight,
  Banknote,
  BriefcaseBusiness,
  CalendarDays,
  CarFront,
  Clapperboard,
  Coffee,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Utensils,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg'
import { BankBrandIcon } from '@/components/native/bank-brand-icon'
import { BankImportTray } from '@/components/native/bank-import-tray'
import {
  DeleteTransactionDialog,
  DropdownSelect,
  TransactionFormDialog,
  type DropdownOption,
} from '@/components/native/transaction-form-dialog'
import { useTheme } from '@/hooks/use-appearance'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { formatIsoDate, formatIsoDateTime, formatVnd } from '@/lib/format'
import { AccountsApiError, fetchAccounts } from '@/services/accounts-api'
import { CategoriesApiError, fetchCategories } from '@/services/categories-api'
import {
  TransactionsApiError,
  fetchTransactions,
  subscribeTransactionsChanged,
} from '@/services/transactions-api'
import {
  AppScrollView,
  AppText,
  Button,
  Card,
  Input,
  MutedText,
  PageHeading,
} from '@/ui/primitives'
import { SegmentedControl, type SegmentedOption } from '@/ui/segmented-control'
import { useToast } from '@/ui/toast'

type TransactionTypeFilter = 'ALL' | TransactionType

const ALL_VALUE = 'ALL'
const PAGE_LIMIT = 20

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

const TYPE_LABELS: Record<TransactionType, string> = {
  INCOME: 'Thu nhập',
  EXPENSE: 'Chi tiêu',
  TRANSFER: 'Chuyển ví',
}

const SOURCE_LABELS: Record<TransactionSource, string> = {
  MANUAL: 'Nhập tay',
  INSTANT_PHOTO: 'Chụp ảnh nhanh',
  BANK_NOTIFICATION: 'Thông báo ngân hàng',
  GROUP_SPLIT: 'Chia tiền nhóm',
  DEBT_LEND: 'Cho vay',
  DEBT_BORROW: 'Đi vay',
  DEBT_REPAYMENT: 'Trả nợ',
}

const TYPE_FILTER_OPTIONS: readonly SegmentedOption<TransactionTypeFilter>[] = [
  { value: 'ALL', label: 'Tất cả', testID: 'filter-type-all' },
  { value: 'EXPENSE', label: 'Chi', tone: 'danger', testID: 'filter-type-expense' },
  { value: 'INCOME', label: 'Thu', tone: 'primary', testID: 'filter-type-income' },
  { value: 'TRANSFER', label: 'Chuyển', tone: 'info', testID: 'filter-type-transfer' },
]

function resolveCategoryIcon(iconName: string): LucideIcon {
  if (iconName in CATEGORY_ICON_MAP) {
    return CATEGORY_ICON_MAP[iconName as CategoryIcon]
  }
  return Tag
}

function buildPeriodOptions(): DropdownOption<string>[] {
  const now = new Date()
  const options: DropdownOption<string>[] = [{ value: ALL_VALUE, label: 'Mọi thời gian' }]
  for (let offset = 0; offset < 12; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const year = date.getFullYear()
    const monthNumber = date.getMonth() + 1
    const key = `${year}-${String(monthNumber).padStart(2, '0')}`
    options.push({ value: key, label: `Tháng ${monthNumber}/${year}` })
  }
  return options
}

function getMonthDateRange(period: string): { from?: string; to?: string } {
  if (period === ALL_VALUE) return {}
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  if (!match) return {}
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const from = new Date(year, monthIndex, 1, 0, 0, 0, 0).toISOString()
  const to = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999).toISOString()
  return { from, to }
}

function getLoadErrorMessage(error: unknown): string {
  if (
    error instanceof TransactionsApiError ||
    error instanceof AccountsApiError ||
    error instanceof CategoriesApiError
  ) {
    if (error.code === 'UNAUTHENTICATED') return 'Phiên đăng nhập đã hết hạn.'
    if (error.code === 'API_NOT_CONFIGURED') return 'Chưa cấu hình máy chủ API.'
    if (error.code === 'NETWORK_ERROR') return 'Không thể kết nối tới máy chủ.'
  }
  return 'Không thể tải dữ liệu giao dịch.'
}

function getDisplayTitle(transaction: Transaction, category?: Category): string {
  if (transaction.title.trim().length > 0) return transaction.title
  if (transaction.type === 'TRANSFER') return 'Chuyển tiền nội bộ'
  if (category) return category.name
  return TYPE_LABELS[transaction.type]
}

function getAccountDisplay(
  transaction: Transaction,
  accountById: ReadonlyMap<string, Account>,
): string {
  const sourceName = accountById.get(transaction.accountId)?.name ?? 'Tài khoản đã xóa'
  if (transaction.type === 'TRANSFER') {
    const destName = transaction.destinationAccountId
      ? (accountById.get(transaction.destinationAccountId)?.name ?? 'Tài khoản đã xóa')
      : '—'
    return `${sourceName} → ${destName}`
  }
  return sourceName
}

function formatDayGroupLabel(iso: string): { key: string; label: string } {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    const fallback = formatIsoDate(iso)
    return { key: fallback, label: fallback }
  }
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000)
  if (diffDays === 0) return { key, label: 'Hôm nay' }
  if (diffDays === 1) return { key, label: 'Hôm qua' }
  return { key, label: formatIsoDate(iso) }
}

function formatIsoTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function EmptyReceiptIllustration() {
  const { colors, resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const stroke = isDark ? '#525866' : '#B8C0CC'
  const trayBack = isDark ? '#252830' : '#E6EAF0'
  const trayFront = isDark ? '#1D2026' : '#F6F8FA'
  const paper = isDark ? '#181A20' : '#FFFFFF'
  const line = isDark ? '#383E4A' : '#DCE2EA'
  const shadow = isDark ? '#0D0E12' : '#EEF1F6'

  return (
    <Svg width={96} height={84} viewBox="0 0 96 84" aria-hidden>
      <Path d="M16 74a32 5 0 1 0 64 0a32 5 0 1 0 -64 0" fill={shadow} />
      <Path
        d="M20 47 L28 32 H68 L76 47 Z"
        fill={trayBack}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Path
        d="M31 48 V12 L35 15 L39 12 L43 15 L48 12 L53 15 L57 12 L61 15 L65 12 V48 Z"
        fill={paper}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Rect x="40" y="20" width="16" height="3.2" rx="1.6" fill={line} />
      <Line x1="37" y1="29" x2="51" y2="29" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Line x1="56" y1="29" x2="59" y2="29" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Line x1="37" y1="35" x2="49" y2="35" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Line x1="56" y1="35" x2="59" y2="35" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Line x1="37" y1="41" x2="47" y2="41" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Line x1="56" y1="41" x2="59" y2="41" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <Path
        d="M20 47 H37 C38.5 53 42.5 56 48 56 C53.5 56 57.5 53 59 47 H76 V68 C76 70.2 74.2 72 72 72 H24 C21.8 72 20 70.2 20 68 Z"
        fill={trayFront}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Path d="M18 17 V23 M15 20 H21" stroke={line} strokeWidth="1.6" strokeLinecap="round" />
      <Circle cx="14" cy="30" r="2.2" fill={line} />
      <Line x1="74" y1="28" x2="80" y2="22" stroke={line} strokeWidth="1.8" strokeLinecap="round" />
      <Circle cx="82" cy="33" r="2.6" fill="none" stroke={colors.border} strokeWidth="1.6" />
    </Svg>
  )
}

function TransactionAmountText({
  transaction,
  size = 'sm',
}: {
  transaction: Transaction
  size?: 'sm' | 'lg'
}) {
  const tone =
    transaction.type === 'INCOME'
      ? 'positive'
      : transaction.type === 'EXPENSE'
        ? 'danger'
        : 'default'
  const prefix =
    transaction.type === 'INCOME' ? '+' : transaction.type === 'EXPENSE' ? '-' : ''
  return (
    <AppText
      tone={tone}
      className={`shrink-0 font-bold tabular-nums ${size === 'lg' ? 'text-lg' : 'text-sm'}`}
    >
      {`${prefix}${formatVnd(transaction.amountVnd)}`}
    </AppText>
  )
}

function TransactionGlyph({
  transaction,
  category,
  size = 'md',
}: {
  transaction: Transaction
  category?: Category
  size?: 'md' | 'lg'
}) {
  const { colors } = useTheme()
  const Icon =
    transaction.type === 'TRANSFER'
      ? ArrowLeftRight
      : category
        ? resolveCategoryIcon(category.icon)
        : Tag
  const iconColor =
    transaction.type === 'INCOME'
      ? colors.positive
      : transaction.type === 'TRANSFER'
        ? colors.info
        : colors['muted-foreground']

  return (
    <View
      className={
        size === 'lg'
          ? 'h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-input'
          : 'h-9 w-9 shrink-0 items-center justify-center rounded-full bg-input'
      }
      aria-hidden
    >
      <Icon size={size === 'lg' ? 21 : 16} color={iconColor} strokeWidth={2} />
    </View>
  )
}

function TransactionDetailPopup({
  open,
  transaction,
  category,
  accountById,
  onClose,
  onEdit,
  onDelete,
}: {
  open: boolean
  transaction: Transaction | null
  category?: Category
  accountById: ReadonlyMap<string, Account>
  onClose: () => void
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}) {
  const { colors, themeStyle } = useTheme()
  const { height: winHeight } = useWindowDimensions()

  if (!open || !transaction) return null

  const sourceAccount = accountById.get(transaction.accountId)
  const destinationAccount = transaction.destinationAccountId
    ? accountById.get(transaction.destinationAccountId)
    : undefined
  const signSymbol =
    transaction.type === 'INCOME' ? '+' : transaction.type === 'EXPENSE' ? '−' : ''
  const amountColor =
    transaction.type === 'INCOME'
      ? colors.positive
      : transaction.type === 'EXPENSE'
        ? colors.danger
        : colors.foreground
  const formattedDigits = formatVnd(transaction.amountVnd).replace(/\s*₫$/, '')
  const CategoryIcon = category ? resolveCategoryIcon(category.icon) : Tag

  return (
    <Modal
      transparent
      visible
      aria-label="Chi tiết giao dịch"
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center px-4" style={themeStyle}>
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessible={false}
          focusable={false}
          aria-hidden
        />

        <View
          testID="transaction-detail-popup"
          className="w-full max-w-[420px] rounded-[28px] border border-border bg-card"
          style={[detailStyles.card, { maxHeight: winHeight * 0.86 }]}
        >
          <View className="items-center pt-2.5" aria-hidden>
            <View className="h-1 w-10 rounded-full bg-border" />
          </View>

          <View className="flex-row items-center justify-between px-5 pb-1 pt-2.5">
            <MutedText className="text-xs font-semibold">
              {TYPE_LABELS[transaction.type]}
            </MutedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={onClose}
              className="h-9 w-9 items-center justify-center rounded-full bg-input hover:bg-muted active:opacity-75"
            >
              <X size={17} color={colors.foreground} aria-hidden />
            </Pressable>
          </View>

          <AppScrollView keyboardShouldPersistTaps="handled">
            <View className="gap-5 px-5 pb-5 pt-1">
              <View className="items-center gap-2">
                <TransactionGlyph transaction={transaction} category={category} size="lg" />
                <View className="flex-row items-baseline gap-1">
                  {signSymbol ? (
                    <Text
                      className="text-[30px] font-bold tabular-nums"
                      style={{ color: amountColor }}
                    >
                      {signSymbol}
                    </Text>
                  ) : null}
                  <Text
                    className="text-[32px] font-extrabold tracking-tight tabular-nums"
                    style={{ color: amountColor }}
                  >
                    {formattedDigits}
                  </Text>
                  <Text
                    className="text-lg font-bold"
                    style={{
                      color: colors['muted-foreground'],
                      textDecorationLine: 'underline',
                    }}
                  >
                    ₫
                  </Text>
                </View>
                <AppText className="text-center text-base font-bold" numberOfLines={2}>
                  {getDisplayTitle(transaction, category)}
                </AppText>
                <MutedText className="text-xs tabular-nums">
                  {formatIsoDateTime(transaction.occurredAt)}
                </MutedText>
              </View>

              <View className="rounded-2xl bg-input/60 px-4">
                {transaction.type === 'TRANSFER' ? (
                  <>
                    <View className="flex-row items-center justify-between gap-3 py-3">
                      <MutedText className="text-xs font-medium">Ví nguồn</MutedText>
                      <View className="flex-row items-center gap-2">
                        <BankBrandIcon
                          name={sourceAccount?.name}
                          reference={sourceAccount?.reference}
                          accountType={sourceAccount?.type}
                          size={20}
                        />
                        <AppText className="text-sm font-semibold">
                          {sourceAccount?.name ?? 'Tài khoản đã xóa'}
                        </AppText>
                      </View>
                    </View>
                    <View className="flex-row items-center justify-between gap-3 border-t border-divider py-3">
                      <MutedText className="text-xs font-medium">Ví đích</MutedText>
                      <View className="flex-row items-center gap-2">
                        <BankBrandIcon
                          name={destinationAccount?.name}
                          reference={destinationAccount?.reference}
                          accountType={destinationAccount?.type}
                          size={20}
                        />
                        <AppText className="text-sm font-semibold">
                          {destinationAccount?.name ?? 'Tài khoản đã xóa'}
                        </AppText>
                      </View>
                    </View>
                  </>
                ) : (
                  <>
                    <View className="flex-row items-center justify-between gap-3 py-3">
                      <MutedText className="text-xs font-medium">Ví</MutedText>
                      <View className="flex-row items-center gap-2">
                        <BankBrandIcon
                          name={sourceAccount?.name}
                          reference={sourceAccount?.reference}
                          accountType={sourceAccount?.type}
                          size={20}
                        />
                        <AppText className="text-sm font-semibold">
                          {sourceAccount?.name ?? 'Tài khoản đã xóa'}
                        </AppText>
                      </View>
                    </View>
                    <View className="flex-row items-center justify-between gap-3 border-t border-divider py-3">
                      <MutedText className="text-xs font-medium">Danh mục</MutedText>
                      <View className="flex-row items-center gap-1.5">
                        <CategoryIcon size={15} color={colors['muted-foreground']} aria-hidden />
                        <AppText className="text-sm font-semibold">
                          {category?.name ?? 'Chưa phân loại'}
                        </AppText>
                      </View>
                    </View>
                  </>
                )}

                <View className="flex-row items-center justify-between gap-3 border-t border-divider py-3">
                  <MutedText className="text-xs font-medium">Nguồn ghi sổ</MutedText>
                  <AppText className="text-sm font-semibold">
                    {SOURCE_LABELS[transaction.source]}
                  </AppText>
                </View>

                {transaction.note ? (
                  <View className="flex-row items-start justify-between gap-4 border-t border-divider py-3">
                    <MutedText className="text-xs font-medium">Ghi chú</MutedText>
                    <AppText className="shrink text-right text-sm font-medium">
                      {transaction.note}
                    </AppText>
                  </View>
                ) : null}
              </View>

              <View className="flex-row items-center gap-2.5">
                <Pressable
                  testID={`btn-detail-edit-${transaction.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Sửa giao dịch"
                  onPress={() => onEdit(transaction)}
                  className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 hover:bg-muted active:opacity-75"
                >
                  <Pencil size={16} color={colors.foreground} aria-hidden />
                  <AppText className="text-sm font-bold">Sửa</AppText>
                </Pressable>

                <Pressable
                  testID={`btn-detail-delete-${transaction.id}`}
                  accessibilityRole="button"
                  accessibilityLabel="Xóa giao dịch"
                  onPress={() => onDelete(transaction)}
                  className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-2xl px-4 active:opacity-75"
                  style={{ backgroundColor: colors['rose-tile'] }}
                >
                  <Trash2 size={16} color={colors['rose-ink']} aria-hidden />
                  <Text className="text-sm font-bold" style={{ color: colors['rose-ink'] }}>
                    Xóa
                  </Text>
                </Pressable>
              </View>
            </View>
          </AppScrollView>
        </View>
      </View>
    </Modal>
  )
}

const detailStyles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    elevation: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
})

export default function TransactionsPage() {
  const { q, compose } = useLocalSearchParams<{ q?: string; compose?: string }>()
  const router = useRouter()
  const { colors } = useTheme()
  const { showToast } = useToast()
  const { profile } = usePersonalProfile()
  const { table, wide } = useWindowLayout()

  const mountedRef = useRef(true)
  const listRequestIdRef = useRef(0)
  const lastComposeTokenRef = useRef<string | null>(null)

  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [metaError, setMetaError] = useState<string | null>(null)

  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [listLoading, setListLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const [localQuery, setLocalQuery] = useState('')
  const query = Platform.OS === 'web' ? (typeof q === 'string' ? q : '') : localQuery
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim())

  const [period, setPeriod] = useState<string>(ALL_VALUE)
  const [typeFilter, setTypeFilter] = useState<TransactionTypeFilter>('ALL')
  const [accountFilter, setAccountFilter] = useState<string>(ALL_VALUE)
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL_VALUE)

  const [detailTransaction, setDetailTransaction] = useState<Transaction | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [deletingTransaction, setDeletingTransaction] = useState<Transaction | null>(null)

  const periodOptions = useMemo(() => buildPeriodOptions(), [])
  const defaultAccountId = profile?.defaultAccountId ?? null
  const isNative = Platform.OS !== 'web'
  const isAndroid = Platform.OS === 'android'

  const activeAccounts = useMemo(
    () => accounts.filter((account) => !account.isArchived && account.deletedAt === null),
    [accounts],
  )
  const liveTotalBalanceVnd = useMemo(
    () => activeAccounts.reduce((sum, account) => sum + account.currentBalanceVnd, 0),
    [activeAccounts],
  )
  const accountById = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  )
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )

  const accountFilterOptions = useMemo<DropdownOption<string>[]>(
    () => [
      {
        value: ALL_VALUE,
        label: 'Mọi ví',
        renderIcon: () => <Wallet size={15} color={colors['muted-foreground']} aria-hidden />,
      },
      ...accounts.map((account) => ({
        value: account.id,
        label: account.isArchived ? `${account.name} (Đã lưu trữ)` : account.name,
        renderIcon: () => (
          <BankBrandIcon
            name={account.name}
            reference={account.reference}
            accountType={account.type}
            size={18}
          />
        ),
      })),
    ],
    [accounts, colors],
  )

  const categoryFilterOptions = useMemo<DropdownOption<string>[]>(() => {
    const visibleCategories =
      typeFilter === 'INCOME' || typeFilter === 'EXPENSE'
        ? categories.filter((category) => category.type === typeFilter)
        : categories
    return [
      { value: ALL_VALUE, label: 'Mọi danh mục' },
      ...visibleCategories.map((category) => {
        const CatIcon = resolveCategoryIcon(category.icon)
        return {
          value: category.id,
          label: category.name,
          renderIcon: () => <CatIcon size={15} color={colors['muted-foreground']} aria-hidden />,
        }
      }),
    ]
  }, [categories, typeFilter, colors])

  const groupedTransactions = useMemo(() => {
    const groups: { key: string; label: string; items: Transaction[] }[] = []
    for (const tx of transactions) {
      const { key, label } = formatDayGroupLabel(tx.occurredAt)
      const last = groups[groups.length - 1]
      if (last && last.key === key) {
        last.items.push(tx)
      } else {
        groups.push({ key, label, items: [tx] })
      }
    }
    return groups
  }, [transactions])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (
      typeof compose === 'string' &&
      compose.length > 0 &&
      compose !== lastComposeTokenRef.current
    ) {
      lastComposeTokenRef.current = compose
      setEditingTransaction(null)
      setDetailTransaction(null)
      setFormOpen(true)
    }
  }, [compose])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim())
    }, 280)
    return () => clearTimeout(timer)
  }, [query])

  const loadMeta = useCallback(async () => {
    setMetaError(null)
    try {
      const [accountsResult, categoriesResult] = await Promise.all([
        fetchAccounts(),
        fetchCategories(),
      ])
      if (!mountedRef.current) return
      setAccounts(accountsResult.accounts)
      setCategories(categoriesResult.categories)
    } catch (error) {
      if (!mountedRef.current) return
      setMetaError(getLoadErrorMessage(error))
    }
  }, [])

  const buildCurrentQuery = useCallback(
    (cursor?: string): TransactionsQuery => {
      const { from, to } = getMonthDateRange(period)
      return {
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
        ...(accountFilter !== ALL_VALUE ? { accountId: accountFilter } : {}),
        ...(typeFilter !== 'TRANSFER' && categoryFilter !== ALL_VALUE
          ? { categoryId: categoryFilter }
          : {}),
        ...(debouncedQuery.length > 0 ? { q: debouncedQuery } : {}),
        ...(cursor ? { cursor } : {}),
        limit: PAGE_LIMIT,
      }
    },
    [period, typeFilter, accountFilter, categoryFilter, debouncedQuery],
  )

  const loadTransactions = useCallback(
    async (showSpinner: boolean) => {
      const requestId = ++listRequestIdRef.current
      if (showSpinner) setListLoading(true)
      setListError(null)
      try {
        const result = await fetchTransactions(buildCurrentQuery())
        if (!mountedRef.current || requestId !== listRequestIdRef.current) return
        setTransactions(result.transactions)
        setNextCursor(result.nextCursor)
      } catch (error) {
        if (!mountedRef.current || requestId !== listRequestIdRef.current) return
        setListError(getLoadErrorMessage(error))
      } finally {
        if (mountedRef.current && requestId === listRequestIdRef.current) {
          setListLoading(false)
        }
      }
    },
    [buildCurrentQuery],
  )

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    setDetailTransaction(null)
    void loadTransactions(true)
  }, [loadTransactions])

  const refreshAfterMutation = useCallback(async () => {
    await Promise.all([loadMeta(), loadTransactions(false)])
  }, [loadMeta, loadTransactions])

  useEffect(() => {
    return subscribeTransactionsChanged(() => {
      void refreshAfterMutation()
    })
  }, [refreshAfterMutation])

  const handleLoadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return
    const requestId = listRequestIdRef.current
    setLoadingMore(true)
    try {
      const result = await fetchTransactions(buildCurrentQuery(nextCursor))
      if (!mountedRef.current || requestId !== listRequestIdRef.current) return
      setTransactions((prev) => {
        const existingIds = new Set(prev.map((item) => item.id))
        const appended = result.transactions.filter((item) => !existingIds.has(item.id))
        return [...prev, ...appended]
      })
      setNextCursor(result.nextCursor)
    } catch (error) {
      if (!mountedRef.current) return
      showToast({
        tone: 'danger',
        title: 'Không thể tải thêm',
        message: getLoadErrorMessage(error),
      })
    } finally {
      if (mountedRef.current) {
        setLoadingMore(false)
      }
    }
  }, [nextCursor, loadingMore, buildCurrentQuery, showToast])

  function handleQueryChange(value: string) {
    if (Platform.OS === 'web') {
      router.setParams({ q: value || undefined })
    } else {
      setLocalQuery(value)
    }
  }

  function handleTypeFilterChange(next: TransactionTypeFilter) {
    setTypeFilter(next)
    if (next === 'TRANSFER') {
      setCategoryFilter(ALL_VALUE)
    } else if (next !== 'ALL' && categoryFilter !== ALL_VALUE) {
      const selectedCat = categoryById.get(categoryFilter)
      if (selectedCat && selectedCat.type !== next) {
        setCategoryFilter(ALL_VALUE)
      }
    }
  }

  function handleResetFilters() {
    setPeriod(ALL_VALUE)
    setTypeFilter('ALL')
    setAccountFilter(ALL_VALUE)
    setCategoryFilter(ALL_VALUE)
    handleQueryChange('')
  }

  function handleOpenCreate() {
    setEditingTransaction(null)
    setFormOpen(true)
  }

  function handleOpenEdit(transaction: Transaction) {
    setDetailTransaction(null)
    setEditingTransaction(transaction)
    setFormOpen(true)
  }

  function handleOpenDelete(transaction: Transaction) {
    setDetailTransaction(null)
    setDeletingTransaction(transaction)
  }

  const hasActiveFilters =
    period !== ALL_VALUE ||
    typeFilter !== 'ALL' ||
    accountFilter !== ALL_VALUE ||
    categoryFilter !== ALL_VALUE ||
    query.trim().length > 0

  const detailCategory = detailTransaction?.categoryId
    ? categoryById.get(detailTransaction.categoryId)
    : undefined

  const rowsList = (
    <View>
      {table ? (
        <View role="table">
          <View role="row" className="flex-row items-center gap-3 border-y border-divider px-4 py-2.5">
            <MutedText className="flex-[2.2] text-xs font-semibold">Giao dịch</MutedText>
            <MutedText className="flex-[1.1] text-xs font-semibold">Danh mục</MutedText>
            <MutedText className="flex-[1.3] text-xs font-semibold">Ví</MutedText>
            <MutedText className="w-[128px] text-xs font-semibold">Thời gian</MutedText>
            <MutedText className="w-[140px] text-right text-xs font-semibold">Số tiền</MutedText>
            <MutedText className="w-[80px] text-right text-xs font-semibold" />
          </View>
          {transactions.map((transaction, index) => {
            const category = transaction.categoryId
              ? categoryById.get(transaction.categoryId)
              : undefined
            const sourceAccount = accountById.get(transaction.accountId)
            const displayTitle = getDisplayTitle(transaction, category)
            const accountLabel = getAccountDisplay(transaction, accountById)
            const sourceSuffix =
              transaction.source === 'BANK_NOTIFICATION' ? ' · Ngân hàng' : ''
            return (
              <Pressable
                key={transaction.id}
                role="row"
                testID={`transaction-row-${transaction.id}`}
                onPress={() => setDetailTransaction(transaction)}
                className={`flex-row items-center gap-3 px-4 py-3 hover:bg-muted/40 active:opacity-80 ${
                  index > 0 ? 'border-t border-divider' : ''
                }`}
              >
                <View className="min-w-0 flex-[2.2] flex-row items-center gap-3">
                  <TransactionGlyph transaction={transaction} category={category} />
                  <View className="min-w-0 flex-1 gap-0.5">
                    <AppText className="text-sm font-semibold" numberOfLines={1}>
                      {displayTitle}
                    </AppText>
                    {transaction.note || sourceSuffix ? (
                      <MutedText className="text-xs" numberOfLines={1}>
                        {`${transaction.note ?? ''}${transaction.note && sourceSuffix ? sourceSuffix : sourceSuffix.replace(/^ · /, '')}`}
                      </MutedText>
                    ) : null}
                  </View>
                </View>

                <MutedText className="min-w-0 flex-[1.1] text-sm" numberOfLines={1}>
                  {transaction.type === 'TRANSFER'
                    ? 'Chuyển ví'
                    : (category?.name ?? 'Chưa phân loại')}
                </MutedText>

                <View className="min-w-0 flex-[1.3] flex-row items-center gap-2">
                  <BankBrandIcon
                    name={sourceAccount?.name}
                    reference={sourceAccount?.reference}
                    accountType={sourceAccount?.type}
                    size={20}
                  />
                  <AppText className="min-w-0 flex-1 text-sm" numberOfLines={1}>
                    {accountLabel}
                  </AppText>
                </View>

                <MutedText className="w-[128px] text-xs tabular-nums">
                  {formatIsoDateTime(transaction.occurredAt)}
                </MutedText>

                <View className="w-[140px] items-end">
                  <TransactionAmountText transaction={transaction} />
                </View>

                <View className="w-[80px] flex-row items-center justify-end gap-1">
                  <Button
                    testID={`btn-edit-tx-${transaction.id}`}
                    label="Sửa"
                    icon={Pencil}
                    iconOnly
                    size="sm"
                    variant="ghost"
                    onPress={() => handleOpenEdit(transaction)}
                  />
                  <Button
                    testID={`btn-delete-tx-${transaction.id}`}
                    label="Xóa"
                    icon={Trash2}
                    iconOnly
                    size="sm"
                    variant="ghost"
                    onPress={() => handleOpenDelete(transaction)}
                  />
                </View>
              </Pressable>
            )
          })}
        </View>
      ) : (
        <View>
          {groupedTransactions.map((group) => (
            <View key={group.key}>
              <View className="border-y border-divider bg-input/60 px-4 py-1.5">
                <MutedText className="text-xs font-semibold tabular-nums">{group.label}</MutedText>
              </View>
              {group.items.map((transaction, index) => {
                const category = transaction.categoryId
                  ? categoryById.get(transaction.categoryId)
                  : undefined
                const sourceAccount = accountById.get(transaction.accountId)
                const displayTitle = getDisplayTitle(transaction, category)
                const accountLabel = getAccountDisplay(transaction, accountById)
                const metaParts = [accountLabel]
                if (transaction.type === 'TRANSFER') {
                  metaParts.push('Chuyển ví')
                } else if (category) {
                  metaParts.push(category.name)
                }
                if (transaction.source === 'BANK_NOTIFICATION') {
                  metaParts.push('Ngân hàng')
                }
                return (
                  <Pressable
                    key={transaction.id}
                    testID={`transaction-row-${transaction.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${displayTitle}, ${formatVnd(transaction.amountVnd)}`}
                    onPress={() => setDetailTransaction(transaction)}
                    className={`min-h-[64px] flex-row items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50 active:opacity-75 ${
                      index > 0 ? 'border-t border-divider' : ''
                    }`}
                  >
                    <View className="min-w-0 flex-1 flex-row items-center gap-3">
                      <TransactionGlyph transaction={transaction} category={category} />
                      <View className="min-w-0 flex-1 gap-0.5">
                        <AppText className="text-sm font-semibold" numberOfLines={1}>
                          {displayTitle}
                        </AppText>
                        <View className="flex-row items-center gap-1.5">
                          <BankBrandIcon
                            name={sourceAccount?.name}
                            reference={sourceAccount?.reference}
                            accountType={sourceAccount?.type}
                            size={14}
                          />
                          <MutedText className="min-w-0 flex-1 text-xs" numberOfLines={1}>
                            {metaParts.join(' · ')}
                          </MutedText>
                        </View>
                      </View>
                    </View>
                    <View className="shrink-0 items-end gap-0.5">
                      <TransactionAmountText transaction={transaction} />
                      <MutedText className="text-xs tabular-nums">
                        {formatIsoTime(transaction.occurredAt)}
                      </MutedText>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </View>
      )}

      {nextCursor ? (
        <View className="items-center border-t border-divider p-3.5">
          <Button
            testID="btn-load-more-transactions"
            label={loadingMore ? 'Đang tải thêm...' : 'Tải thêm'}
            variant="outline"
            className={isNative ? 'min-h-12 w-full' : 'min-h-11 px-6'}
            disabled={loadingMore}
            onPress={() => void handleLoadMore()}
          />
        </View>
      ) : null}
    </View>
  )

  return (
    <View
      testID="transactions-screen"
      accessibilityLabel={`Giao dịch, tổng số dư ${formatVnd(liveTotalBalanceVnd)}`}
      className="gap-3.5"
    >
      <PageHeading title="Giao dịch">
        {!isAndroid ? (
          <Button
            testID="btn-add-transaction"
            label="Ghi giao dịch"
            icon={Plus}
            variant="primary"
            className="min-h-11"
            onPress={handleOpenCreate}
          />
        ) : null}
      </PageHeading>

      {metaError ? (
        <View className="flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5">
          <AppText tone="danger" className="min-w-0 flex-1 text-xs font-medium">
            {metaError}
          </AppText>
          <Button label="Thử lại" variant="outline" size="sm" onPress={() => void loadMeta()} />
        </View>
      ) : null}

      <BankImportTray
        accounts={accounts}
        categories={categories}
        defaultAccountId={defaultAccountId}
        onConfirmed={refreshAfterMutation}
      />

      <Card className="min-w-0 overflow-hidden">
        <View className="gap-2.5 p-3.5 md:p-4">
          <View className="flex-row flex-wrap items-center gap-2.5">
            <Input
              testID="input-search-transactions"
              icon={Search}
              className="min-w-[180px] flex-1"
              accessibilityLabel="Tìm giao dịch"
              placeholder="Tìm tiêu đề, ghi chú..."
              value={query}
              onChangeText={handleQueryChange}
              returnKeyType="search"
            />
            <View className={wide ? 'w-[300px]' : 'w-full'}>
              <SegmentedControl
                testID="filter-transaction-type"
                value={typeFilter}
                options={TYPE_FILTER_OPTIONS}
                onChange={handleTypeFilterChange}
              />
            </View>
          </View>

          <View className="flex-row flex-wrap items-center gap-2">
            <DropdownSelect
              testID="filter-period"
              label="Kỳ thời gian"
              value={period}
              options={periodOptions}
              icon={CalendarDays}
              compact
              onChange={setPeriod}
            />
            <DropdownSelect
              testID="filter-account"
              label="Ví"
              value={accountFilter}
              options={accountFilterOptions}
              icon={Wallet}
              compact
              onChange={setAccountFilter}
            />
            {typeFilter !== 'TRANSFER' ? (
              <DropdownSelect
                testID="filter-category"
                label="Danh mục"
                value={categoryFilter}
                options={categoryFilterOptions}
                icon={Tag}
                compact
                onChange={setCategoryFilter}
              />
            ) : null}
            {hasActiveFilters ? (
              <Button
                testID="btn-reset-filters"
                label="Xóa lọc"
                icon={RotateCcw}
                variant="ghost"
                size="sm"
                onPress={handleResetFilters}
              />
            ) : null}
          </View>
        </View>

        {listLoading ? (
          <View className="items-center justify-center gap-2 border-t border-divider px-4 py-12">
            <ActivityIndicator size="small" color={colors.primary} />
            <MutedText className="text-sm">Đang tải giao dịch...</MutedText>
          </View>
        ) : listError ? (
          <View className="items-center justify-center gap-3 border-t border-divider px-6 py-12">
            <AppText tone="danger" className="text-center text-sm font-medium">
              {listError}
            </AppText>
            <Button
              label="Thử lại"
              icon={RefreshCw}
              variant="outline"
              onPress={() => void loadTransactions(true)}
            />
          </View>
        ) : transactions.length === 0 ? (
          <View
            testID="transactions-empty-state"
            className="items-center justify-center gap-2 border-t border-divider px-6 py-14"
          >
            <EmptyReceiptIllustration />
            <AppText className="mt-2 text-center text-base font-bold">
              {hasActiveFilters ? 'Không có giao dịch nào phù hợp' : 'Chưa có giao dịch nào'}
            </AppText>
            <MutedText className="max-w-[320px] text-center text-sm">
              {hasActiveFilters
                ? 'Thử đổi điều kiện lọc hoặc bấm xóa lọc để xem giao dịch khác'
                : isAndroid
                  ? 'Chạm vào nút "+" ở thanh dưới để thêm giao dịch mới'
                  : 'Nhấp vào "+ Ghi giao dịch" để thêm giao dịch mới'}
            </MutedText>
            {hasActiveFilters ? (
              <View className="mt-2">
                <Button
                  label="Xóa lọc"
                  icon={RotateCcw}
                  variant="outline"
                  size="sm"
                  onPress={handleResetFilters}
                />
              </View>
            ) : null}
          </View>
        ) : (
          rowsList
        )}
      </Card>

      <TransactionDetailPopup
        open={detailTransaction !== null}
        transaction={detailTransaction}
        category={detailCategory}
        accountById={accountById}
        onClose={() => setDetailTransaction(null)}
        onEdit={handleOpenEdit}
        onDelete={handleOpenDelete}
      />

      <TransactionFormDialog
        open={formOpen}
        transaction={editingTransaction}
        accounts={accounts}
        categories={categories}
        defaultAccountId={defaultAccountId}
        onClose={() => setFormOpen(false)}
        onSaved={async () => {
          await refreshAfterMutation()
        }}
      />

      <DeleteTransactionDialog
        open={deletingTransaction !== null}
        transaction={deletingTransaction}
        onClose={() => setDeletingTransaction(null)}
        onDeleted={async (deletedId) => {
          if (detailTransaction?.id === deletedId) {
            setDetailTransaction(null)
          }
          await refreshAfterMutation()
        }}
      />
    </View>
  )
}
