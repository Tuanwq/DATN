import type { ReactNode } from 'react'
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'
import { useKeyboardHeight } from '@/hooks/use-keyboard-height'
import { computeBottomSheetKeyboardLayout } from '@/lib/keyboard-avoidance'
import { AppScrollView, AppText } from '@/ui/primitives'

export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const { colors, themeStyle } = useTheme()
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { keyboardHeight } = useKeyboardHeight()
  if (!open) return null

  const isWeb = Platform.OS === 'web'
  const sheetLayout = computeBottomSheetKeyboardLayout({
    windowHeight: height,
    keyboardHeight,
    topInset: insets.top,
    maxHeightRatio: 0.85,
    platform: Platform.OS,
  })

  return (
    <Modal
      transparent
      visible
      aria-label={title}
      onRequestClose={onClose}
      animationType={isWeb ? 'fade' : 'slide'}
      statusBarTranslucent
    >
      <View
        className={isWeb ? 'flex-1 items-center justify-center px-4' : 'flex-1 justify-end'}
        style={[
          themeStyle,
          !isWeb ? { paddingBottom: sheetLayout.paddingBottom } : undefined,
        ]}
      >
        <Pressable
          className="absolute inset-0 bg-black/45"
          onPress={onClose}
          accessible={false}
          focusable={false}
          aria-hidden
        />
        {isWeb ? (
          <View
            className="w-full max-w-md rounded-[24px] border border-border bg-card p-5"
            style={{ maxHeight: height * 0.8 }}
          >
            <View className="mb-3 flex-row items-center justify-between gap-2 border-b border-divider pb-3">
              <AppText accessibilityRole="header" aria-level={2} className="shrink text-lg font-bold">
                {title}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng"
                onPress={onClose}
                className="min-h-12 w-12 items-center justify-center rounded-full hover:bg-muted active:opacity-75"
              >
                <X size={18} color={colors.foreground} aria-hidden />
              </Pressable>
            </View>
            <AppScrollView keyboardShouldPersistTaps="handled">{children}</AppScrollView>
          </View>
        ) : (
          <View
            className="rounded-t-[28px] border-x border-t border-border bg-card px-4 pt-3"
            style={{
              maxHeight: sheetLayout.sheetMaxHeight,
              paddingBottom: sheetLayout.isKeyboardVisible ? 16 : Math.max(insets.bottom, 24),
            }}
          >
            <View className="mb-3 items-center" aria-hidden>
              <View className="h-1 w-10 rounded-full bg-border" />
            </View>
            <View className="mb-3 flex-row items-center justify-between gap-2 border-b border-divider pb-2.5">
              <AppText accessibilityRole="header" aria-level={2} className="shrink text-lg font-bold">
                {title}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đóng"
                onPress={onClose}
                className="min-h-12 w-12 items-center justify-center rounded-full hover:bg-muted active:opacity-75"
              >
                <X size={18} color={colors.foreground} aria-hidden />
              </Pressable>
            </View>
            <AppScrollView keyboardShouldPersistTaps="handled">{children}</AppScrollView>
          </View>
        )}
      </View>
    </Modal>
  )
}
