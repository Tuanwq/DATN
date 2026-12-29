import type { Account, AccountType } from '@so-tien/shared/accounts'
import type { Category, CategoryIcon } from '@so-tien/shared/categories'
import type { Transaction } from '@so-tien/shared/transactions'
import { useRouter } from 'expo-router'
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Banknote,
  BarChart3,
  BriefcaseBusiness,
  CarFront,
  ChevronRight,
  Clapperboard,
  Coffee,
  CreditCard,
  Gift,
  GraduationCap,
  Hash,
  HeartPulse,
  House,
  Pencil,
  PiggyBank,
  Plane,
  RefreshCw,
  Scale,
  ShoppingBag,
  Smartphone,
  Star,
  StarOff,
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
import { useWindowLayout } from '@/hooks/use-window-layout'
import { MASKED_VND } from '@/lib/accounts-view'
import { formatIsoDateTime, formatVnd } from '@/lib/format'
import { computeModalKeyboardLayout } from '@/lib/keyboard-avoidance'
import { AccountsApiError, createAccount, deleteAccount, updateAccount } from '@/services/accounts-api'
import { fetchTransactions } from '@/services/transactions-api'
import { ConfirmDialog } from '@/ui/dialog'
import { AppScrollView, AppText, MutedText } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

export const ACCOUNT_TYPE_OPTIONS: readonly { value: AccountType; label: string }[] = [
  { value: 'CASH', label: 'Tiền mặt' },
  { value: 'BANK', label: 'Ngân hàng' },
  { value: 'E_WALLET', label: 'Ví điện tử' },
  { value: 'SAVINGS', label: 'Tiết kiệm' },
]

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  CASH: 'Tiền mặt',
  BANK: 'Ngân hàng',
  E_WALLET: 'Ví điện tử',
  SAVINGS: 'Tiết kiệm',
}

const ACCOUNT_TYPE_TILES: readonly {
  value: AccountType
  label: string
  shortLabel: string
  icon: LucideIcon
}[] = [
  { value: 'CASH', label: 'Tiền mặt', shortLabel: 'Tiền mặt', icon: Banknote },
  { value: 'BANK', label: 'Ngân hàng', shortLabel: 'Ngân hàng', icon: CreditCard },
  { value: 'E_WALLET', label: 'Ví điện tử', shortLabel: 'Ví điện tử', icon: Wallet },
  { value: 'SAVINGS', label: 'Tài khoản tiết kiệm', shortLabel: 'Tiết kiệm', icon: PiggyBank },
]

const QUICK_INITIAL_AMOUNTS = [
  { label: '+100k', value: 100_000 },
  { label: '+500k', value: 500_000 },
  { label: '+1tr', value: 1_000_000 },
  { label: '+5tr', value: 5_000_000 },
] as const

function formatGroupedSignedVnd(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const isNegative = trimmed.startsWith('-')
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return isNegative ? '-' : ''
  const normalized = digits.replace(/^0+(?=\d)/, '')
  const grouped = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return isNegative && normalized !== '0' ? `-${grouped}` : grouped
}

function parseVndInput(raw: string, allowEmptyZero: boolean): number | null {
  const trimmed = raw.trim().replace(/\s+/g, '')
  if (!trimmed) return allowEmptyZero ? 0 : null
  if (trimmed === '-') return null
  const isNegative = trimmed.startsWith('-')
  const body = isNegative ? trimmed.slice(1) : trimmed
  const normalized = /^\d{1,3}([.,]\d{3})+$/.test(body) ? body.replace(/[.,]/g, '') : body
  if (!/^\d+$/.test(normalized)) return null
  const value = Number(isNegative ? `-${normalized}` : normalized)
  if (!Number.isSafeInteger(value)) return null
  return Object.is(value, -0) ? 0 : value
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

const DETAIL_CATEGORY_ICON_MAP: Record<CategoryIcon, LucideIcon> = {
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

function resolveDetailCategoryIcon(iconName: string): LucideIcon {
  if (iconName in DETAIL_CATEGORY_ICON_MAP) {
    return DETAIL_CATEGORY_ICON_MAP[iconName as CategoryIcon]
  }
  return Tag
}

function formatShortRelativeDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000)
  if (diffDays === 0) return 'Hôm nay'
  if (diffDays === 1) return 'Hôm qua'
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}`
}

function getCurrentMonthBounds(): { from: string; to: string } {
  const now = new Date()
  const from = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).toISOString()
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString()
  return { from, to }
}

export function AccountDetailPopup({
  open,
  account,
  categories,
  isDefault,
  balanceHidden,
  canToggleDefault,
  busy,
  refreshNonce = 0,
  onClose,
  onSync,
  onReconcile,
  onEdit,
  onToggleDefault,
  onToggleArchive,
  onDelete,
}: {
  open: boolean
  account: Account | null
  categories: readonly Category[]
  isDefault: boolean
  balanceHidden: boolean
  canToggleDefault: boolean
  busy: boolean
  refreshNonce?: number
  onClose: () => void
  onSync: () => Promise<void> | void
  onReconcile: (account: Account) => void
  onEdit: (account: Account) => void
  onToggleDefault: (account: Account) => void
  onToggleArchive: (account: Account) => void
  onDelete: (account: Account) => void
}) {
  const router = useRouter()
  const { colors, themeStyle } = useTheme()
  const { wide } = useWindowLayout()
  const { showToast } = useToast()
  const { height: winHeight } = useWindowDimensions()

  const [monthTransactions, setMonthTransactions] = useState<Transaction[]>([])
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([])
  const [recentHasMore, setRecentHasMore] = useState(false)
  const [txLoading, setTxLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )

  const accountId = account?.id ?? null

  const loadAccountActivity = useCallback(async (targetAccountId: string) => {
    setTxLoading(true)
    try {
      const { from, to } = getCurrentMonthBounds()
      const [monthResult, recentResult] = await Promise.all([
        fetchTransactions({ accountId: targetAccountId, from, to, limit: 100 }),
        fetchTransactions({ accountId: targetAccountId, limit: 20 }),
      ])
      setMonthTransactions(monthResult.transactions)
      setRecentTransactions(recentResult.transactions)
      setRecentHasMore(recentResult.nextCursor !== null)
    } catch {
      setMonthTransactions([])
      setRecentTransactions([])
      setRecentHasMore(false)
    } finally {
      setTxLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open || !accountId) return
    void loadAccountActivity(accountId)
  }, [open, accountId, refreshNonce, loadAccountActivity])

  const monthStats = useMemo(() => {
    if (!accountId) return { inflowVnd: 0, outflowVnd: 0, netVnd: 0, inflowPct: 0, outflowPct: 0 }
    let inflowVnd = 0
    let outflowVnd = 0
    for (const tx of monthTransactions) {
      if (tx.type === 'INCOME') {
        inflowVnd += tx.amountVnd
      } else if (tx.type === 'EXPENSE') {
        outflowVnd += tx.amountVnd
      } else if (tx.type === 'TRANSFER') {
        if (tx.destinationAccountId === accountId) {
          inflowVnd += tx.amountVnd
        } else if (tx.accountId === accountId) {
          outflowVnd += tx.amountVnd
        }
      }
    }
    const netVnd = inflowVnd - outflowVnd
    const total = inflowVnd + outflowVnd
    let inflowPct = 0
    let outflowPct = 0
    if (total > 0) {
      inflowPct = inflowVnd > 0 ? Math.max(6, Math.round((inflowVnd / total) * 100)) : 0
      outflowPct = outflowVnd > 0 ? Math.max(6, 100 - inflowPct) : 0
      if (inflowPct + outflowPct > 100) {
        if (inflowPct >= outflowPct) inflowPct = 100 - outflowPct
        else outflowPct = 100 - inflowPct
      }
    }
    return { inflowVnd, outflowVnd, netVnd, inflowPct, outflowPct }
  }, [accountId, monthTransactions])

  async function handleSyncPress() {
    if (!account || syncing) return
    setSyncing(true)
    try {
      await Promise.all([Promise.resolve(onSync()), loadAccountActivity(account.id)])
      showToast({ tone: 'info', title: `Đã đồng bộ ví ${account.name}` })
    } finally {
      setSyncing(false)
    }
  }

  function handleOpenStats() {
    onClose()
    router.push('/thong-ke')
  }

  function handleOpenAllTransactions() {
    onClose()
    router.push('/giao-dich')
  }

  if (!open || !account) return null

  const isDesktopWeb = Platform.OS === 'web' && wide
  const isNegative = account.currentBalanceVnd < 0
  const statusPillText = `${ACCOUNT_TYPE_LABELS[account.type]} ${account.name} · ${
    account.isArchived ? 'Đã lưu trữ' : 'Đang hoạt động'
  }`
  const visibleRecent = recentTransactions.slice(0, 3)
  const recentCountBadge =
    recentTransactions.length > 0
      ? ` (${recentTransactions.length}${recentHasMore ? '+' : ''})`
      : ''

  const identitySection = (
    <View className="flex-row items-center gap-3.5">
      <View className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-border">
        <BankBrandIcon
          name={account.name}
          reference={account.reference}
          accountType={account.type}
          size={56}
        />
      </View>

      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <View
            className="rounded-full px-2.5 py-0.5"
            style={{
              backgroundColor: account.isArchived ? colors.muted : colors['green-tile'],
            }}
          >
            <Text
              className="text-[11px] font-bold"
              style={{
                color: account.isArchived ? colors['muted-foreground'] : colors['green-ink'],
              }}
              numberOfLines={1}
            >
              {statusPillText}
            </Text>
          </View>
          {isDefault && !account.isArchived ? (
            <View
              className="rounded-full px-2 py-0.5"
              style={{ backgroundColor: colors['green-tile'] }}
            >
              <Text className="text-[11px] font-bold" style={{ color: colors['green-ink'] }}>
                Mặc định
              </Text>
            </View>
          ) : null}
        </View>

        <AppText
          tone={!balanceHidden && isNegative ? 'danger' : 'default'}
          className="text-[26px] font-extrabold tracking-tight tabular-nums"
          numberOfLines={1}
        >
          {balanceHidden ? MASKED_VND : formatVnd(account.currentBalanceVnd)}
        </AppText>

        <View className="flex-row items-center gap-1.5">
          <RefreshCw size={11} color={colors['muted-foreground']} aria-hidden />
          <MutedText className="shrink text-xs tabular-nums" numberOfLines={1}>
            {`Cập nhật: ${formatIsoDateTime(account.updatedAt)}${
              account.reference ? ` · ${account.reference}` : ''
            }`}
          </MutedText>
        </View>
      </View>
    </View>
  )

  const quickActionsSection = account.isArchived ? (
    <View className="flex-row gap-2.5">
      <Pressable
        testID={`btn-archive-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Khôi phục ví"
        disabled={busy}
        onPress={() => onToggleArchive(account)}
        className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-2xl px-4 active:opacity-80"
        style={{ backgroundColor: colors.primary, opacity: busy ? 0.55 : 1 }}
      >
        <ArchiveRestore size={16} color={colors['primary-foreground']} aria-hidden />
        <Text className="text-sm font-bold" style={{ color: colors['primary-foreground'] }}>
          Khôi phục ví
        </Text>
      </Pressable>

      <Pressable
        testID={`btn-delete-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Xóa tài khoản"
        disabled={busy}
        onPress={() => onDelete(account)}
        className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-2xl px-4 active:opacity-75"
        style={{ backgroundColor: colors['rose-tile'], opacity: busy ? 0.55 : 1 }}
      >
        <Trash2 size={16} color={colors['rose-ink']} aria-hidden />
        <Text className="text-sm font-bold" style={{ color: colors['rose-ink'] }}>
          Xóa tài khoản
        </Text>
      </Pressable>
    </View>
  ) : (
    <View className="flex-row gap-2">
      <Pressable
        testID={`btn-reconcile-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Đối chiếu"
        disabled={busy}
        onPress={() => onReconcile(account)}
        className="min-h-[68px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-1.5 py-2.5 hover:bg-muted/50 active:opacity-75"
        style={busy ? { opacity: 0.55 } : undefined}
      >
        <Scale size={18} color={colors.foreground} strokeWidth={1.9} aria-hidden />
        <AppText className="text-xs font-semibold" numberOfLines={1}>
          Đối chiếu
        </AppText>
      </Pressable>

      <Pressable
        testID={`btn-edit-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Sửa"
        disabled={busy}
        onPress={() => onEdit(account)}
        className="min-h-[68px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-1.5 py-2.5 hover:bg-muted/50 active:opacity-75"
        style={busy ? { opacity: 0.55 } : undefined}
      >
        <Pencil size={18} color={colors.foreground} strokeWidth={1.9} aria-hidden />
        <AppText className="text-xs font-semibold" numberOfLines={1}>
          Sửa
        </AppText>
      </Pressable>

      <Pressable
        testID={`btn-sync-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Đồng bộ"
        disabled={busy || syncing}
        onPress={() => void handleSyncPress()}
        className="min-h-[68px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-1.5 py-2.5 hover:bg-muted/50 active:opacity-75"
        style={busy || syncing ? { opacity: 0.55 } : undefined}
      >
        {syncing ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <RefreshCw size={18} color={colors.foreground} strokeWidth={1.9} aria-hidden />
        )}
        <AppText className="text-xs font-semibold" numberOfLines={1}>
          Đồng bộ
        </AppText>
      </Pressable>

      <Pressable
        testID={`btn-stats-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Thống kê"
        disabled={busy}
        onPress={handleOpenStats}
        className="min-h-[68px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card px-1.5 py-2.5 hover:bg-muted/50 active:opacity-75"
        style={busy ? { opacity: 0.55 } : undefined}
      >
        <BarChart3 size={18} color={colors.foreground} strokeWidth={1.9} aria-hidden />
        <AppText className="text-xs font-semibold" numberOfLines={1}>
          Thống kê
        </AppText>
      </Pressable>
    </View>
  )

  const monthSummarySection = (
    <View
      testID="account-detail-month-summary"
      className="gap-3 rounded-2xl border border-border bg-card p-4"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Xem giao dịch tháng này"
        onPress={handleOpenAllTransactions}
        className="flex-row items-center justify-between gap-2 active:opacity-75"
      >
        <AppText className="text-[11px] font-bold tracking-wide text-muted-foreground">
          THÁNG NÀY
        </AppText>
        <ChevronRight size={15} color={colors['muted-foreground']} aria-hidden />
      </Pressable>

      <View className="flex-row items-end justify-between gap-2">
        <View className="min-w-0 flex-1 gap-0.5">
          <MutedText className="text-[11px]">Nhận nạp</MutedText>
          <AppText
            tone="positive"
            className="text-sm font-extrabold tabular-nums"
            numberOfLines={1}
          >
            {balanceHidden ? MASKED_VND : `+${formatVnd(monthStats.inflowVnd)}`}
          </AppText>
        </View>

        <View className="min-w-0 flex-1 gap-0.5">
          <MutedText className="text-[11px]">Chi tiêu</MutedText>
          <AppText
            tone="danger"
            className="text-sm font-extrabold tabular-nums"
            numberOfLines={1}
          >
            {balanceHidden ? MASKED_VND : `-${formatVnd(monthStats.outflowVnd)}`}
          </AppText>
        </View>

        <View className="shrink-0 items-end gap-0.5">
          <MutedText className="text-[11px]">Ròng</MutedText>
          <AppText
            tone={monthStats.netVnd < 0 ? 'danger' : 'default'}
            className="text-sm font-extrabold tabular-nums"
            numberOfLines={1}
          >
            {balanceHidden
              ? MASKED_VND
              : `${monthStats.netVnd > 0 ? '+' : monthStats.netVnd < 0 ? '-' : ''}${formatVnd(
                  Math.abs(monthStats.netVnd),
                )}`}
          </AppText>
        </View>
      </View>

      <View className="h-2 w-full flex-row overflow-hidden rounded-full bg-input">
        {monthStats.inflowPct > 0 ? (
          <View
            style={{
              width: `${monthStats.inflowPct}%`,
              backgroundColor: colors.positive,
            }}
          />
        ) : null}
        {monthStats.inflowPct > 0 && monthStats.outflowPct > 0 ? (
          <View style={{ width: 2, backgroundColor: colors.card }} />
        ) : null}
        {monthStats.outflowPct > 0 ? (
          <View
            style={{
              width: `${monthStats.outflowPct}%`,
              backgroundColor: colors.danger,
            }}
          />
        ) : null}
      </View>
    </View>
  )

  const recentTransactionsSection = (
    <View
      testID="account-detail-recent-tx"
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      <View className="border-b border-divider bg-input/60 px-4 py-2">
        <AppText className="text-[11px] font-bold tracking-wide text-muted-foreground">
          GIAO DỊCH GẦN ĐÂY
        </AppText>
      </View>

      {txLoading ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : visibleRecent.length === 0 ? (
        <View className="items-center justify-center px-4 py-6">
          <MutedText className="text-xs">Chưa có giao dịch nào cho ví này</MutedText>
        </View>
      ) : (
        <View>
          {visibleRecent.map((tx, index) => {
            const category = tx.categoryId ? categoryById.get(tx.categoryId) : undefined
            const isIncoming =
              tx.type === 'INCOME' ||
              (tx.type === 'TRANSFER' && tx.destinationAccountId === account.id)
            const Icon =
              tx.type === 'TRANSFER'
                ? ArrowLeftRight
                : category
                  ? resolveDetailCategoryIcon(category.icon)
                  : Tag
            const tileBg =
              tx.type === 'TRANSFER'
                ? colors['blue-tile']
                : category
                  ? colors[`${category.color}-tile`]
                  : colors.input
            const tileInk =
              tx.type === 'TRANSFER'
                ? colors['blue-ink']
                : category
                  ? colors[`${category.color}-ink`]
                  : colors['muted-foreground']
            const rowTitle =
              tx.title.trim().length > 0
                ? tx.title
                : tx.type === 'TRANSFER'
                  ? 'Chuyển tiền nội bộ'
                  : (category?.name ?? (isIncoming ? 'Thu nhập' : 'Chi tiêu'))
            const datePart = formatShortRelativeDate(tx.occurredAt)
            const metaParts = [
              tx.type === 'TRANSFER'
                ? isIncoming
                  ? 'Nhận chuyển ví'
                  : 'Chuyển đi'
                : category && category.name !== rowTitle
                  ? category.name
                  : null,
              datePart,
            ].filter(Boolean)

            return (
              <View
                key={tx.id}
                className={`flex-row items-center justify-between gap-3 px-4 py-3 ${
                  index > 0 ? 'border-t border-divider' : ''
                }`}
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View
                    className="h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: tileBg }}
                    aria-hidden
                  >
                    <Icon size={16} color={tileInk} strokeWidth={2} />
                  </View>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <AppText className="text-sm font-bold" numberOfLines={1}>
                      {rowTitle}
                    </AppText>
                    <MutedText className="text-xs" numberOfLines={1}>
                      {metaParts.join(' · ')}
                    </MutedText>
                  </View>
                </View>

                <AppText
                  tone={isIncoming ? 'positive' : 'danger'}
                  className="shrink-0 text-sm font-bold tabular-nums"
                >
                  {balanceHidden
                    ? MASKED_VND
                    : `${isIncoming ? '+' : '-'}${formatVnd(tx.amountVnd)}`}
                </AppText>
              </View>
            )
          })}
        </View>
      )}

      <Pressable
        testID="btn-account-view-all-tx"
        accessibilityRole="button"
        accessibilityLabel="Xem tất cả giao dịch"
        onPress={handleOpenAllTransactions}
        className="flex-row items-center justify-center gap-1 border-t border-divider px-4 py-3 hover:bg-muted/40 active:opacity-75"
      >
        <Text className="text-xs font-bold" style={{ color: colors['nav-ink'] }}>
          {`Xem tất cả giao dịch${recentCountBadge}`}
        </Text>
        <ChevronRight size={14} color={colors['nav-ink']} aria-hidden />
      </Pressable>
    </View>
  )

  const managementSection = !account.isArchived ? (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      <View className="border-b border-divider bg-input/60 px-4 py-2">
        <AppText className="text-[11px] font-bold tracking-wide text-muted-foreground">
          THÔNG TIN & QUẢN LÝ
        </AppText>
      </View>

      <Pressable
        testID={`btn-default-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel={isDefault ? 'Bỏ ví mặc định' : 'Đặt làm mặc định'}
        disabled={busy || !canToggleDefault}
        onPress={() => onToggleDefault(account)}
        className="min-h-12 flex-row items-center justify-between gap-2 px-4 hover:bg-muted/40 active:opacity-75"
        style={busy || !canToggleDefault ? { opacity: 0.45 } : undefined}
      >
        <View className="flex-row items-center gap-3">
          {isDefault ? (
            <StarOff size={17} color={colors['muted-foreground']} aria-hidden />
          ) : (
            <Star size={17} color={colors.foreground} aria-hidden />
          )}
          <AppText className="text-sm font-semibold">
            {isDefault ? 'Bỏ mặc định' : 'Đặt làm mặc định'}
          </AppText>
        </View>
        <ChevronRight size={16} color={colors['muted-foreground']} aria-hidden />
      </Pressable>

      <Pressable
        testID={`btn-archive-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Lưu trữ ví"
        disabled={busy}
        onPress={() => onToggleArchive(account)}
        className="min-h-12 flex-row items-center justify-between gap-2 border-t border-divider px-4 hover:bg-muted/40 active:opacity-75"
        style={busy ? { opacity: 0.45 } : undefined}
      >
        <View className="flex-row items-center gap-3">
          <Archive size={17} color={colors.foreground} aria-hidden />
          <AppText className="text-sm font-semibold">Lưu trữ ví</AppText>
        </View>
        <ChevronRight size={16} color={colors['muted-foreground']} aria-hidden />
      </Pressable>

      <Pressable
        testID={`btn-delete-account-${account.id}`}
        accessibilityRole="button"
        accessibilityLabel="Xóa tài khoản"
        disabled={busy}
        onPress={() => onDelete(account)}
        className="min-h-12 flex-row items-center justify-between gap-2 border-t border-divider px-4 hover:bg-rose-tile/40 active:opacity-75"
        style={busy ? { opacity: 0.45 } : undefined}
      >
        <View className="flex-row items-center gap-3">
          <Trash2 size={17} color={colors['rose-ink']} aria-hidden />
          <Text className="text-sm font-semibold" style={{ color: colors['rose-ink'] }}>
            Xóa tài khoản
          </Text>
        </View>
        <ChevronRight size={16} color={colors['rose-ink']} aria-hidden />
      </Pressable>
    </View>
  ) : null

  return (
    <Modal
      transparent
      visible
      aria-label={`Chi tiết tài khoản ${account.name}`}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center px-3.5" style={themeStyle}>
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessible={false}
          focusable={false}
          aria-hidden
        />

        <View
          testID="account-detail-popup"
          className={
            isDesktopWeb
              ? 'w-full max-w-[820px] rounded-[24px] border border-border bg-card'
              : 'w-full max-w-[440px] rounded-[26px] border border-border bg-card'
          }
          style={[
            popupStyles.card,
            {
              backgroundColor: colors.card,
              maxHeight: winHeight * (isDesktopWeb ? 0.88 : 0.88),
            },
          ]}
        >
          <View
            className={`flex-row items-center justify-between border-b border-divider ${
              isDesktopWeb ? 'px-6 py-4' : 'px-5 py-3.5'
            }`}
          >
            <AppText
              accessibilityRole="header"
              aria-level={2}
              className="text-lg font-extrabold"
            >
              Chi tiết tài khoản
            </AppText>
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
            {isDesktopWeb ? (
              <View className="flex-row items-start gap-5 p-6">
                <View className="min-w-0 flex-1 gap-4">
                  {identitySection}
                  {quickActionsSection}
                  {managementSection}
                </View>

                <View className="min-w-0 flex-[1.08] gap-4">
                  {monthSummarySection}
                  {recentTransactionsSection}
                </View>
              </View>
            ) : (
              <View className="gap-3.5 p-4">
                {identitySection}
                {quickActionsSection}
                {monthSummarySection}
                {recentTransactionsSection}
                {managementSection}
              </View>
            )}
          </AppScrollView>
        </View>
      </View>
    </Modal>
  )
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
  const { colors, themeStyle } = useTheme()
  const { height: winHeight } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { keyboardHeight } = useKeyboardHeight()
  const { showToast } = useToast()
  const isEdit = account !== null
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
  const [name, setName] = useState('')
  const [type, setType] = useState<AccountType>('BANK')
  const [reference, setReference] = useState('')
  const [initialBalanceText, setInitialBalanceText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(account?.name ?? '')
    setType(account?.type ?? 'BANK')
    setReference(account?.reference ?? '')
    setInitialBalanceText('')
    setError(null)
    setSubmitting(false)
    lowerFieldFocusedRef.current = false
  }, [open, account])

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
    if (!open || !modalLayout.isKeyboardVisible || !lowerFieldFocusedRef.current) return
    scheduleScrollToBottom()
  }, [open, modalLayout.isKeyboardVisible])

  function handleBalanceChange(raw: string) {
    setInitialBalanceText(formatGroupedSignedVnd(raw))
    if (error) setError(null)
  }

  function handleQuickAddBalance(delta: number) {
    const current = parseVndInput(initialBalanceText, true) ?? 0
    const next = current + delta
    if (Number.isSafeInteger(next)) {
      setInitialBalanceText(formatGroupedSignedVnd(String(next)))
      if (error) setError(null)
    }
  }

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

  if (!open) return null

  const title = isEdit ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản'
  const submitLabel = submitting
    ? 'Đang lưu...'
    : isEdit
      ? 'Lưu thay đổi'
      : 'Tạo tài khoản'

  return (
    <Modal
      transparent
      visible
      aria-label={title}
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
          testID="account-form-popup"
          className="w-full max-w-[440px] rounded-[24px] border border-border bg-card"
          style={[popupStyles.card, { backgroundColor: colors.card, maxHeight: modalLayout.cardMaxHeight }]}
        >
          <View className="flex-row items-center justify-between border-b border-divider px-5 py-3.5">
            <AppText accessibilityRole="header" aria-level={2} className="text-base font-extrabold">
              {title}
            </AppText>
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
            <View className="gap-4 p-5">
              {isEdit && account ? (
                <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-input/60 px-4 py-3.5">
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-border">
                      <BankBrandIcon
                        name={name || account.name}
                        reference={reference}
                        accountType={type}
                        size={44}
                      />
                    </View>
                    <View className="min-w-0 flex-1 gap-0.5">
                      <AppText className="text-[15px] font-bold" numberOfLines={1}>
                        {name.trim() || account.name}
                      </AppText>
                      <MutedText className="text-xs" numberOfLines={1}>
                        {reference.trim()
                          ? `${ACCOUNT_TYPE_LABELS[type]} · ${reference.trim()}`
                          : ACCOUNT_TYPE_LABELS[type]}
                      </MutedText>
                    </View>
                  </View>
                  <AppText className="shrink-0 text-sm font-extrabold tabular-nums">
                    {formatVnd(account.currentBalanceVnd)}
                  </AppText>
                </View>
              ) : (
                <View className="items-center gap-2.5 pb-1">
                  <MutedText className="text-xs font-medium">Số dư ban đầu</MutedText>
                  <View className="flex-row items-baseline justify-center gap-1.5">
                    <TextInput
                      testID="input-account-initial-balance"
                      accessibilityLabel="Số dư ban đầu (VND)"
                      value={initialBalanceText}
                      onChangeText={handleBalanceChange}
                      placeholder="0"
                      placeholderTextColor={colors['muted-foreground']}
                      keyboardType="numbers-and-punctuation"
                      editable={!submitting}
                      textAlign="center"
                      selectionColor={colors.ring}
                      className="min-w-[44px] py-0 text-center text-[36px] font-extrabold tracking-tight tabular-nums web:outline-none"
                      style={[
                        { color: colors.foreground },
                        Platform.OS === 'web'
                          ? { width: Math.min(280, Math.max(44, (initialBalanceText.length || 1) * 23)) }
                          : undefined,
                      ]}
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
                    {QUICK_INITIAL_AMOUNTS.map((item) => (
                      <Pressable
                        key={item.value}
                        accessibilityRole="button"
                        accessibilityLabel={`Cộng thêm ${formatVnd(item.value)}`}
                        disabled={submitting}
                        onPress={() => handleQuickAddBalance(item.value)}
                        className="min-h-8 items-center justify-center rounded-full border border-border bg-input/70 px-3 py-1 hover:bg-muted active:opacity-75"
                      >
                        <AppText className="text-xs font-semibold tabular-nums">
                          {item.label}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <View className="gap-2">
                <MutedText className="text-[11px] font-bold tracking-wide">LOẠI TÀI KHOẢN</MutedText>
                <View
                  testID="select-account-type"
                  className="flex-row items-center rounded-2xl bg-input p-1"
                >
                  {ACCOUNT_TYPE_TILES.map((item) => {
                    const Icon = item.icon
                    const selected = type === item.value
                    return (
                      <Pressable
                        key={item.value}
                        accessibilityRole="radio"
                        accessibilityLabel={item.label}
                        aria-checked={selected}
                        accessibilityState={{ selected, disabled: submitting }}
                        disabled={submitting}
                        onPress={() => setType(item.value)}
                        className={`min-h-[54px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 active:opacity-80 ${
                          selected ? 'bg-card' : ''
                        }`}
                        style={
                          selected
                            ? {
                                elevation: 1,
                                shadowColor: '#000000',
                                shadowOpacity: 0.06,
                                shadowRadius: 4,
                                shadowOffset: { width: 0, height: 1 },
                              }
                            : undefined
                        }
                      >
                        <Icon
                          size={16}
                          color={selected ? colors.primary : colors['muted-foreground']}
                          strokeWidth={selected ? 2.2 : 1.8}
                          aria-hidden
                        />
                        <Text
                          className={`text-[11px] ${selected ? 'font-bold' : 'font-medium'}`}
                          style={{
                            color: selected ? colors.foreground : colors['muted-foreground'],
                          }}
                          numberOfLines={1}
                        >
                          {item.shortLabel}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>

              <View className="overflow-hidden rounded-2xl border border-border bg-card">
                <View className="flex-row items-center gap-3 px-4 py-3">
                  {!isEdit ? (
                    <View className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border">
                      <BankBrandIcon
                        name={name}
                        reference={reference}
                        accountType={type}
                        size={36}
                      />
                    </View>
                  ) : null}
                  <View className="min-w-0 flex-1 gap-0.5">
                    <MutedText className="text-[11px] font-semibold">Tên tài khoản</MutedText>
                    <TextInput
                      testID="input-account-name"
                      accessibilityLabel="Tên tài khoản"
                      value={name}
                      onChangeText={(next) => {
                        setName(next)
                        if (error) setError(null)
                      }}
                      placeholder="VD: BIDV, Vietcombank, MoMo, Tiền mặt"
                      placeholderTextColor={colors['muted-foreground']}
                      selectionColor={colors.ring}
                      maxLength={80}
                      editable={!submitting}
                      autoFocus={!isEdit}
                      className="py-0.5 text-[15px] font-semibold text-foreground web:outline-none"
                      style={{ color: colors.foreground }}
                    />
                  </View>
                </View>

                <View className="border-t border-divider px-4 py-3">
                  <View className="gap-0.5">
                    <MutedText className="text-[11px] font-semibold">
                      Tham chiếu / Số tài khoản
                    </MutedText>
                    <View className="flex-row items-center gap-1.5">
                      <Hash size={13} color={colors['muted-foreground']} aria-hidden />
                      <TextInput
                        testID="input-account-reference"
                        accessibilityLabel="Tham chiếu / Số tài khoản"
                        value={reference}
                        onChangeText={setReference}
                        placeholder="VD: VCB •••• 1234 (không bắt buộc)"
                        placeholderTextColor={colors['muted-foreground']}
                        selectionColor={colors.ring}
                        maxLength={64}
                        editable={!submitting}
                        onFocus={() => {
                          lowerFieldFocusedRef.current = true
                          scheduleScrollToBottom()
                        }}
                        onBlur={() => {
                          lowerFieldFocusedRef.current = false
                        }}
                        className="min-w-0 flex-1 py-0.5 text-sm text-foreground web:outline-none"
                        style={{ color: colors.foreground }}
                      />
                    </View>
                  </View>
                </View>
              </View>

              {error ? (
                <AppText tone="danger" className="text-xs font-medium">
                  {error}
                </AppText>
              ) : null}

              <Pressable
                testID="btn-submit-account"
                accessibilityRole="button"
                accessibilityLabel={submitLabel}
                disabled={submitting}
                onPress={() => void handleSubmit()}
                className="min-h-[50px] w-full flex-row items-center justify-center rounded-2xl px-5 active:opacity-80"
                style={{
                  backgroundColor: colors.primary,
                  opacity: submitting ? 0.55 : 1,
                }}
              >
                <Text
                  className="text-[15px] font-bold"
                  style={{ color: colors['primary-foreground'] }}
                >
                  {submitLabel}
                </Text>
              </Pressable>
            </View>
          </AppScrollView>
        </View>
      </View>
    </Modal>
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
  const { colors, themeStyle } = useTheme()
  const { height: winHeight } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { keyboardHeight } = useKeyboardHeight()
  const { showToast } = useToast()
  const modalLayout = computeModalKeyboardLayout({
    windowHeight: winHeight,
    keyboardHeight,
    topInset: insets.top,
    bottomInset: insets.bottom,
    maxHeightRatio: 0.88,
    platform: Platform.OS,
  })
  const [balanceText, setBalanceText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !account) return
    setBalanceText(formatGroupedSignedVnd(String(account.currentBalanceVnd)))
    setError(null)
    setSubmitting(false)
  }, [open, account])

  if (!open || !account) return null

  const parsedPreview = parseVndInput(balanceText, false)
  const deltaVnd = parsedPreview !== null ? parsedPreview - account.currentBalanceVnd : null
  const deltaLabel =
    deltaVnd === null
      ? '—'
      : deltaVnd === 0
        ? formatVnd(0)
        : `${deltaVnd > 0 ? '+' : '−'}${formatVnd(Math.abs(deltaVnd))}`
  const deltaBg =
    deltaVnd === null || deltaVnd === 0
      ? colors.input
      : deltaVnd > 0
        ? colors['green-tile']
        : colors['rose-tile']
  const deltaInk =
    deltaVnd === null || deltaVnd === 0
      ? colors['muted-foreground']
      : deltaVnd > 0
        ? colors['green-ink']
        : colors['rose-ink']

  function handleBalanceChange(raw: string) {
    setBalanceText(formatGroupedSignedVnd(raw))
    if (error) setError(null)
  }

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

  const submitLabel = submitting ? 'Đang cập nhật...' : 'Cập nhật số dư'

  return (
    <Modal
      transparent
      visible
      aria-label="Đối chiếu số dư"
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
          testID="reconcile-account-popup"
          className="w-full max-w-[420px] rounded-[24px] border border-border bg-card"
          style={[popupStyles.card, { backgroundColor: colors.card, maxHeight: modalLayout.cardMaxHeight }]}
        >
          <View className="flex-row items-center justify-between border-b border-divider px-5 py-3.5">
            <View className="flex-row items-center gap-2">
              <Scale size={16} color={colors.warning} aria-hidden />
              <AppText accessibilityRole="header" aria-level={2} className="text-base font-extrabold">
                Đối chiếu số dư
              </AppText>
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

          <AppScrollView keyboardShouldPersistTaps="handled">
            <View className="gap-4 px-5 pb-5 pt-2">
              <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-input/60 px-3.5 py-3">
                <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                  <BankBrandIcon
                    name={account.name}
                    reference={account.reference}
                    accountType={account.type}
                    size={28}
                  />
                  <View className="min-w-0 flex-1">
                    <AppText className="text-sm font-bold" numberOfLines={1}>
                      {account.name}
                    </AppText>
                    <MutedText className="text-xs">Số dư trên sổ</MutedText>
                  </View>
                </View>
                <AppText className="shrink-0 text-sm font-extrabold tabular-nums">
                  {formatVnd(account.currentBalanceVnd)}
                </AppText>
              </View>

              <View className="items-center gap-2 py-2">
                <MutedText className="text-xs font-medium">Số dư thực tế mới</MutedText>
                <View className="flex-row items-baseline justify-center gap-1.5">
                  <TextInput
                    testID="input-reconcile-balance"
                    accessibilityLabel="Số dư thực tế mới (VND)"
                    value={balanceText}
                    onChangeText={handleBalanceChange}
                    placeholder="0"
                    placeholderTextColor={colors['muted-foreground']}
                    keyboardType="numbers-and-punctuation"
                    editable={!submitting}
                    autoFocus
                    textAlign="center"
                    selectionColor={colors.ring}
                    className="min-w-[44px] py-0 text-center text-[36px] font-extrabold tracking-tight tabular-nums web:outline-none"
                    style={[
                      { color: colors.foreground },
                      Platform.OS === 'web'
                        ? { width: Math.min(280, Math.max(44, (balanceText.length || 1) * 23)) }
                        : undefined,
                    ]}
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
              </View>

              <View
                testID="reconcile-delta-box"
                className="flex-row items-center justify-between gap-2 rounded-2xl px-4 py-3"
                style={{ backgroundColor: deltaBg }}
              >
                <Text className="text-xs font-bold" style={{ color: deltaInk }}>
                  Chênh lệch điều chỉnh
                </Text>
                <Text className="text-sm font-extrabold tabular-nums" style={{ color: deltaInk }}>
                  {deltaLabel}
                </Text>
              </View>

              {error ? (
                <AppText tone="danger" className="text-xs font-medium">
                  {error}
                </AppText>
              ) : null}

              <Pressable
                testID="btn-submit-reconcile"
                accessibilityRole="button"
                accessibilityLabel={submitLabel}
                disabled={submitting}
                onPress={() => void handleSubmit()}
                className="min-h-[52px] w-full flex-row items-center justify-center gap-1.5 rounded-2xl px-5 active:opacity-80"
                style={{
                  backgroundColor: colors.warning,
                  opacity: submitting ? 0.55 : 1,
                }}
              >
                <Text
                  className="text-base font-bold"
                  style={{ color: colors['warning-foreground'] }}
                >
                  {submitLabel}
                </Text>
                {!submitting ? (
                  <ChevronRight
                    size={18}
                    color={colors['warning-foreground']}
                    strokeWidth={2.4}
                    aria-hidden
                  />
                ) : null}
              </Pressable>
            </View>
          </AppScrollView>
        </View>
      </View>
    </Modal>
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

const popupStyles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    elevation: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
})
