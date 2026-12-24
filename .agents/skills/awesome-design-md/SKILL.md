---
name: awesome-design-md
description: >-
  Manage and apply DESIGN.md brand design systems from VoltAgent/awesome-design-md
  using the official getdesign CLI. Use when the user wants to browse, install,
  switch, or customize a DESIGN.md file (shared or separate for Web and Android),
  or when designing, styling, or refactoring UI screens and components according
  to a project DESIGN.md specification.
---

# Awesome DESIGN.md

Use curated `DESIGN.md` design systems from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (134 real-world brand systems following the Google Stitch `DESIGN.md` specification) to keep UI generation visually consistent across screens and components.

## 1. Check Existing `DESIGN.md` Files First

Before installing or designing UI, inspect the repository root (`E:\DATN\DATN`) and docs for active design system files:

- Shared design system: `DESIGN.md`
- Platform-specific design systems (when Web and Android use different styles):
  - Web: `DESIGN.web.md` (or a user-specified path)
  - Android: `DESIGN.android.md` (or a user-specified path)

If both shared and platform-specific files exist, prefer the platform-specific file for platform-scoped changes (`*.android.tsx` vs web views) and ask the user if the scope is ambiguous.

## 2. Browse, Install, or Switch Templates (`getdesign` CLI)

Run commands from the project root (`E:\DATN\DATN`). Never choose a brand on the user's behalf—ask if no brand was specified.

```bash
# List all 134 available brand slugs
npx --yes getdesign list

# Install as the active root DESIGN.md
npx --yes getdesign add <brand>

# Overwrite an existing root DESIGN.md
npx --yes getdesign add <brand> --force

# Install separate specs for Web and Android
npx --yes getdesign add <web-brand> --out ./DESIGN.web.md
npx --yes getdesign add <android-brand> --out ./DESIGN.android.md
```

Each brand in the upstream repository also provides `preview.html` and `preview-dark.html` under `design-md/<brand>/` and online previews at `https://getdesign.md/<brand>/design-md`.

## 3. Apply `DESIGN.md` During UI Work

When building or restyling UI against a `DESIGN.md`:

1. **Read the entire active `DESIGN.md`** before editing code.
2. **Enforce all 9 Stitch specification sections**:
   - **Visual Theme & Atmosphere**: Match mood, density, and visual philosophy.
   - **Color Palette & Roles**: Use exact hex values and semantic roles; sync shared tokens with `apps/client/src/theme/palette.json`, `apps/client/global.css`, and `apps/client/tailwind.config.js` when updating theme-wide styling.
   - **Typography Rules**: Follow font families, hierarchy, weights, and tracking; preserve readable Vietnamese diacritics and tabular figures for VND amounts.
   - **Component Stylings**: Match buttons, cards, inputs, navigation, and hover/focus/pressed/disabled states.
   - **Layout Principles**: Follow spacing scale, grid rules, and whitespace rhythm.
   - **Depth & Elevation**: Translate elevation appropriately—CSS shadows/borders on Web, native `elevation` / subtle borders on Android.
   - **Do's and Don'ts**: Treat anti-patterns as hard constraints.
   - **Responsive Behavior**: Respect breakpoints, touch-target sizes (44–48dp on Android), and mobile/desktop adaptation.
   - **Agent Prompt Guide**: Use the quick token table for consistency checks.
3. **Platform Isolation (Expo / React Native + Web)**:
   - Keep Web-only styles and patterns out of Android-specific files (`*.android.tsx`) when Web and Android follow separate `DESIGN.md` files.
   - Do not replace Vietnamese UI copy, VND formatting, or existing domain behavior unless requested.

## 4. Verify

- After installing a template: verify the output file (`DESIGN.md`, `DESIGN.web.md`, or `DESIGN.android.md`) exists and is non-empty.
- After applying UI changes: run the project verification commands from `E:\DATN\DATN` (`pnpm typecheck`, and `pnpm build` / `pnpm build:android` when applicable).
