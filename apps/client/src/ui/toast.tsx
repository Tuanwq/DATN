import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlertCircle, AlertTriangle, Check, Info, X, type LucideIcon } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'

export type ToastTone = 'success' | 'info' | 'warning' | 'danger'

export interface ToastOptions {
  tone: ToastTone
  title: string
  message?: string
  durationMs?: number
  action?: {
    label: string
    onPress: () => void
  }
}

interface ToastEntry extends ToastOptions {
  id: string
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => string
  dismissToast: (id: string) => void
}

const MAX_TOASTS = 3
const DEFAULT_DURATION_MS = 4200

const ToastContext = createContext<ToastContextValue | null>(null)

const toneIcons: Record<ToastTone, LucideIcon> = {
  success: Check,
  info: Info,
  warning: AlertTriangle,
  danger: AlertCircle,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors, themeStyle } = useTheme()
  const insets = useSafeAreaInsets()
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const seqRef = useRef(0)

  const clearTimer = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
  }, [])

  const dismissToast = useCallback((id: string) => {
    clearTimer(id)
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [clearTimer])

  const showToast = useCallback((options: ToastOptions) => {
    seqRef.current += 1
    const id = `toast-${Date.now()}-${seqRef.current}`
    const duration = options.durationMs ?? DEFAULT_DURATION_MS

    setToasts((prev) => {
      const next = [...prev, { ...options, id }]
      if (next.length > MAX_TOASTS) {
        const overflow = next.slice(0, next.length - MAX_TOASTS)
        for (const removed of overflow) {
          clearTimer(removed.id)
        }
        return next.slice(-MAX_TOASTS)
      }
      return next
    })

    if (duration > 0) {
      const timer = setTimeout(() => {
        timersRef.current.delete(id)
        setToasts((prev) => prev.filter((item) => item.id !== id))
      }, duration)
      timersRef.current.set(id, timer)
    }

    return id
  }, [clearTimer])

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer)
      }
      timersRef.current.clear()
    }
  }, [])

  const contextValue = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast])

  const toneStyles: Record<ToastTone, { border: string; tile: string; ink: string }> = {
    success: { border: colors.primary, tile: colors['nav-selected'], ink: colors['nav-ink'] },
    info: { border: colors.info, tile: colors['blue-tile'], ink: colors['blue-ink'] },
    warning: { border: colors.warning, tile: colors['amber-tile'], ink: colors['amber-ink'] },
    danger: { border: colors.danger, tile: colors['rose-tile'], ink: colors['rose-ink'] },
  }

  const stackStyle: ViewStyle = Platform.OS === 'web'
    ? { bottom: 16, right: 16, width: 360, maxWidth: '92%' }
    : { bottom: Math.max(96, insets.bottom + 88), left: 16, right: 16 }

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {toasts.length > 0 ? (
        <View
          pointerEvents="box-none"
          className="absolute inset-0 z-50 web:fixed"
          style={themeStyle}
        >
          <View
            pointerEvents="box-none"
            className="absolute gap-2"
            style={stackStyle}
            accessibilityLiveRegion="polite"
          >
            {toasts.map((toast) => {
              const Icon = toneIcons[toast.tone]
              const style = toneStyles[toast.tone]
              return (
                <Pressable
                  key={toast.id}
                  onPress={() => dismissToast(toast.id)}
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  className="flex-row items-center gap-3 rounded-2xl border bg-card px-3.5 py-3 active:opacity-90"
                  style={{ borderColor: style.border }}
                >
                  <View
                    className="h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: style.tile }}
                    aria-hidden
                  >
                    <Icon size={15} color={style.ink} />
                  </View>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text className="text-xs font-bold text-foreground">{toast.title}</Text>
                    {toast.message ? (
                      <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                        {toast.message}
                      </Text>
                    ) : null}
                  </View>
                  {toast.action ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={toast.action.label}
                      onPress={(event) => {
                        event.stopPropagation()
                        toast.action?.onPress()
                        dismissToast(toast.id)
                      }}
                      className="shrink-0 rounded-full px-2.5 py-1 active:opacity-80"
                      style={{ backgroundColor: style.tile }}
                    >
                      <Text className="text-xs font-bold" style={{ color: style.ink }}>
                        {toast.action.label}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Đóng thông báo"
                    onPress={(event) => {
                      event.stopPropagation()
                      dismissToast(toast.id)
                    }}
                    className="h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-muted active:opacity-75"
                  >
                    <X size={14} color={colors['muted-foreground']} />
                  </Pressable>
                </Pressable>
              )
            })}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('ToastProvider is required')
  return context
}
