# Design System Specification: Sổ Tiền — Android (Spotify × Apple 60/40)

This specification defines the unified **Android** design language for **Sổ Tiền**, a personal finance application for young Vietnamese users. It blends **60% Spotify tactile energy** (confident dark/hero contrast, circular Spotify green floating action button, one-handed bottom dock ergonomics) with **40% Apple craft** (soft rounded geometry, disciplined typography, clean tonal hierarchy), with equal first-class support for **Light (Apple)** and **Dark (Spotify)** modes.

---

## 1. Visual Theme & Atmosphere

- **Platform Mix:** **60% Spotify / 40% Apple** (`Android 60/40 Spotify×Apple`).
- **Mood & Density:** Thumb-friendly, tactile, and immediately scannable on mobile screens. A bold dark-emerald Hero Balance card anchors the top of the dashboard while a floating pill dock and vibrant circular green FAB anchor one-handed navigation at the bottom.
- **Dual-Mode Parity:** **Light (Apple)** pairs a soft `#f5f5f7` canvas and crisp `#ffffff` cards with `#169c46` accents and a deep `#14241b` Hero card; **Dark (Spotify)** pairs `#121212` canvas and `#181818` cards with vivid `#1ed760` accents (`#000000` ink) and a `#1b221e` Hero card.
- **Strict Native Isolation:** Android styling relies purely on React Native / NativeWind primitives, native `elevation`, solid/tonal surfaces, and crisp borders—**zero** Web-only CSS (`backdrop-filter`, `backdrop-blur`, CSS-only hover states).
- **Language & Domain Rule:** All user-facing copy is strictly **Vietnamese** (*Tổng quan*, *Giao dịch*, *Thống kê*, *Tiện ích*, *Chụp hóa đơn*, *Ghi thu/chi*, *Chụp ảnh nhanh*). Currency amounts use VND format (`150.000 ₫`) with mandatory `tabular-nums`.

---

## 2. Color Palette & Roles

Shared with Web through `apps/client/src/theme/palette.json` (`light` and `dark` have identical flat keys exposed to NativeWind `var(--<token>)` and `useTheme().colors`).

| Semantic Token | Light (Apple) | Dark (Spotify) | Android Usage Role |
| :--- | :--- | :--- | :--- |
| `background` (canvas) | `#f5f5f7` | `#121212` | Screen scroll canvas |
| `card` | `#ffffff` | `#181818` | Standard Android content cards (`rounded-[20px]`) |
| `card-elevated` | `#fafafc` | `#222222` | Utility sheet tiles, FAB fanned quick-action cards |
| `dock-bg` | `#ffffff` | `#181818` | Style 1 floating bottom dock background |
| `input` / `muted` | `#f0f0f3` | `#1f1f1f` | Form inputs, filter chips, recessed pills |
| `border` | `#e5e5ea` | `#2a2a2a` | Subtle 1px card and dock frame borders |
| `divider` | `#f0f0f2` | `#242424` | Transaction row separators and modal header rules |
| `foreground` | `#1d1d1f` | `#ffffff` | Primary titles, labels, card amounts |
| `muted-foreground` | `#6e6e73` | `#b3b3b3` | Subtitles (`Account · Date`), inactive dock labels |
| `primary` | `#169c46` | `#1ed760` | Primary pill CTA fill, active progress accents |
| `primary-foreground` | `#ffffff` | `#000000` | Text/icon ink on `primary` buttons |
| `nav-selected` | `#e6f6ec` | `#163020` | Active dock tab pill highlight |
| `nav-ink` | `#169c46` | `#1ed760` | Active dock tab icon/label and quick-action icon tint |
| `hero` | `#14241b` | `#1b221e` | Android Hero Balance card background (`rounded-[24px]`) |
| `hero-border` | `#243b2e` | `#2a3a30` | Subtle rim defining the Hero Balance card |
| `hero-muted` | `#a7c4b3` | `#b3b3b3` | Supporting captions on the Hero Balance card |
| `hero-income` | `#1ed760` | `#1ed760` | Hero income callout highlight |
| `hero-expense` | `#ff8e97` | `#f3727f` | Hero expense callout highlight |
| `fab` | `#1ed760` | `#1ed760` | Centered circular Spotify Green FAB in BOTH Light & Dark |
| `fab-ink` | `#000000` | `#000000` | High-contrast `+` icon ink inside the FAB in BOTH modes |
| `positive` / `chart-income` | `#169c46` | `#1ed760` | Income amounts, income chart bars, and healthy budget bars |
| `chart-expense` | `#d2d2d7` | `#363636` | Comparative neutral expense bars in dual-series charts |
| `primary-hover` / `ring` | `#12823a` / `#169c46` | `#3be477` / `#1ed760` | Shared interactive hover/focus schema tokens |
| `sidebar` / `mint` | `#ffffff` / `#1ed760` | `#0b0b0b` / `#1ed760` | Shared cross-platform sidebar and vibrant mint tokens |
| `danger` | `#d93f4c` | `#f3727f` | Expense amounts, over-budget alerts, `dangerSolid` button fill |
| `danger-foreground` | `#ffffff` | `#000000` | High-contrast WCAG AA text/icon ink rendered on solid `danger` (`dangerSolid`) buttons |
| `warning` | `#d97706` | `#ffa42b` | Near-threshold budget progress warning (80%–100%), reconcile accent |
| `warning-foreground` | `#ffffff` | `#000000` | High-contrast WCAG AA text/icon ink rendered on solid `warning` accents |
| `info` | `#2563eb` | `#539df5` | Informational badges, edit action accents, and account highlights |
| `green-tile` / `green-ink` | `#e6f6ec` / `#169c46` | `#163020` / `#1ed760` | Soft green tile/pill surface and ink (`IconTile`, `StatusBadge`, positive deltas) |
| `amber-tile` / `amber-ink` | `#fef3c7` / `#b45309` | `#332514` / `#ffa42b` | Soft amber tile/pill surface and ink (`warning` buttons, budget warnings) |
| `blue-tile` / `blue-ink` | `#e8f1fd` / `#2563eb` | `#17263a` / `#539df5` | Soft blue tile/pill surface and ink (`edit` buttons, info badges) |
| `rose-tile` / `rose-ink` | `#fdecef` / `#d93f4c` | `#361c20` / `#f3727f` | Soft rose tile/pill surface and ink (`danger` soft card-delete buttons, expense deltas) |

**Contrast Target:** Every text and icon pairing satisfies **WCAG AA** (`>= 4.5:1` normal text, `>= 3:1` large numerals and icons) in both Light and Dark themes. The FAB uses `#000000` on `#1ed760` (`~11.2:1` contrast) in both modes. All **39 existing keys** in `palette.json` are preserved alongside the **2 additive WCAG AA ink keys** (`danger-foreground`, `warning-foreground` — 41 flat keys per mode).

---

## 3. Typography Rules

- **Font Stack (Android):** Native Android system sans-serif (**Roboto**) via React Native default `<Text>` rendering—zero extra font loading latency and crisp Vietnamese diacritics across all weights.
- **Financial Figures (`tabular-nums`):** Mandatory `tabular-nums` on Hero balance, income/expense pills, quick budget progress amounts, and recent transaction amounts (`150.000 ₫`).
- **Type Scale:**
  - **Hero Total Balance:** `30px–34px`, `font-extrabold`, `tracking-tight`, `tabular-nums`, `#ffffff`.
  - **Screen Header Title:** `24px–28px`, `font-extrabold`, `tracking-tight`.
  - **Section Heading (`PanelHeading`):** `17px–18px`, `font-bold`.
  - **Transaction Title / Primary Value:** `15px–16px`, `font-semibold`, `tabular-nums`.
  - **Transaction Subtitle (`Account · Date`) & Dock Labels:** `11px–13px`, `text-muted-foreground`.

---

## 4. Component Stylings (24-Kit Spotify × Apple)

- **Navigation Style 1 — Floating Dock + Center FAB (`app-shell.android.tsx`, `expandable-fab.android.tsx`):**
  - **Floating Dock:** `rounded-[28px]`, height `68–72px`, inset above bottom safe area (`barBottom = 12`), `bg-dock-bg`, `border border-border`, native `elevation: 6`.
  - **4 Symmetrical Tabs:** Two on the left (`Tổng quan`, `Giao dịch`) and two on the right (`Thống kê`, `Tiện ích`), each with minimum **`48dp`** (`min-h-12`) touch targets. Active tab displays a soft `bg-nav-selected` pill with `colors['nav-ink']` icon and label.
  - **`Tiện ích` Utility Sheet (`BottomSheet`):** Opens a slide-up `BottomSheet` (`rounded-t-[24px]` / `rounded-[24px]`, top drag handle, `bg-card`, `>= 48dp` tile targets) presenting 4 tactile `rounded-2xl` tiles (`bg-card-elevated`): `Tài khoản`, `Ngân sách`, `Dự báo`, `Cài đặt`.
  - **Centered Circular FAB:** `52–54px` diameter (`rounded-full`), background `colors.fab` (`#1ed760`), centered `+` icon in `colors['fab-ink']` (`#000000`) that smoothly rotates **`45°`** when opened to fan an arc of **3 quick-action cards** (`bg-card-elevated border-border`):
    1. `Chụp hóa đơn`
    2. `Ghi thu/chi`
    3. `Chụp ảnh nhanh`
- **Hero Balance Card (`dashboard.android.tsx`, `finance-cards.tsx`):** `rounded-[24px]`, `bg-hero`, `border border-hero-border`, displaying total balance with interactive `Ẩn số` / `Hiện số` masking toggle, period selector, and compact income (`hero-income`) vs. expense (`hero-expense`) summary tiles.
- **Content Cards (`Card`):** Automatic `rounded-[20px]` on Android (`Platform.OS === 'android'`), `border border-border`, `bg-card`, compact padding `p-3.5`–`p-4` (`gap-3`).
- **Semantic Color-Coded CRUD Buttons (`Button` — Kit #12):**
  - `primary` (Green — Add / Confirm): `rounded-full`, `bg-primary` with `text-primary-foreground` (`#ffffff` Light / `#000000` Dark), `min-h-11`, `active:opacity-75`.
  - `edit` (Blue — Edit): `rounded-full`, `bg-blue-tile` with `text-blue-ink` and `border border-info`.
  - `warning` (Amber — Reconcile / Adjust): `rounded-full`, `bg-amber-tile` with `text-amber-ink` and `border border-warning` (solid warning surfaces pair with `warning-foreground`).
  - `danger` (Soft Rose — Card Delete): `rounded-full`, `bg-rose-tile` with `text-rose-ink` and `border border-danger`.
  - `dangerSolid` (Solid Red — Destructive Confirm in pop-ups): `rounded-full`, `bg-danger` with `text-danger-foreground` (`#ffffff` Light / `#000000` Dark for WCAG AA legibility).
  - `outline` / `ghost` plus compact `sm` and `iconOnly` card action clusters (`h-9` / `w-9 rounded-xl` or circular `w-11 min-h-11 rounded-full`) with generous spacing so thumb taps never collide.
- **Inputs, Selectors & Segmented Control (`Input`, `Select`, `SegmentedControl`):**
  - `Input` uses `rounded-xl bg-input border-border min-h-11`.
  - `Select` triggers render as `rounded-full` pills (`min-h-11`, `active:opacity-75`).
  - `SegmentedControl` (`apps/client/src/ui/segmented-control.tsx`): Pill track (`rounded-full bg-input border border-border p-1`) with tactile active pill (`bg-card`) for `Chi tiêu` / `Thu nhập` categories and transaction filters.
- **Action Feedback Toast System (`ToastProvider` / `useToast` — Kit #11):**
  - Mounted at root (`apps/client/src/app/_layout.tsx`) and invoked via `useToast()`.
  - **4 Semantic Levels:** `success`, `info`, `warning`, `danger`.
  - **Behavior & Placement:** `4200ms` auto-dismiss, tap-to-dismiss, max **3** stacked toasts positioned cleanly above the floating dock (`bottom: 96px` + bottom safe-area inset) using native `elevation` (no blur).
  - **Undo (`Hoàn tác`) Scope:** Optional `Hoàn tác` action is wired **only for reversible mutations** (e.g., archiving a wallet calls `updateAccount(id, { isArchived: false })` on undo); permanent deletes emit a confirmation toast without a fake undo button.
- **Overlay Kit (`Dialog`, `ConfirmDialog`, `BottomSheet`, `Popover` — Kits #10, #14):**
  - `Dialog`: `rounded-[24px]` modal with `border-divider` header separation and `bg-black/45` scrim.
  - `ConfirmDialog`: Destructive confirmation modal pairing `outline` Cancel with a distinct `dangerSolid` Confirm CTA (`bg-danger` + `text-danger-foreground`).
  - `BottomSheet`: Primary Android overlay for `Tiện ích` and action menus—slides up from the bottom with a centered drag handle, `bg-card`, `border-border`, and **`>= 48dp`** (`min-h-12`) action rows (on Web falls back to centered `Dialog`).
  - `Popover`: Triggered by `⋯` menu icon; on Android renders as a one-handed **`BottomSheet`** with `>= 48dp` colored action rows (`edit` blue, `warning` amber, `primary` green, `danger` red); on Web renders an anchored dropdown menu.
- **Wallet Cards (Kit #13) & Categories Kit (Kit #22):**
  - **Typed Wallet Cards (`CASH`, `BANK`, `E_WALLET`, `SAVINGS`):** Compact mobile card with tinted `IconTile`, wallet name + type badge, reference, bold `tabular-nums` `currentBalanceVnd`, and semantic CRUD controls (`warning` *Đối soát*, `edit` *Sửa*, `Popover` -> `BottomSheet` for *Lưu trữ* / *Xóa*).
  - **Archived Wallet Card:** Dashed recessed card (`border-dashed bg-card-elevated opacity-80`) with `Đã lưu trữ` pill and green `Khôi phục` CTA.
  - **Live Reconcile Delta Box:** Real-time `+/- VND` delta preview comparing book balance vs actual balance inside `ReconcileAccountDialog`.
  - **Categories Kit (`CategoriesPanel`):** `SegmentedControl` switching `Chi tiêu` / `Thu nhập`, system lock (`isSystem` lock badge) vs custom reorder/edit/delete with a **4-color (`green`, `blue`, `amber`, `rose`) × 16-icon** visual picker.
  - **Real API Data Integrity Rule:** Real Module `02` screens render **real API fields only** (`Account`: `name`, `type`, `reference`, `currentBalanceVnd`, `isArchived`; `Category`: `name`, `type`, `icon`, `color`, `isSystem`, `sortOrder`)—never display fabricated monthly counts or fake badges on real wallets.
- **Recent Transactions (`TransactionList`):** Uses `border-divider` row dividers and passes `showAccount` on Android dashboard so each row clearly shows `Account · Date` alongside tabular VND amounts.

---

## 5. Layout Principles & Mandatory Rules (#23, #24)

### Rule #23 — Zero-Subtitle Rule (Mandatory)
- **Zero Explanatory Subtitles:** Never place explanatory description sentences beneath `PageHeading`, `PanelHeading`, or `OverviewHeading` on any Android screen or panel (enforced by removing `description` from heading primitives).
- **Permitted Secondary Header Content:** Only dynamic data pills (`badge?: ReactNode`, e.g., `5 ví`, `T12/2026`, `1 cảnh báo`) or live error/warning banners are allowed next to titles.

### Rule #24 — Compact Mobile Card-First Density (Mandatory)
- **Compact Mobile Card Density:** Organize information into compact 1–2 column cards (`p-3.5`–`p-4`, `gap-3`) with zero horizontal clipping (`min-w-0`, `flex-1`, `flex-wrap`) so balances, badges, progress bars, and action clusters fit cleanly within `360dp–480dp` viewports.
- **Touch Ergonomics:** Maintain **`>= 48dp`** (`min-h-12`) hit targets on all dock tabs, `BottomSheet` tiles/rows, and primary mobile buttons.
- **One-Handed Ergonomics:** Primary navigation and quick capture live in the bottom thumb zone (Floating Dock + centered FAB); top area houses scannable status and the Hero Balance card.
- **Safe Area & Scroll Clearance:** Scrollable content includes sufficient bottom padding (`>= 108dp`) so the last transaction or card clears the floating dock cleanly.
- **Android Dashboard Stack (`dashboard.android.tsx`):**
  1. Compact Zero-Subtitle top bar with greeting/title + dynamic pill and `PeriodSelect`.
  2. Hero Balance Card (`rounded-[24px]`, `bg-hero`) with `Ẩn số` / `Hiện số` toggle, total balance, and income/expense split.
  3. Quick Budget Progress Strip (`Ngân sách nhanh`) powered by `getBudgetUsage` with 80% warning tick & pill percentage badges.
  4. Recent Transactions Card (`Giao dịch gần đây`, `rounded-[20px]`) with `showAccount` (`Account · Date`) and `tabular-nums`.
- **Sổ Tiền Android Screen Mapping:**
  - Direct Dock Tabs: `dashboard.android.tsx` (*Tổng quan*), `transactions.tsx` (*Giao dịch*), `statistics.tsx` (*Thống kê*), plus `Tiện ích` `BottomSheet`.
  - Via `Tiện ích` `BottomSheet`: `accounts.tsx` (*Tài khoản*), `budgets.tsx` (*Ngân sách*), `forecast.tsx` (*Dự báo*), `settings.tsx` (*Cài đặt*).
  - Secondary Flows: `profile.tsx` (*Hồ sơ*), `login.tsx`, `register.tsx`, and receipt capture/quick-add flows from the 3 FAB actions.

---

## 6. Depth & Elevation

- **Native Elevation Only:** Use React Native `elevation` (e.g., `elevation: 6` on the floating dock, `elevation: 8` on the circular FAB, `elevation: 4` on Toasts & `BottomSheet`, `elevation: 2` on fanned action cards) paired with soft native shadow props and `1px` `border-border`.
- **No Blur Filters:** Never use CSS `backdrop-filter` or `backdrop-blur` in Android components; achieve visual separation via solid theme tokens (`bg-dock-bg`, `bg-card-elevated`, `bg-hero`) and scrim overlays (`bg-black/45`).

---

## 7. Future Module Visual Blueprints (Modules 03–10, Kits #15–#21)

Unimplemented backend modules (`03`–`10`) are codified below as native Android blueprints sharing the exact same palette tokens, Zero-Subtitle headers, compact 1–2 col cards, `BottomSheet` overlays, and `useToast()` feedback without adding unbacked routes ahead of backend APIs. Existing mock screens (`dashboard.android`, `transactions`, `budgets`, `statistics`, `forecast`) stay bound to `mockFinanceRepository` until real endpoints ship.

- **Adaptive Income Mode (`#15`, Module 01 / 09):** `SegmentedControl` toggling `Lương tháng (MONTHLY)` vs `Theo ngày (DAILY)` overview summary tiles (`bg-card-elevated`, `tabular-nums`, pay-cycle pill).
- **Module 03 — Bank Notification Review Tray (`#16`):** Native Android NotificationListener review queue (`BIDV`, `VietinBank`, `TCB`, `MoMo`) showing bank badge, `tabular-nums` VND delta, suggested category pill, `raw_hash` dedup note, and thumb-friendly `outline` `Bỏ qua` / `primary` `✓ Ghi sổ` pills firing a `Toast`.
- **Module 04 — Locket Quick Capture & Photo Feed (`#17`):** `SegmentedControl` (`Chụp` / `Kho ảnh`) pairing a `1:1` camera viewfinder (local compression, 1 photo/tx, launched from the FAB `Chụp ảnh nhanh`) + fast VND entry with a 2-column Locket photo feed (`rounded-[22px]`, category pill + bottom scrim amount).
- **Module 05 — Virtual Jars & 80% Budget Marker (`#18`):** Compact vertical/2-col jar cards (`Tiền ảo` blue badge, remaining/allocated `tabular-nums`, progress bar with `80%` threshold tick, category pills, `edit` `Gán danh mục` and `primary` `+ Tự chia tiền` actions).
- **Module 06 — Active Goal, Daily Limit `L_max` & Goal Wrapped Story (`#19`):** Hero `bg-hero` card for the single `ACTIVE` goal bound to a real wallet (`TOTAL_BALANCE`), progress bar, highlighted daily limit `L_max` (`tabular-nums`), sealed future letter badge, and full-width `Goal Wrapped` Story modal (`rounded-[24px]`).
- **Module 07 & 08 — Personal Debts & 4-Mode Group Bill Split + VietQR (`#20`):** `SegmentedControl` switching Personal Debts (zero-interest `ĐANG CHO VAY` / `ĐANG ĐI VAY`, `exclude_from_ml = true`, partial repayment bar) and Online-only Group Bill Split (`Chia đều`, `Tỷ lệ`, `Số tiền`, `Từng món`), transparent personal vs advance accounting tiles, 2-way confirmation (`✓ Đã nhận`), 3-hour repeat reminders (`🔔 Nhắc`), and a `VietQR` payment `Dialog` / `BottomSheet`.
- **Module 09 — Offline Sync Conflict 2-Column Resolution Modal (`#14`):** 2-column comparison `Dialog` (`Bản trên máy này` vs `Bản máy chủ`) highlighting conflicting values with `warning` tint and explicit keep-local vs keep-server buttons firing a `Toast`.
- **Module 10 — ML Forecast Confidence Band & Notification Center (`#21`):** Stacked compact cards pairing an SVG spend forecast chart (solid green actual, dashed blue ML prediction, green confidence band, dashed amber goal limit line, `MAE`/`RMSE` mono pills, early-warning alert) with a Notification Center (`StatusBadge` unread count, semantic icon tiles, mark-all-read).

---

## 8. Do's and Don'ts

- **Do:**
  - Enforce minimum **`48dp`** (`min-h-12`) touch targets on all dock tabs, `BottomSheet` tiles/rows, and primary mobile actions (`>= 44dp` minimum for inline controls).
  - Enforce **Zero-Subtitle (#23)** on every `PageHeading`, `PanelHeading`, and `OverviewHeading`; use dynamic `badge` pills only.
  - Enforce **Compact Mobile Card Density (#24)** (1–2 cols, `p-3.5`–`p-4`, `gap-3`, zero horizontal clipping).
  - Use Semantic CRUD button variants (`primary`, `edit`, `warning`, `danger`, `dangerSolid` with `danger-foreground`/`warning-foreground`) and `useToast()` feedback above the dock.
  - Keep the circular FAB `#1ed760` with `#000000` `+` icon (`colors.fab` / `colors['fab-ink']`) in BOTH Light and Dark themes.
  - Preserve all 4 dock tabs (`Tổng quan`, `Giao dịch`, `Thống kê`, `Tiện ích`), the `Tiện ích` 4-item `BottomSheet`, and all 3 FAB arc actions (`Chụp hóa đơn`, `Ghi thu/chi`, `Chụp ảnh nhanh`).
  - Use `tabular-nums` for every VND figure and keep all copy in Vietnamese.
- **Don't:**
  - Never add explanatory description subtitles under headings.
  - Never inject fake monthly counts or mock badges onto real API Module `02` screens (`/tai-khoan`).
  - Never import or write `backdrop-filter`, `backdrop-blur`, or Web-only CSS rules in `*.android.tsx` files.
  - Never hardcode `#14392d`, `#ffc1b5`, or `#527362` in Android Hero cards—always use `bg-hero`, `border-hero-border`, `colors['hero-income']`, and `colors['hero-expense']`.
  - Never render white text on `#1ed760`, `#f3727f`, or `#ffa42b` in Dark mode—always use `primary-foreground`, `danger-foreground`, and `warning-foreground` (`#000000` Dark).
  - Never obscure bottom list items or Toasts behind the floating dock.
  - Never break `FinanceState`, `useReportMonth`, `summarizeTransactions`, `transactionsForMonth`, or `formatVnd` data contracts.

---

## 9. Responsive Behavior

- **Compact Phones (`360dp–390dp` width):** Dock horizontal margins `12–16dp`, compact tab labels without wrapping, Hero balance scales cleanly without overflowing, compact 1-column (or dense 2-column metric) card stack (`p-3.5`, `gap-3`), zero horizontal clipping.
- **Standard & Large Phones (`391dp–480dp` width):** Comfortable `16dp` outer horizontal gutters, compact `rounded-[20px]` cards (`p-3.5`–`p-4`, `gap-3`), and the `rounded-[28px]` floating dock.
- **Touch Targets & Feedback:** All pressables use `active:opacity-75` (or native press scaling on the FAB), `min-h-12` (`48dp`) for navigation and `BottomSheet` targets, and `keyboardShouldPersistTaps="handled"` inside dialogs, sheets, and forms.

---

## 10. Agent Prompt Guide

Use this quick-reference block when building or auditing Sổ Tiền Android screens:

```text
System: Sổ Tiền Android (60% Spotify / 40% Apple) — Navigation Style 1 & 24-Kit
Modes: Light Apple (#f5f5f7 canvas, #ffffff card/dock, #1d1d1f ink, #169c46 primary/#ffffff on-primary, #14241b hero/#243b2e border, #e5e5ea border, #d93f4c danger/#ffffff danger-foreground, #d97706 warning/#ffffff warning-foreground)
       Dark Spotify (#121212 canvas, #181818 card/dock, #ffffff ink, #1ed760 primary/#000000 ink, #1b221e hero/#2a3a30 border, #2a2a2a border, #f3727f danger/#000000 danger-foreground, #ffa42b warning/#000000 warning-foreground, #539df5 info)
Rule #23 Zero-Subtitle: NO explanatory subtitles under PageHeading/PanelHeading/OverviewHeading; allow dynamic data pills (`badge`) only.
Rule #24 Compact Density: 1-2 col mobile cards (p-3.5/p-4, gap-3), zero horizontal clipping, >= 48dp dock & BottomSheet targets.
Buttons (#12): primary (Green Add/Confirm), edit (Blue Edit), warning (Amber Reconcile), danger (Soft Rose Card Delete), dangerSolid (Solid Red Popup Confirm + danger-foreground); compact sm/iconOnly clusters.
Toast (#11): ToastProvider + useToast() (success|info|warning|danger, 4200ms auto-dismiss, max 3 stack above dock at bottom: 96px + safe-area, real Hoàn tác only for reversible actions).
Overlays (#10/#14): BottomSheet (Android slide-up with drag handle & >=48dp targets for Tiện ích & Popover fallback), Dialog (rounded-[24px]), ConfirmDialog (dangerSolid), SegmentedControl (pill track).
FAB: Circular 52-54px, #1ed760 (colors.fab) + #000000 (colors['fab-ink']) in BOTH Light & Dark, rotates 45deg -> 3 arc actions (Chụp hóa đơn, Ghi thu/chi, Chụp ảnh nhanh)
Dock: Floating rounded-[28px], 68-72px height, 4 tabs >= 48dp (Tổng quan, Giao dịch, Thống kê, Tiện ích BottomSheet -> Tài khoản, Ngân sách, Dự báo, Cài đặt)
Radii: Hero=24px (rounded-[24px]), Card=20px (rounded-[20px]), Dock=28px (rounded-[28px]), Pills=rounded-full
Constraints: ZERO backdrop-filter / Web-only CSS; native Roboto + tabular-nums VND (150.000 ₫); 100% Vietnamese copy; real API screens render real API fields only.
```
