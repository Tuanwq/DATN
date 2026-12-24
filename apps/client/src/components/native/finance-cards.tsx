import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Wallet, type LucideIcon } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'
import { formatPercent, formatVnd, shortMonth } from '@/lib/format'
import type { MonthKey } from '@/types/finance'
import { AppText, Card, IconTile, MutedText, type Tone } from '@/ui/primitives'

export function BalanceCard({ balanceVnd, accountCount, asOfMonth, hideable = true }: {
  balanceVnd: number
  accountCount: number
  asOfMonth: MonthKey
  hideable?: boolean
}) {
  const { colors } = useTheme()
  const [hidden, setHidden] = useState(false)
  const MaskIcon = hidden ? Eye : EyeOff

  return (
    <View className="min-w-0 flex-1 justify-between gap-3 rounded-[20px] border border-hero-border bg-hero p-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Wallet size={16} color={colors['hero-income']} aria-hidden />
          <Text className="text-xs font-semibold text-hero-muted">Tổng số dư</Text>
          {hideable && (
            <Pressable
              testID="btn-toggle-balance-mask"
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Hiện số dư' : 'Ẩn số dư'}
              onPress={() => setHidden((prev) => !prev)}
              className="flex-row items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 active:opacity-75"
            >
              <MaskIcon size={12} color={colors['hero-muted']} aria-hidden />
              <Text className="text-xs font-semibold text-white">{hidden ? 'Hiện số' : 'Ẩn số'}</Text>
            </Pressable>
          )}
        </View>
        <View className="rounded-full bg-white/10 px-2.5 py-1">
          <Text className="text-xs font-semibold tabular-nums text-hero-income">{accountCount} ví</Text>
        </View>
      </View>
      <AppText tone="white" className="text-2xl font-extrabold tracking-tight tabular-nums text-white sm:text-3xl">
        {hidden ? '•••••••• ₫' : formatVnd(balanceVnd)}
      </AppText>
      <Text className="text-xs tabular-nums text-hero-muted">
        Cuối {shortMonth(asOfMonth)}/{asOfMonth.split('-')[0]}
      </Text>
    </View>
  )
}

export function MetricCard({ label, amountVnd, icon, tone = 'green', change, favorable }: {
  label: string
  amountVnd: number
  icon: LucideIcon
  tone?: Tone
  change?: number | null
  favorable?: boolean
}) {
  const { colors } = useTheme()
  const ChangeIcon = (change ?? 0) >= 0 ? ArrowUpRight : ArrowDownLeft

  return (
    <Card className="min-w-0 flex-1 justify-between gap-2.5 rounded-[18px] p-4">
      <View className="flex-row items-center gap-2">
        <IconTile icon={icon} tone={tone} />
        <MutedText className="shrink font-semibold">{label}</MutedText>
      </View>
      <AppText className="text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">{formatVnd(amountVnd)}</AppText>
      {change != null && (
        <View className="flex-row flex-wrap items-center gap-2">
          <View className={`flex-row items-center gap-1 rounded-full px-2.5 py-0.5 ${favorable ? 'bg-nav-selected' : 'bg-rose-tile'}`}>
            <ChangeIcon size={13} color={favorable ? colors.positive : colors.danger} aria-hidden />
            <Text className={`text-xs font-bold tabular-nums ${favorable ? 'text-positive' : 'text-danger'}`}>
              {formatPercent(Math.abs(change))}
            </Text>
          </View>
          <MutedText className="text-xs">so với tháng trước</MutedText>
        </View>
      )}
    </Card>
  )
}
