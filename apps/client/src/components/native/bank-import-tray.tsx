import type { Account } from '@so-tien/shared/accounts'
import type { Category } from '@so-tien/shared/categories'
import type {
  ConfirmNotificationImportResponse,
  NotificationImport,
  SupportedBankPackage,
} from '@so-tien/shared/notification-imports'
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldCheck,
  Tag,
  Wallet,
  X,
} from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Platform, Pressable, View } from 'react-native'
import { BankBrandIcon } from '@/components/native/bank-brand-icon'
import { DropdownSelect } from '@/components/native/transaction-form-dialog'
import { useTheme } from '@/hooks/use-appearance'
import { resolveNotificationAccountId } from '@/lib/bank-wallet-match'
import { formatIsoDateTime, formatVnd } from '@/lib/format'
import {
  checkNotificationAccessPermission,
  isBankNotificationListenerSupported,
  openNotificationAccessSettings,
  subscribeBankNotificationSynced,
  syncPendingBankNotifications,
} from '@/services/bank-notification-listener'
import { BANK_LABELS } from '@/services/bank-notification-parser'
import {
  NotificationImportsApiError,
  confirmNotificationImport,
  fetchNotificationImports,
  ignoreNotificationImport,
} from '@/services/notification-imports-api'
import { AppText, Button, Card, MutedText } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

export interface BankImportTrayProps {
  accounts: readonly Account[]
  categories: readonly Category[]
  defaultAccountId?: string | null
  onConfirmed?: (result: ConfirmNotificationImportResponse) => void | Promise<void>
}

interface ItemSelection {
  accountId: string
  categoryId: string
}

const NO_CATEGORY_VALUE = '__none__'

function getBankLabel(packageName: string): string {
  return (BANK_LABELS as Record<string, string>)[packageName as SupportedBankPackage] ?? packageName
}

function getImportErrorMessage(error: unknown): string {
  if (error instanceof NotificationImportsApiError) {
    switch (error.code) {
      case 'CONFLICT':
        return 'Thông báo đã được xử lý trước đó.'
      case 'NOT_FOUND':
        return 'Không tìm thấy thông báo hoặc ví đã chọn.'
      case 'INVALID_REQUEST':
        return 'Thông tin xác nhận chưa hợp lệ.'
      case 'UNAUTHENTICATED':
        return 'Phiên đăng nhập đã hết hạn.'
      case 'API_NOT_CONFIGURED':
        return 'Chưa cấu hình máy chủ API.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối máy chủ.'
      default:
        return 'Không thể xử lý thông báo ngân hàng.'
    }
  }
  return 'Không thể xử lý thông báo ngân hàng.'
}

export function BankImportTray({
  accounts,
  categories,
  defaultAccountId,
  onConfirmed,
}: BankImportTrayProps) {
  const { colors } = useTheme()
  const { showToast } = useToast()

  const androidListenerSupported = isBankNotificationListenerSupported()
  const activeAccounts = useMemo(
    () => accounts.filter((account) => !account.isArchived && account.deletedAt === null),
    [accounts],
  )

  const [items, setItems] = useState<NotificationImport[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(true)
  const [permissionGranted, setPermissionGranted] = useState<boolean>(!androidListenerSupported)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [selections, setSelections] = useState<Record<string, ItemSelection>>({})

  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadPending = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) {
      setLoading(true)
    } else {
      setRefreshing(true)
    }
    setErrorMessage(null)
    try {
      const response = await fetchNotificationImports('PENDING')
      if (!mountedRef.current) return
      setItems(response.notificationImports)
    } catch (error) {
      if (!mountedRef.current) return
      setErrorMessage(getImportErrorMessage(error))
    } finally {
      if (mountedRef.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  const refreshPermissionAndSync = useCallback(async () => {
    if (!androidListenerSupported) return
    const granted = await checkNotificationAccessPermission()
    if (!mountedRef.current) return
    setPermissionGranted(granted)
    if (granted) {
      const synced = await syncPendingBankNotifications()
      if (synced > 0 && mountedRef.current) {
        await loadPending(false)
      }
    }
  }, [androidListenerSupported, loadPending])

  useEffect(() => {
    void loadPending(true)
    void refreshPermissionAndSync()
  }, [loadPending, refreshPermissionAndSync])

  useEffect(() => {
    const unsubscribeSync = subscribeBankNotificationSynced(() => {
      void loadPending(false)
    })
    if (!androidListenerSupported) return unsubscribeSync

    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshPermissionAndSync()
      }
    })
    return () => {
      unsubscribeSync()
      appStateSub.remove()
    }
  }, [androidListenerSupported, loadPending, refreshPermissionAndSync])

  const getItemSelection = useCallback(
    (item: NotificationImport): ItemSelection => {
      const current = selections[item.id]
      const validAccountId = resolveNotificationAccountId({
        packageName: item.packageName,
        manualAccountId: current?.accountId ?? null,
        accounts,
        defaultAccountId,
      })
      const matchingCategories = categories.filter((category) => category.type === item.parsedType)
      const validCategoryId =
        current?.categoryId &&
        (current.categoryId === NO_CATEGORY_VALUE ||
          matchingCategories.some((category) => category.id === current.categoryId))
          ? current.categoryId
          : NO_CATEGORY_VALUE
      return { accountId: validAccountId, categoryId: validCategoryId }
    },
    [accounts, categories, defaultAccountId, selections],
  )

  const updateSelection = useCallback(
    (id: string, patch: Partial<ItemSelection>, fallback: ItemSelection) => {
      setSelections((prev) => ({
        ...prev,
        [id]: { ...(prev[id] ?? fallback), ...patch },
      }))
    },
    [],
  )

  const handleOpenPermissionSettings = useCallback(async () => {
    const opened = await openNotificationAccessSettings()
    if (!opened) {
      showToast({
        tone: 'warning',
        title: 'Chưa thể mở cài đặt quyền thông báo',
        message: 'Khả dụng trên bản build Android.',
      })
    }
  }, [showToast])

  const handleManualRefresh = useCallback(async () => {
    if (androidListenerSupported) {
      await refreshPermissionAndSync()
    }
    await loadPending(false)
  }, [androidListenerSupported, loadPending, refreshPermissionAndSync])

  const handleConfirm = useCallback(
    async (item: NotificationImport) => {
      const selection = getItemSelection(item)
      if (!selection.accountId) {
        showToast({
          tone: 'warning',
          title: activeAccounts.length === 0 ? 'Chưa có ví hoạt động' : 'Chưa chọn ví',
          message:
            activeAccounts.length === 0
              ? 'Tạo ít nhất một ví trước khi ghi sổ.'
              : 'Chọn ví trước khi ghi sổ giao dịch này.',
        })
        return
      }
      setBusyId(item.id)
      try {
        const result = await confirmNotificationImport(item.id, {
          accountId: selection.accountId,
          categoryId: selection.categoryId === NO_CATEGORY_VALUE ? null : selection.categoryId,
          title: item.parsedMerchant ?? `Giao dịch ${getBankLabel(item.packageName)}`,
          occurredAt: item.occurredAt,
        })
        if (!mountedRef.current) return
        setItems((prev) => prev.filter((entry) => entry.id !== item.id))
        showToast({
          tone: 'success',
          title: 'Đã ghi sổ',
          message: `${getBankLabel(item.packageName)} · ${formatVnd(item.parsedAmountVnd)}`,
        })
        await onConfirmed?.(result)
      } catch (error) {
        if (!mountedRef.current) return
        if (error instanceof NotificationImportsApiError && error.code === 'CONFLICT') {
          setItems((prev) => prev.filter((entry) => entry.id !== item.id))
          showToast({ tone: 'info', title: 'Thông báo đã được xử lý trước đó' })
          return
        }
        showToast({
          tone: 'danger',
          title: 'Không thể ghi sổ',
          message: getImportErrorMessage(error),
        })
      } finally {
        if (mountedRef.current) setBusyId(null)
      }
    },
    [activeAccounts.length, getItemSelection, onConfirmed, showToast],
  )

  const handleIgnore = useCallback(
    async (item: NotificationImport) => {
      setBusyId(item.id)
      try {
        await ignoreNotificationImport(item.id)
        if (!mountedRef.current) return
        setItems((prev) => prev.filter((entry) => entry.id !== item.id))
        showToast({
          tone: 'info',
          title: 'Đã bỏ qua',
          message: `${getBankLabel(item.packageName)} · ${formatVnd(item.parsedAmountVnd)}`,
        })
      } catch (error) {
        if (!mountedRef.current) return
        if (error instanceof NotificationImportsApiError && error.code === 'CONFLICT') {
          setItems((prev) => prev.filter((entry) => entry.id !== item.id))
          showToast({ tone: 'info', title: 'Thông báo đã được xử lý trước đó' })
          return
        }
        showToast({
          tone: 'danger',
          title: 'Không thể bỏ qua',
          message: getImportErrorMessage(error),
        })
      } finally {
        if (mountedRef.current) setBusyId(null)
      }
    },
    [showToast],
  )

  const accountOptions = useMemo(
    () =>
      activeAccounts.map((account) => ({
        value: account.id,
        label: account.name,
        renderIcon: () => (
          <BankBrandIcon
            name={account.name}
            reference={account.reference}
            accountType={account.type}
            size={18}
          />
        ),
      })),
    [activeAccounts],
  )

  const needsAndroidPermission = androidListenerSupported && !permissionGranted
  const buttonHeightClass = Platform.OS === 'android' ? 'min-h-11 flex-1' : 'min-h-10'

  if (loading && items.length === 0 && !needsAndroidPermission) {
    return null
  }

  if (!errorMessage && items.length === 0) {
    if (!needsAndroidPermission) {
      return null
    }
    return (
      <View
        testID="bank-import-tray"
        className="flex-row items-center justify-between gap-3 rounded-2xl border border-border bg-card px-3.5 py-2.5"
      >
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          <ShieldCheck size={17} color={colors.warning} aria-hidden />
          <AppText className="min-w-0 flex-1 text-xs font-medium" numberOfLines={2}>
            Bật quyền đọc thông báo để tự đồng bộ BIDV, VietinBank, Techcombank, MoMo
          </AppText>
        </View>
        <Button
          testID="bank-import-permission-btn"
          label="Cấp quyền"
          variant="outline"
          size="sm"
          onPress={() => void handleOpenPermissionSettings()}
        />
      </View>
    )
  }

  return (
    <Card className="overflow-hidden" testID="bank-import-tray">
      <View className="flex-row items-center justify-between gap-2 px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thu gọn hoặc mở khay duyệt ngân hàng"
          aria-expanded={expanded}
          onPress={() => setExpanded((prev) => !prev)}
          className="min-h-9 min-w-0 flex-1 flex-row items-center gap-2 active:opacity-75"
        >
          <BellRing size={16} color={colors.primary} aria-hidden />
          <AppText className="text-sm font-bold" numberOfLines={1}>
            Thông báo ngân hàng
          </AppText>
          <MutedText className="text-xs font-semibold tabular-nums">
            {`· ${items.length} chờ duyệt`}
          </MutedText>
        </Pressable>

        <View className="flex-row items-center gap-1">
          {needsAndroidPermission ? (
            <Button
              testID="bank-import-permission-btn"
              label="Cấp quyền"
              variant="outline"
              size="sm"
              onPress={() => void handleOpenPermissionSettings()}
            />
          ) : null}
          <Button
            label="Làm mới"
            icon={RefreshCw}
            iconOnly
            variant="ghost"
            size="sm"
            disabled={refreshing || loading}
            onPress={() => void handleManualRefresh()}
          />
          <Button
            label={expanded ? 'Thu gọn' : 'Mở rộng'}
            icon={expanded ? ChevronUp : ChevronDown}
            iconOnly
            variant="ghost"
            size="sm"
            onPress={() => setExpanded((prev) => !prev)}
          />
        </View>
      </View>

      {expanded ? (
        <View className="border-t border-divider">
          {loading ? (
            <View className="flex-row items-center justify-center gap-2 py-4">
              <ActivityIndicator size="small" color={colors.primary} />
              <MutedText className="text-xs">Đang tải thông báo...</MutedText>
            </View>
          ) : errorMessage ? (
            <View className="flex-row items-center justify-between gap-3 px-4 py-3">
              <AppText tone="danger" className="min-w-0 flex-1 text-xs font-medium">
                {errorMessage}
              </AppText>
              <Button
                label="Thử lại"
                variant="outline"
                size="sm"
                onPress={() => void handleManualRefresh()}
              />
            </View>
          ) : (
            items.map((item, index) => {
              const selection = getItemSelection(item)
              const isBusy = busyId === item.id
              const isIncome = item.parsedType === 'INCOME'
              const signedAmount = `${isIncome ? '+' : '-'}${formatVnd(item.parsedAmountVnd)}`
              const bankLabel = getBankLabel(item.packageName)
              const categoryOptions = [
                { value: NO_CATEGORY_VALUE, label: 'Chưa phân loại' },
                ...categories
                  .filter((category) => category.type === item.parsedType)
                  .map((category) => ({ value: category.id, label: category.name })),
              ]

              return (
                <View
                  key={item.id}
                  testID={`bank-import-item-${item.id}`}
                  className={`gap-2.5 px-4 py-3.5 ${index > 0 ? 'border-t border-divider' : ''}`}
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="min-w-0 flex-1 flex-row items-start gap-2.5">
                      <BankBrandIcon packageName={item.packageName} size={28} />
                      <View className="min-w-0 flex-1 gap-0.5">
                        <AppText className="text-sm font-semibold" numberOfLines={2}>
                          {item.parsedMerchant ?? `Giao dịch ${bankLabel}`}
                        </AppText>
                        <MutedText className="text-xs tabular-nums">
                          {`${bankLabel} · ${formatIsoDateTime(item.occurredAt)}`}
                        </MutedText>
                      </View>
                    </View>
                    <AppText
                      tone={isIncome ? 'positive' : 'danger'}
                      className="shrink-0 text-sm font-bold tabular-nums"
                    >
                      {signedAmount}
                    </AppText>
                  </View>

                  <View className="flex-row gap-2">
                    <View className="min-w-0 flex-1">
                      {accountOptions.length > 0 ? (
                        <DropdownSelect
                          label="Ví ghi sổ"
                          value={selection.accountId}
                          options={accountOptions}
                          icon={Wallet}
                          placeholder="Chọn ví"
                          disabled={isBusy}
                          compact
                          onChange={(accountId) =>
                            updateSelection(item.id, { accountId }, selection)
                          }
                        />
                      ) : (
                        <AppText tone="warning" className="py-2 text-xs font-medium">
                          Chưa có ví hoạt động
                        </AppText>
                      )}
                    </View>
                    <View className="min-w-0 flex-1">
                      <DropdownSelect
                        label="Danh mục"
                        value={selection.categoryId}
                        options={categoryOptions}
                        icon={Tag}
                        disabled={isBusy}
                        compact
                        onChange={(categoryId) =>
                          updateSelection(item.id, { categoryId }, selection)
                        }
                      />
                    </View>
                  </View>

                  <View className="flex-row items-center justify-end gap-2">
                    <Button
                      label="Bỏ qua"
                      icon={X}
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      className={buttonHeightClass}
                      onPress={() => void handleIgnore(item)}
                      testID={`bank-import-ignore-${item.id}`}
                    />
                    <Button
                      label={isBusy ? 'Đang lưu...' : 'Ghi sổ'}
                      icon={Check}
                      variant="primary"
                      size="sm"
                      disabled={isBusy || !selection.accountId}
                      className={buttonHeightClass}
                      onPress={() => void handleConfirm(item)}
                      testID={`bank-import-confirm-${item.id}`}
                    />
                  </View>
                </View>
              )
            })
          )}
        </View>
      ) : null}
    </Card>
  )
}
