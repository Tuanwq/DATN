import { NativeModules } from 'react-native'
import type {
  NativeDatePickResult,
  NativeTimePickResult,
} from '@/services/native-datetime-picker'

interface NativeDateTimePickerBridge {
  pickDate(
    year: number,
    monthZeroBased: number,
    dayOfMonth: number,
  ): Promise<{ action: 'set'; year: number; month: number; day: number } | { action: 'dismissed' }>
  pickTime(
    hour: number,
    minute: number,
    is24Hour: boolean,
  ): Promise<{ action: 'set'; hour: number; minute: number } | { action: 'dismissed' }>
}

function getNativeModule(): NativeDateTimePickerBridge | null {
  const mod = NativeModules.NativeDateTimePickerModule as NativeDateTimePickerBridge | undefined
  if (!mod || typeof mod.pickDate !== 'function' || typeof mod.pickTime !== 'function') {
    return null
  }
  return mod
}

export function isNativeDateTimePickerAvailable(): boolean {
  return getNativeModule() !== null
}

export async function pickNativeDate(current: Date): Promise<NativeDatePickResult> {
  const mod = getNativeModule()
  if (!mod) return { action: 'unavailable' }
  try {
    return await mod.pickDate(current.getFullYear(), current.getMonth(), current.getDate())
  } catch {
    return { action: 'dismissed' }
  }
}

export async function pickNativeTime(current: Date): Promise<NativeTimePickResult> {
  const mod = getNativeModule()
  if (!mod) return { action: 'unavailable' }
  try {
    return await mod.pickTime(current.getHours(), current.getMinutes(), true)
  } catch {
    return { action: 'dismissed' }
  }
}
