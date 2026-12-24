import { Platform, useWindowDimensions } from 'react-native'
import { useHydrated } from '@/hooks/use-hydrated'

export type GridColumns = 1 | 2 | 3 | 4

export function useWindowLayout() {
  const { width } = useWindowDimensions()
  const hydrated = useHydrated()
  const desktop = hydrated && Platform.OS === 'web' && width >= 1080
  const columns: GridColumns = !hydrated || width < 720 ? 1 : width < 1080 ? 2 : width < 1360 ? 3 : 4
  return {
    width,
    desktop,
    wide: hydrated && width >= 720,
    laptop: hydrated && width >= 1080,
    ultrawide: hydrated && width >= 1360,
    table: hydrated && Platform.OS === 'web' && width >= 1120,
    columns,
  }
}
