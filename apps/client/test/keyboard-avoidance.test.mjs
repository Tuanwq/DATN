import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

function resolveClientSrcUrl(relPath) {
  const override = process.env.SO_TIEN_CLIENT_SRC
  if (override) {
    const base = path.resolve(override)
    return pathToFileURL(path.join(base, relPath)).href
  }
  return new URL(`../src/${relPath}`, import.meta.url).href
}

async function loadModule() {
  return import(resolveClientSrcUrl('lib/keyboard-avoidance.ts'))
}

test('[c2-01] computeModalKeyboardLayout clamps and lifts Android modals above soft keyboard', async () => {
  const { computeModalKeyboardLayout } = await loadModule()
  assert.equal(typeof computeModalKeyboardLayout, 'function')

  const standard = computeModalKeyboardLayout({
    windowHeight: 840,
    keyboardHeight: 320,
    topInset: 36,
    bottomInset: 24,
    platform: 'android',
  })

  assert.equal(standard.isKeyboardVisible, true)
  assert.ok(standard.paddingBottom >= 332, `Expected paddingBottom >= 332, got ${standard.paddingBottom}`)
  assert.equal(standard.paddingTop, 44)
  assert.equal(standard.paddingBottom, 332)
  assert.ok(
    standard.cardMaxHeight + standard.paddingTop + standard.paddingBottom <= 840,
    `Expected cardMaxHeight (${standard.cardMaxHeight}) + paddingTop (${standard.paddingTop}) + paddingBottom (${standard.paddingBottom}) <= 840`,
  )
  assert.equal(standard.cardMaxHeight, 464)

  const compact = computeModalKeyboardLayout({
    windowHeight: 640,
    keyboardHeight: 320,
    topInset: 36,
    bottomInset: 24,
    platform: 'android',
  })
  assert.equal(compact.isKeyboardVisible, true)
  assert.ok(compact.cardMaxHeight >= 200, `Expected cardMaxHeight >= 200 on 640px screen, got ${compact.cardMaxHeight}`)
  assert.ok(compact.cardMaxHeight + compact.paddingTop + compact.paddingBottom <= 640)

  const ultraCompact = computeModalKeyboardLayout({
    windowHeight: 540,
    keyboardHeight: 340,
    topInset: 36,
    bottomInset: 24,
    platform: 'android',
  })
  assert.equal(ultraCompact.isKeyboardVisible, true)
  assert.equal(ultraCompact.cardMaxHeight, 200, 'Must clamp cardMaxHeight at minCardHeight=200')

  const iosModal = computeModalKeyboardLayout({
    windowHeight: 844,
    keyboardHeight: 336,
    topInset: 47,
    bottomInset: 34,
    maxHeightRatio: 0.8,
    platform: 'ios',
  })
  assert.equal(iosModal.isKeyboardVisible, true)
  assert.equal(iosModal.paddingTop, 55)
  assert.equal(iosModal.paddingBottom, 348)
  assert.ok(iosModal.cardMaxHeight + iosModal.paddingTop + iosModal.paddingBottom <= 844)
})

test('[c2-02] computeBottomSheetKeyboardLayout lifts sheet above IME and computeScreenKeyboardPadding avoids double padding', async () => {
  const { computeBottomSheetKeyboardLayout, computeScreenKeyboardPadding } = await loadModule()
  assert.equal(typeof computeBottomSheetKeyboardLayout, 'function')
  assert.equal(typeof computeScreenKeyboardPadding, 'function')

  const sheet = computeBottomSheetKeyboardLayout({
    windowHeight: 840,
    keyboardHeight: 320,
    topInset: 36,
    platform: 'android',
  })
  assert.equal(sheet.isKeyboardVisible, true)
  assert.equal(sheet.paddingBottom, 320)
  assert.equal(sheet.sheetMaxHeight, 472)
  assert.ok(
    sheet.sheetMaxHeight + sheet.paddingBottom < 840,
    `Expected sheetMaxHeight (${sheet.sheetMaxHeight}) + paddingBottom (${sheet.paddingBottom}) < 840`,
  )

  const compactSheet = computeBottomSheetKeyboardLayout({
    windowHeight: 520,
    keyboardHeight: 320,
    topInset: 36,
    platform: 'android',
  })
  assert.equal(compactSheet.isKeyboardVisible, true)
  assert.equal(compactSheet.sheetMaxHeight, 200)

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 320,
      bottomInset: 24,
      windowShrink: 0,
      extraGap: 16,
      platform: 'android',
    }),
    312,
    'Should subtract bottomInset and add extraGap when overlap > 0',
  )

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 320,
      bottomInset: 24,
      windowShrink: 120,
      extraGap: 16,
      platform: 'android',
    }),
    192,
    'Should subtract partial OS windowShrink cleanly',
  )

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 320,
      bottomInset: 24,
      windowShrink: 296,
      extraGap: 16,
      platform: 'android',
    }),
    0,
    'Should return 0 (no double padding) when OS already shrank window to cover overlap',
  )

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 300,
      bottomInset: 40,
      windowShrink: 350,
      extraGap: 12,
      platform: 'android',
    }),
    0,
    'Should never return negative padding when windowShrink exceeds keyboardHeight',
  )

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 280,
      bottomInset: -10,
      windowShrink: -20,
      extraGap: 0,
      platform: 'android',
    }),
    280,
    'Negative insets/shrink must clamp to 0 and not inflate padding',
  )
})

test('[r2-01] All 3 keyboard helpers are no-ops on web or when keyboardHeight is 0', async () => {
  const {
    computeModalKeyboardLayout,
    computeBottomSheetKeyboardLayout,
    computeScreenKeyboardPadding,
  } = await loadModule()

  const webModal = computeModalKeyboardLayout({
    windowHeight: 900,
    keyboardHeight: 320,
    topInset: 24,
    bottomInset: 24,
    platform: 'web',
  })
  assert.equal(webModal.isKeyboardVisible, false)
  assert.equal(webModal.paddingTop, 0)
  assert.equal(webModal.paddingBottom, 0)
  assert.equal(webModal.cardMaxHeight, 810)

  const hiddenAndroidModal = computeModalKeyboardLayout({
    windowHeight: 840,
    keyboardHeight: 0,
    topInset: 36,
    bottomInset: 24,
    platform: 'android',
  })
  assert.equal(hiddenAndroidModal.isKeyboardVisible, false)
  assert.equal(hiddenAndroidModal.paddingTop, 36)
  assert.equal(hiddenAndroidModal.paddingBottom, 24)
  assert.equal(hiddenAndroidModal.cardMaxHeight, 756)

  const webSheet = computeBottomSheetKeyboardLayout({
    windowHeight: 900,
    keyboardHeight: 320,
    topInset: 24,
    platform: 'web',
  })
  assert.equal(webSheet.isKeyboardVisible, false)
  assert.equal(webSheet.paddingBottom, 0)
  assert.equal(webSheet.sheetMaxHeight, 765)

  const hiddenSheet = computeBottomSheetKeyboardLayout({
    windowHeight: 840,
    keyboardHeight: 0,
    topInset: 36,
    platform: 'android',
  })
  assert.equal(hiddenSheet.isKeyboardVisible, false)
  assert.equal(hiddenSheet.paddingBottom, 0)
  assert.equal(hiddenSheet.sheetMaxHeight, 714)

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 320,
      bottomInset: 24,
      windowShrink: 0,
      extraGap: 16,
      platform: 'web',
    }),
    0,
  )

  assert.equal(
    computeScreenKeyboardPadding({
      keyboardHeight: 0,
      bottomInset: 24,
      windowShrink: 0,
      extraGap: 16,
      platform: 'android',
    }),
    0,
  )
})
