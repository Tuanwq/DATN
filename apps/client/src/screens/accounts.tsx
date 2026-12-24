import type { Account, AccountType } from '@so-tien/shared/accounts'
import type { Category } from '@so-tien/shared/categories'
import {
  Archive,
  ArchiveRestore,
  Banknote,
  CreditCard,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Scale,
  Star,
  StarOff,
  Trash2,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, View } from 'react-native'
import {
  AccountFormDialog,
  DeleteAccountDialog,
  ReconcileAccountDialog,
} from '@/components/native/account-dialogs'
import { AccountsHeroCard } from '@/components/native/accounts-hero-card'
import { CategoriesPanel } from '@/components/native/categories-panel'
import { useTheme } from '@/hooks/use-appearance'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { useWindowLayout } from '@/hooks/use-window-layout'
import {
  MASKED_VND,
  computeHeroSummary,
  formatAccountSubtitle,
  formatHeroUpdatedMeta,
} from '@/lib/accounts-view'
import { formatVnd } from '@/lib/format'
import { AccountsApiError, fetchAccounts, updateAccount } from '@/services/accounts-api'
import { CategoriesApiError, fetchCategories } from '@/services/categories-api'
import { Popover, type PopoverItem } from '@/ui/popover'
import {
  AppText,
  Button,
  Card,
  GridCell,
  IconTile,
  MutedText,
  PageHeading,
  PanelHeading,
  ResponsiveGrid,
  StatusBadge,
  type Tone,
} from '@/ui/primitives'
import { useToast } from '@/ui/toast'

const accountTypeMeta: Record<AccountType, { icon: LucideIcon; label: string; tone: Tone }> = {
  CASH: { icon: Banknote, label: 'Tiền mặt', tone: 'amber' },
  BANK: { icon: CreditCard, label: 'Ngân hàng', tone: 'green' },
  E_WALLET: { icon: Wallet, label: 'Ví điện tử', tone: 'blue' },
  SAVINGS: { icon: PiggyBank, label: 'Tiết kiệm', tone: 'rose' },
}

function getLoadErrorMessage(error: unknown): string {
  if (error instanceof AccountsApiError || error instanceof CategoriesApiError) {
    if (error.code === 'UNAUTHENTICATED') {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    }
    if (error.code === 'NETWORK_ERROR') {
      return 'Không thể kết nối tới máy chủ. Vui lòng thử lại.'
    }
  }
  return 'Không thể tải dữ liệu tài khoản và danh mục.'
}

export default function AccountsPage() {
  const { columns, wide } = useWindowLayout()
  const { colors } = useTheme()
  const { showToast } = useToast()
  const { profile, save: saveProfile, retry: retryProfile } = usePersonalProfile()
  const mountedRef = useRef(true)

  const [accounts, setAccounts] = useState<Account[]>([])
  const [totalBalanceVnd, setTotalBalanceVnd] = useState(0)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [archivingId, setArchivingId] = useState<string | null>(null)
  const [balanceHidden, setBalanceHidden] = useState(false)
  const [updatingDefaultId, setUpdatingDefaultId] = useState<string | null>(null)

  const [accountDialogOpen, setAccountDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null)
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null)

  const defaultAccountId = profile?.defaultAccountId ?? null
  const activeAccounts = accounts.filter((account) => !account.isArchived)
  const archivedAccounts = accounts.filter((account) => account.isArchived)
  const heroSummary = computeHeroSummary(accounts, totalBalanceVnd)
  const updatedMeta = formatHeroUpdatedMeta(accounts)
  const archivedCardRadius = Platform.OS === 'android' ? 'rounded-[20px]' : 'rounded-[18px]'

  const loadData = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setLoading(true)
    setLoadError(null)
    try {
      const [accountsResult, categoriesResult] = await Promise.all([
        fetchAccounts(),
        fetchCategories(),
      ])
      if (!mountedRef.current) return
      setAccounts(accountsResult.accounts)
      setTotalBalanceVnd(accountsResult.totalBalanceVnd)
      setCategories(categoriesResult.categories)
    } catch (error) {
      if (!mountedRef.current) return
      setLoadError(getLoadErrorMessage(error))
    } finally {
      if (mountedRef.current && showSpinner) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void loadData(true)
    return () => {
      mountedRef.current = false
    }
  }, [loadData])

  const refreshData = useCallback(async () => {
    await loadData(false)
  }, [loadData])

  function handleOpenCreateAccount() {
    setEditingAccount(null)
    setAccountDialogOpen(true)
  }

  function handleOpenEditAccount(account: Account) {
    setEditingAccount(account)
    setAccountDialogOpen(true)
  }

  async function handleUndoArchive(account: Account) {
    setActionError(null)
    setArchivingId(account.id)
    try {
      await updateAccount(account.id, { isArchived: false })
      await refreshData()
      showToast({ tone: 'success', title: `Đã khôi phục ${account.name}` })
    } catch (error) {
      const message = getLoadErrorMessage(error)
      setActionError(message)
      showToast({ tone: 'danger', title: 'Không thể cập nhật ví', message })
    } finally {
      if (mountedRef.current) setArchivingId(null)
    }
  }

  async function handleToggleArchive(account: Account) {
    setActionError(null)
    setArchivingId(account.id)
    const nextArchived = !account.isArchived
    try {
      await updateAccount(account.id, { isArchived: nextArchived })
      await refreshData()
      if (nextArchived) {
        showToast({
          tone: 'warning',
          title: `Đã lưu trữ ${account.name}`,
          message: 'Bạn có thể khôi phục bất kỳ lúc nào.',
          action: {
            label: 'Hoàn tác',
            onPress: () => void handleUndoArchive(account),
          },
        })
      } else {
        showToast({ tone: 'success', title: `Đã khôi phục ${account.name}` })
      }
    } catch (error) {
      const message = getLoadErrorMessage(error)
      setActionError(message)
      showToast({ tone: 'danger', title: 'Không thể cập nhật ví', message })
    } finally {
      if (mountedRef.current) setArchivingId(null)
    }
  }

  async function handleToggleDefaultAccount(account: Account) {
    if (!profile) {
      showToast({ tone: 'warning', title: 'Không thể cập nhật ví mặc định lúc này.' })
      return
    }
    setActionError(null)
    setUpdatingDefaultId(account.id)
    const isCurrentlyDefault = defaultAccountId === account.id
    try {
      await saveProfile({ defaultAccountId: isCurrentlyDefault ? null : account.id })
      showToast(
        isCurrentlyDefault
          ? { tone: 'info', title: 'Đã bỏ ví mặc định' }
          : { tone: 'success', title: `Đã đặt ${account.name} làm ví mặc định` },
      )
    } catch {
      const message = 'Không thể cập nhật ví mặc định. Vui lòng thử lại.'
      setActionError(message)
      showToast({ tone: 'danger', title: 'Không thể cập nhật ví mặc định', message })
    } finally {
      if (mountedRef.current) setUpdatingDefaultId(null)
    }
  }

  return (
    <View testID="accounts-screen" className="gap-4">
      <PageHeading
        title="Tài khoản"
        badge={!loading && !loadError ? <StatusBadge label={`${accounts.length} ví`} tone="green" /> : undefined}
      >
        {!loading && !loadError ? (
          <Button
            testID="btn-add-account"
            label="Thêm tài khoản"
            icon={Plus}
            variant="primary"
            className={!wide ? 'min-h-11' : ''}
            onPress={handleOpenCreateAccount}
          />
        ) : null}
      </PageHeading>

      {loading ? (
        <Card className="items-center justify-center gap-3 p-8">
          <ActivityIndicator size="small" color={colors.primary} />
          <MutedText>Đang tải tài khoản và danh mục...</MutedText>
        </Card>
      ) : loadError ? (
        <Card className="gap-3 p-6">
          <AppText tone="danger" className="font-semibold">{loadError}</AppText>
          <View className="flex-row">
            <Button label="Thử lại" icon={RefreshCw} variant="primary" onPress={() => void loadData(true)} />
          </View>
        </Card>
      ) : (
        <>
          <View testID="accounts-total-balance">
            <AccountsHeroCard
              totalBalanceVnd={heroSummary.totalBalanceVnd}
              liquidBalanceVnd={heroSummary.liquidBalanceVnd}
              savingsBalanceVnd={heroSummary.savingsBalanceVnd}
              updatedMeta={updatedMeta}
              hidden={balanceHidden}
              onToggleHidden={() => setBalanceHidden((prev) => !prev)}
              wide={wide}
            />
          </View>

          <PanelHeading
            title="Danh sách tài khoản"
            badge={<StatusBadge label={`${activeAccounts.length} đang dùng`} tone="green" />}
          />

          {actionError && (
            <View className="rounded-xl bg-rose-tile px-3 py-2.5">
              <AppText tone="danger" className="text-sm font-medium">{actionError}</AppText>
            </View>
          )}

          {accounts.length === 0 ? (
            <Card className="gap-2 p-6">
              <AppText className="text-base font-bold">Chưa có tài khoản nào</AppText>
              <MutedText>Hãy thêm tài khoản đầu tiên để bắt đầu theo dõi số dư theo từng nguồn tiền.</MutedText>
            </Card>
          ) : activeAccounts.length === 0 ? (
            <Card className="gap-1.5 p-5">
              <AppText className="text-sm font-bold">Chưa có tài khoản đang hoạt động</AppText>
              <MutedText className="text-xs">Khôi phục tài khoản đã lưu trữ bên dưới hoặc tạo tài khoản mới.</MutedText>
            </Card>
          ) : (
            <ResponsiveGrid>
              {activeAccounts.map((account) => {
                const { icon, label, tone } = accountTypeMeta[account.type]
                const isBusy = archivingId === account.id || updatingDefaultId === account.id
                const isDefault = defaultAccountId === account.id
                const popoverItems: PopoverItem[] = [
                  {
                    id: 'default',
                    label: isDefault ? 'Bỏ mặc định' : 'Đặt làm mặc định',
                    icon: isDefault ? StarOff : Star,
                    tone: isDefault ? 'default' : 'primary',
                    disabled: isBusy || !profile,
                    testID: `btn-default-account-${account.id}`,
                    onPress: () => void handleToggleDefaultAccount(account),
                  },
                  {
                    id: 'archive',
                    label: 'Lưu trữ',
                    icon: Archive,
                    tone: 'default',
                    disabled: isBusy,
                    testID: `btn-archive-account-${account.id}`,
                    onPress: () => void handleToggleArchive(account),
                  },
                  {
                    id: 'delete',
                    label: 'Xóa',
                    icon: Trash2,
                    tone: 'danger',
                    disabled: isBusy,
                    testID: `btn-delete-account-${account.id}`,
                    onPress: () => setDeletingAccount(account),
                  },
                ]
                return (
                  <GridCell key={account.id} columns={columns}>
                    <Card
                      testID={`account-card-${account.id}`}
                      className="flex-1 justify-between gap-3 p-4"
                    >
                      <View className="flex-row items-start gap-2.5">
                        <IconTile icon={icon} tone={tone} />
                        <View className="min-w-0 flex-1 gap-1">
                          <AppText className="text-sm font-extrabold" numberOfLines={1}>
                            {account.name}
                          </AppText>
                          <View testID={`account-type-${account.type}`} className="flex-row flex-wrap items-center gap-1.5">
                            <StatusBadge label={label} tone={tone} />
                          </View>
                        </View>
                      </View>

                      <View className="gap-1">
                        <MutedText className="text-xs">Số dư hiện tại</MutedText>
                        <AppText
                          testID={`account-balance-${account.id}`}
                          className="text-2xl font-extrabold tracking-tight tabular-nums"
                        >
                          {balanceHidden ? MASKED_VND : formatVnd(account.currentBalanceVnd)}
                        </AppText>
                        <MutedText
                          testID={`account-subtitle-${account.id}`}
                          className="text-xs"
                          numberOfLines={1}
                        >
                          {formatAccountSubtitle(account.reference, isDefault)}
                        </MutedText>
                      </View>

                      <View className="flex-row items-center gap-2 border-t border-divider pt-3">
                        <Button
                          testID={`btn-reconcile-account-${account.id}`}
                          label="Đối chiếu"
                          icon={Scale}
                          variant="outline"
                          size={wide ? 'sm' : 'md'}
                          className="flex-1"
                          disabled={isBusy}
                          onPress={() => setReconcilingAccount(account)}
                        />
                        <Button
                          testID={`btn-edit-account-${account.id}`}
                          label="Sửa"
                          icon={Pencil}
                          variant="outline"
                          size={wide ? 'sm' : 'md'}
                          className="flex-1"
                          disabled={isBusy}
                          onPress={() => handleOpenEditAccount(account)}
                        />
                        <Popover
                          testID={`btn-more-account-${account.id}`}
                          label={`Thao tác ${account.name}`}
                          items={popoverItems}
                        />
                      </View>
                    </Card>
                  </GridCell>
                )
              })}
            </ResponsiveGrid>
          )}

          {archivedAccounts.length > 0 ? (
            <View className="gap-3">
              <PanelHeading
                title="Đã lưu trữ"
                badge={<StatusBadge label={`${archivedAccounts.length} ví`} tone="neutral" />}
              />
              <ResponsiveGrid>
                {archivedAccounts.map((account) => {
                  const { icon, label, tone } = accountTypeMeta[account.type]
                  const isArchiving = archivingId === account.id
                  return (
                    <GridCell key={account.id} columns={columns}>
                      <View
                        testID={`account-card-${account.id}`}
                        className={`flex-1 justify-between gap-3 ${archivedCardRadius} border border-dashed border-border bg-card-elevated p-3.5`}
                      >
                        <View className="flex-row items-start gap-2.5">
                          <IconTile icon={icon} tone={tone} />
                          <View className="min-w-0 flex-1 gap-1">
                            <AppText className="text-sm font-bold" numberOfLines={1}>
                              {account.name}
                            </AppText>
                            <View testID={`account-type-${account.type}`} className="flex-row flex-wrap items-center gap-1.5">
                              <StatusBadge label="Đã lưu trữ" tone="neutral" />
                              <StatusBadge label={label} tone={tone} />
                            </View>
                          </View>
                        </View>

                        <View className="gap-0.5">
                          {account.reference ? (
                            <MutedText className="text-xs" numberOfLines={1}>{account.reference}</MutedText>
                          ) : null}
                          <AppText className="text-base font-extrabold tabular-nums">
                            {balanceHidden ? MASKED_VND : formatVnd(account.currentBalanceVnd)}
                          </AppText>
                        </View>

                        <View className="flex-row flex-wrap items-center justify-end gap-1.5 border-t border-divider pt-2.5">
                          <Button
                            testID={`btn-archive-account-${account.id}`}
                            label="Khôi phục"
                            icon={ArchiveRestore}
                            variant="primary"
                            size={wide ? 'sm' : 'md'}
                            disabled={isArchiving}
                            onPress={() => void handleToggleArchive(account)}
                          />
                          <Button
                            testID={`btn-delete-account-${account.id}`}
                            label="Xóa"
                            icon={Trash2}
                            variant="danger"
                            size={wide ? 'sm' : 'md'}
                            disabled={isArchiving}
                            onPress={() => setDeletingAccount(account)}
                          />
                        </View>
                      </View>
                    </GridCell>
                  )
                })}
              </ResponsiveGrid>
            </View>
          ) : null}

          <CategoriesPanel categories={categories} onChanged={refreshData} />
        </>
      )}

      <AccountFormDialog
        open={accountDialogOpen}
        account={editingAccount}
        onClose={() => setAccountDialogOpen(false)}
        onSaved={refreshData}
      />

      <ReconcileAccountDialog
        open={reconcilingAccount !== null}
        account={reconcilingAccount}
        onClose={() => setReconcilingAccount(null)}
        onSaved={refreshData}
      />

      <DeleteAccountDialog
        open={deletingAccount !== null}
        account={deletingAccount}
        onClose={() => setDeletingAccount(null)}
        onDeleted={async () => {
          const deletedWasDefault = deletingAccount?.id === defaultAccountId
          await refreshData()
          if (deletedWasDefault) {
            retryProfile()
          }
        }}
      />
    </View>
  )
}
