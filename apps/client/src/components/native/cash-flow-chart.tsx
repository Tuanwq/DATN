import { View } from 'react-native'
import { formatMonth, formatVnd, shortMonth } from '@/lib/format'
import type { MonthKey } from '@/types/finance'
import { Card, MutedText, PanelHeading } from '@/ui/primitives'

interface CashFlowPoint {
  month: MonthKey
  income: number
  expense: number
}

const CHART_HEIGHT = 168

export function CashFlowChart({ points, className = 'flex-1' }: { points: CashFlowPoint[]; className?: string }) {
  const largestVnd = Math.max(0, ...points.flatMap(({ income, expense }) => [income, expense]))
  const step = Math.max(5, Math.ceil(largestVnd / 15_000_000) * 5)
  const ceilingVnd = step * 3 * 1_000_000
  const summary = points.map(({ month, income, expense }) => (
    `${formatMonth(month)}, thu ${formatVnd(income)}, chi ${formatVnd(expense)}`
  )).join('. ')

  return (
    <Card className={`min-w-0 gap-4 rounded-[18px] p-4 ${className}`}>
      <PanelHeading title="Dòng tiền" />
      <View className="flex-row flex-wrap items-center gap-4">
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-chart-income" />
          <MutedText className="text-xs font-medium">Thu nhập</MutedText>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-chart-expense" />
          <MutedText className="text-xs font-medium">Chi tiêu</MutedText>
        </View>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={summary}>
        <View className="relative pt-2" aria-hidden>
          {[step * 3, step * 2, step, 0].map((value, index) => (
            <View key={value} className="absolute inset-x-0 flex-row items-center gap-1" style={{ top: index * CHART_HEIGHT / 3 }}>
              <MutedText className="w-10 text-xs tabular-nums">{value ? `${value} tr` : '0'}</MutedText>
              <View className="flex-1 border-t border-divider" />
            </View>
          ))}
          <View className="ml-11 flex-row">
            {points.map(({ month, income, expense }) => (
              <View key={month} className="min-w-0 flex-1 items-center gap-2">
                <View className="w-full flex-row items-end justify-center gap-1.5" style={{ height: CHART_HEIGHT }}>
                  <View
                    className="w-1/4 max-w-7 rounded-t-md bg-chart-income"
                    style={{ height: ceilingVnd ? Math.max(income > 0 ? 4 : 0, income / ceilingVnd * CHART_HEIGHT) : 0 }}
                  />
                  <View
                    className="w-1/4 max-w-7 rounded-t-md bg-chart-expense"
                    style={{ height: ceilingVnd ? Math.max(expense > 0 ? 4 : 0, expense / ceilingVnd * CHART_HEIGHT) : 0 }}
                  />
                </View>
                <MutedText className="text-xs font-medium tabular-nums">{shortMonth(month)}</MutedText>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Card>
  )
}
