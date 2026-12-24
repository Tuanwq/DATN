import { Text, View } from 'react-native'
import { categories, CategoryIcon } from '@/components/native/category'
import { formatPercent, formatVnd } from '@/lib/format'
import type { Budget } from '@/types/finance'
import { AppText, MutedText } from '@/ui/primitives'

export function BudgetProgress({ categoryId, limitVnd, spentVnd, detailed = false }: Budget & { spentVnd: number; detailed?: boolean }) {
  const usage = limitVnd > 0 ? spentVnd / limitVnd : 0
  const progress = Math.min(100, Math.round(usage * 100))
  const label = categories[categoryId].label
  const trackColor = usage >= 1 ? 'bg-danger' : usage >= 0.8 ? 'bg-warning' : 'bg-chart-income'
  const pillBg = usage >= 1 ? 'bg-rose-tile' : usage >= 0.8 ? 'bg-amber-tile' : 'bg-nav-selected'
  const pillText = usage >= 1 ? 'text-rose-ink' : usage >= 0.8 ? 'text-amber-ink' : 'text-nav-ink'

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2.5">
        <CategoryIcon id={categoryId} />
        <AppText className="flex-1 font-semibold">{label}</AppText>
        <View className={`rounded-full px-2 py-0.5 ${pillBg}`}>
          <Text className={`text-xs font-bold tabular-nums ${pillText}`}>{formatPercent(usage)}</Text>
        </View>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`Ngân sách ${label}`}
        accessibilityValue={{ min: 0, max: 100, now: progress, text: formatPercent(usage) }}
        className="relative h-2 overflow-hidden rounded-full bg-input"
      >
        <View className={`h-full rounded-full ${trackColor}`} style={{ width: `${progress}%` }} />
        <View testID="budget-threshold-80" className="absolute bottom-0 top-0 w-0.5 bg-foreground/35" style={{ left: '80%' }} aria-hidden />
      </View>
      {detailed && (
        <MutedText className="text-xs tabular-nums">
          <AppText className="font-semibold tabular-nums">{formatVnd(spentVnd)}</AppText> / {formatVnd(limitVnd)}
        </MutedText>
      )}
    </View>
  )
}
