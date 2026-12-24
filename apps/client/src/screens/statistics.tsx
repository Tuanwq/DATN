import { View } from 'react-native'
import { CashFlowChart } from '@/components/native/cash-flow-chart'
import { categories, CategoryIcon } from '@/components/native/category'
import { FinanceState, PeriodSelect } from '@/components/native/finance-state'
import { useReportMonth } from '@/hooks/use-report-period'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { formatPercent, formatVnd } from '@/lib/format'
import { expenseByCategory, getCashFlow, transactionsForMonth } from '@/services/finance'
import type { FinanceSnapshot } from '@/types/finance'
import { AppText, Card, MutedText, PageHeading, PanelHeading, StatusBadge } from '@/ui/primitives'

function Statistics({ snapshot }: { snapshot: FinanceSnapshot }) {
  const [month, setMonth] = useReportMonth(snapshot)
  const { desktop, laptop } = useWindowLayout()
  const sideBySide = desktop || laptop
  const expenses = [...expenseByCategory(transactionsForMonth(snapshot.transactions, month))]
    .sort(([, first], [, second]) => second - first)
  const totalVnd = expenses.reduce((total, [, amount]) => total + amount, 0)
  const cardWidth = sideBySide ? 'flex-1' : ''

  return (
    <>
      <PageHeading title="Thống kê" badge={<StatusBadge label={`${expenses.length} danh mục`} />}>
        <PeriodSelect value={month} months={snapshot.months} onChange={setMonth} />
      </PageHeading>
      <View className={`gap-3 ${sideBySide ? 'flex-row items-start' : ''}`}>
        <CashFlowChart points={getCashFlow(snapshot, month)} className={cardWidth} />
        <Card className={`min-w-0 gap-3.5 p-4 ${cardWidth}`}>
          <PanelHeading
            title="Cơ cấu chi tiêu"
            badge={<StatusBadge label={formatVnd(totalVnd)} tone="rose" />}
          />
          {expenses.map(([categoryId, amountVnd]) => {
            const ratio = totalVnd > 0 ? amountVnd / totalVnd : 0
            const widthPercent = `${Math.min(100, Math.max(0, Math.round(ratio * 100)))}%` as const
            return (
              <View key={categoryId} className="gap-2 border-t border-border pt-3">
                <View className="flex-row items-center gap-2.5">
                  <CategoryIcon id={categoryId} />
                  <AppText className="min-w-0 flex-1 font-semibold">{categories[categoryId].label}</AppText>
                  <View className="items-end">
                    <AppText className="font-bold tabular-nums">{formatVnd(amountVnd)}</AppText>
                    <MutedText className="text-xs tabular-nums">{formatPercent(ratio)}</MutedText>
                  </View>
                </View>
                <View className="h-1.5 overflow-hidden rounded-full bg-input" aria-hidden>
                  <View className="h-full rounded-full bg-primary" style={{ width: widthPercent }} />
                </View>
              </View>
            )
          })}
        </Card>
      </View>
    </>
  )
}

export default function StatisticsPage() {
  return <FinanceState>{(snapshot) => <Statistics snapshot={snapshot} />}</FinanceState>
}
