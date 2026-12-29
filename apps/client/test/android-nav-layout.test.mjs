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
  return import(resolveClientSrcUrl('lib/android-nav-layout.ts'))
}

test('[c3-01] ANDROID_NAV_TABS and ANDROID_QUICK_ACTIONS match exact order and contract shapes', async () => {
  const { ANDROID_NAV_TABS, ANDROID_QUICK_ACTIONS } = await loadModule()

  assert.ok(Array.isArray(ANDROID_NAV_TABS), 'ANDROID_NAV_TABS must be an array')
  assert.equal(ANDROID_NAV_TABS.length, 4)
  assert.deepEqual(
    ANDROID_NAV_TABS.map((t) => t.label),
    ['Tổng quan', 'Giao dịch', 'Thống kê', 'Tiện ích'],
  )
  assert.deepEqual(
    ANDROID_NAV_TABS.map((t) => t.key),
    ['overview', 'transactions', 'statistics', 'utilities'],
  )
  assert.deepEqual(
    ANDROID_NAV_TABS.map((t) => t.to),
    ['/', '/giao-dich', '/thong-ke', null],
  )

  assert.ok(Array.isArray(ANDROID_QUICK_ACTIONS), 'ANDROID_QUICK_ACTIONS must be an array')
  assert.equal(ANDROID_QUICK_ACTIONS.length, 3)
  assert.deepEqual(
    ANDROID_QUICK_ACTIONS.map((a) => a.label),
    ['Ghi thu/chi', 'Chụp hóa đơn', 'Chụp ảnh nhanh'],
  )
  assert.deepEqual(
    ANDROID_QUICK_ACTIONS.map((a) => a.id),
    ['record', 'receipt', 'camera'],
  )
  for (const action of ANDROID_QUICK_ACTIONS) {
    assert.equal(typeof action.previewMessage, 'string')
    assert.ok(action.previewMessage.trim().length > 0, `previewMessage for ${action.id} must be non-empty`)
  }
})

test('[c3-01] computeAndroidNavGeometry produces non-overlapping upward stack and safe rightInset across widths', async () => {
  const { computeAndroidNavGeometry } = await loadModule()
  assert.equal(typeof computeAndroidNavGeometry, 'function')

  for (const viewportWidth of [360, 390, 412, 720]) {
    const g = computeAndroidNavGeometry({ viewportWidth })

    assert.equal(g.maxShellWidth, 640)
    assert.equal(g.horizontalPadding, 16)
    assert.equal(g.barHeight, 64)
    assert.equal(g.barBottom, 12)
    assert.equal(g.barTopEdge, 76)
    assert.equal(g.fabSize, 56)
    assert.equal(g.fabGap, 10)
    assert.equal(g.fabBottom, 16)
    assert.equal(g.actionHeight, 48)
    assert.equal(g.actionGap, 10)
    assert.equal(g.actionClearance, 14)

    assert.equal(g.actionBottoms.length, 3)
    assert.deepEqual([...g.actionBottoms], [90, 148, 206])
    assert.ok(
      g.actionBottoms[0] >= g.barTopEdge + 12,
      `actionBottoms[0] (${g.actionBottoms[0]}) must clear barTopEdge (${g.barTopEdge}) by >= 12`,
    )
    assert.ok(
      g.actionBottoms[0] > g.fabBottom + g.fabSize,
      `actionBottoms[0] (${g.actionBottoms[0]}) must clear FAB top (${g.fabBottom + g.fabSize})`,
    )
    for (let i = 1; i < g.actionBottoms.length; i += 1) {
      assert.ok(
        g.actionBottoms[i] - g.actionBottoms[i - 1] >= g.actionHeight + g.actionGap,
        `actionBottoms[${i}] must not overlap actionBottoms[${i - 1}]`,
      )
    }

    assert.ok(g.rightInset >= 16, `rightInset must be >= 16 at width ${viewportWidth}`)
    assert.ok(
      typeof g.actionMaxWidth === 'number' && g.actionMaxWidth > 0 && g.actionMaxWidth <= viewportWidth - 32,
      `actionMaxWidth (${g.actionMaxWidth}) must fit viewport ${viewportWidth}`,
    )

    if (viewportWidth <= 640) {
      assert.equal(g.rightInset, 16, `rightInset must be 16 for width ${viewportWidth}`)
    } else if (viewportWidth === 720) {
      assert.equal(g.rightInset, 56, 'rightInset must be 56 at viewportWidth=720')
    }
  }

  const withSafeInsets = computeAndroidNavGeometry({
    viewportWidth: 720,
    safeLeft: 20,
    safeRight: 20,
  })
  assert.equal(withSafeInsets.rightInset, 36, 'rightInset must account for safeLeft/safeRight')
})
