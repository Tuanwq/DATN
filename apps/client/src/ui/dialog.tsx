import type { ReactNode } from 'react'
import { Modal, Pressable, View, useWindowDimensions } from 'react-native'
import { AlertTriangle, X, type LucideIcon } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'
import { AppScrollView, AppText, Button, Card, IconTile, MutedText, type Tone } from '@/ui/primitives'

export function Dialog({
  title,
  open,
  onClose,
  tone = 'default',
  headerIcon,
  children,
}: {
  title: string
  open: boolean
  onClose: () => void
  tone?: 'default' | 'danger' | 'warning'
  headerIcon?: LucideIcon
  children: ReactNode
}) {
  const { themeStyle } = useTheme()
  const { height } = useWindowDimensions()
  if (!open) return null

  const borderClass = tone === 'danger' ? 'border-danger' : tone === 'warning' ? 'border-warning' : ''
  const iconTone: Tone = tone === 'danger' ? 'rose' : tone === 'warning' ? 'amber' : 'green'

  return (
    <Modal transparent visible aria-label={title} onRequestClose={onClose} animationType="fade">
      <View className="flex-1 items-center justify-center px-4" style={themeStyle}>
        <Pressable className="absolute inset-0 bg-black/45" onPress={onClose} accessible={false} focusable={false} aria-hidden />
        <Card className={`w-full max-w-md rounded-[24px] p-5 ${borderClass}`} style={{ maxHeight: height * 0.8 }}>
          <View className="mb-3 flex-row items-center justify-between gap-2 border-b border-divider pb-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
              {headerIcon && <IconTile icon={headerIcon} tone={iconTone} />}
              <AppText accessibilityRole="header" aria-level={2} className="shrink text-lg font-bold">{title}</AppText>
            </View>
            <Button label="Đóng" icon={X} iconOnly variant="ghost" onPress={onClose} />
          </View>
          <AppScrollView keyboardShouldPersistTaps="handled">{children}</AppScrollView>
        </Card>
      </View>
    </Modal>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Giữ lại',
  confirmTestID,
  loading = false,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  confirmTestID?: string
  loading?: boolean
  error?: string | null
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} title={title} tone="danger" headerIcon={AlertTriangle} onClose={onClose}>
      <View className="gap-4">
        <MutedText className="text-sm leading-5">{message}</MutedText>
        {error ? <AppText tone="danger" accessibilityRole="alert" className="text-sm font-medium">{error}</AppText> : null}
        <View className="flex-row items-center justify-end gap-2 pt-1">
          <Button label={cancelLabel} variant="outline" onPress={onClose} disabled={loading} />
          <Button
            label={confirmLabel}
            variant="dangerSolid"
            testID={confirmTestID}
            onPress={onConfirm}
            disabled={loading}
          />
        </View>
      </View>
    </Dialog>
  )
}
