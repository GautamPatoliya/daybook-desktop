/** Locked + custom theme token types for Daybook appearance. */

export type ColorMode = 'light' | 'dark' | 'system';
export type LockedPresetId = 'default' | 'spider-verse';
export type ThemePresetId = LockedPresetId | `custom:${string}`;
export type MenuBarStyle = 'solid' | 'frosted' | 'transparent';
export type CardStyle = 'solid' | 'soft' | 'glass';
export type FontCatalogId =
  | 'dm-sans'
  | 'inter'
  | 'plus-jakarta-sans'
  | 'space-grotesk'
  | 'source-serif-4'
  | 'fraunces'
  | 'jetbrains-mono'
  | 'system-ui'
  | 'georgia'
  | 'vt323'
  | 'ui-monospace';

/** shadcn CSS variable names stored with `--` prefix. */
export type ShadcnTokenSet = Record<string, string>;

export type CustomTheme = {
  id: string;
  name: string;
  light: ShadcnTokenSet;
  dark: ShadcnTokenSet;
  fonts: { body: FontCatalogId; heading: FontCatalogId };
  menuBarStyle: MenuBarStyle;
  cardStyle: CardStyle;
  baseColor?: { light: string; dark: string };
  /** App-wide background artwork that travels with this theme. */
  wallpaper?: Wallpaper;
};

// ── App wallpaper ──────────────────────────────────────────────────────────
// One wallpaper per custom theme, referencing either a built-in gradient
// preset or a photo from the user's wallpaper LIBRARY (stored assets).
// `none` = plain theme background. `custom` = legacy inline image (migrated
// into the library on load). `asset` = a library photo.
// The `*` presets below are CSS gradient artworks - no network assets.

/** One uploaded photo in the user's wallpaper library (stored on-device). */
export type WallpaperAsset = {
  id: string;
  name: string;
  /** Compressed JPEG data URL (resized on-device at upload). */
  dataUrl: string;
  addedAt: string;
};

/** Cap the library so settings.json stays a sane size. */
export const MAX_WALLPAPER_ASSETS = 12;

export function newAssetId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8);
  }
  return `w${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

const ASSET_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

export function normalizeWallpaperAssets(list: unknown): WallpaperAsset[] {
  if (!Array.isArray(list)) return [];
  const out: WallpaperAsset[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Partial<WallpaperAsset>;
    if (
      typeof r.id !== 'string' ||
      !ASSET_ID_RE.test(r.id) ||
      typeof r.dataUrl !== 'string' ||
      !r.dataUrl.startsWith('data:image/')
    ) {
      continue;
    }
    out.push({
      id: r.id,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 60) : 'Photo',
      dataUrl: r.dataUrl,
      addedAt: typeof r.addedAt === 'string' ? r.addedAt : new Date().toISOString(),
    });
    if (out.length >= MAX_WALLPAPER_ASSETS) break;
  }
  return out;
}

export function findWallpaperAsset(
  assets: WallpaperAsset[] | undefined,
  id: string | undefined,
): WallpaperAsset | null {
  if (!id || !assets) return null;
  return assets.find((a) => a.id === id) ?? null;
}

/** True when a stored wallpaper image is an animated GIF (plays in the background). */
export function isAnimatedGifDataUrl(dataUrl: string | undefined): boolean {
  return typeof dataUrl === 'string' && dataUrl.startsWith('data:image/gif');
}

/**
 * Shorten a wallpaper name for tiles as `{name…}.{ext}` so the extension
 * stays readable even with long filenames like
 * `fortnite-override-3840x2160-27043.jpg` → `fortnite-override-38….jpg`.
 * The full name stays available via the tile's tooltip.
 */
export function shortWallpaperName(name: string, max = 24): string {
  const trimmed = (name || 'Photo').trim() || 'Photo';
  if (trimmed.length <= max) return trimmed;
  const dot = trimmed.lastIndexOf('.');
  const ext = dot > 0 ? trimmed.slice(dot) : '';
  const base = dot > 0 ? trimmed.slice(0, dot) : trimmed;
  // 1 char reserved for the ellipsis.
  const keep = Math.max(4, max - ext.length - 1);
  return `${base.slice(0, keep)}…${ext}`;
}

/**
 * Lift any legacy inline `custom` wallpaper images into the library as
 * assets. Returns the (possibly) updated themes/assets + whether anything
 * changed (callers persist the result once). Idempotent.
 */
export function migrateLegacyWallpapers(
  themes: CustomTheme[],
  assets: WallpaperAsset[],
): { themes: CustomTheme[]; assets: WallpaperAsset[]; changed: boolean } {
  let changed = false;
  let nextAssets = [...assets];
  const nextThemes = themes.map((t) => {
    const w = normalizeWallpaper(t.wallpaper);
    if (w.preset !== 'custom' || !w.imageDataUrl) return t;
    if (nextAssets.length >= MAX_WALLPAPER_ASSETS) return t;
    const asset: WallpaperAsset = {
      id: newAssetId(),
      name: 'Photo',
      dataUrl: w.imageDataUrl,
      addedAt: new Date().toISOString(),
    };
    nextAssets = [...nextAssets, asset];
    changed = true;
    return {
      ...t,
      wallpaper: {
        preset: 'asset' as const,
        assetId: asset.id,
        opacity: w.opacity,
        blur: w.blur,
      },
    };
  });
  return { themes: nextThemes, assets: nextAssets, changed };
}

export type WallpaperPresetId =
  | 'none'
  | 'matcha-mist'
  | 'cyber-lime'
  | 'aura-lilac'
  | 'peach-sunset'
  | 'cherry-glow'
  | 'chrome-haze'
  | 'aurora'
  | 'dusk'
  | 'doom-steel'
  | 'barbie-dream'
  | 'terminal-grid'
  | 'custom'
  | 'asset';

export type Wallpaper = {
  preset: WallpaperPresetId;
  /** data:image/... URL when preset === 'custom' (legacy inline; migrated to library). */
  imageDataUrl?: string;
  /** Library asset id when preset === 'asset'. */
  assetId?: string;
  /** 15–100 - strength of the fixed background layer (the "scrim" control). */
  opacity: number;
  /** 0–12px - soft blur behind cards (0 = crisp). */
  blur: number;
};

export const DEFAULT_WALLPAPER: Wallpaper = { preset: 'none', opacity: 55, blur: 0 };

export type WallpaperPreset = {
  id: Exclude<WallpaperPresetId, 'custom' | 'asset'>;
  label: string;
  hint: string;
  /** CSS `background-image` value. 'none' → null (no layer). */
  css: string | null;
};

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { id: 'none', label: 'None', hint: 'Plain theme background', css: null },
  {
    id: 'matcha-mist',
    label: 'Matcha mist',
    hint: 'Oat cream & matcha glow',
    css: 'radial-gradient(520px 360px at 18% -5%, rgba(163, 230, 53, 0.42), transparent 62%), radial-gradient(560px 380px at 88% 12%, rgba(45, 212, 191, 0.30), transparent 60%), linear-gradient(160deg, #33412a 0%, #0e120d 55%, #070b07 100%)',
  },
  {
    id: 'cyber-lime',
    label: 'Cyber lime',
    hint: 'Acid lime on jet obsidian',
    css: 'radial-gradient(480px 360px at 22% 0%, rgba(190, 242, 100, 0.48), transparent 60%), radial-gradient(520px 340px at 85% 30%, rgba(56, 189, 248, 0.26), transparent 58%), linear-gradient(150deg, #1a2409 0%, #090a09 58%, #0d1404 100%)',
  },
  {
    id: 'aura-lilac',
    label: 'Aura lilac',
    hint: 'Dreamy lavender & glass',
    css: 'radial-gradient(540px 380px at 15% 5%, rgba(192, 132, 252, 0.50), transparent 62%), radial-gradient(520px 360px at 90% 25%, rgba(244, 114, 182, 0.34), transparent 60%), radial-gradient(420px 300px at 55% 105%, rgba(56, 189, 248, 0.28), transparent 58%), linear-gradient(165deg, #241a3d 0%, #0f0d18 60%, #180c29 100%)',
  },
  {
    id: 'peach-sunset',
    label: 'Peach sunset',
    hint: 'Soft coral & sunset milk',
    css: 'radial-gradient(560px 360px at 12% -5%, rgba(251, 146, 60, 0.52), transparent 60%), radial-gradient(480px 340px at 88% 20%, rgba(244, 114, 182, 0.36), transparent 58%), linear-gradient(155deg, #4a2415 0%, #140e0c 58%, #1f0e04 100%)',
  },
  {
    id: 'cherry-glow',
    label: 'Cherry glow',
    hint: 'Glossy crimson & blush',
    css: 'radial-gradient(520px 360px at 20% 0%, rgba(251, 113, 133, 0.50), transparent 60%), radial-gradient(540px 380px at 85% 15%, rgba(192, 132, 252, 0.30), transparent 58%), linear-gradient(160deg, #3d1420 0%, #130b0e 58%, #21060b 100%)',
  },
  {
    id: 'chrome-haze',
    label: 'Chrome haze',
    hint: 'Studio monochrome mist',
    css: 'radial-gradient(540px 360px at 18% 0%, rgba(244, 244, 245, 0.38), transparent 60%), radial-gradient(560px 380px at 88% 28%, rgba(148, 163, 184, 0.34), transparent 58%), linear-gradient(160deg, #26262b 0%, #09090b 58%, #18181c 100%)',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    hint: 'Teal northern lights',
    css: 'radial-gradient(560px 340px at 20% 0%, rgba(45, 212, 191, 0.44), transparent 58%), radial-gradient(540px 360px at 82% 20%, rgba(96, 165, 250, 0.40), transparent 58%), radial-gradient(460px 320px at 58% 100%, rgba(192, 132, 252, 0.30), transparent 58%), linear-gradient(170deg, #082a30 0%, #050a14 60%, #0b1629 100%)',
  },
  {
    id: 'dusk',
    label: 'Dusk',
    hint: 'Indigo nightfall',
    css: 'radial-gradient(540px 360px at 16% 0%, rgba(129, 140, 248, 0.44), transparent 58%), radial-gradient(520px 340px at 88% 22%, rgba(236, 72, 153, 0.28), transparent 56%), linear-gradient(160deg, #1e1b3a 0%, #0c0a1a 58%, #180c29 100%)',
  },
  {
    id: 'doom-steel',
    label: 'Doom steel',
    hint: 'Brushed metal & cape green',
    css: 'repeating-linear-gradient(115deg, rgba(255, 255, 255, 0.025) 0 2px, transparent 2px 7px), radial-gradient(520px 360px at 15% -5%, rgba(63, 174, 106, 0.38), transparent 62%), radial-gradient(560px 380px at 90% 18%, rgba(148, 163, 184, 0.22), transparent 60%), linear-gradient(160deg, #1b231e 0%, #090c0a 58%, #0f1511 100%)',
  },
  {
    id: 'barbie-dream',
    label: 'Barbie dream',
    hint: 'Hot pink, lilac & sparkle',
    css: 'radial-gradient(540px 380px at 14% 0%, rgba(255, 95, 176, 0.56), transparent 62%), radial-gradient(520px 360px at 90% 22%, rgba(192, 132, 252, 0.36), transparent 60%), radial-gradient(420px 300px at 55% 105%, rgba(103, 232, 249, 0.22), transparent 58%), linear-gradient(160deg, #4a1033 0%, #16070f 60%, #2a0618 100%)',
  },
  {
    id: 'terminal-grid',
    label: 'Terminal grid',
    hint: 'Faint green grid on black',
    css: 'repeating-linear-gradient(0deg, rgba(52, 211, 153, 0.07) 0 1px, transparent 1px 32px), repeating-linear-gradient(90deg, rgba(52, 211, 153, 0.07) 0 1px, transparent 1px 32px), radial-gradient(520px 360px at 20% 0%, rgba(52, 211, 153, 0.28), transparent 60%), linear-gradient(160deg, #0c1a13 0%, #060a08 60%, #08110c 100%)',
  },
];

const WALLPAPER_IDS = new Set<string>(WALLPAPER_PRESETS.map((p) => p.id));

export function normalizeWallpaper(raw: unknown): Wallpaper {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WALLPAPER };
  const r = raw as Partial<Wallpaper>;
  const preset = typeof r.preset === 'string' && (WALLPAPER_IDS.has(r.preset) || r.preset === 'custom' || r.preset === 'asset')
    ? (r.preset as WallpaperPresetId)
    : 'none';
  const opacity =
    typeof r.opacity === 'number' && Number.isFinite(r.opacity)
      ? Math.min(100, Math.max(15, Math.round(r.opacity)))
      : DEFAULT_WALLPAPER.opacity;
  const blur =
    typeof r.blur === 'number' && Number.isFinite(r.blur)
      ? Math.min(12, Math.max(0, Math.round(r.blur * 10) / 10))
      : 0;
  const imageDataUrl =
    preset === 'custom' && typeof r.imageDataUrl === 'string' && r.imageDataUrl.startsWith('data:image/')
      ? r.imageDataUrl
      : undefined;
  // A 'custom' preset without a usable image falls back to none.
  if (preset === 'custom' && !imageDataUrl) return { preset: 'none', opacity, blur };
  const assetId =
    preset === 'asset' && typeof r.assetId === 'string' && ASSET_ID_RE.test(r.assetId)
      ? r.assetId
      : undefined;
  // An 'asset' preset without a valid id falls back to none.
  if (preset === 'asset' && !assetId) return { preset: 'none', opacity, blur };
  return { preset, ...(imageDataUrl ? { imageDataUrl } : {}), ...(assetId ? { assetId } : {}), opacity, blur };
}

/** CSS `background-image` for the wallpaper, or null when no wallpaper is set. */
export function resolveWallpaperBackgroundImage(
  w: Wallpaper | undefined,
  assets?: WallpaperAsset[],
): string | null {
  const norm = normalizeWallpaper(w);
  if (norm.preset === 'none') return null;
  if (norm.preset === 'custom') return `url("${norm.imageDataUrl}")`;
  if (norm.preset === 'asset') {
    const asset = findWallpaperAsset(assets, norm.assetId);
    return asset ? `url("${asset.dataUrl}")` : null;
  }
  return WALLPAPER_PRESETS.find((p) => p.id === norm.preset)?.css ?? null;
}

export function hasWallpaper(w: Wallpaper | undefined, assets?: WallpaperAsset[]): boolean {
  return resolveWallpaperBackgroundImage(w, assets) !== null;
}

/** Bridge vars consumed by `body::before` (whole app).
 * NOTE: The wallpaper image URL itself is intentionally NOT placed in a CSS
 * custom property - Chromium rejects custom property values >= 2 MB
 * (CSSVariableData::kMaxVariableBytes), which silently drops animated GIFs.
 * Callers set `background-image` directly via `resolveWallpaperBackgroundImage`.
 */
export function wallpaperCssVars(w: Wallpaper | undefined): Record<string, string> {
  const norm = normalizeWallpaper(w);
  return {
    '--app-wallpaper-opacity': String(norm.opacity / 100),
    '--app-wallpaper-blur': norm.blur > 0 ? `${norm.blur}px` : '0px',
  };
}

const MAX_WALLPAPER_DIM = 1920;
const WALLPAPER_JPEG_QUALITY = 0.82;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Resize + recompress an uploaded image on-device to a JPEG data URL.
 * Keeps settings.json small and never uploads the photo anywhere.
 * GIFs pass through untouched - the canvas recompress would freeze them to
 * a single frame, and an animated GIF should play in the background.
 */
export async function compressWallpaperFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Please choose an image under 10 MB.');
  if (file.type === 'image/gif') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read that image.'));
      reader.readAsDataURL(file);
    });
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WALLPAPER_DIM / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process that image.');
  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not process that image.'));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read that image.'));
        reader.readAsDataURL(blob);
      },
      'image/jpeg',
      WALLPAPER_JPEG_QUALITY,
    );
  });
}

export const LOCKED_PRESETS: LockedPresetId[] = ['default', 'spider-verse'];

export const MENU_BAR_STYLES: Array<{ id: MenuBarStyle; label: string; hint: string }> = [
  { id: 'solid', label: 'Solid', hint: 'Opaque bar, no blur' },
  { id: 'frosted', label: 'Frosted', hint: 'Translucent + blur (default)' },
  { id: 'transparent', label: 'Transparent', hint: 'See-through bar' },
];

export const CARD_STYLES: Array<{ id: CardStyle; label: string; hint: string }> = [
  { id: 'solid', label: 'Normal', hint: 'Opaque surfaces (default)' },
  { id: 'soft', label: 'Translucent', hint: 'Light tint - wallpaper hints through' },
  { id: 'glass', label: 'Apple Glass', hint: 'Frosted blur, saturate + highlight edge' },
];

export const FONT_CATALOG: Array<{
  id: FontCatalogId;
  label: string;
  stack: string;
  kind: string;
  sample: string;
}> = [
  {
    id: 'dm-sans',
    label: 'DM Sans',
    stack: "'DM Sans', system-ui, sans-serif",
    kind: 'Sans · Daybook default',
    sample: 'Aa',
  },
  {
    id: 'inter',
    label: 'Inter',
    stack: "'Inter', system-ui, sans-serif",
    kind: 'Sans · crisp UI',
    sample: 'Aa',
  },
  {
    id: 'plus-jakarta-sans',
    label: 'Plus Jakarta',
    stack: "'Plus Jakarta Sans', system-ui, sans-serif",
    kind: 'Sans · warm geometric',
    sample: 'Aa',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    stack: "'Space Grotesk', system-ui, sans-serif",
    kind: 'Display · modern tech',
    sample: 'Aa',
  },
  {
    id: 'source-serif-4',
    label: 'Source Serif 4',
    stack: "'Source Serif 4', Georgia, serif",
    kind: 'Serif · editorial',
    sample: 'Aa',
  },
  {
    id: 'fraunces',
    label: 'Fraunces',
    stack: "'Fraunces', Georgia, serif",
    kind: 'Serif · expressive journal',
    sample: 'Aa',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    stack: "'JetBrains Mono', ui-monospace, monospace",
    kind: 'Mono · developer',
    sample: 'Aa',
  },
  {
    id: 'system-ui',
    label: 'System UI',
    stack: 'system-ui, -apple-system, sans-serif',
    kind: 'Sans · native',
    sample: 'Aa',
  },
  {
    id: 'georgia',
    label: 'Georgia',
    stack: "Georgia, 'Times New Roman', serif",
    kind: 'Serif · classic',
    sample: 'Aa',
  },
  {
    id: 'vt323',
    label: 'VT323',
    stack: "'VT323', monospace",
    kind: 'Pixel · Spider-Verse',
    sample: 'Aa',
  },
  {
    id: 'ui-monospace',
    label: 'UI Monospace',
    stack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    kind: 'Mono · system',
    sample: 'Aa',
  },
];

export type CuratedStarterTheme = {
  id: string;
  name: string;
  tagline: string;
  fonts: { body: FontCatalogId; heading: FontCatalogId };
  menuBarStyle: MenuBarStyle;
  cardStyle: CardStyle;
  baseColor: { light: string; dark: string };
  light: ShadcnTokenSet;
  dark: ShadcnTokenSet;
  /** Wallpaper preset paired with this look (applied together in one click). */
  wallpaperPreset: Exclude<WallpaperPresetId, 'custom'>;
};

export const CURATED_STARTER_THEMES: CuratedStarterTheme[] = [
  {
    id: 'professional',
    name: 'Professional',
    tagline: 'Clean slate & calm blue',
    fonts: { body: 'inter', heading: 'inter' },
    menuBarStyle: 'solid',
    cardStyle: 'solid',
    baseColor: { light: '#1d4ed8', dark: '#60a5fa' },
    wallpaperPreset: 'none',
    light: {
      '--background': '#f8fafc',
      '--foreground': '#0f172a',
      '--card': '#ffffff',
      '--card-foreground': '#0f172a',
      '--popover': '#ffffff',
      '--popover-foreground': '#0f172a',
      '--primary': '#1d4ed8',
      '--primary-foreground': '#ffffff',
      '--secondary': '#f1f5f9',
      '--secondary-foreground': '#0f172a',
      '--muted': '#f1f5f9',
      '--muted-foreground': '#475569',
      '--ui-accent': '#e4ebfb',
      '--ui-accent-foreground': '#1e3a8a',
      '--destructive': '#dc2626',
      '--border': '#e2e8f0',
      '--input': '#e2e8f0',
      '--ring': '#1d4ed8',
      '--radius': '0.5rem',
      '--chart-1': '#1d4ed8',
      '--chart-2': '#0891b2',
      '--chart-3': '#059669',
      '--chart-4': '#d97706',
      '--chart-5': '#7c3aed',
    },
    dark: {
      '--background': '#0b1220',
      '--foreground': '#e6edf7',
      '--card': '#111a2c',
      '--card-foreground': '#e6edf7',
      '--popover': '#162036',
      '--popover-foreground': '#e6edf7',
      '--primary': '#60a5fa',
      '--primary-foreground': '#071530',
      '--secondary': '#1a2540',
      '--secondary-foreground': '#e6edf7',
      '--muted': '#16213a',
      '--muted-foreground': '#94a3b8',
      '--ui-accent': '#1e2b4d',
      '--ui-accent-foreground': '#dbe7ff',
      '--destructive': '#f87171',
      '--border': '#243250',
      '--input': '#243250',
      '--ring': '#60a5fa',
      '--radius': '0.5rem',
      '--chart-1': '#60a5fa',
      '--chart-2': '#22d3ee',
      '--chart-3': '#34d399',
      '--chart-4': '#fbbf24',
      '--chart-5': '#a78bfa',
    },
  },
  {
    id: 'focus-paper',
    name: 'Focus Paper',
    tagline: 'Warm paper, quiet ink',
    fonts: { body: 'source-serif-4', heading: 'fraunces' },
    menuBarStyle: 'solid',
    cardStyle: 'solid',
    baseColor: { light: '#8a4b2a', dark: '#e0a574' },
    wallpaperPreset: 'none',
    light: {
      '--background': '#f5f0e6',
      '--foreground': '#2b2620',
      '--card': '#fbf8f1',
      '--card-foreground': '#2b2620',
      '--popover': '#fbf8f1',
      '--popover-foreground': '#2b2620',
      '--primary': '#8a4b2a',
      '--primary-foreground': '#fbf8f1',
      '--secondary': '#ebe4d3',
      '--secondary-foreground': '#2b2620',
      '--muted': '#eee7d6',
      '--muted-foreground': '#6b6154',
      '--ui-accent': '#e6dcc5',
      '--ui-accent-foreground': '#3d2a1a',
      '--destructive': '#b91c1c',
      '--border': '#ddd3bd',
      '--input': '#ddd3bd',
      '--ring': '#8a4b2a',
      '--radius': '0.375rem',
      '--chart-1': '#8a4b2a',
      '--chart-2': '#3f6b5a',
      '--chart-3': '#b7791f',
      '--chart-4': '#6b4f9e',
      '--chart-5': '#a14a5a',
    },
    dark: {
      '--background': '#17130f',
      '--foreground': '#ece4d4',
      '--card': '#1e1914',
      '--card-foreground': '#ece4d4',
      '--popover': '#261f18',
      '--popover-foreground': '#ece4d4',
      '--primary': '#e0a574',
      '--primary-foreground': '#1d1208',
      '--secondary': '#2a231b',
      '--secondary-foreground': '#ece4d4',
      '--muted': '#231d16',
      '--muted-foreground': '#a39784',
      '--ui-accent': '#33291e',
      '--ui-accent-foreground': '#f5e6d0',
      '--destructive': '#f87171',
      '--border': '#33291f',
      '--input': '#33291f',
      '--ring': '#e0a574',
      '--radius': '0.375rem',
      '--chart-1': '#e0a574',
      '--chart-2': '#7fb59d',
      '--chart-3': '#e3b04b',
      '--chart-4': '#a78bd6',
      '--chart-5': '#d98a9a',
    },
  },
  {
    id: 'midnight-terminal',
    name: 'Midnight Terminal',
    tagline: 'Phosphor green on black',
    fonts: { body: 'inter', heading: 'jetbrains-mono' },
    menuBarStyle: 'solid',
    cardStyle: 'solid',
    baseColor: { light: '#047857', dark: '#34d399' },
    wallpaperPreset: 'terminal-grid',
    light: {
      '--background': '#f3f6f4',
      '--foreground': '#0d1a14',
      '--card': '#ffffff',
      '--card-foreground': '#0d1a14',
      '--popover': '#ffffff',
      '--popover-foreground': '#0d1a14',
      '--primary': '#047857',
      '--primary-foreground': '#ffffff',
      '--secondary': '#e3ece7',
      '--secondary-foreground': '#0d1a14',
      '--muted': '#e9f0ec',
      '--muted-foreground': '#4a5d54',
      '--ui-accent': '#d5eadf',
      '--ui-accent-foreground': '#064e3b',
      '--destructive': '#dc2626',
      '--border': '#d3dfd8',
      '--input': '#d3dfd8',
      '--ring': '#047857',
      '--radius': '0.25rem',
      '--chart-1': '#047857',
      '--chart-2': '#0369a1',
      '--chart-3': '#ca8a04',
      '--chart-4': '#7c3aed',
      '--chart-5': '#be185d',
    },
    dark: {
      '--background': '#060a08',
      '--foreground': '#d7f5e4',
      '--card': '#0c130f',
      '--card-foreground': '#d7f5e4',
      '--popover': '#111b15',
      '--popover-foreground': '#d7f5e4',
      '--primary': '#34d399',
      '--primary-foreground': '#04140c',
      '--secondary': '#15211a',
      '--secondary-foreground': '#d7f5e4',
      '--muted': '#111a15',
      '--muted-foreground': '#7fa090',
      '--ui-accent': '#17291f',
      '--ui-accent-foreground': '#bbf7d0',
      '--destructive': '#f87171',
      '--border': '#1c2c23',
      '--input': '#1c2c23',
      '--ring': '#34d399',
      '--radius': '0.25rem',
      '--chart-1': '#34d399',
      '--chart-2': '#22d3ee',
      '--chart-3': '#fbbf24',
      '--chart-4': '#a78bfa',
      '--chart-5': '#fb7185',
    },
  },
  {
    id: 'dr-doom',
    name: 'Dr. Doom',
    tagline: 'Steel mask & cape green',
    fonts: { body: 'inter', heading: 'fraunces' },
    menuBarStyle: 'solid',
    cardStyle: 'solid',
    baseColor: { light: '#1f6f43', dark: '#3fae6a' },
    wallpaperPreset: 'doom-steel',
    light: {
      '--background': '#e9ece9',
      '--foreground': '#14201a',
      '--card': '#f5f7f5',
      '--card-foreground': '#14201a',
      '--popover': '#f5f7f5',
      '--popover-foreground': '#14201a',
      '--primary': '#1f6f43',
      '--primary-foreground': '#f2fbf5',
      '--secondary': '#dde2de',
      '--secondary-foreground': '#14201a',
      '--muted': '#e1e5e1',
      '--muted-foreground': '#55625a',
      '--ui-accent': '#cfe0d5',
      '--ui-accent-foreground': '#0f3a22',
      '--destructive': '#b91c1c',
      '--border': '#cbd2cc',
      '--input': '#cbd2cc',
      '--ring': '#1f6f43',
      '--radius': '0.25rem',
      '--chart-1': '#1f6f43',
      '--chart-2': '#64748b',
      '--chart-3': '#b8860b',
      '--chart-4': '#7f1d1d',
      '--chart-5': '#334155',
    },
    dark: {
      '--background': '#0a0d0b',
      '--foreground': '#e4ebe6',
      '--card': '#111612',
      '--card-foreground': '#e4ebe6',
      '--popover': '#171d18',
      '--popover-foreground': '#e4ebe6',
      '--primary': '#3fae6a',
      '--primary-foreground': '#04130a',
      '--secondary': '#1b221d',
      '--secondary-foreground': '#e4ebe6',
      '--muted': '#151b17',
      '--muted-foreground': '#8c9a90',
      '--ui-accent': '#1c2b21',
      '--ui-accent-foreground': '#c8f2d6',
      '--destructive': '#ef4444',
      '--border': '#243027',
      '--input': '#243027',
      '--ring': '#3fae6a',
      '--radius': '0.25rem',
      '--chart-1': '#3fae6a',
      '--chart-2': '#94a3b8',
      '--chart-3': '#d4a017',
      '--chart-4': '#dc2626',
      '--chart-5': '#64748b',
    },
  },
  {
    id: 'barbie-pink',
    name: 'Barbie Pink',
    tagline: 'Dreamhouse hot pink',
    fonts: { body: 'plus-jakarta-sans', heading: 'plus-jakarta-sans' },
    menuBarStyle: 'frosted',
    cardStyle: 'glass',
    baseColor: { light: '#e0218a', dark: '#ff5fb0' },
    wallpaperPreset: 'barbie-dream',
    light: {
      '--background': '#fff1f7',
      '--foreground': '#3a0f27',
      '--card': '#ffffff',
      '--card-foreground': '#3a0f27',
      '--popover': '#ffffff',
      '--popover-foreground': '#3a0f27',
      '--primary': '#e0218a',
      '--primary-foreground': '#ffffff',
      '--secondary': '#ffe0ee',
      '--secondary-foreground': '#4a1233',
      '--muted': '#ffe8f2',
      '--muted-foreground': '#8a4a6b',
      '--ui-accent': '#ffd1e6',
      '--ui-accent-foreground': '#7a0f47',
      '--destructive': '#be123c',
      '--border': '#f9c9df',
      '--input': '#f9c9df',
      '--ring': '#e0218a',
      '--radius': '1rem',
      '--chart-1': '#e0218a',
      '--chart-2': '#a855f7',
      '--chart-3': '#06b6d4',
      '--chart-4': '#f59e0b',
      '--chart-5': '#14b8a6',
    },
    dark: {
      '--background': '#16070f',
      '--foreground': '#ffeaf4',
      '--card': '#21101a',
      '--card-foreground': '#ffeaf4',
      '--popover': '#2a1522',
      '--popover-foreground': '#ffeaf4',
      '--primary': '#ff5fb0',
      '--primary-foreground': '#2a0618',
      '--secondary': '#331a28',
      '--secondary-foreground': '#ffeaf4',
      '--muted': '#2a1521',
      '--muted-foreground': '#c490aa',
      '--ui-accent': '#46213a',
      '--ui-accent-foreground': '#ffd6ea',
      '--destructive': '#fb7185',
      '--border': '#4a2639',
      '--input': '#4a2639',
      '--ring': '#ff5fb0',
      '--radius': '1rem',
      '--chart-1': '#ff5fb0',
      '--chart-2': '#c084fc',
      '--chart-3': '#67e8f9',
      '--chart-4': '#fcd34d',
      '--chart-5': '#5eead4',
    },
  },
  {
    id: 'matcha-latte',
    name: 'Matcha Latte',
    tagline: 'Oat cream & matcha green',
    fonts: { body: 'plus-jakarta-sans', heading: 'fraunces' },
    menuBarStyle: 'frosted',
    cardStyle: 'soft',
    baseColor: { light: '#4d7c3f', dark: '#a3e635' },
    wallpaperPreset: 'matcha-mist',
    light: {
      '--background': '#f6f4ec',
      '--foreground': '#1a2118',
      '--card': '#fdfcf8',
      '--card-foreground': '#1a2118',
      '--popover': '#fdfcf8',
      '--popover-foreground': '#1a2118',
      '--primary': '#4d7c3f',
      '--primary-foreground': '#fdfcf8',
      '--secondary': '#e9e7da',
      '--secondary-foreground': '#232c20',
      '--muted': '#eeece0',
      '--muted-foreground': '#5f6b59',
      '--ui-accent': '#e4e8d8',
      '--ui-accent-foreground': '#232c20',
      '--destructive': '#c2410c',
      '--border': '#dcdbc9',
      '--input': '#dcdbc9',
      '--ring': '#4d7c3f',
      '--radius': '0.75rem',
      '--chart-1': '#4d7c3f',
      '--chart-2': '#0d9488',
      '--chart-3': '#65a30d',
      '--chart-4': '#d97706',
      '--chart-5': '#be185d',
    },
    dark: {
      '--background': '#0e120d',
      '--foreground': '#eef2ea',
      '--card': '#151c14',
      '--card-foreground': '#eef2ea',
      '--popover': '#1b2419',
      '--popover-foreground': '#eef2ea',
      '--primary': '#84cc16',
      '--primary-foreground': '#0d1405',
      '--secondary': '#1f291d',
      '--secondary-foreground': '#eef2ea',
      '--muted': '#1c251a',
      '--muted-foreground': '#94a38d',
      '--ui-accent': '#243121',
      '--ui-accent-foreground': '#eef2ea',
      '--destructive': '#f87171',
      '--border': '#293726',
      '--input': '#293726',
      '--ring': '#84cc16',
      '--radius': '0.75rem',
      '--chart-1': '#84cc16',
      '--chart-2': '#2dd4bf',
      '--chart-3': '#4ade80',
      '--chart-4': '#fbbf24',
      '--chart-5': '#f472b6',
    },
  },
  {
    id: 'aura-lilac',
    name: 'Aura Lilac',
    tagline: 'Dreamy lavender & glass',
    fonts: { body: 'plus-jakarta-sans', heading: 'space-grotesk' },
    menuBarStyle: 'frosted',
    cardStyle: 'glass',
    baseColor: { light: '#7c3aed', dark: '#c084fc' },
    wallpaperPreset: 'aura-lilac',
    light: {
      '--background': '#f6f4ff',
      '--foreground': '#1a152e',
      '--card': '#ffffff',
      '--card-foreground': '#1a152e',
      '--popover': '#ffffff',
      '--popover-foreground': '#1a152e',
      '--primary': '#7c3aed',
      '--primary-foreground': '#ffffff',
      '--secondary': '#ece8fc',
      '--secondary-foreground': '#231b3d',
      '--muted': '#efeafd',
      '--muted-foreground': '#61587d',
      '--ui-accent': '#e5ddfc',
      '--ui-accent-foreground': '#3b1d82',
      '--destructive': '#e11d48',
      '--border': '#ddd5f7',
      '--input': '#ddd5f7',
      '--ring': '#7c3aed',
      '--radius': '0.875rem',
      '--chart-1': '#7c3aed',
      '--chart-2': '#06b6d4',
      '--chart-3': '#10b981',
      '--chart-4': '#f59e0b',
      '--chart-5': '#ec4899',
    },
    dark: {
      '--background': '#0f0d18',
      '--foreground': '#f1edff',
      '--card': '#171426',
      '--card-foreground': '#f1edff',
      '--popover': '#1f1b33',
      '--popover-foreground': '#f1edff',
      '--primary': '#c084fc',
      '--primary-foreground': '#180c29',
      '--secondary': '#24203a',
      '--secondary-foreground': '#f1edff',
      '--muted': '#201c33',
      '--muted-foreground': '#9d95bd',
      '--ui-accent': '#2b2447',
      '--ui-accent-foreground': '#f3e8ff',
      '--destructive': '#fb7185',
      '--border': '#2f294a',
      '--input': '#2f294a',
      '--ring': '#c084fc',
      '--radius': '0.875rem',
      '--chart-1': '#c084fc',
      '--chart-2': '#38bdf8',
      '--chart-3': '#34d399',
      '--chart-4': '#fbbf24',
      '--chart-5': '#f472b6',
    },
  },
  {
    id: 'high-contrast',
    name: 'High Contrast',
    tagline: 'Max legibility, AAA',
    fonts: { body: 'inter', heading: 'inter' },
    menuBarStyle: 'solid',
    cardStyle: 'solid',
    baseColor: { light: '#0b2ec4', dark: '#ffd60a' },
    wallpaperPreset: 'none',
    light: {
      '--background': '#ffffff',
      '--foreground': '#000000',
      '--card': '#ffffff',
      '--card-foreground': '#000000',
      '--popover': '#ffffff',
      '--popover-foreground': '#000000',
      '--primary': '#0b2ec4',
      '--primary-foreground': '#ffffff',
      '--secondary': '#efefef',
      '--secondary-foreground': '#000000',
      '--muted': '#f0f0f0',
      '--muted-foreground': '#2b2b2b',
      '--ui-accent': '#dfe7ff',
      '--ui-accent-foreground': '#000000',
      '--destructive': '#b00020',
      '--border': '#404040',
      '--input': '#404040',
      '--ring': '#0b2ec4',
      '--radius': '0.375rem',
      '--chart-1': '#0b2ec4',
      '--chart-2': '#007a4d',
      '--chart-3': '#b45309',
      '--chart-4': '#8a1fb2',
      '--chart-5': '#b00020',
    },
    dark: {
      '--background': '#000000',
      '--foreground': '#ffffff',
      '--card': '#0a0a0a',
      '--card-foreground': '#ffffff',
      '--popover': '#0f0f0f',
      '--popover-foreground': '#ffffff',
      '--primary': '#ffd60a',
      '--primary-foreground': '#000000',
      '--secondary': '#1a1a1a',
      '--secondary-foreground': '#ffffff',
      '--muted': '#141414',
      '--muted-foreground': '#d4d4d4',
      '--ui-accent': '#2a2500',
      '--ui-accent-foreground': '#fff6b0',
      '--destructive': '#ff6b6b',
      '--border': '#6b6b6b',
      '--input': '#6b6b6b',
      '--ring': '#ffd60a',
      '--radius': '0.375rem',
      '--chart-1': '#ffd60a',
      '--chart-2': '#5ec8ff',
      '--chart-3': '#6df08a',
      '--chart-4': '#ff8fd0',
      '--chart-5': '#ff9d5c',
    },
  },
];

const FONT_IDS = new Set(FONT_CATALOG.map((f) => f.id));

export function isLockedPreset(id: string): id is LockedPresetId {
  return id === 'default' || id === 'spider-verse';
}

export function isCustomPreset(id: string): id is `custom:${string}` {
  return id.startsWith('custom:');
}

export function customThemeIdFromPreset(preset: `custom:${string}`): string {
  return preset.slice('custom:'.length);
}

export function resolveFontStack(id: string | undefined, fallback: FontCatalogId): string {
  const key = (FONT_IDS.has(id as FontCatalogId) ? id : fallback) as FontCatalogId;
  return FONT_CATALOG.find((f) => f.id === key)!.stack;
}

/** Core tokens the Theme Editor exposes. */
export const EDITABLE_TOKEN_KEYS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--ui-accent',
  '--ui-accent-foreground',
  '--destructive',
  '--border',
  '--input',
  '--ring',
  '--radius',
  '--chart-1',
  '--chart-2',
  '--chart-3',
  '--chart-4',
  '--chart-5',
] as const;

export const SEMANTIC_COLOR_KEYS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--ui-accent',
  '--ui-accent-foreground',
  '--destructive',
  '--border',
  '--input',
  '--ring',
] as const;

export const CHART_TOKEN_KEYS = [
  '--chart-1',
  '--chart-2',
  '--chart-3',
  '--chart-4',
  '--chart-5',
] as const;

export const TOKEN_LABELS: Record<string, string> = {
  '--background': 'Background',
  '--foreground': 'Foreground',
  '--card': 'Card',
  '--card-foreground': 'Card text',
  '--popover': 'Popover',
  '--popover-foreground': 'Popover text',
  '--primary': 'Primary',
  '--primary-foreground': 'Primary text',
  '--secondary': 'Secondary',
  '--secondary-foreground': 'Secondary text',
  '--muted': 'Muted',
  '--muted-foreground': 'Muted text',
  '--ui-accent': 'Accent surface',
  '--ui-accent-foreground': 'Accent text',
  '--destructive': 'Destructive',
  '--border': 'Border',
  '--input': 'Input',
  '--ring': 'Ring',
  '--radius': 'Radius',
  '--chart-1': 'Chart 1',
  '--chart-2': 'Chart 2',
  '--chart-3': 'Chart 3',
  '--chart-4': 'Chart 4',
  '--chart-5': 'Chart 5',
};

export const TOKEN_HINTS: Record<string, string> = {
  '--background': 'App canvas behind cards and panels',
  '--foreground': 'Main text on the background',
  '--card': 'Card, panel and board surfaces',
  '--card-foreground': 'Text inside cards',
  '--popover': 'Menus, dialogs and dropdowns',
  '--popover-foreground': 'Text inside popovers',
  '--primary': 'Main buttons, links and active states',
  '--primary-foreground': 'Text on primary buttons',
  '--secondary': 'Quiet buttons and soft fills',
  '--secondary-foreground': 'Text on secondary fills',
  '--muted': 'Subtle fills, skeletons and tracks',
  '--muted-foreground': 'Secondary text, hints and meta',
  '--ui-accent': 'Hover and selected surfaces',
  '--ui-accent-foreground': 'Text on accent surfaces',
  '--destructive': 'Delete and danger actions',
  '--border': 'Dividers, outlines and card edges',
  '--input': 'Input borders and fields',
  '--ring': 'Focus ring around controls',
  '--chart-1': 'Analytics - first series',
  '--chart-2': 'Analytics - second series',
  '--chart-3': 'Analytics - third series',
  '--chart-4': 'Analytics - fourth series',
  '--chart-5': 'Analytics - fifth series',
};

export const COLOR_GROUPS: Array<{
  id: string;
  title: string;
  description: string;
  keys: readonly string[];
}> = [
  {
    id: 'surfaces',
    title: 'Surfaces',
    description: 'Where things sit. Background is the canvas, card is what floats on it.',
    keys: ['--background', '--card', '--popover', '--secondary', '--muted'],
  },
  {
    id: 'text',
    title: 'Text',
    description: 'Pair each surface with readable text. Muted is for meta only.',
    keys: [
      '--foreground',
      '--card-foreground',
      '--popover-foreground',
      '--secondary-foreground',
      '--muted-foreground',
    ],
  },
  {
    id: 'brand',
    title: 'Brand',
    description: 'Your primary action colour, plus the surfaces it highlights.',
    keys: ['--primary', '--primary-foreground', '--ui-accent', '--ui-accent-foreground', '--ring'],
  },
  {
    id: 'structure',
    title: 'Structure & feedback',
    description: 'Edges, inputs and the one colour reserved for destructive actions.',
    keys: ['--border', '--input', '--destructive'],
  },
];

export const BASE_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Daybook blue', hex: '#3b82f6' },
  { label: 'Violet', hex: '#8b5cf6' },
  { label: 'Teal', hex: '#14b8a6' },
  { label: 'Emerald', hex: '#22c55e' },
  { label: 'Amber', hex: '#f59e0b' },
  { label: 'Rose', hex: '#f43f5e' },
  { label: 'Sky', hex: '#38bdf8' },
  { label: 'Slate', hex: '#64748b' },
];

/** Display value for the text input - hex for opaque colours, raw for alpha. */
export function formatTokenForDisplay(value: string): string {
  const v = (value || '').trim();
  if (!v) return '';
  if (v.includes('/')) return v; // alpha oklch - keep raw so alpha isn't lost
  if (/^#/.test(v)) return v;
  return tokenToHex(v);
}

export function isAlphaToken(value: string): boolean {
  return (value || '').includes('/');
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const lin = (c: number) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

export function contrastRatio(fg: string, bg: string): number | null {
  if (isAlphaToken(fg) || isAlphaToken(bg)) return null;
  const l1 = luminance(tokenToHex(fg));
  const l2 = luminance(tokenToHex(bg));
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Snapshot of Default dark tokens for seeding new custom themes. */
export const DEFAULT_DARK_TOKENS: ShadcnTokenSet = {
  '--background': 'oklch(0.14 0.015 260)',
  '--foreground': 'oklch(0.96 0.005 255)',
  '--card': 'oklch(0.18 0.018 260)',
  '--card-foreground': 'oklch(0.96 0.005 255)',
  '--popover': 'oklch(0.2 0.02 260)',
  '--popover-foreground': 'oklch(0.96 0.005 255)',
  '--primary': 'oklch(0.62 0.17 255)',
  '--primary-foreground': 'oklch(0.99 0 0)',
  '--secondary': 'oklch(0.24 0.02 260)',
  '--secondary-foreground': 'oklch(0.96 0.005 255)',
  '--muted': 'oklch(0.24 0.02 260)',
  '--muted-foreground': 'oklch(0.65 0.02 255)',
  '--ui-accent': 'oklch(0.26 0.03 255)',
  '--ui-accent-foreground': 'oklch(0.96 0.005 255)',
  '--destructive': 'oklch(0.65 0.2 25)',
  '--border': 'oklch(1 0 0 / 12%)',
  '--input': 'oklch(1 0 0 / 14%)',
  '--ring': 'oklch(0.62 0.17 255)',
  '--radius': '0.625rem',
  '--chart-1': 'oklch(0.62 0.17 255)',
  '--chart-2': 'oklch(0.7 0.14 165)',
  '--chart-3': 'oklch(0.75 0.15 85)',
  '--chart-4': 'oklch(0.65 0.2 25)',
  '--chart-5': 'oklch(0.6 0.14 300)',
};

export const DEFAULT_LIGHT_TOKENS: ShadcnTokenSet = {
  '--background': 'oklch(0.985 0.002 247)',
  '--foreground': 'oklch(0.18 0.02 255)',
  '--card': 'oklch(1 0 0)',
  '--card-foreground': 'oklch(0.18 0.02 255)',
  '--popover': 'oklch(1 0 0)',
  '--popover-foreground': 'oklch(0.18 0.02 255)',
  '--primary': 'oklch(0.55 0.19 255)',
  '--primary-foreground': 'oklch(0.99 0 0)',
  '--secondary': 'oklch(0.95 0.01 255)',
  '--secondary-foreground': 'oklch(0.25 0.03 255)',
  '--muted': 'oklch(0.95 0.01 255)',
  '--muted-foreground': 'oklch(0.5 0.02 255)',
  '--ui-accent': 'oklch(0.94 0.02 255)',
  '--ui-accent-foreground': 'oklch(0.25 0.03 255)',
  '--destructive': 'oklch(0.58 0.22 25)',
  '--border': 'oklch(0.88 0.01 255)',
  '--input': 'oklch(0.88 0.01 255)',
  '--ring': 'oklch(0.55 0.19 255)',
  '--radius': '0.625rem',
  '--chart-1': 'oklch(0.55 0.19 255)',
  '--chart-2': 'oklch(0.65 0.15 165)',
  '--chart-3': 'oklch(0.7 0.15 85)',
  '--chart-4': 'oklch(0.6 0.2 25)',
  '--chart-5': 'oklch(0.55 0.12 300)',
};

export function newThemeId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8);
  }
  return `t${Date.now().toString(36)}`;
}

function isFontId(v: unknown): v is FontCatalogId {
  return typeof v === 'string' && FONT_IDS.has(v as FontCatalogId);
}

function isMenuBar(v: unknown): v is MenuBarStyle {
  return v === 'solid' || v === 'frosted' || v === 'transparent';
}

function isCardStyle(v: unknown): v is CardStyle {
  return v === 'solid' || v === 'soft' || v === 'glass';
}

/** Normalize legacy / partial custom themes to the full shape. */
export function normalizeCustomTheme(raw: Partial<CustomTheme> & { id: string; name: string }): CustomTheme {
  const light = { ...DEFAULT_LIGHT_TOKENS, ...(raw.light || {}) };
  const dark = { ...DEFAULT_DARK_TOKENS, ...(raw.dark || {}) };
  const body = isFontId(raw.fonts?.body) ? raw.fonts!.body : 'dm-sans';
  const heading = isFontId(raw.fonts?.heading) ? raw.fonts!.heading : 'source-serif-4';
  const menuBarStyle = isMenuBar(raw.menuBarStyle) ? raw.menuBarStyle : 'frosted';
  const cardStyle = isCardStyle(raw.cardStyle) ? raw.cardStyle : 'solid';
  const baseColor =
    raw.baseColor &&
    typeof raw.baseColor.light === 'string' &&
    typeof raw.baseColor.dark === 'string'
      ? { light: raw.baseColor.light, dark: raw.baseColor.dark }
      : {
          light: tokenToHex(light['--primary'] || '#3b82f6'),
          dark: tokenToHex(dark['--primary'] || '#3b82f6'),
        };

  return {
    id: raw.id,
    name: raw.name || 'Untitled theme',
    light,
    dark,
    fonts: { body, heading },
    menuBarStyle,
    cardStyle,
    baseColor,
    wallpaper: normalizeWallpaper((raw as CustomTheme).wallpaper),
  };
}

export function migrateCustomThemes(list: unknown): CustomTheme[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (t): t is Partial<CustomTheme> & { id: string; name: string; light: ShadcnTokenSet; dark: ShadcnTokenSet } =>
        Boolean(t && typeof (t as CustomTheme).id === 'string' && typeof (t as CustomTheme).name === 'string' && (t as CustomTheme).light && (t as CustomTheme).dark),
    )
    .map((t) => normalizeCustomTheme(t));
}

export function cloneDefaultCustomTheme(name = 'My theme'): CustomTheme {
  return normalizeCustomTheme({
    id: newThemeId(),
    name,
    light: { ...DEFAULT_LIGHT_TOKENS },
    dark: { ...DEFAULT_DARK_TOKENS },
    fonts: { body: 'dm-sans', heading: 'source-serif-4' },
    menuBarStyle: 'frosted',
    cardStyle: 'solid',
    baseColor: { light: '#3b82f6', dark: '#60a5fa' },
  });
}

export function duplicateCustomTheme(theme: CustomTheme): CustomTheme {
  return normalizeCustomTheme({
    ...theme,
    id: newThemeId(),
    name: `${theme.name} (copy)`,
    light: { ...theme.light },
    dark: { ...theme.dark },
    fonts: { ...theme.fonts },
    baseColor: theme.baseColor ? { ...theme.baseColor } : undefined,
    wallpaper: normalizeWallpaper(theme.wallpaper),
  });
}

/** Rough token → hex for native color inputs. */
export function tokenToHex(value: string): string {
  const v = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    const r = v[1];
    const g = v[2];
    const b = v[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const rgb = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    const to = (n: string) => Number(n).toString(16).padStart(2, '0');
    return `#${to(rgb[1])}${to(rgb[2])}${to(rgb[3])}`;
  }
  const oklch = v.match(/oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/i);
  if (oklch) {
    return oklchToApproxHex(Number(oklch[1]), Number(oklch[2]), Number(oklch[3]));
  }
  return '#3b82f6';
}

function oklchToApproxHex(l: number, c: number, h: number): string {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = l_ ** 3;
  const m3 = m_ ** 3;
  const s3 = s_ ** 3;
  let r = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  let g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  let bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  const compand = (x: number) => {
    const v = Math.max(0, Math.min(1, x));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  };
  r = Math.round(compand(r) * 255);
  g = Math.round(compand(g) * 255);
  bl = Math.round(compand(bl) * 255);
  const hex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(bl)}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = tokenToHex(hex);
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h);
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

function srgbToOklch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const l_ = 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B;
  const m_ = 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B;
  const s_ = 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B;
  const l = Math.cbrt(l_);
  const m = Math.cbrt(m_);
  const s = Math.cbrt(s_);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(a * a + bb * bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { l: L, c: C, h: H };
}

function oklchStr(l: number, c: number, h: number, alpha?: number): string {
  const L = Math.max(0, Math.min(1, l)).toFixed(3);
  const C = Math.max(0, c).toFixed(3);
  const H = (h < 0 ? h + 360 : h).toFixed(1);
  if (alpha != null) return `oklch(${L} ${C} ${H} / ${alpha})`;
  return `oklch(${L} ${C} ${H})`;
}

/**
 * Build a semantic (+ optional chart) token pack from a hex base color.
 * Preserves `--radius` from `existing` when provided.
 */
export function generateTokensFromBase(
  hex: string,
  mode: 'light' | 'dark',
  opts?: { resetCharts?: boolean; existing?: ShadcnTokenSet },
): ShadcnTokenSet {
  const rgb = hexToRgb(hex) || { r: 59, g: 130, b: 246 };
  const { l: _l, c, h } = srgbToOklch(rgb.r, rgb.g, rgb.b);
  const chroma = Math.min(0.22, Math.max(0.08, c || 0.14));
  const existing = opts?.existing || {};
  const radius = existing['--radius'] || (mode === 'dark' ? DEFAULT_DARK_TOKENS['--radius'] : DEFAULT_LIGHT_TOKENS['--radius']);

  let pack: ShadcnTokenSet;
  if (mode === 'dark') {
    pack = {
      '--background': oklchStr(0.14, Math.min(0.03, chroma * 0.2), h),
      '--foreground': oklchStr(0.96, 0.01, h),
      '--card': oklchStr(0.18, Math.min(0.04, chroma * 0.25), h),
      '--card-foreground': oklchStr(0.96, 0.01, h),
      '--popover': oklchStr(0.2, Math.min(0.04, chroma * 0.28), h),
      '--popover-foreground': oklchStr(0.96, 0.01, h),
      '--primary': oklchStr(0.68, chroma, h),
      '--primary-foreground': oklchStr(0.99, 0, 0),
      '--secondary': oklchStr(0.24, Math.min(0.04, chroma * 0.3), h),
      '--secondary-foreground': oklchStr(0.96, 0.01, h),
      '--muted': oklchStr(0.24, Math.min(0.03, chroma * 0.25), h),
      '--muted-foreground': oklchStr(0.65, 0.02, h),
      '--ui-accent': oklchStr(0.28, Math.min(0.05, chroma * 0.35), h),
      '--ui-accent-foreground': oklchStr(0.96, 0.01, h),
      '--destructive': oklchStr(0.65, 0.2, 25),
      '--border': oklchStr(1, 0, 0, 0.12),
      '--input': oklchStr(1, 0, 0, 0.14),
      '--ring': oklchStr(0.68, chroma, h),
      '--radius': radius,
      '--chart-1': oklchStr(0.68, chroma, h),
      '--chart-2': oklchStr(0.7, chroma * 0.85, (h + 80) % 360),
      '--chart-3': oklchStr(0.75, chroma * 0.8, (h + 140) % 360),
      '--chart-4': oklchStr(0.65, 0.2, 25),
      '--chart-5': oklchStr(0.62, chroma * 0.75, (h + 220) % 360),
    };
  } else {
    pack = {
      '--background': oklchStr(0.985, Math.min(0.02, chroma * 0.1), h),
      '--foreground': oklchStr(0.18, 0.03, h),
      '--card': oklchStr(1, 0, 0),
      '--card-foreground': oklchStr(0.18, 0.03, h),
      '--popover': oklchStr(1, 0, 0),
      '--popover-foreground': oklchStr(0.18, 0.03, h),
      '--primary': oklchStr(0.52, chroma, h),
      '--primary-foreground': oklchStr(0.99, 0, 0),
      '--secondary': oklchStr(0.95, Math.min(0.03, chroma * 0.2), h),
      '--secondary-foreground': oklchStr(0.25, 0.04, h),
      '--muted': oklchStr(0.95, Math.min(0.03, chroma * 0.2), h),
      '--muted-foreground': oklchStr(0.48, 0.03, h),
      '--ui-accent': oklchStr(0.94, Math.min(0.04, chroma * 0.25), h),
      '--ui-accent-foreground': oklchStr(0.25, 0.04, h),
      '--destructive': oklchStr(0.58, 0.22, 25),
      '--border': oklchStr(0.88, 0.02, h),
      '--input': oklchStr(0.88, 0.02, h),
      '--ring': oklchStr(0.52, chroma, h),
      '--radius': radius,
      '--chart-1': oklchStr(0.52, chroma, h),
      '--chart-2': oklchStr(0.58, chroma * 0.85, (h + 80) % 360),
      '--chart-3': oklchStr(0.62, chroma * 0.8, (h + 140) % 360),
      '--chart-4': oklchStr(0.58, 0.2, 25),
      '--chart-5': oklchStr(0.55, chroma * 0.75, (h + 220) % 360),
    };
  }

  if (!opts?.resetCharts && opts?.existing) {
    for (const key of CHART_TOKEN_KEYS) {
      if (opts.existing[key]) pack[key] = opts.existing[key];
    }
  }

  return pack;
}

export function parseRadiusRem(value: string | undefined): number {
  if (!value) return 0.625;
  const m = String(value).trim().match(/^([\d.]+)rem$/i);
  if (m) return Math.min(2, Math.max(0, Number(m[1])));
  const px = String(value).trim().match(/^([\d.]+)px$/i);
  if (px) return Math.min(2, Math.max(0, Number(px[1]) / 16));
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(2, Math.max(0, n)) : 0.625;
}
