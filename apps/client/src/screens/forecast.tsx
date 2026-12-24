import { ChartNoAxesCombined, TrendingDown, TrendingUp, Wallet } from 'lucide-react-native'
import { Text, View } from 'react-native'
import { categories, CategoryIcon } from '@/components/native/category'
import { MetricCard } from '@/components/native/finance-cards'
import { FinanceState } from '@/components/native/finance-state'
import { useTheme } from '@/hooks/use-appearance'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { formatMonth, formatVnd } from '@/lib/format'
import { summarizeTransactions, transactionsForMonth } from '@/services/finance'
import { AppText, Card, GridCell, PageHeading, PanelHeading, ResponsiveGrid, StatusBadge } from '@/ui/primitives'

export default function ForecastPage() {
  const { columns } = useWindowLayout()
  const { colors } = useTheme()
  const summaryColumns = columns >= 2 ? 2 : 1

  return (
    <FinanceState>{({ forecast, transactions, latestMonth }) => {
      const totalVnd = forecast.items.reduce((total, item) => total + item.estimateVnd, 0)
      const previousVnd = summarizeTransactions(transactionsForMonth(transactions, latestMonth)).expense
      const deltaVnd = totalVnd - previousVnd
      const projectedHigher = deltaVnd > 0

      return (
        <>
          <PageHeading
            title="Dự báo"
            badge={<StatusBadge label={formatMonth(forecast.month)} tone="blue" />}
          />
          {projectedHigher ? (
            <View className="flex-row items-center gap-2.5 rounded-2xl bg-amber-tile px-3.5 py-2.5">
              <TrendingUp size={16} color={colors['amber-ink']} aria-hidden />
              <Text className="flex-1 text-sm font-semibold tabular-nums text-amber-ink">
                Dự kiến tăng +{formatVnd(deltaVnd)} so với tháng trước
              </Text>
            </View>
          ) : (
            <View className="flex-row items-center gap-2 self-start rounded-full bg-nav-selected px-3.5 py-1.5">
              <TrendingDown size={15} color={colors['green-ink']} aria-hidden />
              <Text className="text-xs font-bold tabular-nums text-nav-ink">
                {deltaVnd === 0
                  ? 'Ổn định so với tháng trước'
                  : `Giảm ${formatVnd(Math.abs(deltaVnd))} so với tháng trước`}
              </Text>
            </View>
          )}
          <ResponsiveGrid>
            <GridCell columns={summaryColumns}>
              <MetricCard label="Chi tiêu dự kiến" amountVnd={totalVnd} icon={ChartNoAxesCombined} />
            </GridCell>
            <GridCell columns={summaryColumns}>
              <MetricCard label="Chi tiêu tháng trước" amountVnd={previousVnd} icon={Wallet} tone="blue" />
            </GridCell>
          </ResponsiveGrid>
          <Card className="gap-4 p-4">
            <PanelHeading
              title="Dự báo theo danh mục"
              badge={<StatusBadge label={`${forecast.items.length} danh mục`} />}
            />
            <ResponsiveGrid>
              {forecast.items.map(({ categoryId, estimateVnd }) => (
                <GridCell key={categoryId} columns={columns}>
                  <View className="flex-row items-center gap-2.5 rounded-[18px] border border-border bg-card-elevated p-3.5">
                    <CategoryIcon id={categoryId} />
                    <AppText className="min-w-0 flex-1 font-semibold" numberOfLines={1}>
                      {categories[categoryId].label}
                    </AppText>
                    <AppText className="font-bold tabular-nums">{formatVnd(estimateVnd)}</AppText>
                  </View>
                </GridCell>
              ))}
            </ResponsiveGrid>
          </Card>
        </>
      )
    }}</FinanceState>
  )
}
