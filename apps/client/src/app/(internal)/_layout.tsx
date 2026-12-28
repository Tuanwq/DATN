import { useEffect } from 'react'
import { Slot } from 'expo-router'
import { AppShell } from '@/components/native/app-shell'
import { useAuth } from '@/hooks/use-auth'
import { FinanceProvider } from '@/hooks/use-finance'
import { PersonalProfileProvider } from '@/hooks/use-personal-profile'
import { startBankNotificationListener } from '@/services/bank-notification-listener'
import { mockFinanceRepository } from '@/services/mock-finance'

export default function InternalLayout() {
  const user = useAuth(({ current }) => current.status === 'signed-in' ? current.session.user : undefined)

  useEffect(() => {
    if (!user) return
    return startBankNotificationListener()
  }, [user?.id])

  if (!user) return null

  return (
    <FinanceProvider repository={mockFinanceRepository}>
      <PersonalProfileProvider key={user.id} user={user}>
        <AppShell><Slot /></AppShell>
      </PersonalProfileProvider>
    </FinanceProvider>
  )
}
