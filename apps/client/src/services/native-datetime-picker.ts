export type NativeDatePickResult =
  | { action: 'set'; year: number; month: number; day: number }
  | { action: 'dismissed' }
  | { action: 'unavailable' }

export type NativeTimePickResult =
  | { action: 'set'; hour: number; minute: number }
  | { action: 'dismissed' }
  | { action: 'unavailable' }

export function isNativeDateTimePickerAvailable(): boolean {
  return false
}

export async function pickNativeDate(_current: Date): Promise<NativeDatePickResult> {
  return { action: 'unavailable' }
}

export async function pickNativeTime(_current: Date): Promise<NativeTimePickResult> {
  return { action: 'unavailable' }
}
