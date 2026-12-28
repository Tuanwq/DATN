import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  AppState,
  NativeEventEmitter,
  NativeModules,
  type EmitterSubscription,
} from 'react-native'
import {
  parseBankNotification,
  type ParsedBankNotification,
  type RawBankNotificationInput,
} from '@/services/bank-notification-parser'
import {
  NotificationImportsApiError,
  createNotificationImport,
} from '@/services/notification-imports-api'

export type BankNotificationSyncListener = (syncedCount: number) => void

interface BankNotificationNativeModule {
  isPermissionGranted(): Promise<boolean>
  openNotificationAccessSettings(): Promise<boolean>
  drainPendingNotifications(): Promise<RawBankNotificationInput[]>
  addListener(eventName: string): void
  removeListeners(count: number): void
}

const QUEUE_STORAGE_KEY = '@so-tien/bank-notification-queue-v1'
const MAX_QUEUE_LENGTH = 100
const EVENT_NAME = 'BankNotificationReceived'

const syncListeners = new Set<BankNotificationSyncListener>()
let inFlightSync: Promise<number> | null = null
let activeRefCount = 0
let eventSubscription: EmitterSubscription | null = null
let appStateSubscription: { remove(): void } | null = null

function getNativeModule(): BankNotificationNativeModule | null {
  const candidate = (NativeModules as { BankNotificationModule?: BankNotificationNativeModule })
    .BankNotificationModule
  return candidate ?? null
}

async function readQueue(): Promise<ParsedBankNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as ParsedBankNotification[]
  } catch {
    return []
  }
}

async function writeQueue(items: ParsedBankNotification[]): Promise<void> {
  try {
    const trimmed = items.length > MAX_QUEUE_LENGTH ? items.slice(-MAX_QUEUE_LENGTH) : items
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    return
  }
}

async function enqueueParsed(entries: ParsedBankNotification[]): Promise<void> {
  if (entries.length === 0) return
  const existing = await readQueue()
  const seen = new Set(existing.map((item) => item.rawHash))
  const merged = [...existing]
  for (const entry of entries) {
    if (!seen.has(entry.rawHash)) {
      seen.add(entry.rawHash)
      merged.push(entry)
    }
  }
  await writeQueue(merged)
}

function notifySynced(count: number): void {
  if (count <= 0) return
  for (const listener of syncListeners) {
    try {
      listener(count)
    } catch {
      continue
    }
  }
}

export function isBankNotificationListenerSupported(): boolean {
  return true
}

export async function checkNotificationAccessPermission(): Promise<boolean> {
  const nativeModule = getNativeModule()
  if (!nativeModule) return false
  try {
    return Boolean(await nativeModule.isPermissionGranted())
  } catch {
    return false
  }
}

export async function openNotificationAccessSettings(): Promise<boolean> {
  const nativeModule = getNativeModule()
  if (!nativeModule) return false
  try {
    return Boolean(await nativeModule.openNotificationAccessSettings())
  } catch {
    return false
  }
}

async function runSync(): Promise<number> {
  const nativeModule = getNativeModule()
  if (nativeModule) {
    try {
      const drained = await nativeModule.drainPendingNotifications()
      if (Array.isArray(drained) && drained.length > 0) {
        const parsedBatch: ParsedBankNotification[] = []
        for (const raw of drained) {
          const parsed = parseBankNotification(raw)
          if (parsed) parsedBatch.push(parsed)
        }
        await enqueueParsed(parsedBatch)
      }
    } catch {
      void 0
    }
  }

  const queue = await readQueue()
  if (queue.length === 0) return 0

  const remaining: ParsedBankNotification[] = []
  let syncedCount = 0

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i]
    try {
      const result = await createNotificationImport({
        packageName: item.packageName,
        rawHash: item.rawHash,
        parsedAmountVnd: item.parsedAmountVnd,
        parsedType: item.parsedType,
        parsedMerchant: item.parsedMerchant,
        occurredAt: item.occurredAt,
      })
      if (!result.deduplicated) {
        syncedCount += 1
      }
    } catch (error) {
      if (error instanceof NotificationImportsApiError && error.code === 'INVALID_REQUEST') {
        continue
      }
      remaining.push(...queue.slice(i))
      break
    }
  }

  await writeQueue(remaining)
  notifySynced(syncedCount)
  return syncedCount
}

export function syncPendingBankNotifications(): Promise<number> {
  if (!inFlightSync) {
    inFlightSync = runSync().finally(() => {
      inFlightSync = null
    })
  }
  return inFlightSync
}

export function subscribeBankNotificationSynced(listener: BankNotificationSyncListener): () => void {
  syncListeners.add(listener)
  return () => {
    syncListeners.delete(listener)
  }
}

export function startBankNotificationListener(): () => void {
  activeRefCount += 1

  if (activeRefCount === 1) {
    const nativeModule = getNativeModule()
    if (nativeModule) {
      const emitter = new NativeEventEmitter(nativeModule)
      eventSubscription = emitter.addListener(EVENT_NAME, (raw: RawBankNotificationInput) => {
        const parsed = parseBankNotification(raw)
        if (!parsed) return
        void enqueueParsed([parsed]).then(() => syncPendingBankNotifications())
      })
    }

    appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncPendingBankNotifications()
      }
    })

    void syncPendingBankNotifications()
  }

  let released = false
  return () => {
    if (released) return
    released = true
    activeRefCount = Math.max(0, activeRefCount - 1)
    if (activeRefCount === 0) {
      eventSubscription?.remove()
      eventSubscription = null
      appStateSubscription?.remove()
      appStateSubscription = null
    }
  }
}
