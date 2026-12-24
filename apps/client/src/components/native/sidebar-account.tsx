import { Link } from 'expo-router'
import { ChevronDown, ChevronUp, LogOut, UserRound } from 'lucide-react-native'
import { useState } from 'react'
import { Image, Pressable, View } from 'react-native'
import { useTheme } from '@/hooks/use-appearance'
import { useAuth } from '@/hooks/use-auth'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { describeAuthError } from '@/services/auth-messages'
import { AppText, Button, MutedText } from '@/ui/primitives'

const accountDetailsId = 'sidebar-account-details'
const accountActionStyle = { justifyContent: 'flex-start', paddingHorizontal: 8 } as const

export function SidebarAccount({ collapsed = false, open, onToggle, onProfile }: {
  collapsed?: boolean
  open: boolean
  onToggle: () => void
  onProfile: () => void
}) {
  const { colors } = useTheme()
  const { email, identity, profile } = usePersonalProfile()
  const avatarUrl = useAuth(({ current }) => current.status === 'signed-in' ? current.session.user.avatarUrl : undefined)
  const busy = useAuth((state) => state.busy)
  const logout = useAuth((state) => state.logout)
  const [failedAvatar, setFailedAvatar] = useState<string>()
  const [error, setError] = useState<string>()

  async function handleLogout() {
    setError(undefined)
    try {
      await logout()
    } catch (failure) {
      setError(describeAuthError(failure))
    }
  }

  const Chevron = open ? ChevronUp : ChevronDown

  return (
    <View className={`flex-col-reverse ${collapsed ? '' : 'overflow-hidden rounded-2xl border border-border bg-card-elevated'}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tài khoản cá nhân"
        aria-expanded={open}
        aria-controls={open ? accountDetailsId : undefined}
        onPress={() => {
          setError(undefined)
          onToggle()
        }}
        className={`app-sidebar-link min-h-11 flex-row items-center hover:bg-muted active:opacity-75 ${collapsed ? 'ml-px w-11 self-start justify-center rounded-full' : 'gap-2.5 rounded-2xl px-2.5 py-2'} ${open ? 'min-w-[176px]' : ''}`}
      >
        <View className="h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-tile" aria-hidden>
          {avatarUrl && failedAvatar !== avatarUrl ? (
            <Image source={{ uri: avatarUrl }} onError={() => setFailedAvatar(avatarUrl)} className="h-9 w-9" />
          ) : (
            <AppText tone="selected" className="text-base font-bold">{identity.avatarInitial}</AppText>
          )}
        </View>
        {!collapsed && (
          <>
            <View className="min-w-0 flex-1 gap-0.5">
              <AppText numberOfLines={1} className="text-sm font-bold">{profile?.displayName || email.split('@', 1)[0]}</AppText>
              <MutedText numberOfLines={1} className="text-xs">Tài khoản cá nhân</MutedText>
            </View>
            <Chevron size={14} color={colors['muted-foreground']} aria-hidden />
          </>
        )}
      </Pressable>
      {open && (
        <View nativeID={accountDetailsId} className="min-w-[176px] gap-0.5 border-b border-divider p-1.5">
          <MutedText selectable className="px-2 py-2 text-xs web:break-words">{email}</MutedText>
          <Link href="/ho-so" asChild>
            <Button
              label="Hồ sơ cá nhân"
              icon={UserRound}
              variant="ghost"
              accessibilityRole="link"
              onPress={onProfile}
              className="app-sidebar-link"
              style={accountActionStyle}
            />
          </Link>
          <Button
            label={busy === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
            icon={LogOut}
            variant="ghost"
            disabled={!!busy}
            onPress={() => void handleLogout()}
            className="app-sidebar-link"
            style={accountActionStyle}
          />
          {error && <AppText accessibilityRole="alert" tone="warning" className="px-2 pb-2 text-sm">{error}</AppText>}
        </View>
      )}
    </View>
  )
}
