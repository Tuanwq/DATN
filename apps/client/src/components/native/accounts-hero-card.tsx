import { Platform, Pressable, Text, View } from 'react-native'
import { Eye, EyeOff, Wallet } from 'lucide-react-native'
import { useTheme } from '@/hooks/use-appearance'
import { MASKED_VND } from '@/lib/accounts-view'
import { formatVnd } from '@/lib/format'
import { AppText } from '@/ui/primitives'

export function AccountsHeroCard({
  totalBalanceVnd,
  liquidBalanceVnd,
  savingsBalanceVnd,
  updatedMeta,
  hidden,
  onToggleHidden,
  wide,
}: {
  totalBalanceVnd: number
  liquidBalanceVnd: number
  savingsBalanceVnd: number
  updatedMeta: string
  hidden: boolean
  onToggleHidden: () => void
  wide: boolean
}) {
  const { colors } = useTheme()
  const MaskIcon = hidden ? Eye : EyeOff
  const radius = Platform.OS === 'android' ? 'rounded-[24px]' : 'rounded-[20px]'

  return (
    <View
      testID="accounts-hero-card"
      className={`${radius} border border-hero-border bg-hero ${
        wide
          ? 'w-full max-w-[680px] flex-row items-stretch justify-between gap-6 p-5'
          : 'w-full gap-4 p-4'
      }`}
    >
      <View className={wide ? 'min-w-0 flex-1 justify-between gap-3' : 'min-w-0 justify-between gap-3'}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Wallet size={16} color={colors['hero-income']} aria-hidden />
            <Text className="text-xs font-semibold text-hero-muted">Tổng số dư</Text>
          </View>
          <Pressable
            testID="btn-toggle-balance-mask"
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Hiện số dư' : 'Ẩn số dư'}
            onPress={onToggleHidden}
            className={`flex-row items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 active:opacity-75 ${
              wide ? 'min-h-8' : 'min-h-9'
            }`}
          >
            <MaskIcon size={12} color={colors['hero-muted']} aria-hidden />
            <Text className="text-xs font-semibold text-white">{hidden ? 'Hiện số' : 'Ẩn số'}</Text>
          </Pressable>
        </View>
        <AppText
          testID="hero-total-balance"
          tone="white"
          className="text-2xl font-extrabold tracking-tight tabular-nums text-white sm:text-3xl"
        >
          {hidden ? MASKED_VND : formatVnd(totalBalanceVnd)}
        </AppText>
        <Text testID="hero-updated-meta" className="text-xs tabular-nums text-hero-muted">
          {updatedMeta}
        </Text>
      </View>

      <View
        className={
          wide
            ? 'w-52 shrink-0 justify-between gap-3 border-l border-white/15 pl-6'
            : 'flex-row gap-4 border-t border-white/15 pt-3.5'
        }
      >
        <View className={wide ? 'min-w-0 gap-1' : 'min-w-0 flex-1 gap-1'}>
          <Text className="text-xs font-medium text-hero-muted">Tổng tiền</Text>
          <AppText
            testID="hero-liquid-balance"
            tone="white"
            className="text-lg font-extrabold tracking-tight tabular-nums text-white"
          >
            {hidden ? MASKED_VND : formatVnd(liquidBalanceVnd)}
          </AppText>
        </View>
        <View className={wide ? 'min-w-0 gap-1' : 'min-w-0 flex-1 gap-1'}>
          <Text className="text-xs font-medium text-hero-muted">Tiết kiệm</Text>
          <AppText
            testID="hero-savings-balance"
            tone="white"
            className="text-lg font-extrabold tracking-tight tabular-nums text-white"
          >
            {hidden ? MASKED_VND : formatVnd(savingsBalanceVnd)}
          </AppText>
        </View>
      </View>
    </View>
  )
}
