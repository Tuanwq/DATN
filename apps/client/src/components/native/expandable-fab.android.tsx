import { Camera, PencilLine, Plus, ScanLine } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useTheme } from '@/hooks/use-appearance'
import {
  ANDROID_QUICK_ACTIONS,
  computeAndroidNavGeometry,
  type AndroidQuickActionId,
} from '@/lib/android-nav-layout'
import { AppText } from '@/ui/primitives'

const actionIcons = {
  record: PencilLine,
  receipt: ScanLine,
  camera: Camera,
} as const

export const quickActions = ANDROID_QUICK_ACTIONS.map((action) => ({
  ...action,
  icon: actionIcons[action.id],
}))

export type QuickAction = AndroidQuickActionId

function animateVerticalAction(progress: number, index: number) {
  'worklet'
  const start = index * 0.08
  const span = 1 - start
  const local = Math.max(0, Math.min(1, (progress - start) / span))
  const riseOffset = 18 + index * 10
  return {
    opacity: local,
    transform: [
      { translateY: (1 - local) * riseOffset },
      { scale: 0.92 + 0.08 * local },
    ],
  }
}

export function ExpandableFab({ isOpen, onOpenChange, onAction }: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onAction: (action: QuickAction) => void
}) {
  const { colors, resolvedTheme } = useTheme()
  const { width } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const geometry = computeAndroidNavGeometry({
    viewportWidth: width,
    safeLeft: left,
    safeRight: right,
  })
  const progress = useSharedValue(0)
  const [keepMenuMounted, setKeepMenuMounted] = useState(false)
  const animationId = useRef(0)

  const finishClosing = useCallback((id: number) => {
    if (id === animationId.current) setKeepMenuMounted(false)
  }, [])

  useEffect(() => {
    const id = ++animationId.current
    if (isOpen) setKeepMenuMounted(true)
    progress.value = withTiming(Number(isOpen), {
      duration: isOpen ? 220 : 170,
      easing: isOpen ? Easing.out(Easing.cubic) : Easing.inOut(Easing.quad),
    }, (finished) => {
      if (finished && !isOpen) scheduleOnRN(finishClosing, id)
    })
    return () => {
      animationId.current++
      cancelAnimation(progress)
    }
  }, [finishClosing, isOpen, progress])

  useEffect(() => {
    if (!isOpen) return
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      onOpenChange(false)
      return true
    })
    return () => listener.remove()
  }, [isOpen, onOpenChange])

  const { panHandlers } = useMemo(() => {
    let startY = 0
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: ({ nativeEvent }) => {
        startY = nativeEvent.pageY
        return false
      },
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => isOpen && dy > 7 && dy > Math.abs(dx),
      onPanResponderRelease: ({ nativeEvent }, { vy }) => {
        const distance = nativeEvent.pageY - startY
        if (distance >= 24 || (distance >= 10 && vy > 0.45)) onOpenChange(false)
      },
    })
  }, [isOpen, onOpenChange])

  const scrimMotion = useAnimatedStyle(() => ({ opacity: progress.value * 0.48 }))
  const iconMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 45}deg` }] }))
  const actionMotion: Record<QuickAction, ReturnType<typeof useAnimatedStyle>> = {
    record: useAnimatedStyle(() => animateVerticalAction(progress.value, 0)),
    receipt: useAnimatedStyle(() => animateVerticalAction(progress.value, 1)),
    camera: useAnimatedStyle(() => animateVerticalAction(progress.value, 2)),
  }
  const isMenuVisible = isOpen || keepMenuMounted
  const isDark = resolvedTheme === 'dark'
  const fabRadius = geometry.fabSize / 2
  const pillRadius = geometry.actionHeight / 2

  return (
    <View {...panHandlers} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {isMenuVisible && (
        <Pressable
          style={StyleSheet.absoluteFill}
          pointerEvents={isOpen ? 'auto' : 'none'}
          disabled={!isOpen}
          accessible={false}
          focusable={false}
          aria-hidden
          onPress={() => onOpenChange(false)}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: isDark ? '#000000' : '#08120c' },
              scrimMotion,
            ]}
            pointerEvents="none"
          />
        </Pressable>
      )}

      {isMenuVisible && quickActions.map(({ id, label, icon: Icon }, index) => {
        const isPrimary = id === 'record'
        return (
          <Animated.View
            key={id}
            style={[
              styles.actionContainer,
              {
                right: geometry.rightInset,
                bottom: geometry.actionBottoms[index],
                maxWidth: geometry.actionMaxWidth,
              },
              actionMotion[id],
            ]}
            pointerEvents={isOpen ? 'auto' : 'none'}
            aria-hidden={!isOpen}
          >
            <View
              style={[
                styles.actionPillShadow,
                {
                  height: geometry.actionHeight,
                  borderRadius: pillRadius,
                  backgroundColor: colors['card-elevated'],
                  borderColor: isPrimary ? colors.primary : colors.border,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={!isOpen}
                focusable={isOpen}
                pointerEvents={isOpen ? 'auto' : 'none'}
                onPress={() => {
                  onOpenChange(false)
                  onAction(id)
                }}
                android_ripple={{ color: isDark ? '#ffffff1a' : '#00000014', borderless: false }}
                className="h-full flex-row items-center gap-2.5 pl-4 pr-2 active:opacity-80"
                style={[styles.actionButton, { borderRadius: pillRadius }]}
              >
                <AppText
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                  className={`shrink text-sm ${isPrimary ? 'font-bold' : 'font-semibold'}`}
                >
                  {label}
                </AppText>
                <View
                  className="h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: isPrimary ? colors.primary : colors['nav-selected'],
                  }}
                  aria-hidden
                >
                  <Icon
                    size={16}
                    strokeWidth={2.2}
                    color={isPrimary ? colors['primary-foreground'] : colors['nav-ink']}
                    aria-hidden
                  />
                </View>
              </Pressable>
            </View>
          </Animated.View>
        )
      })}

      <View
        style={[
          styles.triggerAnchor,
          { right: geometry.rightInset, bottom: geometry.fabBottom },
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.triggerShadow,
            {
              width: geometry.fabSize,
              height: geometry.fabSize,
              borderRadius: fabRadius,
              backgroundColor: colors.fab,
              borderColor: isDark ? colors['primary-hover'] : colors.primary,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isOpen ? 'Đóng thao tác nhanh' : 'Mở thao tác nhanh'}
            aria-expanded={isOpen}
            onPress={() => onOpenChange(!isOpen)}
            android_ripple={{ color: '#00000024', borderless: false }}
            className="rounded-full active:opacity-90"
            style={[
              styles.trigger,
              {
                width: geometry.fabSize,
                height: geometry.fabSize,
                borderRadius: fabRadius,
                backgroundColor: colors.fab,
              },
            ]}
          >
            <Animated.View style={iconMotion}>
              <Plus size={25} strokeWidth={2.6} color={colors['fab-ink']} aria-hidden />
            </Animated.View>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  triggerAnchor: {
    position: 'absolute',
    zIndex: 2,
  },
  actionContainer: {
    position: 'absolute',
    zIndex: 2,
    alignItems: 'flex-end',
  },
  actionPillShadow: {
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  actionButton: {
    overflow: 'hidden',
  },
  triggerShadow: {
    borderWidth: 1,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  trigger: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
})
