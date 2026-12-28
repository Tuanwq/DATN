export type BankNotificationSyncListener = (syncedCount: number) => void

export function isBankNotificationListenerSupported(): boolean {
  return false
}

export async function checkNotificationAccessPermission(): Promise<boolean> {
  return false
}

export async function openNotificationAccessSettings(): Promise<boolean> {
  return false
}

export async function syncPendingBankNotifications(): Promise<number> {
  return 0
}

export function subscribeBankNotificationSynced(_listener: BankNotificationSyncListener): () => void {
  return () => {}
}

export function startBankNotificationListener(): () => void {
  return () => {}
}
