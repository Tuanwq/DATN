import { Link, useFocusEffect } from 'expo-router'
import { Bell } from 'lucide-react-native'
import { useCallback, useState, type ReactNode } from 'react'
import { AppState, Platform, Pressable, View } from 'react-native'
import { usePersonalProfile } from '@/hooks/use-personal-profile'
import { getOverviewGreeting } from '@/lib/overview-header'
import { AppText, Button } from '@/ui/primitives'

export function OverviewHeaderActions({ onNotifications }: { onNotifications: () => void }) {
  const { identity: { avatarInitial } } = usePersonalProfile()

  return (
    <View className="shrink-0 flex-row items-center gap-1.5">
      <Button label="Thông báo" icon={Bell} iconOnly variant="outline" onPress={onNotifications} className="rounded-full" />
      <Link href="/ho-so" asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Mở hồ sơ cá nhân"
          className="h-11 w-11 shrink-0 items-center justify-center rounded-full active:opacity-75 focus:bg-muted"
        >
          <View className="h-9 w-9 items-center justify-center rounded-full border border-border bg-green-tile" aria-hidden>
            <AppText tone="selected" className="text-base font-bold">{avatarInitial}</AppText>
          </View>
        </Pressable>
      </Link>
    </View>
  )
}

export function OverviewHeading({ badge, compact = false, children }: {
  badge?: ReactNode
  compact?: boolean
  children?: ReactNode
}) {
  const { identity: { greetingName } } = usePersonalProfile()
  const [hour, setHour] = useState(() => new Date().getHours())

  useFocusEffect(useCallback(() => {
    function refreshGreeting() {
      setHour(new Date().getHours())
    }

    refreshGreeting()
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshGreeting()
    })
    if (Platform.OS === 'web') window.addEventListener('focus', refreshGreeting)
    return () => {
      appState?.remove()
      if (Platform.OS === 'web') window.removeEventListener('focus', refreshGreeting)
    }
  }, []))

  return (
    <View className="gap-3.5">
      <AppText className="text-2xl font-bold tracking-tight web:break-words">
        {getOverviewGreeting(hour, greetingName)}
      </AppText>
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="shrink flex-row flex-wrap items-center gap-2.5">
          <AppText
            accessibilityRole="header"
            aria-level={1}
            className={`font-extrabold tracking-tight ${compact ? 'text-2xl' : 'text-3xl md:text-4xl'}`}
          >
            Tổng quan
          </AppText>
          {badge}
        </View>
        {children}
      </View>
    </View>
  )
}
