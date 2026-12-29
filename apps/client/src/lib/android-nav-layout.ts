export const ANDROID_NAV_TABS = [
  { key: 'overview', to: '/', label: 'Tổng quan' },
  { key: 'transactions', to: '/giao-dich', label: 'Giao dịch' },
  { key: 'statistics', to: '/thong-ke', label: 'Thống kê' },
  { key: 'utilities', to: null, label: 'Tiện ích' },
] as const

export type AndroidNavTab = typeof ANDROID_NAV_TABS[number]
export type AndroidNavTabKey = AndroidNavTab['key']

export const ANDROID_QUICK_ACTIONS = [
  {
    id: 'record',
    label: 'Ghi thu/chi',
    previewMessage: 'Tính năng ghi thu/chi nhanh chưa được kết nối.',
  },
  {
    id: 'receipt',
    label: 'Chụp hóa đơn',
    previewMessage: 'Tính năng chụp hóa đơn chưa được kết nối.',
  },
  {
    id: 'camera',
    label: 'Chụp ảnh nhanh',
    previewMessage: 'Tính năng chụp ảnh nhanh chưa được kết nối.',
  },
] as const

export type AndroidQuickAction = typeof ANDROID_QUICK_ACTIONS[number]
export type AndroidQuickActionId = AndroidQuickAction['id']

export interface AndroidNavGeometryInput {
  viewportWidth: number
  safeLeft?: number
  safeRight?: number
}

export interface AndroidNavGeometry {
  maxShellWidth: number
  horizontalPadding: number
  barHeight: number
  barBottom: number
  barTopEdge: number
  fabSize: number
  fabGap: number
  fabBottom: number
  rightInset: number
  actionHeight: number
  actionGap: number
  actionClearance: number
  actionBottoms: readonly [number, number, number]
  actionMaxWidth: number
}

const MAX_SHELL_WIDTH = 640
const HORIZONTAL_PADDING = 16
const BAR_HEIGHT = 64
const BAR_BOTTOM = 12
const BAR_TOP_EDGE = BAR_BOTTOM + BAR_HEIGHT
const FAB_SIZE = 56
const FAB_GAP = 10
const FAB_BOTTOM = BAR_BOTTOM + (BAR_HEIGHT - FAB_SIZE) / 2
const ACTION_HEIGHT = 48
const ACTION_GAP = 10
const ACTION_CLEARANCE = 14
const ACTION_BOTTOM_0 = BAR_TOP_EDGE + ACTION_CLEARANCE
const ACTION_BOTTOM_1 = ACTION_BOTTOM_0 + ACTION_HEIGHT + ACTION_GAP
const ACTION_BOTTOM_2 = ACTION_BOTTOM_1 + ACTION_HEIGHT + ACTION_GAP
const MAX_ACTION_PILL_WIDTH = 240

export function computeAndroidNavGeometry({
  viewportWidth,
  safeLeft = 0,
  safeRight = 0,
}: AndroidNavGeometryInput): AndroidNavGeometry {
  const availableWidth = Math.max(0, viewportWidth - safeLeft - safeRight)
  const rightInset = Math.max(
    HORIZONTAL_PADDING,
    Math.round((availableWidth - MAX_SHELL_WIDTH) / 2) + HORIZONTAL_PADDING,
  )
  const actionMaxWidth = Math.max(
    0,
    Math.min(MAX_ACTION_PILL_WIDTH, Math.round(availableWidth - rightInset - HORIZONTAL_PADDING)),
  )

  return {
    maxShellWidth: MAX_SHELL_WIDTH,
    horizontalPadding: HORIZONTAL_PADDING,
    barHeight: BAR_HEIGHT,
    barBottom: BAR_BOTTOM,
    barTopEdge: BAR_TOP_EDGE,
    fabSize: FAB_SIZE,
    fabGap: FAB_GAP,
    fabBottom: FAB_BOTTOM,
    rightInset,
    actionHeight: ACTION_HEIGHT,
    actionGap: ACTION_GAP,
    actionClearance: ACTION_CLEARANCE,
    actionBottoms: [ACTION_BOTTOM_0, ACTION_BOTTOM_1, ACTION_BOTTOM_2] as const,
    actionMaxWidth,
  }
}
