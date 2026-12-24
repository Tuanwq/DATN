# Design System Specification: Sổ Tiền — Web (Apple × Spotify 70/30)

This specification defines the unified **Web** design language for **Sổ Tiền**, a personal finance application for young Vietnamese users. It blends **70% Apple clarity** (calm surfaces, generous whitespace, hairline borders, precision typography) with **30% Spotify energy** (vibrant green focal accents, pill CTAs, confident visual contrast), with equal first-class support for **Light (Apple)** and **Dark (Spotify)** modes.

---

## 1. Visual Theme & Atmosphere

- **Platform Mix:** **70% Apple / 30% Spotify** (`Web 70/30 Apple×Spotify`).
- **Mood & Density:** Airy, calm, and tool-like precision on desktop and tablet viewports. Financial metrics breathe inside crisp framed surfaces without visual clutter, while energetic green highlights guide attention to primary actions, active navigation, and positive cash flow.
- **Dual-Mode Parity:** **Light (Apple)** and **Dark (Spotify)** are designed as equal peers—never an afterthought invert. Light mode leans on cool neutral off-white canvas (`#f5f5f7`) and pure white cards (`#ffffff`) with deep forest emerald (`#169c46`); Dark mode leans on Spotify obsidian surfaces (`#121212` / `#181818` / `#0b0b0b`) with vivid Spotify green (`#1ed760`) and crisp black ink (`#000000`) on filled accents.
- **Language & Domain Rule:** All user-facing copy is strictly **Vietnamese** (e.g., *Tổng quan*, *Giao dịch*, *Tài khoản*, *Ngân sách*, *Thống kê*, *Dự báo*, *Cài đặt*). Currency values use standard Vietnamese Dong formatting (`150.000 ₫`) with mandatory `tabular-nums`.

---

## 2. Color Palette & Roles

All tokens are defined in `apps/client/src/theme/palette.json` and mapped dynamically into CSS variables (`var(--<token>)`) via `useTheme()` and `apps/client/tailwind.config.js`.

| Semantic Token | Light (Apple) | Dark (Spotify) | Usage Role |
| :--- | :--- | :--- | :--- |
| `background` (canvas) | `#f5f5f7` | `#121212` | Global page background canvas |
| `sidebar` | `#ffffff` | `#0b0b0b` | Fixed Apple desktop navigation sidebar |
| `card` | `#ffffff` | `#181818` | Primary content cards and dashboard panels |
| `card-elevated` | `#fafafc` | `#222222` | Elevated panels, sidebar account card, hover/popover surfaces |
| `input` / `muted` | `#f0f0f3` | `#1f1f1f` | Text input fields, secondary chips, subtle recessed controls |
| `border` | `#e5e5ea` | `#2a2a2a` | 1px hairline borders framing cards, sidebar, and header |
| `divider` | `#f0f0f2` | `#242424` | Hairline separators between transaction rows and dialog headers |
| `foreground` (ink) | `#1d1d1f` | `#ffffff` | Primary headings, body text, prominent VND figures |
| `muted-foreground` | `#6e6e73` | `#b3b3b3` | Secondary labels, dates, descriptions, chart axes |
| `primary` (accent) | `#169c46` | `#1ed760` | Primary pill CTA fill, active icons, income highlight |
| `primary-foreground` | `#ffffff` | `#000000` | High-contrast text/icon ink rendered on `primary` surfaces |
| `primary-hover` | `#12823a` | `#3be477` | Web hover state for primary pill CTAs |
| `ring` | `#169c46` | `#1ed760` | Keyboard focus ring (`focus-visible` and input focus border) |
| `nav-selected` | `#e6f6ec` | `#163020` | Active navigation pill background and selected option fill |
| `nav-ink` | `#169c46` | `#1ed760` | Active navigation label and icon color |
| `positive` / `chart-income` | `#169c46` | `#1ed760` | Income bars, positive trends, healthy budget status |
| `chart-expense` | `#d2d2d7` | `#363636` | Neutral comparative expense bars in dual-series charts |
| `danger` (expense) | `#d93f4c` | `#f3727f` | Expense amounts, over-budget alerts, negative deltas, `dangerSolid` fill |
| `danger-foreground` | `#ffffff` | `#000000` | High-contrast WCAG AA text/icon ink rendered on solid `danger` (`dangerSolid`) buttons |
| `warning` | `#d97706` | `#ffa42b` | Approaching-limit budget warnings (80%–100%), reconcile accent |
| `warning-foreground` | `#ffffff` | `#000000` | High-contrast WCAG AA text/icon ink rendered on solid `warning` accents |
| `info` | `#2563eb` | `#539df5` | Informational badges, edit action accents, neutral account/category highlights |
| `mint` | `#1ed760` | `#1ed760` | Vibrant Spotify green highlight accent token |
| `green-tile` / `green-ink` | `#e6f6ec` / `#169c46` | `#163020` / `#1ed760` | Soft green tile/pill background and ink (`IconTile`, `StatusBadge`, positive deltas) |
| `amber-tile` / `amber-ink` | `#fef3c7` / `#b45309` | `#332514` / `#ffa42b` | Soft amber tile/pill background and ink (`warning` buttons, budget warnings) |
| `blue-tile` / `blue-ink` | `#e8f1fd` / `#2563eb` | `#17263a` / `#539df5` | Soft blue tile/pill background and ink (`edit` buttons, info badges) |
| `rose-tile` / `rose-ink` | `#fdecef` / `#d93f4c` | `#361c20` / `#f3727f` | Soft rose tile/pill background and ink (`danger` soft card-delete buttons, expense deltas) |
| `hero` / `hero-border` | `#14241b` / `#243b2e` | `#1b221e` / `#2a3a30` | Featured dark-emerald balance card surface and border |
| `hero-muted` | `#a7c4b3` | `#b3b3b3` | Secondary metadata on hero balance cards |
| `hero-income` / `hero-expense` | `#1ed760` / `#ff8e97` | `#1ed760` / `#f3727f` | High-contrast income/expense indicators inside hero cards |
| `fab` / `fab-ink` | `#1ed760` / `#000000` | `#1ed760` / `#000000` | Shared Spotify green accent token for floating actions |
| `dock-bg` | `#ffffff` | `#181818` | Dock surface token (shared across theme schema) |

**Contrast Target:** All foreground/background pairings meet or exceed **WCAG AA** (`>= 4.5:1` for body text, `>= 3:1` for large numbers and interactive UI components) in both Light and Dark modes. All **39 existing keys** in `palette.json` remain intact alongside the **2 additive WCAG AA ink keys** (`danger-foreground`, `warning-foreground` — 41 flat keys per mode).

---

## 3. Typography Rules

- **Font Stack (Web):**
  ```css
  font-family: "SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  ```
  Paired with `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;` inside `@media screen` in `apps/client/global.css`.
- **Vietnamese Diacritics:** Native system fonts render stacked Vietnamese diacritics (e.g., *Ngân sách*, *Tổng số dư*, *Chi tiêu tháng này*, *Dự báo*) cleanly without vertical clipping or missing glyphs. Never bundle heavy external fonts that break diacritic kerning.
- **Financial Figures (`tabular-nums`):** Every VND balance, delta percentage, budget ratio, and transaction row amount MUST apply `tabular-nums` (`font-variant-numeric: tabular-nums`) so columns align vertically and digits do not jitter on updates.
- **Type Scale:**
  - **Page Title (`PageHeading`):** `30px–36px` (`text-3xl md:text-4xl`), `font-extrabold` (800), tight tracking (`tracking-tight`).
  - **Hero Balance Figure:** `32px–40px`, `font-extrabold`, `tracking-tight`, `tabular-nums`.
  - **Section / Panel Heading (`PanelHeading`):** `18px` (`text-lg`), `font-bold` (700).
  - **Card Metric Value:** `22px–24px`, `font-bold`, `tabular-nums`.
  - **Body & Table Cell:** `14px–16px`, `font-normal` (400) or `font-semibold` (600) for labels.
  - **Caption / Helper (`MutedText`):** `12px–14px`, `text-muted-foreground`.

---

## 4. Component Stylings (24-Kit Apple × Spotify)

- **Web Cards (`Card`):** `rounded-[18px]` (`18px` radius), `border border-border`, `bg-card`. Compact fixed padding `p-3.5`–`p-4` (`14px–16px`) for dense entity/KPI cards and `p-4`–`p-5` for major container panels—never stretch padding or font sizes disproportionately on wide monitors.
- **Semantic Color-Coded CRUD Buttons (`Button` — Kit #12):**
  - `primary` (Green — Add / Confirm): Pill shape (`rounded-full`), `bg-primary` with `text-primary-foreground` (`#ffffff` Light / `#000000` Dark), `hover:bg-primary-hover`, `active:opacity-75`, minimum height `44px` (`min-h-11`).
  - `edit` (Blue — Edit): Pill shape (`rounded-full`), `bg-blue-tile` with `text-blue-ink` and `border border-info`.
  - `warning` (Amber — Reconcile / Adjust): Pill shape (`rounded-full`), `bg-amber-tile` with `text-amber-ink` and `border border-warning` (any solid warning pill uses `bg-warning` with `text-warning-foreground`).
  - `danger` (Soft Rose — Card Delete): Pill shape (`rounded-full`), `bg-rose-tile` with `text-rose-ink` and `border border-danger`.
  - `dangerSolid` (Solid Red — Destructive Confirm in pop-ups): Pill shape (`rounded-full`), `bg-danger` with `text-danger-foreground` (`#ffffff` Light / `#000000` Dark for WCAG AA legibility).
  - `outline`: Pill shape (`rounded-full`), `bg-card border-border hover:bg-muted`.
  - `ghost`: `rounded-xl`, `border-transparent hover:bg-muted` (allows clean list-item overrides on Settings and Sidebar Account).
  - **Compact `sm` & Icon-Only Card Action Clusters:** Entity cards and table rows support `size="sm"` (`h-9` / `36px` compact pill) and `iconOnly` (`w-9 h-9 rounded-xl` or circular `w-11 min-h-11 rounded-full`) colored clusters (`primary` green, `edit` blue, `warning` amber, `danger` soft rose) so CRUD actions stay scannable without visual clutter.
- **Inputs, Selectors & Segmented Control (`Input`, `Select`, `SegmentedControl`):**
  - `Input`: `rounded-xl`, `bg-input`, `border-border`, `focus-within:border-ring`, `min-h-11`.
  - `Select` (including `PeriodSelect`): Pill trigger `rounded-full border border-border bg-card px-4 min-h-11 hover:bg-muted`; options open in a `rounded-[24px]` Dialog with `bg-nav-selected` active rows.
  - `SegmentedControl` (`apps/client/src/ui/segmented-control.tsx`): Pill track (`rounded-full bg-input border border-border p-1`) with active elevated pill (`bg-card text-foreground` or semantic tint) used for `Chi tiêu` / `Thu nhập` tabs, transaction type filters, and mode switches.
- **Action Feedback Toast System (`ToastProvider` / `useToast` — Kit #11):**
  - Mounted at root (`apps/client/src/app/_layout.tsx`) and exposed via `useToast()`.
  - **4 Semantic Levels:** `success` (green), `info` (blue), `warning` (amber), `danger` (rose/red).
  - **Behavior:** `4200ms` auto-dismiss, tap-to-dismiss, max **3** stacked toasts simultaneously. On Web, anchored bottom-right (`bottom-5 right-5`).
  - **Undo (`Hoàn tác`) Scope:** Optional `action: { label: 'Hoàn tác', onPress }` is wired **strictly for reversible backend mutations** (e.g., archiving an account calls `updateAccount(id, { isArchived: false })` on undo). Permanent destructive deletes show a confirmation toast without a fake undo button.
- **Overlay Kit (`Dialog`, `ConfirmDialog`, `BottomSheet`, `Popover` — Kits #10, #14):**
  - `Dialog`: Modal card with `rounded-[24px]`, `border-divider` bottom header separator, `bg-black/45` backdrop scrim, and circular ghost close button.
  - `ConfirmDialog`: Standardized destructive confirmation dialog displaying clear consequence copy with `outline` Cancel separated from a `dangerSolid` Confirm CTA (`bg-danger` + `text-danger-foreground`).
  - `BottomSheet`: Cross-platform sheet primitive (`apps/client/src/ui/bottom-sheet.tsx`). On Android renders a slide-up sheet with drag handle & `>=48dp` targets; on Web falls back cleanly to a centered `rounded-[24px]` `Dialog` modal.
  - `Popover`: Floating context menu (`apps/client/src/ui/popover.tsx`) triggered by `⋯` icon button. On Web renders an anchored dropdown (`rounded-2xl bg-card border border-border`) with semantic colored action rows (`edit` blue, `warning` amber, `primary` green, `danger` red); on Android falls back to `BottomSheet`.
- **Wallet Cards (Kit #13) & Categories Kit (Kit #22):**
  - **Typed Wallet Cards (`CASH`, `BANK`, `E_WALLET`, `SAVINGS`):** Each card displays a tinted `IconTile`, wallet name + type badge, reference metadata, bold `tabular-nums` `currentBalanceVnd`, and compact semantic CRUD controls (`warning` *Đối soát*, `edit` *Sửa*, `Popover` *Lưu trữ* / *Xóa*).
  - **Archived Wallet Card:** Recessed dashed-border card (`border-dashed bg-card-elevated opacity-80`) with `Đã lưu trữ` pill and green `Khôi phục` restore CTA.
  - **Live Reconcile Delta Box:** Inside `ReconcileAccountDialog`, compares book balance vs entered actual balance and displays the real-time `+/- VND` delta (`positive` / `danger` + `tabular-nums`) before committing.
  - **Categories Kit (`CategoriesPanel`):** Uses `SegmentedControl` to switch `Chi tiêu` / `Thu nhập` grids. System categories (`isSystem`) render a lock badge (`Mặc định` + lock icon) with no edit/delete buttons; custom categories support reorder, colored `edit`/`danger` actions, and a **4-color (`green`, `blue`, `amber`, `rose`) × 16-icon** visual picker in the form dialog.
  - **Real API Data Integrity Rule:** Real screens (e.g., Module `02` `/tai-khoan`) MUST render **real backend API fields only** (`Account`: `name`, `type`, `reference`, `currentBalanceVnd`, `isArchived`; `Category`: `name`, `type`, `icon`, `color`, `isSystem`, `sortOrder`)—never inject fabricated monthly totals, fake transaction counts, or mock badges onto real wallet/category cards.
- **Navigation Shell (`AppShell` Web):**
  - **Apple Sidebar:** Fixed left rail using `bg-sidebar` and right `border-border`, collapsible width transition (`240ms ease-in-out`). Links use `rounded-full` pills; active route highlights with `bg-nav-selected` and `text-nav-ink`.
  - **Frosted Sticky Header:** Top bar on Web uses `.app-frosted-header` (`backdrop-filter: saturate(180%) blur(18px); -webkit-backdrop-filter: saturate(180%) blur(18px);`) over semi-transparent surface (`rgba(255,255,255,0.80)` Light / `rgba(18,18,18,0.82)` Dark) with hairline `border-border`.
- **Delta Badges, Status Badges & Icon Tiles:**
  - `StatusBadge` and KPI trend deltas render as compact pills (`rounded-full`) with semantic soft tint (`bg-green-tile`/`text-green-ink`, `bg-amber-tile`/`text-amber-ink`, `bg-blue-tile`/`text-blue-ink`, `bg-rose-tile`/`text-rose-ink`) and `tabular-nums`.
  - `IconTile` renders `36×36px` (`h-9 w-9 rounded-xl`) tinted squares using `<tone>-tile` and `<tone>-ink`.

---

## 5. Layout Principles & Mandatory Rules (#23, #24)

### Rule #23 — Zero-Subtitle Rule (Mandatory)
- **Zero Explanatory Subtitles:** Explanatory description lines beneath `PageHeading`, `PanelHeading`, and `OverviewHeading` are **strictly forbidden** across all screens and panels (compile-time enforced by omitting `description` from heading components).
- **Permitted Secondary Header Content:** Only dynamic data pills (`badge?: ReactNode`, e.g., `5 ví`, `T12/2026`, `1 cảnh báo`) or live error/warning status banners are permitted alongside headings.

### Rule #24 — Dense Multi-Column Card-First Layout (Mandatory)
- **Container Cap:** Web main content expands up to **`max-w-[1536px]`** (`px-4 md:px-6 xl:px-8`) so ultrawide monitors show dense side-by-side cards rather than oversized stretched cards or empty gutters.
- **4 Responsive Density Tiers (`useWindowLayout().columns` & `ResponsiveGrid`):**
  - `< 720px`: **1 column**
  - `720px – 1079px`: **2 columns**
  - `1080px – 1359px`: **3 columns**
  - `>= 1360px`: **4 columns** (or 12-column bento layout)
- **Fixed Compact Card Rhythm:** Keep card padding (`p-3.5`–`p-4`), inter-card gutter (`gap-3` = `12px`), and typography scale fixed as viewport width grows—add more columns via deterministic negative-margin `ResponsiveGrid` widths (`100% / columns`), never scale up single cards to fill width.
- **Dashboard Hierarchy (`Tổng quan`):**
  1. Sticky frosted page header with period pill selector (`PeriodSelect`) and quick actions.
  2. Top summary row: Hero `bg-hero` `BalanceCard` (with `Ẩn số` / `Hiện số` balance masking toggle) + compact KPI Metric Cards (`Thu nhập`, `Chi tiêu`, `Tỷ lệ tiết kiệm`).
  3. Mid analytics row: Cash Flow Chart (`Dòng tiền`, Zero-Subtitle) paired with Budget Progress (`Ngân sách` with 80% warning tick & pill percentage badge).
  4. Bottom table panel: Recent Transactions (`Giao dịch gần đây`) separated by `border-divider` hairlines.
- **Sổ Tiền Web Screen Mapping:**
  - `dashboard.tsx` (*Tổng quan*): Hero `bg-hero` balance with mask toggle, dense KPI grid, cash-flow chart, 80%-marker budget progress, recent transactions (`mockFinanceRepository`).
  - `transactions.tsx` (*Giao dịch*): Filter bar with `Input` & `SegmentedControl`, dense list/table, detail panel (`mockFinanceRepository`).
  - `accounts.tsx` (*Tài khoản*): Real-API Module `02` typed wallet cards (`ResponsiveGrid` 1–4 cols), dashed archived section, `ReconcileAccountDialog` live delta, `ConfirmDialog`, `Popover`, and `SegmentedControl` `CategoriesPanel` with 4-color × 16-icon picker.
  - `budgets.tsx` (*Ngân sách*): Dense 1–4 col grid with 80% warning marker and semantic `positive` / `warning` / `danger` progress bars (`mockFinanceRepository`).
  - `statistics.tsx` (*Thống kê*) & `forecast.tsx` (*Dự báo*): Analytical charts and dense multi-column projected cards (`mockFinanceRepository`).
  - `settings.tsx` (*Cài đặt*) & `profile.tsx` (*Hồ sơ*): Real-API Module `01` Zero-Subtitle card-first multi-column layout, theme switcher with Toast feedback, semantic CRUD buttons.
  - `login.tsx` / `register.tsx`: Clean centered `rounded-[18px]` auth cards on `bg-background` with Zero-Subtitle headers and Toast feedback.

---

## 6. Depth & Elevation

- **Hairline-First Philosophy (Apple):** Web relies primarily on tonal surface contrast (`background` -> `card` -> `card-elevated`) and crisp `1px` hairline borders (`border-border`) rather than heavy drop shadows.
- **Frosted Translucent Layer:** Sticky header uses `.app-frosted-header` blur (`saturate(180%) blur(18px)`) scoped strictly inside `@media screen` in `global.css` so Web gains Apple glass depth without affecting Android Metro/Hermes bundles.
- **Modal & Popover Overlay:** Dialogs elevate via `bg-black/45` scrim + crisp `border-border` on `bg-card`; Popovers and Toasts sit above content with crisp hairline borders and subtle Web elevation.

---

## 7. Future Module Visual Blueprints (Modules 03–10, Kits #15–#21)

Unimplemented backend modules (`03`–`10`) are documented here as shared design blueprints so upcoming slices inherit identical tokens, Zero-Subtitle headers, dense `ResponsiveGrid` cards, semantic CRUD buttons, and overlays without inventing throwaway routes ahead of backend schemas. Existing mock screens (`dashboard`, `transactions`, `budgets`, `statistics`, `forecast`) remain bound to `mockFinanceRepository` until their real APIs land.

- **Adaptive Income Mode (`#15`, Module 01 / 09):** `SegmentedControl` switching `Lương tháng (MONTHLY)` vs `Theo ngày (DAILY)` overview summary cards (`bg-card-elevated`, `tabular-nums`, pay-cycle badge).
- **Module 03 — Bank Notification Review Tray (`#16`):** Review cards for Android bank notifications (`BIDV`, `VietinBank`, `TCB`, `MoMo`) showing bank badge, parsed `tabular-nums` VND delta, suggested category pill, `raw_hash` duplicate protection notice, and `outline` `Bỏ qua` / `primary` `✓ Ghi sổ` actions (with Toast confirmation).
- **Module 04 — Locket Quick Capture & Photo Feed (`#17`):** `SegmentedControl` (`Chụp` / `Kho ảnh`) pairing a `1:1` dark-emerald capture frame (local compression, 1 photo/transaction) + fast VND input with a 2–4 column Locket photo card grid (`rounded-[22px]`, category badge + bottom scrim amount).
- **Module 05 — Virtual Jars & 80% Budget Marker (`#18`):** Dense multi-column jar cards (`Tiền ảo` blue badge, allocated vs remaining `tabular-nums`, progress bar with `80%` threshold tick, multi-category tag pills, `edit` `Gán danh mục` and `primary` `+ Tự chia tiền` actions).
- **Module 06 — Active Goal, Daily Limit `L_max` & Goal Wrapped Story (`#19`):** Hero `bg-hero` card for the single `ACTIVE` goal linked to a real wallet (`TOTAL_BALANCE`), progress bar, highlighted daily spending limit `L_max` (`tabular-nums`), sealed future letter badge, and `Goal Wrapped` Story modal (`rounded-[24px]` `Dialog`).
- **Module 07 & 08 — Personal Debts & 4-Mode Group Bill Split + VietQR (`#20`):** `SegmentedControl` between Personal Debts (zero-interest `ĐANG CHO VAY` / `ĐANG ĐI VAY`, `exclude_from_ml = true`, partial repayment progress) and Online-only Group Bill Split supporting 4 modes (`Chia đều`, `Tỷ lệ`, `Số tiền`, `Từng món`), transparent personal vs advance accounting tiles, 2-way confirmation (`✓ Đã nhận`), 3-hour repeat reminders (`🔔 Nhắc`), and a `VietQR` payment `Dialog` modal.
- **Module 09 — Offline Sync Conflict 2-Column Resolution Modal (`#14`):** `Dialog` displaying a 2-column side-by-side diff (`Bản trên máy này` vs `Bản máy chủ`) highlighting conflicting fields with `warning` tint and explicit keep-local vs keep-server actions firing a `Toast`.
- **Module 10 — ML Forecast Confidence Band & Notification Center (`#21`):** Dual-panel analytical card pairing an SVG spend trajectory chart (solid green actual line, dashed blue ML prediction, green confidence band, dashed amber goal limit line, `MAE`/`RMSE` mono badges, early-warning banner) with a filterable Notification Center (`StatusBadge` unread count, semantic icon tiles, mark-all-read).

---

## 8. Do's and Don'ts

- **Do:**
  - Use semantic tokens from `palette.json` (`bg-card`, `bg-sidebar`, `border-divider`, `text-foreground`, `text-danger`, `text-danger-foreground`, `text-warning-foreground`) for every surface and text element.
  - Enforce **Zero-Subtitle (#23)** on every `PageHeading`, `PanelHeading`, and `OverviewHeading`; use dynamic `badge` pills only.
  - Enforce **Dense Multi-Column Card-First Layout (#24)** up to `max-w-[1536px]` (1/2/3/4 columns via `ResponsiveGrid`).
  - Use Semantic CRUD button variants (`primary`, `edit`, `warning`, `danger`, `dangerSolid`) and fire `useToast()` feedback on mutations.
  - Apply `tabular-nums` to all VND amounts, percentages, and summary numbers; keep all UI text in natural Vietnamese (`150.000 ₫`).
  - Keep `.app-frosted-header` and CSS-only hover/blur rules strictly inside `@media screen` or Web-guarded branches (`Platform.OS === 'web'`).
  - Maintain `focus-visible` keyboard focus rings (`var(--ring)`) on all interactive controls.
- **Don't:**
  - Never add explanatory description subtitles under page or panel titles.
  - Never inject fake monthly statistics or unbacked badges onto real API screens (e.g., `/tai-khoan`).
  - Never hardcode legacy emerald hexes (`#14392d`, `#3a6957`, `#a1ffcb`) in Web components or SVG logos.
  - Never remove or rename any of the 26 legacy keys (or 39 pre-existing keys) in `palette.json`.
  - Never put `backdrop-filter` or Web-only CSS outside `@media screen` where Android Metro could ingest it.
  - Never render white text on `#1ed760`, `#f3727f`, or `#ffa42b` in Dark mode—always use `primary-foreground`, `danger-foreground`, and `warning-foreground` (`#000000` Dark) for WCAG AA contrast.

---

## 9. Responsive Behavior

- **Wide Desktop (`>= 1360px`, cap `max-w-[1536px]`):** Collapsible fixed Apple left sidebar (`bg-sidebar`), frosted top header, **4-column** dense `ResponsiveGrid` / 12-col bento cards with fixed compact padding (`p-3.5`–`p-4`, `gap-3`).
- **Laptop (`1080px–1359px`):** Collapsible fixed Apple left sidebar, frosted top header, **3-column** dense card grids, full-width transaction table (`>= 1120px`).
- **Tablet (`720px–1079px`):** Collapsible sidebar or compact menu dialog, **2-column** card grids, master-detail or compact transaction view.
- **Narrow Web (`< 720px`):** **1-column** stacked cards (`rounded-[18px]`), compact transaction rows, minimum `44×44px` (`min-h-11`) interactive hit targets.
- **Reduced Motion:** Respect `@media (prefers-reduced-motion: reduce)` by disabling sidebar width transitions.

---

## 10. Agent Prompt Guide

Use this quick-reference block when building or auditing Sổ Tiền Web screens:

```text
System: Sổ Tiền Web (70% Apple / 30% Spotify) — 24-Kit Apple × Spotify
Modes: Light Apple (#f5f5f7 canvas, #ffffff card/sidebar, #1d1d1f ink, #169c46 primary/#ffffff on-primary, #e5e5ea border, #d93f4c danger/#ffffff danger-foreground, #d97706 warning/#ffffff warning-foreground)
       Dark Spotify (#121212 canvas, #0b0b0b sidebar, #181818 card, #ffffff ink, #1ed760 primary/#000000 on-primary, #2a2a2a border, #f3727f danger/#000000 danger-foreground, #ffa42b warning/#000000 warning-foreground, #539df5 info)
Rule #23 Zero-Subtitle: NO explanatory subtitles under PageHeading/PanelHeading/OverviewHeading; allow dynamic data pills (`badge`) only.
Rule #24 Density: max-w-[1536px] container cap; 4 tiers (<720=1col, 720-1079=2col, 1080-1359=3col, >=1360=4col) via ResponsiveGrid; compact p-3.5/p-4 & gap-3; never stretch single cards.
Buttons (#12): primary (Green Add/Confirm), edit (Blue Edit), warning (Amber Reconcile), danger (Soft Rose Card Delete), dangerSolid (Solid Red Popup Confirm + danger-foreground); compact sm/iconOnly clusters.
Toast (#11): ToastProvider + useToast() (success|info|warning|danger, 4200ms auto-dismiss, max 3 stack bottom-right, real Hoàn tác only for reversible actions like archive/restore).
Overlays (#10/#14): Dialog (rounded-[24px]), ConfirmDialog (dangerSolid), BottomSheet (Web Dialog fallback), Popover (Web dropdown menu), SegmentedControl (pill track).
Radii: Card=18px (rounded-[18px]), Dialog=24px (rounded-[24px]), Button/Select/NavActive=9999px (rounded-full), Input=12px (rounded-xl)
Header: .app-frosted-header inside @media screen only (backdrop-filter: saturate(180%) blur(18px))
Typography: System SF Pro / Apple-Vietnamese stack, mandatory tabular-nums for all VND (150.000 ₫)
Copy & Data: 100% Vietnamese; real API screens render real API fields only; preserve FinanceSnapshot contracts and all 39 existing + 2 additive palette.json keys.
```
