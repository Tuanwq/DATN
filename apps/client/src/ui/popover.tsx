import { useRef, useState } from 'react'
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native'
import { Ellipsis, type LucideIcon } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'
import { BottomSheet } from '@/ui/bottom-sheet'

export interface PopoverItem {
  id: string
  label: string
  icon?: LucideIcon
  tone?: 'default' | 'primary' | 'edit' | 'warning' | 'danger'
  disabled?: boolean
  testID?: string
  onPress: () => void
}

const MENU_WIDTH = 220

export function Popover({
  label,
  items,
  testID,
}: {
  label: string
  items: readonly PopoverItem[]
  testID?: string
}) {
  const { colors, themeStyle } = useTheme()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<View>(null)

  const close = () => setOpen(false)

  const openMenu = () => {
    if (Platform.OS === 'web' && triggerRef.current?.measureInWindow) {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        const estimatedHeight = items.length * 44 + 16
        const left = Math.max(12, Math.min(x + width - MENU_WIDTH, windowWidth - MENU_WIDTH - 12))
        const top = Math.max(12, Math.min(y + height + 6, windowHeight - estimatedHeight - 12))
        setAnchor({ top, left })
        setOpen(true)
      })
      return
    }
    setAnchor(null)
    setOpen(true)
  }

  const getToneColor = (tone: PopoverItem['tone'] = 'default') => {
    switch (tone) {
      case 'primary':
        return colors['nav-ink']
      case 'edit':
        return colors['blue-ink']
      case 'warning':
        return colors['amber-ink']
      case 'danger':
        return colors['rose-ink']
      default:
        return colors.foreground
    }
  }

  const handleSelect = (item: PopoverItem) => {
    if (item.disabled) return
    close()
    item.onPress()
  }

  return (
    <View ref={triggerRef} collapsable={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        testID={testID}
        onPress={openMenu}
        className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted active:opacity-75"
      >
        <Ellipsis size={17} color={colors.foreground} aria-hidden />
      </Pressable>

      {Platform.OS !== 'web' ? (
        <BottomSheet open={open} title={label} onClose={close}>
          <View className="gap-1.5">
            {items.map((item) => {
              const Icon = item.icon
              const ink = getToneColor(item.tone)
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  testID={item.testID}
                  disabled={item.disabled}
                  onPress={() => handleSelect(item)}
                  className={`min-h-12 flex-row items-center gap-3 rounded-2xl px-3.5 hover:bg-muted active:opacity-75 ${
                    item.disabled ? 'opacity-45' : ''
                  }`}
                >
                  {Icon ? <Icon size={18} color={ink} aria-hidden /> : null}
                  <Text className="text-sm font-semibold" style={{ color: ink }}>
                    {item.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </BottomSheet>
      ) : open ? (
        <Modal transparent visible animationType="fade" aria-label={label} onRequestClose={close}>
          <View className="flex-1" style={themeStyle}>
            <Pressable
              className="absolute inset-0"
              onPress={close}
              accessible={false}
              focusable={false}
              aria-hidden
            />
            <View
              className="z-30 rounded-2xl border border-border bg-card p-1.5"
              style={
                anchor
                  ? { position: 'absolute', top: anchor.top, left: anchor.left, width: MENU_WIDTH }
                  : { position: 'absolute', top: 72, right: 16, width: MENU_WIDTH }
              }
            >
              {items.map((item) => {
                const Icon = item.icon
                const ink = getToneColor(item.tone)
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    testID={item.testID}
                    disabled={item.disabled}
                    onPress={() => handleSelect(item)}
                    className={`min-h-10 flex-row items-center gap-2.5 rounded-xl px-3 hover:bg-muted active:opacity-75 ${
                      item.disabled ? 'opacity-45' : ''
                    }`}
                  >
                    {Icon ? <Icon size={16} color={ink} aria-hidden /> : null}
                    <Text className="text-xs font-semibold" style={{ color: ink }}>
                      {item.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  )
}
