import { Link } from 'expo-router'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, PiggyBank } from 'lucide-react-native'
import { View } from 'react-native'
import { BudgetProgress } from '@/components/native/budget-progress'
import { CashFlowChart } from '@/components/native/cash-flow-chart'
import { BalanceCard, MetricCard } from '@/components/native/finance-cards'
import { FinanceState, PeriodSelect } from '@/components/native/finance-state'
import { OverviewHeading } from '@/components/native/overview-header'
import { TransactionList } from '@/components/native/transaction-list'
import { useReportMonth } from '@/hooks/use-report-period'
import { useWindowLayout } from '@/hooks/use-window-layout'
import { changePercent, getBudgetUsage, getCashFlow, summarizeTransactions, transactionsForMonth } from '@/services/finance'
import type { FinanceSnapshot } from '@/types/finance'
import { Button, Card, GridCell, PanelHeading, ResponsiveGrid, StatusBadge } from '@/ui/primitives'

function Overview({ snapshot }: { snapshot: FinanceSnapshot }) {
  const [month, setMonth] = useReportMonth(snapshot)
  const { table, desktop, laptop, columns } = useWindowLayout()
  const transactions = transactionsForMonth(snapshot.transactions, month)
  const flow = getCashFlow(snapshot, month)
  const previous = flow.at(-2)
  const { income, expense } = summarizeTransactions(transactions)
  const incomeChange = changePercent(income, previous?.income)
  const expenseChange = changePercent(expense, previous?.expense)
  const balanceVnd = snapshot.accounts.reduce((total, account) => total + account.balanceVnd, 0)
  const remainingVnd = income - expense

  return (
    <View className="gap-3.5">
      <OverviewHeading>
        <PeriodSelect value={month} months={snapshot.months} onChange={setMonth} />
      </OverviewHeading>
      <ResponsiveGrid>
        <GridCell columns={columns}>
          <BalanceCard balanceVnd={balanceVnd} accountCount={snapshot.accounts.length} asOfMonth={snapshot.latestMonth} />
        </GridCell>
        <GridCell columns={columns}>
          <MetricCard label="Thu nhập" amountVnd={income} icon={ArrowDownLeft} change={incomeChange} favorable={(incomeChange ?? 0) >= 0} />
        </GridCell>
        <GridCell columns={columns}>
          <MetricCard label="Chi tiêu" amountVnd={expense} icon={ArrowUpRight} tone="amber" change={expenseChange} favorable={(expenseChange ?? 0) <= 0} />
        </GridCell>
        <GridCell columns={columns}>
          <MetricCard
            label="Còn lại kỳ này"
            amountVnd={remainingVnd}
            icon={PiggyBank}
            tone={remainingVnd >= 0 ? 'green' : 'rose'}
          />
        </GridCell>
      </ResponsiveGrid>
      <View className={`gap-3 ${desktop || laptop ? 'flex-row' : ''}`}>
        <CashFlowChart points={flow} />
        <Card className="min-w-0 flex-1 gap-3.5 rounded-[18px] p-4">
          <PanelHeading title="Ngân sách">
            <Link href={{ pathname: '/ngan-sach', params: { thang: month } }} asChild>
              <Button label="Xem ngân sách" icon={ArrowRight} iconOnly variant="ghost" />
            </Link>
          </PanelHeading>
          <View className="gap-3.5">
            {getBudgetUsage(snapshot, month).slice(0, 3).map((budget) => <BudgetProgress key={budget.categoryId} {...budget} />)}
          </View>
        </Card>
      </View>
      <Card className="overflow-hidden rounded-[18px]">
        <View className="p-4">
          <PanelHeading title="Giao dịch gần đây" badge={<StatusBadge label={`${transactions.length} giao dịch`} />}>
            <Link href={{ pathname: '/giao-dich', params: { thang: month } }} asChild>
              <Button label="Xem giao dịch" icon={ArrowRight} />
            </Link>
          </PanelHeading>
        </View>
        <TransactionList transactions={transactions.slice(0, 5)} accounts={snapshot.accounts} compact table={table} />
      </Card>
    </View>
  )
}

export default function DashboardPage() {
  return <FinanceState>{(snapshot) => <Overview snapshot={snapshot} />}</FinanceState>
}
