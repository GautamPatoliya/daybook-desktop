# Theme Editor - Product Spec

**Status:** authoritative for Theme Editor behavior  
**Companion plan:** [`docs/superpowers/plans/2026-11-16-theme-editor-page.md`](superpowers/plans/2026-11-16-theme-editor-page.md)

## Goal

Ship a **dedicated Theme Editor page** (`/theme-editor`) with production Daybook UX. Users create and edit **custom** themes only. Built-in **Default** and **Spider-Verse** stay locked.

## Non-goals

- Wallpaper / background image picker (separate product phase; not a Theme Editor todo).
- Editing or deleting Default or Spider-Verse token packs.
- Rewriting every legacy page to Tailwind utilities.

## Who can edit

| Preset | Editable | Menu bar / fonts from CustomTheme |
|--------|----------|-----------------------------------|
| `default` | No | N/A (built-in CSS) |
| `spider-verse` | No | N/A (`spider-verse.css` authority; always dark) |
| `custom:<id>` | Yes | Yes |

Visiting `/theme-editor` while a locked preset is active **redirects** to `/settings/` (Appearance) with an error toast: create or select a custom theme first.

## Entry points

1. **Settings → Appearance → New custom theme** - creates theme, activates it, persists, navigates to `/theme-editor`.
2. **Settings → Appearance → Open Theme Editor** - requires an active custom theme (or activates the clicked custom row first), then navigates.
3. Direct URL `/theme-editor` - only if `themePreset` is custom; else redirect.

Settings Appearance is a **preset picker only** (built-ins + custom list + color mode). No inline token editor.

## Information architecture

```
┌─ topbar (real app chrome; respects menuBarStyle when custom) ─┐
├─ Theme Editor page ───────────────────────────────────────────┤
│  Header: Back to Settings | Theme name | Light/Dark | Save     │
│  ┌─ Controls (scroll) ──────────┬─ Preview (sticky) ─────────┐ │
│  │ Identity                     │ Mini topbar                 │ │
│  │ Base color + Generate        │ Buttons / card / type       │ │
│  │ Semantic colors              │ Chart swatches              │ │
│  │ Charts 1–5                   │                             │ │
│  │ Typography (body + heading)  │                             │ │
│  │ Radius                       │                             │ │
│  │ Menu bar style               │                             │ │
│  └──────────────────────────────┴─────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
```

Page chrome uses Daybook `.page` / `.card` / settings-like headers so Default and custom applied tokens (and Spider-Verse app chrome only when that locked preset is active - editor itself requires a custom preset).

## Data model

```ts
type MenuBarStyle = 'solid' | 'frosted' | 'transparent';

type CustomTheme = {
  id: string;
  name: string;
  light: Record<string, string>;  // CSS vars with -- prefix
  dark: Record<string, string>;
  fonts: { body: FontCatalogId; heading: FontCatalogId };
  menuBarStyle: MenuBarStyle;
  baseColor?: { light: string; dark: string }; // hex seeds
};
```

### Migration

On read (store + renderer normalize):

- Missing `fonts` → `{ body: 'dm-sans', heading: 'source-serif-4' }`
- Missing `menuBarStyle` → `'frosted'`
- Missing `baseColor` → optional; derive from `--primary` hex/oklch when generating

### Font catalog

| Id | Stack | Notes |
|----|-------|-------|
| `dm-sans` | `'DM Sans', system-ui, sans-serif` | Default body (bundled) |
| `source-serif-4` | `'Source Serif 4', Georgia, serif` | Default heading (bundled) |
| `system-ui` | `system-ui, -apple-system, sans-serif` | |
| `georgia` | `Georgia, 'Times New Roman', serif` | |
| `vt323` | `'VT323', monospace` | Bundled (Spider font available to custom) |
| `ui-monospace` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | |

Applied as `--font` / `--font-display` on injected custom theme CSS.

### Menu bar styles (`data-menubar` on `<html>`)

| Value | `.topbar` behavior |
|-------|-------------------|
| `solid` | Opaque surface (`var(--card)` / raised); no blur |
| `frosted` | Translucent background + `backdrop-filter: blur(12px)` (matches today’s Default) |
| `transparent` | Transparent background; light border only |

Cleared when preset is `default` or `spider-verse` so built-in CSS wins.

### Editable tokens (per light/dark set)

**Semantic:** `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--ui-accent`, `--ui-accent-foreground`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`

**Charts:** `--chart-1` … `--chart-5`

Bridge: `--accent` / Daybook aliases continue via existing CSS bridge + inject bridge for `--primary`.

### Base color

- Per mode seed (`baseColor.light` / `baseColor.dark`), shown as color picker.
- **Generate from base** replaces semantic tokens for the active edit mode from the seed.
- Checkbox **Also reset charts** (default off): when on, regenerates chart-1…5; when off, keeps existing chart tokens.

## Live apply vs Save

- **Live:** every control change updates local draft + `applyAppearance` / inject (CSS vars, fonts, `data-menubar`).
- **Save:** writes `customThemes`, `themePreset`, `theme`, `colorMode` via settings IPC. Unsaved draft is lost on full reload until Save.
- Light/Dark tabs update the edit target and call `next-themes` `setTheme` for preview (custom themes only).

## CRUD

- **Create** - clone default light/dark packs + default fonts/menuBar; unique id; name `Theme N`.
- **Rename** - identity field on editor page.
- **Duplicate** - copy with new id and “ (copy)” name; activate copy.
- **Delete** - confirm dialog; fall back to Default preset; leave editor (redirect Settings).

## Acceptance checklist

1. Theme Editor is `/theme-editor`, not an inline Settings card.
2. New custom theme → lands on editor with live tokens.
3. Base generate + optional chart reset works for light and dark.
4. All semantic + chart colors editable (picker + text).
5. Body + heading fonts from catalog update app type immediately after apply.
6. Radius slider updates `--radius`.
7. Menu bar solid / frosted / transparent updates real `.topbar`.
8. Duplicate / delete / rename work; delete confirms.
9. Save + app restart restores custom theme.
10. Default + Spider-Verse remain locked and visually intact.
11. Locked preset + `/theme-editor` redirects with toast.
12. `npm run typecheck` and renderer build succeed.

## UI copy (fixed)

- Page title: `Theme Editor`
- Back: `Back to Appearance`
- Generate: `Generate from base`
- Chart reset: `Also reset charts`
- Menu bar legend: `Solid`, `Frosted`, `Transparent`
- Locked redirect toast: `Select or create a custom theme to open the Theme Editor.`
