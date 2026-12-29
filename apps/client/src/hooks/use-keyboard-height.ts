import { useEffect, useRef, useState } from 'react'
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native'

export interface KeyboardHeightState {
  keyboardHeight: number
  isKeyboardVisible: boolean
  windowShrink: number
}

const HIDDEN_STATE: KeyboardHeightState = {
  keyboardHeight: 0,
  isKeyboardVisible: false,
  windowShrink: 0,
}

export function useKeyboardHeight(): KeyboardHeightState {
  const [state, setState] = useState<KeyboardHeightState>(HIDDEN_STATE)
  const initialWindow = Platform.OS === 'web' ? { width: 0, height: 0 } : Dimensions.get('window')
  const baselineWidthRef = useRef<number>(initialWindow.width)
  const baselineHeightRef = useRef<number>(initialWindow.height)
  const visibleRef = useRef(false)

  useEffect(() => {
    if (Platform.OS === 'web') return

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

    const handleShow = (event: KeyboardEvent) => {
      const nextHeight = Math.max(0, Math.round(event.endCoordinates?.height ?? 0))
      const currentWindow = Dimensions.get('window')
      if (currentWindow.width !== baselineWidthRef.current) {
        baselineWidthRef.current = currentWindow.width
        baselineHeightRef.current = currentWindow.height
      } else if (!visibleRef.current && currentWindow.height > baselineHeightRef.current) {
        baselineHeightRef.current = currentWindow.height
      }

      visibleRef.current = nextHeight > 0
      const windowShrink =
        Platform.OS === 'android'
          ? Math.max(0, Math.round(baselineHeightRef.current - currentWindow.height))
          : 0

      setState(
        nextHeight > 0
          ? { keyboardHeight: nextHeight, isKeyboardVisible: true, windowShrink }
          : HIDDEN_STATE,
      )
    }

    const handleHide = () => {
      visibleRef.current = false
      const currentWindow = Dimensions.get('window')
      if (
        currentWindow.width !== baselineWidthRef.current ||
        currentWindow.height >= baselineHeightRef.current
      ) {
        baselineWidthRef.current = currentWindow.width
        baselineHeightRef.current = currentWindow.height
      }
      setState(HIDDEN_STATE)
    }

    const dimSub = Dimensions.addEventListener('change', ({ window }) => {
      if (window.width !== baselineWidthRef.current) {
        baselineWidthRef.current = window.width
        baselineHeightRef.current = window.height
      } else if (!visibleRef.current) {
        if (window.height >= baselineHeightRef.current) {
          baselineHeightRef.current = window.height
        }
      } else if (Platform.OS === 'android') {
        const windowShrink = Math.max(0, Math.round(baselineHeightRef.current - window.height))
        setState((prev) =>
          prev.isKeyboardVisible && prev.windowShrink !== windowShrink
            ? { ...prev, windowShrink }
            : prev,
        )
      }
    })

    const showSub = Keyboard.addListener(showEvent, handleShow)
    const hideSub = Keyboard.addListener(hideEvent, handleHide)

    return () => {
      showSub.remove()
      hideSub.remove()
      dimSub.remove()
    }
  }, [])

  if (Platform.OS === 'web') {
    return HIDDEN_STATE
  }

  return state
}
