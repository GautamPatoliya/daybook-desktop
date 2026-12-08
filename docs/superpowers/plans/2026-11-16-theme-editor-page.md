# Theme Editor Page Implementation Plan

> **For agentic workers:** Implement task-by-task. Spec is authoritative: [`docs/theme-editor-spec.md`](../../theme-editor-spec.md).

**Goal:** Dedicated `/theme-editor` page with full custom-theme controls; Settings Appearance becomes preset picker only.

**Architecture:** Extended `CustomTheme` → `applyAppearance` injects tokens/fonts/`data-menubar` → Daybook-styled editor page with live preview; settings IPC for Save.

**Tech stack:** Next App Router (renderer), shadcn Slider/Select/Tabs/Button, next-themes, existing Daybook CSS + token bridge.

**Spec:** [`docs/theme-editor-spec.md`](../../theme-editor-spec.md)

## Global Constraints

- Do not make Default or Spider-Verse editable.
- Do not implement wallpaper.
- Do not edit the Cursor plan file under `.cursor/plans/`.
- Match Daybook page UX (`.page`, cards, settings headers); shadcn for controls only.
- Font ids from curated catalog in `theme-presets.ts`.

## Review Focus

- Custom themes missing new fields still load after migration.
- Spider-Verse ignores `data-menubar` (attribute cleared).
- Generate-from-base with charts unchecked preserves `--chart-*`.
- Save without visiting Settings still persists themes.
- Color text inputs accept hex; pickers stay usable.

---

### Task 1: Spec docs

- [x] Write `docs/theme-editor-spec.md`
- [x] Write this plan file

### Task 2: Model + apply pipeline

**Files:** `shared/types.ts`, `shared/store.ts`, `renderer/lib/theme-presets.ts`, `renderer/lib/theme.ts`, `renderer/app/globals.css`, `renderer/components/AppearanceSync.tsx`

- [x] Extend `CustomTheme` types + `normalizeCustomTheme` / `migrateCustomThemes`
- [x] Font catalog + `resolveFontStack` + `generateTokensFromBase`
- [x] `applyAppearance` / inject fonts + `data-menubar`
- [x] Menu-bar CSS variants
- [x] AppearanceSync normalizes themes on boot

### Task 3: Theme editor page + controls

**Files:** `renderer/app/theme-editor/page.tsx`, `renderer/components/theme-editor/*`

- [x] Page shell, redirect, save, duplicate, delete
- [x] All control sections + preview rail
- [x] Live apply on change

### Task 4: Settings Appearance

**Files:** `renderer/app/settings/page.tsx`, delete/gut `renderer/components/ThemeEditor.tsx`

- [x] Remove inline editor; Open / New CTAs with navigate + persist

### Task 5: Acceptance

- [x] Typecheck + build
- [x] Spec checklist mentally verified against code paths
