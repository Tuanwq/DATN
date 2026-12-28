import type { Account } from '@so-tien/shared/accounts'
import type { Category } from '@so-tien/shared/categories'
import { Link, usePathname } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ChartNoAxesColumn, Grid2X2, House, ReceiptText, Settings, Target, TrendingUp, Wallet } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ExpandableFab, quickActions, type QuickAction } from '@/components/native/expandable-fab.android'
import { OverviewHeaderActions } from '@/components/native/overview-header'
import { TransactionFormDialog } from '@/components/native/transaction-form-dialog'
import { useTheme } from '@/hooks/use-appearance'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { fetchAccounts } from '@/services/accounts-api'
import { fetchCategories } from '@/services/categories-api'
import { BottomSheet } from '@/ui/bottom-sheet'
import { Dialog } from '@/ui/dialog'
import { AppScrollView, AppText, IconTile, MutedText } from '@/ui/primitives'

const tabs = [
  { to: '/', label: 'Tổng quan', icon: House },
  { to: '/giao-dich', label: 'Giao dịch', icon: ReceiptText },
  null,
  { to: '/thong-ke', label: 'Thống kê', icon: ChartNoAxesColumn },
] as const

const utilities = [
  { to: '/tai-khoan', label: 'Tài khoản', icon: Wallet },
  { to: '/ngan-sach', label: 'Ngân sách', icon: Target },
  { to: '/du-bao', label: 'Dự báo', icon: TrendingUp },
  { to: '/cai-dat', label: 'Cài đặt', icon: Settings },
] as const

type Panel = 'notifications' | 'utilities' | QuickAction

// Keep the FAB centered over the middle slot at every viewport width.
const barHeight = 72
const barBottom = 12

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const scroll = useRef<ScrollView>(null)
  const [isFabOpen, setFabOpen] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [quickRecordOpen, setQuickRecordOpen] = useState(false)
  const [quickAccounts, setQuickAccounts] = useState<Account[]>([])
  const [quickCategories, setQuickCategories] = useState<Category[]>([])
  const { colors, themeStyle, resolvedTheme } = useTheme()
  const { profile } = usePersonalProfile()
  const utilitySelected = utilities.some(({ to }) => pathname === to)
  const quickAction = quickActions.find(({ id }) => panel === id)
  const dialogTitle = quickAction?.label ?? 'Thông báo'

  const loadQuickRecordMeta = useCallback(async () => {
    try {
      const [accountsResult, categoriesResult] = await Promise.all([
        fetchAccounts(),
        fetchCategories(),
      ])
      setQuickAccounts(accountsResult.accounts)
      setQuickCategories(categoriesResult.categories)
    } catch {
      // Keep previously loaded metadata if offline or transient error occurs.
    }
  }, [])

  function handleQuickAction(action: QuickAction) {
    if (action === 'record') {
      setPanel(null)
      setQuickRecordOpen(true)
      void loadQuickRecordMeta()
      return
    }
    setPanel(action)
  }

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false })
    setFabOpen(false)
    setPanel(null)
  }, [pathname])

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <View className="flex-1 bg-background" style={themeStyle}>
        <View className="flex-1" aria-hidden={isFabOpen}>
          <View className="mx-auto w-full max-w-[640px] flex-row items-center justify-between gap-3 px-4 pb-1 pt-2">
            <Link href="/" asChild>
              <Pressable accessibilityLabel="Sổ Tiền, về tổng quan" className="min-h-12 shrink flex-row items-center gap-2.5 rounded-full pr-2 active:opacity-75">
                <IconTile icon={Wallet} />
                <AppText className="shrink text-lg font-extrabold tracking-tight">Sổ Tiền</AppText>
              </Pressable>
            </Link>
            <OverviewHeaderActions onNotifications={() => setPanel('notifications')} />
          </View>

          <AppScrollView ref={scroll} className="flex-1" keyboardShouldPersistTaps="handled">
            <View role="main" className="mx-auto w-full max-w-[640px] gap-4 px-4 pb-4 pt-3">
              {children}
            </View>
          </AppScrollView>

          <View role="navigation" accessibilityLabel="Điều hướng chính" className="mx-auto w-full max-w-[640px] px-4 pt-1.5" style={{ paddingBottom: barBottom }}>
            <View role="tablist" className="flex-row items-center rounded-[28px] border border-border bg-dock-bg px-1.5" style={styles.dock}>
              {tabs.map((tab) => {
                if (!tab) return <View key="quick-actions" className="flex-1" aria-hidden />
                const { to, label, icon } = tab
                return (
                  <Link key={to} href={to} replace asChild>
                    <Tab label={label} icon={icon} selected={pathname === to} />
                  </Link>
                )
              })}
              <Tab label="Tiện ích" icon={Grid2X2} selected={utilitySelected} onPress={() => setPanel('utilities')} />
            </View>
          </View>
        </View>

        <ExpandableFab
          isOpen={isFabOpen}
          onOpenChange={setFabOpen}
          onAction={handleQuickAction}
          centerFromBottom={barBottom + barHeight / 2}
        />

        <BottomSheet title="Tiện ích" open={panel === 'utilities'} onClose={() => setPanel(null)}>
          <View className="-mx-1.5 flex-row flex-wrap pb-1">
            {utilities.map(({ to, label, icon: Icon }) => {
              const selected = pathname === to
              return (
                <View key={to} className="w-1/2 px-1.5 pb-2.5">
                  <Link href={to} replace asChild>
                    <Pressable
                      aria-selected={selected}
                      onPress={() => setPanel(null)}
                      className={`min-h-14 flex-row items-center gap-2.5 rounded-2xl border p-3 active:opacity-75 ${selected ? 'border-primary bg-nav-selected' : 'border-border bg-card-elevated'}`}
                    >
                      <View className="h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nav-selected" aria-hidden>
                        <Icon size={18} color={colors['nav-ink']} aria-hidden />
                      </View>
                      <AppText tone={selected ? 'selected' : 'default'} numberOfLines={1} className="min-w-0 flex-1 text-sm font-semibold">
                        {label}
                      </AppText>
                    </Pressable>
                  </Link>
                </View>
              )
            })}
          </View>
        </BottomSheet>

        <Dialog title={dialogTitle} open={panel !== null && panel !== 'utilities'} onClose={() => setPanel(null)}>
          <MutedText className="px-1 pb-3">{quickAction?.previewMessage ?? 'Chưa có thông báo.'}</MutedText>
        </Dialog>

        <TransactionFormDialog
          open={quickRecordOpen}
          transaction={null}
          accounts={quickAccounts}
          categories={quickCategories}
          defaultAccountId={profile?.defaultAccountId ?? null}
          onClose={() => setQuickRecordOpen(false)}
          onSaved={() => {
            void loadQuickRecordMeta()
          }}
        />
      </View>
    </SafeAreaView>
  )
}

function Tab({ label, icon: Icon, selected, ...props }: Omit<ComponentProps<typeof Pressable>, 'children'> & {
  label: string
  icon: typeof House
  selected: boolean
}) {
  const { colors } = useTheme()

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      aria-selected={selected}
      className="min-h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-2xl active:opacity-70"
    >
      <View className={`h-7 w-11 items-center justify-center rounded-full ${selected ? 'bg-nav-selected' : ''}`}>
        <Icon size={19} color={selected ? colors['nav-ink'] : colors['muted-foreground']} strokeWidth={selected ? 2.4 : 2} aria-hidden />
      </View>
      <AppText tone={selected ? 'selected' : 'muted'} maxFontSizeMultiplier={1.3} numberOfLines={1} className={`text-center text-[10px] ${selected ? 'font-bold' : 'font-semibold'}`}>
        {label}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  dock: {
    height: barHeight,
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
})
