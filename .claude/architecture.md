# Architecture (`E:/DATN/DATN`)

Current state only — contracts that code and checks rely on. Section headings are area tags used in `history.md`.

## workspace
- Monorepo managed by `pnpm@11.10.0` (`pnpm-workspace.yaml`: `apps/*`, `packages/*`, `nodeLinker: hoisted`).
- Root `package.json` scripts delegate only to `apps/client` (`so-tien-frontend`); `@so-tien/api` and `@so-tien/shared` run via `pnpm --filter`.
- Main repo `E:/DATN/DATN` is on branch `main`. Local PostgreSQL Docker container `sotien-postgres` (`sotien_pgdata`) listens on `127.0.0.1:15432` (outside Windows Hyper-V excluded port range `55381-55480`).

## shared-contracts
- Package `@so-tien/shared` (`packages/shared`) is ESM and exposes subpath exports only (`./auth`, `./profile`, `./accounts`, `./categories`, `./transactions`, `./notification-imports`) — no root `index.ts`.
- New shared modules must be added to both `packages/shared/package.json` `exports` and `scripts.build` explicit `tsc` file list.
- Uses Zod v4 (`z.uuid()`, `z.iso.datetime()`, `.strict()`, `.refine()` on PATCH) with `camelCase` JSON fields and VND amounts clamped to safe JS integers (`positiveVndAmountSchema`: `1..Number.MAX_SAFE_INTEGER`).

## api-core
- Express 5 + TypeScript ESM (`apps/api`), Prisma 7.10.1 with `@prisma/adapter-pg` + `pg` (`DATABASE_URL` via `prisma.config.ts`), generated client at `apps/api/src/generated/prisma/client.js`.
- Auth middleware (`apps/api/src/auth/middleware.ts`) populates `req.user`, `res.locals.session`, and `res.locals.authTransport` (`'bearer' | 'cookie'`). Bearer requests with an `Origin` header are rejected; mutating routes apply `createRequireSameOriginForCookie(config)` on cookie transport.
- Error responses use flat JSON `{ error: '<CODE>' }` with statuses `400 INVALID_REQUEST`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `413 INVALID_REQUEST`, `500 SERVER_ERROR`.
- Database schema uses PostgreSQL native enums, UUID primary/foreign keys (accepting client-generated UUIDs on create), `BigInt` (`@db.BigInt`) for VND amounts serialized as JS `number` in JSON, `Timestamptz` dates serialized via `.toISOString()`, and `@map`/`@@map` to `snake_case`.
- API automated tests run via `pnpm --filter @so-tien/api test` (`node --test`) against an already-migrated PostgreSQL test DB configured via `AUTH_TEST_DATABASE_URL`, executing all 5 suites (`auth`, `profile`, `accounts-categories`, `transactions`, `notification-imports`) and cleaning up temporary users via `ON DELETE CASCADE`.

## accounts-categories
- `Account` (`accounts`): soft-deleted (`deletedAt`, `version` incremented in `db.$transaction`), tracks `openingBalanceVnd` and `currentBalanceVnd` (`BigInt`).
- `Category` (`categories`): system categories (`userId = null`, 9 seeded) are read-only (`403 FORBIDDEN` on mutate/delete); custom categories are hard-deleted via `DELETE /api/categories/:id`, guarded with `409 CONFLICT` (pre-check + Prisma `P2003` catch) when referenced by any `transactions` row (`ON DELETE RESTRICT`).

## transactions-notifications
- Prisma models & native PG enums (`apps/api/prisma/schema.prisma`, migration `20261228155637_transactions_and_notification_imports`):
  - `Transaction` (`transactions`): `TransactionType` (`INCOME`, `EXPENSE`, `TRANSFER`), `TransactionSource` (`MANUAL`, `INSTANT_PHOTO`, `BANK_NOTIFICATION`, `GROUP_SPLIT`, `DEBT_LEND`, `DEBT_BORROW`, `DEBT_REPAYMENT`), `amount_vnd > 0` CHECK, FKs `users` (`Cascade`), `categories` (`Restrict`), `accounts` (`Restrict`, source & destination), `exclude_from_ml`, `version`, `deleted_at`, and indexes `(user_id, occurred_at DESC)`, `(user_id, category_id, occurred_at)`, `(user_id, updated_at)`.
  - `NotificationImport` (`notification_imports`): `NotificationImportStatus` (`PENDING`, `CONFIRMED`, `IGNORED`), `parsed_type` (`CategoryType`), `parsed_amount_vnd > 0` CHECK, `UNIQUE(user_id, raw_hash)`, `transaction_id` FK (`SetNull`), index `(user_id, status, occurred_at DESC)`.
- Reusable atomic service helpers (`apps/api/src/transactions/service.ts`): `createTransactionInTx`, `updateTransactionInTx`, and `deleteTransactionInTx` atomically adjust `accounts.currentBalanceVnd` & `version` (with conditional `updateMany({ where: { id, userId, deletedAt: null } })` preventing double soft-delete balance revert). Designed for reuse by Modules `05B`, `07A`, `08A`.
- REST endpoints:
  - `/api/transactions`: `GET` (filters `from`, `to`, `type`, `categoryId`, `accountId`, `q`; base64url keyset cursor `{ occurredAt, id }` ordered `occurredAt DESC, id DESC`, default `limit=20`, max `100`), `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`.
  - `/api/notification-imports`: `GET` (optional `?status`, default `PENDING`), `POST` (idempotent on `(userId, rawHash)`: `201` `{ notificationImport, deduplicated: false }` or `200` `{ notificationImport, deduplicated: true }`), `POST /:id/confirm` (atomic `PENDING` -> `CONFIRMED` + `BANK_NOTIFICATION` transaction creation; non-`PENDING` -> `409 CONFLICT`), `POST /:id/ignore` (`409 CONFLICT` on non-`PENDING`).

## client-core
- Expo 57 / React Native 0.86 / React 19 / React Native Web / Expo Router / NativeWind 4 / Zustand 5 (`apps/client`). Zero external notification-listener, crypto, or datepicker npm packages; uses internal Expo Config Plugins in `apps/client/plugins/`.
- `apps/client/app.json` configures Android package `vn.sotien.app` with plugins `["expo-router", "expo-secure-store", "./plugins/with-bank-notification-listener", "./plugins/with-native-datetime-picker"]`.
- API clients (`accounts-api.ts`, `categories-api.ts`, `transactions-api.ts`, `notification-imports-api.ts`) read `EXPO_PUBLIC_WEB_API_URL` (web cookie) or `EXPO_PUBLIC_ANDROID_API_URL` (Android Bearer), enforce a `15_000` ms timeout, and validate with `@so-tien/shared` Zod schemas. `transactions-api.ts` also exposes `subscribeTransactionsChanged` so global FAB quick-entry refreshes `screens/transactions.tsx`.
- `app/(internal)/_layout.tsx` starts the Android bank notification listener safely (`startBankNotificationListener`, no-op on Web) and wraps routes in `FinanceProvider` (still mock-backed for `dashboard`, `budgets`, `statistics`, `forecast`) and `PersonalProfileProvider`.
- Android `AppShell` (`app-shell.android.tsx`) and `ExpandableFab` (`expandable-fab.android.tsx`), driven by pure-TS `src/lib/android-nav-layout.ts`, group all 4 tabs (`Tổng quan`, `Giao dịch`, `Thống kê`, `Tiện ích`) in one floating pill bar with a separated far-right circular `#1ed760` `+` button expanding 3 right-aligned vertical quick-action pills upward (`Ghi thu/chi`, `Chụp hóa đơn`, `Chụp ảnh nhanh`) clear of the bar; tapping `Ghi thu/chi` opens `TransactionFormDialog` directly as a centered pop-up.
- Pure-TS zero-RN-import client logic modules under `apps/client/src/lib/` (unit-tested via `apps/client/test/*.test.mjs`):
  - `sha256.ts` and `src/services/bank-notification-parser.ts`: 4-app bank parser (BIDV, VietinBank, Techcombank, MoMo).
  - `bank-wallet-match.ts`: single source of truth for 12-brand `detectBankBrand` (with `đ`/`Đ` normalization, re-exported by `BankBrandIcon`), `findMatchingAccountId` (priority: matching `defaultAccountId` > primary type `BANK`/`E_WALLET` > first active match; returns `''` when unmatched), and `resolveNotificationAccountId` (preserves active manual picks).
  - `keyboard-avoidance.ts` + shared RN hook `src/hooks/use-keyboard-height.ts` (`useKeyboardHeight`): deterministic Android edge-to-edge IME layout calculation and padding/maxHeight clamping (no-op on Web), wired across `TransactionFormDialog`, `AccountFormDialog`, `ReconcileAccountDialog`, `CategoriesPanel`, `BottomSheet`, `Dialog`, `AuthForm`, and `app-shell.android.tsx` (which hides the bottom dock/FAB and pads scroll content while the keyboard is open).
  - `android-nav-layout.ts`: 4-tab bar + far-right `+` button and upward 3-action pill geometry.
- `BankImportTray` (`src/components/native/bank-import-tray.tsx`): mounted at the top of `screens/transactions.tsx`, collapses silently when empty (or shows a 1-line Android permission strip when ungranted), auto-selects brand-matching active wallets via `resolveNotificationAccountId`, displays `Chọn ví` with `Ghi sổ` disabled and confirm guarded when unmatched, and confirms/ignores `PENDING` items safely on Android & Web.
- `TransactionFormDialog`, `DropdownSelect` (true floating `Modal` dropdown via `measureInWindow`), `DeleteTransactionDialog`, `BankBrandIcon`, and `TransactionDetailPopup`: centered anti-slop pop-ups using native Android OS `DatePickerDialog` & `TimePickerDialog` (`NativeDateTimePickerModule`) and Web `<input type="date|time">`.
- `screens/transactions.tsx`: live API ledger with unified compact filter bar (`Mọi thời gian`, `Mọi ví` with bank logos, `Mọi danh mục`), date-grouped rows, centered SVG empty state, cursor `Tải thêm`, and centered detail pop-up; leaves `components/native/transaction-list.tsx` and mock screens untouched.
