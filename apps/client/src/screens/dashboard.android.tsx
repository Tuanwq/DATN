import { Link } from 'expo-router'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Eye, EyeOff } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { categories } from '@/components/native/category'
import { FinanceState, PeriodSelect } from '@/components/native/finance-state'
import { OverviewHeading } from '@/components/native/overview-header'
import { TransactionList } from '@/components/native/transaction-list'
import { useTheme } from '@/hooks/use-appearance'
import { useReportMonth } from '@/hooks/use-report-period'
import { formatPercent, formatVnd } from '@/lib/format'
import { getBudgetUsage, summarizeTransactions, transactionsForMonth } from '@/services/finance'
import type { FinanceSnapshot } from '@/types/finance'
import { AppText, Button, Card } from '@/ui/primitives'

function MonthTotal({ label, amountVnd, type, masked = false }: { label: string; amountVnd: number; type: 'income' | 'expense'; masked?: boolean }) {
  const { colors } = useTheme()
  const Icon = type === 'income' ? ArrowDownLeft : ArrowUpRight
  const color = type === 'income' ? colors['hero-income'] : colors['hero-expense']

  return (
    <View className="min-w-0 flex-1 gap-1.5">
      <View className="flex-row items-center gap-1.5">
        <Icon size={16} color={color} aria-hidden />
        <Text className="shrink text-xs font-medium text-hero-muted">{label}</Text>
      </View>
      <Text className="text-base font-bold tabular-nums" style={{ color }}>
        {masked ? '•••••••• ₫' : formatVnd(amountVnd)}
      </Text>
    </View>
  )
}

function Overview({ snapshot }: { snapshot: FinanceSnapshot }) {
  const { colors } = useTheme()
  const [month, setMonth] = useReportMonth(snapshot)
  const [balanceHidden, setBalanceHidden] = useState(false)
  const transactions = transactionsForMonth(snapshot.transactions, month)
  const { income, expense } = summarizeTransactions(transactions)
  const budgets = getBudgetUsage(snapshot, month).slice(0, 3)
  const balanceVnd = snapshot.accounts.reduce((total, account) => total + account.balanceVnd, 0)
  const MaskIcon = balanceHidden ? Eye : EyeOff

  return (
    <>
      <OverviewHeading compact>
        <PeriodSelect value={month} months={snapshot.months} onChange={setMonth} />
      </OverviewHeading>

      <View className="gap-5 rounded-[24px] border border-hero-border bg-hero p-5">
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-sm font-semibold text-hero-muted">Tổng tài sản</Text>
            <Pressable
              testID="btn-toggle-balance-mask"
              accessibilityRole="button"
              accessibilityLabel={balanceHidden ? 'Hiện số dư' : 'Ẩn số dư'}
              onPress={() => setBalanceHidden((prev) => !prev)}
              className="flex-row items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 active:opacity-75"
            >
              <MaskIcon size={13} color={colors['hero-muted']} aria-hidden />
              <Text className="text-xs font-semibold text-white">{balanceHidden ? 'Hiện số' : 'Ẩn số'}</Text>
            </Pressable>
          </View>
          <AppText tone="white" className="text-[32px] font-extrabold tracking-tight tabular-nums">
            {balanceHidden ? '•••••••• ₫' : formatVnd(balanceVnd)}
          </AppText>
        </View>
        <View className="flex-row gap-4 border-t border-hero-border pt-4">
          <MonthTotal label="Thu nhập" amountVnd={income} type="income" masked={balanceHidden} />
          <MonthTotal label="Chi tiêu" amountVnd={expense} type="expense" masked={balanceHidden} />
        </View>
      </View>

      {budgets.length > 0 && (
        <View className="gap-2.5">
          <View className="flex-row items-center justify-between gap-2 px-1">
            <AppText accessibilityRole="header" className="text-base font-bold">Ngân sách nhanh</AppText>
            <Link href={{ pathname: '/ngan-sach', params: { thang: month } }} asChild>
              <Button label="Tất cả" accessibilityLabel="Xem tất cả ngân sách" icon={ArrowRight} variant="ghost" />
            </Link>
          </View>
          <View className="flex-row gap-2.5">
            {budgets.map(({ categoryId, limitVnd, spentVnd }) => {
              const usage = limitVnd > 0 ? spentVnd / limitVnd : 0
              const progress = Math.min(100, Math.round(usage * 100))
              const label = categories[categoryId].label
              const trackColor = usage >= 1 ? 'bg-danger' : usage >= 0.8 ? 'bg-warning' : 'bg-chart-income'
              const percentColor = usage >= 1 ? 'text-danger' : usage >= 0.8 ? 'text-warning' : 'text-foreground'

              return (
                <View key={categoryId} className="min-w-0 flex-1 gap-2 rounded-[20px] border border-border bg-card p-3">
                  <Text numberOfLines={1} className="text-xs font-semibold text-muted-foreground">{label}</Text>
                  <Text className={`text-sm font-extrabold tabular-nums ${percentColor}`}>{formatPercent(usage)}</Text>
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel={`Ngân sách ${label}`}
                    accessibilityValue={{ min: 0, max: 100, now: progress, text: formatPercent(usage) }}
                    className="relative h-1.5 overflow-hidden rounded-full bg-input"
                  >
                    <View className={`h-full rounded-full ${trackColor}`} style={{ width: `${progress}%` }} />
                    <View testID="budget-threshold-80" className="absolute bottom-0 top-0 w-0.5 bg-foreground/35" style={{ left: '80%' }} aria-hidden />
                  </View>
                </View>
              )
            })}
          </View>
        </View>
      )}

      <Card className="overflow-hidden rounded-[20px]">
        <View className="flex-row flex-wrap items-center justify-between gap-x-2 px-4 py-2">
          <AppText accessibilityRole="header" className="shrink text-lg font-bold">Giao dịch gần đây</AppText>
          <Link href={{ pathname: '/giao-dich', params: { thang: month } }} asChild>
            <Button label="Xem tất cả" accessibilityLabel="Xem tất cả giao dịch" icon={ArrowRight} variant="ghost" />
          </Link>
        </View>
        <TransactionList transactions={transactions.slice(0, 4)} accounts={snapshot.accounts} showAccount />
      </Card>
    </>
  )
}

export default function DashboardPage() {
  return <FinanceState>{(snapshot) => <Overview snapshot={snapshot} />}</FinanceState>
}
