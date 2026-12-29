export interface ModalKeyboardLayoutInput {
  windowHeight: number
  keyboardHeight: number
  topInset: number
  bottomInset: number
  maxHeightRatio?: number
  minCardHeight?: number
  keyboardGap?: number
  platform: string
}

export interface ModalKeyboardLayout {
  paddingTop: number
  paddingBottom: number
  cardMaxHeight: number
  isKeyboardVisible: boolean
}

export function computeModalKeyboardLayout({
  windowHeight,
  keyboardHeight,
  topInset,
  bottomInset,
  maxHeightRatio = 0.9,
  minCardHeight = 200,
  keyboardGap = 12,
  platform,
}: ModalKeyboardLayoutInput): ModalKeyboardLayout {
  const baseCardMaxHeight = Math.round(windowHeight * maxHeightRatio)
  if (platform === 'web' || keyboardHeight <= 0) {
    return {
      paddingTop: platform === 'web' ? 0 : Math.max(topInset, 12),
      paddingBottom: platform === 'web' ? 0 : Math.max(bottomInset, 12),
      cardMaxHeight: baseCardMaxHeight,
      isKeyboardVisible: false,
    }
  }

  const paddingTop = Math.max(topInset, 12) + 8
  const paddingBottom = keyboardHeight + keyboardGap
  const availableHeight = windowHeight - keyboardHeight - paddingTop - keyboardGap
  const cardMaxHeight = Math.max(minCardHeight, Math.min(baseCardMaxHeight, availableHeight))

  return {
    paddingTop,
    paddingBottom,
    cardMaxHeight,
    isKeyboardVisible: true,
  }
}

export interface BottomSheetKeyboardLayoutInput {
  windowHeight: number
  keyboardHeight: number
  topInset: number
  maxHeightRatio?: number
  minSheetHeight?: number
  platform: string
}

export interface BottomSheetKeyboardLayout {
  paddingBottom: number
  sheetMaxHeight: number
  isKeyboardVisible: boolean
}

export function computeBottomSheetKeyboardLayout({
  windowHeight,
  keyboardHeight,
  topInset,
  maxHeightRatio = 0.85,
  minSheetHeight = 200,
  platform,
}: BottomSheetKeyboardLayoutInput): BottomSheetKeyboardLayout {
  const baseSheetMaxHeight = Math.round(windowHeight * maxHeightRatio)
  if (platform === 'web' || keyboardHeight <= 0) {
    return {
      paddingBottom: 0,
      sheetMaxHeight: baseSheetMaxHeight,
      isKeyboardVisible: false,
    }
  }

  const availableHeight = windowHeight - keyboardHeight - Math.max(topInset, 12) - 12
  const sheetMaxHeight = Math.max(minSheetHeight, Math.min(baseSheetMaxHeight, availableHeight))

  return {
    paddingBottom: keyboardHeight,
    sheetMaxHeight,
    isKeyboardVisible: true,
  }
}

export interface ScreenKeyboardPaddingInput {
  keyboardHeight: number
  bottomInset: number
  windowShrink?: number
  extraGap?: number
  platform: string
}

export function computeScreenKeyboardPadding({
  keyboardHeight,
  bottomInset,
  windowShrink = 0,
  extraGap = 0,
  platform,
}: ScreenKeyboardPaddingInput): number {
  if (platform === 'web' || keyboardHeight <= 0) {
    return 0
  }

  const overlap = Math.max(
    0,
    Math.round(keyboardHeight - Math.max(0, bottomInset) - Math.max(0, windowShrink)),
  )
  return overlap > 0 ? overlap + extraGap : 0
}
