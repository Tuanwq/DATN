import { Coins, Target, Wallet } from 'lucide-react-native'
import { View } from 'react-native'
import { BudgetProgress } from '@/components/native/budget-progress'
import { MetricCard } from '@/components/native/finance-cards'
import { FinanceState, PeriodSelect } from '@/components/native/finance-state'
import { useReportMonth } from '@/hooks/use-report-period'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { getBudgetUsage } from '@/services/finance'
import type { FinanceSnapshot } from '@/types/finance'
import { Card, GridCell, PageHeading, PanelHeading, ResponsiveGrid, StatusBadge } from '@/ui/primitives'

function Budgets({ snapshot }: { snapshot: FinanceSnapshot }) {
  const [month, setMonth] = useReportMonth(snapshot)
  const { columns } = useWindowLayout()
  const budgets = getBudgetUsage(snapshot, month)
  const limitVnd = budgets.reduce((total, budget) => total + budget.limitVnd, 0)
  const spentVnd = budgets.reduce((total, budget) => total + budget.spentVnd, 0)
  const overBudget = spentVnd > limitVnd
  const summaryColumns = columns >= 3 ? 3 : columns

  return (
    <>
      <PageHeading title="Ngân sách" badge={<StatusBadge label={`${budgets.length} danh mục`} />}>
        <PeriodSelect value={month} months={snapshot.months} onChange={setMonth} />
      </PageHeading>
      <ResponsiveGrid>
        <GridCell columns={summaryColumns}>
          <MetricCard label="Tổng hạn mức" amountVnd={limitVnd} icon={Target} />
        </GridCell>
        <GridCell columns={summaryColumns}>
          <MetricCard label="Đã chi trong danh mục" amountVnd={spentVnd} icon={Coins} tone="amber" />
        </GridCell>
        <GridCell columns={summaryColumns} span={summaryColumns === 2 ? 2 : 1}>
          <MetricCard
            label={overBudget ? 'Vượt hạn mức' : 'Còn lại'}
            amountVnd={Math.abs(limitVnd - spentVnd)}
            icon={Wallet}
            tone={overBudget ? 'rose' : 'blue'}
          />
        </GridCell>
      </ResponsiveGrid>
      <Card className="gap-4 p-4">
        <PanelHeading
          title="Hạn mức theo danh mục"
          badge={<StatusBadge label={overBudget ? 'Vượt hạn mức' : 'Trong hạn mức'} tone={overBudget ? 'rose' : 'green'} />}
        />
        <ResponsiveGrid>
          {budgets.map((budget) => (
            <GridCell key={budget.categoryId} columns={columns}>
              <View className="rounded-[18px] border border-border bg-card-elevated p-3.5">
                <BudgetProgress {...budget} detailed />
              </View>
            </GridCell>
          ))}
        </ResponsiveGrid>
      </Card>
    </>
  )
}

export default function BudgetsPage() {
  return <FinanceState>{(snapshot) => <Budgets snapshot={snapshot} />}</FinanceState>
}
