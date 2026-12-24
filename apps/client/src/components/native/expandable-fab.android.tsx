import { Camera, PencilLine, Plus, ScanLine } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useTheme } from '@/hooks/use-appearance'
import { AppText } from '@/ui/primitives'

export const quickActions = [
  {
    id: 'receipt',
    label: 'Chụp hóa đơn',
    icon: ScanLine,
    previewMessage: 'Tính năng chụp hóa đơn chưa được kết nối.',
  },
  {
    id: 'record',
    label: 'Ghi thu/chi',
    icon: PencilLine,
    previewMessage: 'Tính năng ghi thu/chi nhanh chưa được kết nối.',
  },
  {
    id: 'camera',
    label: 'Chụp ảnh nhanh',
    icon: Camera,
    previewMessage: 'Tính năng chụp ảnh nhanh chưa được kết nối.',
  },
] as const

export type QuickAction = typeof quickActions[number]['id']

const buttonSize = 54
const sideActionRise = 80
const centerActionRise = 126
const sideInset = 16
const gapBetweenActions = 10

function animateAction(progress: number, distance: number, rise: number) {
  'worklet'
  const angle = progress * Math.PI / 2
  return {
    opacity: progress,
    transform: [
      { translateX: distance * Math.sin(angle) },
      { translateY: -rise * (1 - Math.cos(angle)) },
      { scale: 0.46 + 0.54 * progress },
    ],
  }
}

export function ExpandableFab({ isOpen, onOpenChange, onAction, centerFromBottom }: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onAction: (action: QuickAction) => void
  centerFromBottom: number
}) {
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const { left, right } = useSafeAreaInsets()
  const availableWidth = width - left - right
  const actionWidth = Math.max(0, Math.min(112, (availableWidth - sideInset * 2 - gapBetweenActions * 2) / 3))
  const actionDistance = actionWidth + gapBetweenActions
  const buttonBottom = centerFromBottom - buttonSize / 2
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
      duration: isOpen ? 240 : 190,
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

  const scrimMotion = useAnimatedStyle(() => ({ opacity: progress.value * 0.55 }))
  const iconMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 45}deg` }] }))
  const actionMotion = {
    receipt: useAnimatedStyle(() => animateAction(progress.value, -actionDistance, sideActionRise)),
    record: useAnimatedStyle(() => animateAction(progress.value, 0, centerActionRise)),
    camera: useAnimatedStyle(() => animateAction(progress.value, actionDistance, sideActionRise)),
  }
  const isMenuVisible = isOpen || keepMenuMounted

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
          <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimMotion]} pointerEvents="none" />
        </Pressable>
      )}

      <View style={[styles.centeredTrigger, { bottom: buttonBottom }]} pointerEvents="box-none">
        <View style={[styles.triggerShadow, { backgroundColor: colors.fab }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isOpen ? 'Đóng thao tác nhanh' : 'Mở thao tác nhanh'}
            aria-expanded={isOpen}
            onPress={() => onOpenChange(!isOpen)}
            android_ripple={{ color: '#00000024', borderless: false }}
            className="rounded-full active:opacity-90"
            style={[styles.trigger, { backgroundColor: colors.fab }]}
          >
            <Animated.View style={iconMotion}>
              <Plus size={26} strokeWidth={2.6} color={colors['fab-ink']} aria-hidden />
            </Animated.View>
          </Pressable>
        </View>
      </View>

      {isMenuVisible && quickActions.map(({ id, label, icon: Icon }) => (
        <Animated.View
          key={id}
          style={[
            styles.action,
            { width: actionWidth, marginLeft: -actionWidth / 2, bottom: buttonBottom },
            actionMotion[id],
          ]}
          pointerEvents={isOpen ? 'auto' : 'none'}
          aria-hidden={!isOpen}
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
            className="items-center justify-center gap-1.5 rounded-2xl border border-border bg-card-elevated px-2 py-2.5 active:opacity-75"
            style={styles.actionButton}
          >
            <View className="h-9 w-9 items-center justify-center rounded-full bg-nav-selected" aria-hidden>
              <Icon size={19} color={colors['nav-ink']} aria-hidden />
            </View>
            <AppText className="text-center text-xs font-bold" numberOfLines={2}>
              {label}
            </AppText>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: '#080f0b' },
  centeredTrigger: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1,
  },
  action: { position: 'absolute', left: '50%' },
  actionButton: {
    minHeight: 80,
    elevation: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  triggerShadow: {
    width: buttonSize,
    height: buttonSize,
    borderRadius: buttonSize / 2,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  trigger: {
    width: buttonSize,
    height: buttonSize,
    borderRadius: buttonSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
})
