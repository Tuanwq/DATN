import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useGlobalSearchParams, usePathname, useRouter, type Href } from 'expo-router'
import Head from 'expo-router/head'
import { StatusBar } from 'expo-status-bar'
import { Bell, ChartNoAxesCombined, ChartPie, ChevronRight, LayoutDashboard, Menu, Moon, PanelLeftClose, PanelLeftOpen, ReceiptText, Search, Settings, Sun, Target, Wallet } from 'lucide-react-native'
import { Platform, Pressable, View, type ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { SidebarAccount } from '@/components/native/sidebar-account'
import { useTheme } from '@/hooks/use-appearance'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { Dialog } from '@/ui/dialog'
import { AppScrollView, AppText, Button, Input, MutedText } from '@/ui/primitives'
import { useToast } from '@/ui/toast'

const navigation = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/giao-dich', label: 'Giao dịch', icon: ReceiptText },
  { to: '/tai-khoan', label: 'Tài khoản', icon: Wallet },
  { to: '/ngan-sach', label: 'Ngân sách', icon: Target },
  { to: '/thong-ke', label: 'Thống kê', icon: ChartPie },
  { to: '/du-bao', label: 'Dự báo', icon: ChartNoAxesCombined },
  { to: '/cai-dat', label: 'Cài đặt', icon: Settings },
] as const satisfies ReadonlyArray<{ to: Href; label: string; icon: typeof Wallet }>

const sidebarStorageKey = 'so-tien-sidebar-collapsed'
type NavTooltip = { label: string; top: number }

function readSidebarPreference() {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(sidebarStorageKey) === 'true'
  } catch {
    return false
  }
}

function Brand({ iconOnly = false }: { iconOnly?: boolean }) {
  const { colors } = useTheme()
  return (
    <Link href="/" asChild>
      <Pressable accessibilityLabel="Sổ Tiền, về tổng quan" className={`min-h-11 min-w-0 flex-row items-center rounded-full focus:bg-muted ${iconOnly ? 'w-full justify-center' : 'gap-2.5 px-2'}`}>
        <Svg width={36} height={36} viewBox="0 0 64 64" aria-hidden>
          <Rect width={64} height={64} rx={32} fill={colors.primary} />
          <Path d="M18 20h25a3 3 0 0 1 3 3v22H22a4 4 0 0 1-4-4V20Zm0 1 22-7v6m6 10H34a4 4 0 0 0 0 8h12" fill="none" stroke={colors['primary-foreground']} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={35} cy={34} r={1.7} fill={colors['primary-foreground']} />
        </Svg>
        {!iconOnly && <AppText className="shrink text-xl font-extrabold tracking-tight" numberOfLines={1}>Sổ Tiền</AppText>}
      </Pressable>
    </Link>
  )
}

function Navigation({ pathname, collapsed = false, onNavigate, onTooltipChange }: {
  pathname: string
  collapsed?: boolean
  onNavigate?: () => void
  onTooltipChange?: (tooltip?: NavTooltip) => void
}) {
  const { colors } = useTheme()

  function showTooltip(label: string, target: unknown) {
    if (!collapsed || !onTooltipChange || !(target instanceof HTMLElement)) return
    const sidebar = target.closest('.app-sidebar')
    if (!sidebar) return

    const { top, height } = target.getBoundingClientRect()
    onTooltipChange({ label, top: top + height / 2 - sidebar.getBoundingClientRect().top })
  }

  return (
    <View role="navigation" accessibilityLabel="Điều hướng chính" className="gap-1">
      {navigation.map(({ to, label, icon: Icon }) => {
        const selected = pathname === to
        return (
          <Link key={to} href={to} asChild>
            <Pressable
              accessibilityLabel={label}
              aria-current={selected ? 'page' : undefined}
              onPress={() => {
                onTooltipChange?.()
                onNavigate?.()
              }}
              onHoverIn={(event) => showTooltip(label, event.currentTarget)}
              onHoverOut={() => onTooltipChange?.()}
              onFocus={(event) => showTooltip(label, event.currentTarget)}
              onBlur={() => onTooltipChange?.()}
              className={`app-sidebar-link min-h-11 flex-row items-center rounded-full active:opacity-75 ${collapsed ? 'justify-center' : 'gap-3 px-3.5'} ${selected ? 'bg-nav-selected' : 'hover:bg-muted focus:bg-muted'}`}
            >
              <View className="w-6 shrink-0 items-center" aria-hidden>
                <Icon size={18} color={selected ? colors['nav-ink'] : colors['muted-foreground']} />
              </View>
              {!collapsed && (
                <AppText numberOfLines={1} tone={selected ? 'selected' : 'muted'} className={`min-w-0 shrink ${selected ? 'font-bold text-nav-ink' : 'font-semibold'}`}>{label}</AppText>
              )}
            </Pressable>
          </Link>
        )
      })}
    </View>
  )
}

function HeaderSearch({ pathname, desktop }: { pathname: string; desktop: boolean }) {
  const { q, thang } = useGlobalSearchParams<{ q?: string; thang?: string }>()
  const router = useRouter()
  const activeQuery = pathname === '/giao-dich' && typeof q === 'string' ? q : ''
  const [query, setQuery] = useState(activeQuery)

  useEffect(() => setQuery(activeQuery), [pathname, activeQuery])

  function handleSearch() {
    const term = query.trim()
    if (pathname === '/giao-dich') {
      router.setParams({ q: term || undefined })
    } else if (term) {
      router.navigate({ pathname: '/giao-dich', params: { q: term, thang } })
    }
  }

  return (
    <View className={desktop ? 'min-w-0 flex-1' : 'mx-auto w-full max-w-[1536px] px-4 pb-3 md:px-6'}>
      <Input
        className="bg-background pr-12"
        accessibilityLabel="Tìm giao dịch từ Header"
        placeholder="Tìm kiếm"
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSearch}
        returnKeyType="search"
        inputMode="search"
      />
      <Button
        label="Tìm giao dịch"
        icon={Search}
        iconOnly
        variant="ghost"
        onPress={handleSearch}
        className={`absolute top-0 ${desktop ? 'right-0' : 'right-4 md:right-6'}`}
      />
    </View>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const scroll = useRef<ScrollView>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readSidebarPreference)
  const [tooltip, setTooltip] = useState<NavTooltip>()
  const { colors, themeStyle, resolvedTheme, setTheme } = useTheme()
  const { showToast } = useToast()
  const { desktop } = useWindowLayout()
  const sidebarIsNarrow = collapsed && !accountOpen
  const label = pathname === '/ho-so'
    ? 'Hồ sơ cá nhân'
    : navigation.find(({ to }) => to === pathname)?.label ?? 'Không tìm thấy trang'
  const isOverview = pathname === '/'
  const dark = resolvedTheme === 'dark'
  const isWeb = Platform.OS === 'web'
  const headerStyle = isWeb
    ? { backgroundColor: dark ? 'rgba(18,18,18,0.82)' : 'rgba(255,255,255,0.80)' }
    : undefined
  const themeControl = {
    label: dark ? 'Bật giao diện sáng' : 'Bật giao diện tối',
    icon: dark ? Sun : Moon,
    onPress: () => {
      const next = dark ? 'light' : 'dark'
      setTheme(next)
      showToast({
        tone: 'info',
        title: next === 'dark' ? 'Đã bật giao diện tối' : 'Đã bật giao diện sáng',
      })
    },
  }

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false })
    setMenuOpen(false)
    setAccountOpen(false)
    setNotificationsOpen(false)
    setTooltip(undefined)
  }, [pathname])

  useEffect(() => {
    setAccountOpen(false)
    if (desktop) setMenuOpen(false)
    else setTooltip(undefined)
  }, [desktop])

  useEffect(() => {
    if (!tooltip) return
    function dismissTooltip(event: KeyboardEvent) {
      if (event.key === 'Escape') setTooltip(undefined)
    }
    window.addEventListener('keydown', dismissTooltip)
    return () => window.removeEventListener('keydown', dismissTooltip)
  }, [tooltip])

  function toggleSidebar() {
    const next = !sidebarIsNarrow
    setCollapsed(next)
    setAccountOpen(false)
    setTooltip(undefined)
    try {
      window.localStorage.setItem(sidebarStorageKey, String(next))
    } catch {
      // The sidebar can still be toggled when browser storage is unavailable.
    }
  }

  function toggleAccount() {
    setAccountOpen((previous) => !previous)
    setTooltip(undefined)
  }

  function closeNavigation() {
    setMenuOpen(false)
    setAccountOpen(false)
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-1 flex-row bg-background" style={themeStyle}>
        <Head><title>{`${label} · Sổ Tiền`}</title></Head>
        <StatusBar style={dark ? 'light' : 'dark'} />
        {desktop && (
          <View role="complementary" accessibilityLabel="Thanh bên" className={`app-sidebar shrink-0 border-r border-border bg-sidebar p-3 ${sidebarIsNarrow ? 'w-[72px]' : 'w-60'}`}>
            <View className={`items-center gap-1 ${sidebarIsNarrow ? '' : 'flex-row justify-between'}`}>
              <Brand iconOnly={sidebarIsNarrow} />
              <Button
                label={sidebarIsNarrow ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                icon={sidebarIsNarrow ? PanelLeftOpen : PanelLeftClose}
                iconOnly
                variant="ghost"
                aria-expanded={!sidebarIsNarrow}
                onPress={toggleSidebar}
                className="shrink-0"
              />
            </View>
            <AppScrollView className="mt-5 flex-1" onScroll={() => setTooltip(undefined)}>
              <Navigation pathname={pathname} collapsed={sidebarIsNarrow} onTooltipChange={setTooltip} />
            </AppScrollView>
            <View className="mt-2 border-t border-border pt-3">
              <SidebarAccount collapsed={sidebarIsNarrow} open={accountOpen} onToggle={toggleAccount} onProfile={closeNavigation} />
            </View>
            {sidebarIsNarrow && tooltip && (
              <View className="app-sidebar-tooltip rounded-xl border border-border bg-card-elevated px-3 py-1.5" style={{ top: tooltip.top }} aria-hidden>
                <AppText className="text-sm font-semibold">{tooltip.label}</AppText>
              </View>
            )}
          </View>
        )}
        <View className="min-w-0 flex-1">
          <View
            role="banner"
            className={`border-b border-border ${isWeb ? 'app-frosted-header sticky top-0 z-10' : 'bg-card'}`}
            style={headerStyle}
          >
            <View className="mx-auto min-h-16 w-full max-w-[1536px] flex-row items-center justify-between gap-3 px-4 md:px-6">
              <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                {!desktop && (
                  <Button label="Mở menu điều hướng" icon={Menu} iconOnly variant="ghost" aria-expanded={menuOpen} onPress={() => setMenuOpen(true)} />
                )}
                {isOverview && !desktop ? <Brand /> : !isOverview && (
                  <>
                    {desktop ? (
                      <>
                        <MutedText className="font-semibold">Không gian cá nhân</MutedText>
                        <ChevronRight size={14} color={colors['muted-foreground']} aria-hidden />
                      </>
                    ) : null}
                    <AppText className="shrink font-bold" numberOfLines={1}>{label}</AppText>
                  </>
                )}
              </View>
              {desktop && <HeaderSearch pathname={pathname} desktop />}
              <View className={`flex-row items-center justify-end gap-1.5 ${desktop ? 'flex-1' : 'shrink-0'}`}>
                <Button {...themeControl} iconOnly className="rounded-full" />
                <Button label="Thông báo" icon={Bell} iconOnly variant="ghost" onPress={() => setNotificationsOpen(true)} className="rounded-full" />
              </View>
            </View>
            {!desktop && <HeaderSearch pathname={pathname} desktop={false} />}
          </View>
          <AppScrollView ref={scroll} className="flex-1" keyboardShouldPersistTaps="handled">
            <View role="main" className="mx-auto w-full max-w-[1536px] gap-4 px-4 pb-8 pt-4 md:gap-4 md:px-6 md:pt-5">
              {children}
            </View>
          </AppScrollView>
        </View>
        {!desktop && (
          <Dialog title="Điều hướng" open={menuOpen} onClose={closeNavigation}>
            <Navigation pathname={pathname} onNavigate={closeNavigation} />
            <View className="mt-3 border-t border-border pt-3">
              <SidebarAccount open={accountOpen} onToggle={toggleAccount} onProfile={closeNavigation} />
            </View>
          </Dialog>
        )}
        <Dialog title="Thông báo" open={notificationsOpen} onClose={() => setNotificationsOpen(false)}>
          <MutedText className="px-1 pb-3">Chưa có thông báo.</MutedText>
        </Dialog>
      </View>
    </SafeAreaView>
  )
}
