import Head from 'expo-router/head'
import { Wallet } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardHeight } from '@/hooks/use-keyboard-height'
import { computeScreenKeyboardPadding } from '@/lib/keyboard-avoidance'
import { AppScrollView, AppText, Card, IconTile } from '@/ui/primitives'

export function AuthForm({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const { keyboardHeight, windowShrink } = useKeyboardHeight()
  const keyboardPadding = computeScreenKeyboardPadding({
    keyboardHeight,
    bottomInset: insets.bottom,
    windowShrink,
    extraGap: 16,
    platform: Platform.OS,
  })

  return (
    <SafeAreaView className="flex-1 bg-background">
      <Head><title>{title} · Sổ Tiền</title></Head>
      <View
        className="flex-1"
        style={keyboardPadding > 0 ? { paddingBottom: keyboardPadding } : undefined}
      >
        <AppScrollView className="flex-1" contentContainerClassName="min-h-full justify-center px-5 py-8" keyboardShouldPersistTaps="handled">
          <View role="main" className="mx-auto w-full max-w-md gap-4">
            <View className="flex-row items-center justify-center gap-2.5">
              <IconTile icon={Wallet} tone="green" />
              <AppText className="text-xl font-extrabold tracking-tight">Sổ Tiền</AppText>
            </View>
            <Card className="gap-4 rounded-[24px] p-5 sm:p-6">
              <AppText accessibilityRole="header" aria-level={1} className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                {title}
              </AppText>
              {children}
            </Card>
          </View>
        </AppScrollView>
      </View>
    </SafeAreaView>
  )
}
