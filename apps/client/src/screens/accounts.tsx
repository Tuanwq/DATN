import type { Account } from '@so-tien/shared/accounts'
import type { Category } from '@so-tien/shared/categories'
import { ChevronRight, Plus, RefreshCw, Star } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import {
  ACCOUNT_TYPE_LABELS,
  AccountDetailPopup,
  AccountFormDialog,
  DeleteAccountDialog,
  ReconcileAccountDialog,
} from '@/components/native/account-dialogs'
import { AccountsHeroCard } from '@/components/native/accounts-hero-card'
import { BankBrandIcon } from '@/components/native/bank-brand-icon'
import { CategoriesPanel } from '@/components/native/categories-panel'
import { useTheme } from '@/hooks/use-appearance'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { useWindowLayout } from '@/hooks/use-window-layout'
import {
  MASKED_VND,
  computeHeroSummary,
  formatHeroUpdatedMeta,
} from '@/lib/accounts-view'
import { formatVnd } from '@/lib/format'
import { AccountsApiError, fetchAccounts, updateAccount } from '@/services/accounts-api'
import { CategoriesApiError, fetchCategories } from '@/services/categories-api'
import {
  AppText,
  Button,
  Card,
  GridCell,
  MutedText,
  PageHeading,
  ResponsiveGrid,
} from '@/ui/primitives'
import { SegmentedControl, type SegmentedOption } from '@/ui/segmented-control'
import { useToast } from '@/ui/toast'

type AccountsTab = 'accounts' | 'categories'

const SECTION_TABS: readonly SegmentedOption<AccountsTab>[] = [
  { value: 'accounts', label: 'Ví & Tài khoản', testID: 'tab-accounts' },
  { value: 'categories', label: 'Danh mục', testID: 'tab-categories' },
]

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

function EmptyWalletsIllustration() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const stroke = isDark ? '#525866' : '#B8C0CC'
  const body = isDark ? '#1D2026' : '#F6F8FA'
  const flap = isDark ? '#252830' : '#E6EAF0'
  const line = isDark ? '#383E4A' : '#DCE2EA'
  const shadow = isDark ? '#0D0E12' : '#EEF1F6'

  return (
    <Svg width={96} height={82} viewBox="0 0 96 82" aria-hidden>
      <Path d="M18 72a30 4.5 0 1 0 60 0a30 4.5 0 1 0 -60 0" fill={shadow} />
      <Path
        d="M20 27 L62 15 C65 14 68 16 68 19 V28 H20 Z"
        fill={flap}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Rect
        x="18"
        y="26"
        width="56"
        height="38"
        rx="10"
        fill={body}
        stroke={stroke}
        strokeWidth="1.8"
      />
      <Rect
        x="52"
        y="38"
        width="24"
        height="14"
        rx="7"
        fill={flap}
        stroke={stroke}
        strokeWidth="1.8"
      />
      <Circle cx="59" cy="45" r="2.6" fill={stroke} />
      <Path d="M28 40 H44 M28 48 H40" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
    </Svg>
  )
}

export default function AccountsPage() {
  const { columns, wide } = useWindowLayout()
  const { colors } = useTheme()
  const { showToast } = useToast()
  const { profile, save: saveProfile, retry: retryProfile } = usePersonalProfile()
  const mountedRef = useRef(true)

  const [activeTab, setActiveTab] = useState<AccountsTab>('accounts')
  const [categoryCreateNonce, setCategoryCreateNonce] = useState(0)
  const [detailRefreshNonce, setDetailRefreshNonce] = useState(0)

  const [accounts, setAccounts] = useState<Account[]>([])
  const [totalBalanceVnd, setTotalBalanceVnd] = useState(0)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [archivingId, setArchivingId] = useState<string | null>(null)
  const [balanceHidden, setBalanceHidden] = useState(false)
  const [updatingDefaultId, setUpdatingDefaultId] = useState<string | null>(null)

  const [detailAccount, setDetailAccount] = useState<Account | null>(null)
  const [accountDialogOpen, setAccountDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null)
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null)

  const defaultAccountId = profile?.defaultAccountId ?? null
  const activeAccounts = accounts.filter((account) => !account.isArchived)
  const archivedAccounts = accounts.filter((account) => account.isArchived)
  const heroSummary = computeHeroSummary(accounts, totalBalanceVnd)
  const updatedMeta = formatHeroUpdatedMeta(accounts)
  const cardRadius = Platform.OS === 'android' ? 'rounded-[20px]' : 'rounded-[18px]'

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
    if (mountedRef.current) {
      setDetailRefreshNonce((prev) => prev + 1)
    }
  }, [loadData])

  function handleOpenCreateAccount() {
    setEditingAccount(null)
    setAccountDialogOpen(true)
  }

  function handleOpenEditAccount(account: Account) {
    setEditingAccount(account)
    setAccountDialogOpen(true)
  }

  function handleOpenReconcileAccount(account: Account) {
    setReconcilingAccount(account)
  }

  function handleOpenDeleteAccount(account: Account) {
    setDeletingAccount(account)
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

  const detailAccountLive = detailAccount
    ? (accounts.find((item) => item.id === detailAccount.id) ?? detailAccount)
    : null
  const detailBusy =
    detailAccountLive !== null &&
    (archivingId === detailAccountLive.id || updatingDefaultId === detailAccountLive.id)

  return (
    <View testID="accounts-screen" className="gap-4">
      <PageHeading title="Tài khoản">
        {!loading && !loadError ? (
          activeTab === 'accounts' ? (
            <Button
              testID="btn-add-account"
              label="Thêm tài khoản"
              icon={Plus}
              variant="primary"
              className="min-h-11"
              onPress={handleOpenCreateAccount}
            />
          ) : (
            <Button
              testID="btn-add-category"
              label="Thêm danh mục"
              icon={Plus}
              variant="primary"
              className="min-h-11"
              onPress={() => setCategoryCreateNonce((prev) => prev + 1)}
            />
          )
        ) : null}
      </PageHeading>

      {loading ? (
        <Card className="items-center justify-center gap-3 p-10">
          <ActivityIndicator size="small" color={colors.primary} />
          <MutedText>Đang tải tài khoản và danh mục...</MutedText>
        </Card>
      ) : loadError ? (
        <Card className="items-center justify-center gap-3 p-8">
          <AppText tone="danger" className="text-center text-sm font-medium">
            {loadError}
          </AppText>
          <Button
            label="Thử lại"
            icon={RefreshCw}
            variant="outline"
            onPress={() => void loadData(true)}
          />
        </Card>
      ) : (
        <>
          <View className={wide ? 'w-[320px]' : 'w-full'}>
            <SegmentedControl
              testID="accounts-section-tabs"
              value={activeTab}
              options={SECTION_TABS}
              onChange={setActiveTab}
            />
          </View>

          {activeTab === 'accounts' ? (
            <View className="gap-4">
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

              {actionError ? (
                <View className="rounded-2xl bg-rose-tile px-4 py-2.5">
                  <AppText tone="danger" className="text-sm font-medium">
                    {actionError}
                  </AppText>
                </View>
              ) : null}

              {accounts.length === 0 ? (
                <Card
                  testID="accounts-empty-state"
                  className="items-center justify-center gap-2 px-6 py-14"
                >
                  <EmptyWalletsIllustration />
                  <AppText className="mt-2 text-center text-base font-bold">
                    Chưa có tài khoản nào
                  </AppText>
                  <MutedText className="max-w-[320px] text-center text-sm">
                    Thêm tài khoản tiền mặt, ngân hàng hoặc ví điện tử để theo dõi số dư theo từng nguồn tiền
                  </MutedText>
                  <View className="mt-3">
                    <Button
                      label="Thêm tài khoản đầu tiên"
                      icon={Plus}
                      variant="primary"
                      onPress={handleOpenCreateAccount}
                    />
                  </View>
                </Card>
              ) : activeAccounts.length === 0 ? (
                <Card className="items-center justify-center gap-2 px-6 py-10">
                  <AppText className="text-center text-sm font-bold">
                    Chưa có tài khoản đang hoạt động
                  </AppText>
                  <MutedText className="text-center text-xs">
                    Chạm vào tài khoản đã lưu trữ bên dưới để khôi phục hoặc tạo ví mới
                  </MutedText>
                </Card>
              ) : (
                <ResponsiveGrid>
                  {activeAccounts.map((account) => {
                    const isDefault = defaultAccountId === account.id
                    const typeLabel = ACCOUNT_TYPE_LABELS[account.type]
                    const isNegative = account.currentBalanceVnd < 0
                    return (
                      <GridCell key={account.id} columns={columns}>
                        <Pressable
                          testID={`account-card-${account.id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`${account.name}, ${typeLabel}, ${
                            balanceHidden ? 'đang ẩn số dư' : formatVnd(account.currentBalanceVnd)
                          }`}
                          onPress={() => setDetailAccount(account)}
                          className={`flex-1 justify-between gap-4 ${cardRadius} border border-border bg-card p-4 hover:border-primary/40 hover:bg-card-elevated active:opacity-80`}
                        >
                          <View className="flex-row items-center justify-between gap-3">
                            <View className="min-w-0 flex-1 flex-row items-center gap-3">
                              <BankBrandIcon
                                name={account.name}
                                reference={account.reference}
                                accountType={account.type}
                                size={40}
                              />
                              <View className="min-w-0 flex-1 gap-0.5">
                                <View className="flex-row items-center gap-1.5">
                                  <AppText
                                    className="shrink text-[15px] font-bold"
                                    numberOfLines={1}
                                  >
                                    {account.name}
                                  </AppText>
                                  {isDefault ? (
                                    <Star
                                      size={13}
                                      color={colors.primary}
                                      fill={colors.primary}
                                      aria-hidden
                                    />
                                  ) : null}
                                </View>
                                <MutedText
                                  testID={`account-type-${account.type}`}
                                  className="text-xs"
                                  numberOfLines={1}
                                >
                                  {isDefault ? `${typeLabel} · Mặc định` : typeLabel}
                                </MutedText>
                              </View>
                            </View>
                            <ChevronRight
                              size={16}
                              color={colors['muted-foreground']}
                              aria-hidden
                            />
                          </View>

                          <View className="gap-0.5">
                            <AppText
                              testID={`account-balance-${account.id}`}
                              tone={!balanceHidden && isNegative ? 'danger' : 'default'}
                              className="text-2xl font-extrabold tracking-tight tabular-nums"
                              numberOfLines={1}
                            >
                              {balanceHidden ? MASKED_VND : formatVnd(account.currentBalanceVnd)}
                            </AppText>
                            {account.reference ? (
                              <MutedText
                                testID={`account-subtitle-${account.id}`}
                                className="text-xs"
                                numberOfLines={1}
                              >
                                {account.reference}
                              </MutedText>
                            ) : null}
                          </View>
                        </Pressable>
                      </GridCell>
                    )
                  })}
                </ResponsiveGrid>
              )}

              {archivedAccounts.length > 0 ? (
                <View className="gap-2.5 pt-1">
                  <MutedText className="text-xs font-semibold">
                    {`Đã lưu trữ (${archivedAccounts.length})`}
                  </MutedText>
                  <ResponsiveGrid>
                    {archivedAccounts.map((account) => {
                      const typeLabel = ACCOUNT_TYPE_LABELS[account.type]
                      return (
                        <GridCell key={account.id} columns={columns}>
                          <Pressable
                            testID={`account-card-${account.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`${account.name}, đã lưu trữ`}
                            onPress={() => setDetailAccount(account)}
                            className={`flex-1 justify-between gap-3 ${cardRadius} border border-dashed border-border bg-card-elevated p-4 opacity-80 hover:opacity-100 active:opacity-75`}
                          >
                            <View className="flex-row items-center justify-between gap-3">
                              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                                <BankBrandIcon
                                  name={account.name}
                                  reference={account.reference}
                                  accountType={account.type}
                                  size={36}
                                />
                                <View className="min-w-0 flex-1 gap-0.5">
                                  <AppText className="text-sm font-bold" numberOfLines={1}>
                                    {account.name}
                                  </AppText>
                                  <MutedText
                                    testID={`account-type-${account.type}`}
                                    className="text-xs"
                                    numberOfLines={1}
                                  >
                                    {`${typeLabel} · Đã lưu trữ`}
                                  </MutedText>
                                </View>
                              </View>
                              <ChevronRight
                                size={15}
                                color={colors['muted-foreground']}
                                aria-hidden
                              />
                            </View>

                            <AppText className="text-lg font-extrabold tabular-nums">
                              {balanceHidden ? MASKED_VND : formatVnd(account.currentBalanceVnd)}
                            </AppText>
                          </Pressable>
                        </GridCell>
                      )
                    })}
                  </ResponsiveGrid>
                </View>
              ) : null}
            </View>
          ) : (
            <CategoriesPanel
              categories={categories}
              onChanged={refreshData}
              createNonce={categoryCreateNonce}
            />
          )}
        </>
      )}

      <AccountDetailPopup
        open={detailAccountLive !== null}
        account={detailAccountLive}
        categories={categories}
        isDefault={detailAccountLive !== null && defaultAccountId === detailAccountLive.id}
        balanceHidden={balanceHidden}
        canToggleDefault={Boolean(profile)}
        busy={detailBusy}
        refreshNonce={detailRefreshNonce}
        onClose={() => setDetailAccount(null)}
        onSync={refreshData}
        onReconcile={handleOpenReconcileAccount}
        onEdit={handleOpenEditAccount}
        onToggleDefault={(account) => void handleToggleDefaultAccount(account)}
        onToggleArchive={(account) => void handleToggleArchive(account)}
        onDelete={handleOpenDeleteAccount}
      />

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
          if (detailAccount?.id === deletingAccount?.id) {
            setDetailAccount(null)
          }
          await refreshData()
          if (deletedWasDefault) {
            retryProfile()
          }
        }}
      />
    </View>
  )
}
