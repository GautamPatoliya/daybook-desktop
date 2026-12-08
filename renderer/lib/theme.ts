import {
  type ColorMode,
  type CustomTheme,
  type ShadcnTokenSet,
  type ThemePresetId,
  type WallpaperAsset,
  customThemeIdFromPreset,
  isCustomPreset,
  isLockedPreset,
  migrateCustomThemes,
  normalizeCustomTheme,
  resolveFontStack,
  resolveWallpaperBackgroundImage,
  wallpaperCssVars,
} from './theme-presets';

const CUSTOM_STYLE_ID = 'daybook-custom-theme';
const CUSTOM_CSS_CACHE_KEY = 'daybook-custom-css';
let lastAppliedFullPreset: string | null = null;
let themeEnterTimer: number | null = null;

export type ApplyAppearanceOpts = {
  preset: ThemePresetId | string;
  mode?: ColorMode;
  customThemes?: CustomTheme[];
  /** Wallpaper library - resolves `asset` references to images. */
  wallpapers?: WallpaperAsset[];
  /** When true, skip next-themes class sync (caller handles setTheme). */
  skipModeClass?: boolean;
};

function ensureCustomStyleEl(): HTMLStyleElement {
  let el = document.getElementById(CUSTOM_STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = CUSTOM_STYLE_ID;
    document.head.appendChild(el);
  }
  return el;
}

function clearCustomStyle() {
  document.getElementById(CUSTOM_STYLE_ID)?.remove();
  try {
    localStorage.removeItem(CUSTOM_CSS_CACHE_KEY);
  } catch {
    /* ignore */
  }
}

function clearMenuBarAttr(root: HTMLElement) {
  root.removeAttribute('data-menubar');
}

function applyMenuBar(root: HTMLElement, theme: CustomTheme | undefined) {
  if (!theme) {
    clearMenuBarAttr(root);
    return;
  }
  root.setAttribute('data-menubar', theme.menuBarStyle || 'frosted');
}

function clearCardStyleAttr(root: HTMLElement) {
  root.removeAttribute('data-cardstyle');
}

function applyCardStyle(root: HTMLElement, theme: CustomTheme | undefined) {
  if (!theme) {
    clearCardStyleAttr(root);
    return;
  }
  // 'solid' is the default opaque look - no attribute needed (and none is
  // set for Default / Spider-Verse, which have their own card styling).
  const style = theme.cardStyle || 'solid';
  if (style === 'solid') clearCardStyleAttr(root);
  else root.setAttribute('data-cardstyle', style);
}

export function buildThemeBridgeVars(
  tokens: ShadcnTokenSet,
  fonts: CustomTheme['fonts'] | undefined,
  mode: 'light' | 'dark',
  cardStyle: CustomTheme['cardStyle'] = 'solid',
): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(tokens)) {
    if (!v) continue;
    const key = k.startsWith('--') ? k : `--${k}`;
    vars[key] = v;
  }

  const bg = vars['--background'] || (mode === 'dark' ? '#0c0e14' : '#f8fafc');
  const card = vars['--card'] || (mode === 'dark' ? '#12151d' : '#ffffff');
  const popover = vars['--popover'] || card;
  const fg = vars['--foreground'] || (mode === 'dark' ? '#f3f4f6' : '#0f172a');
  const mutedFg = vars['--muted-foreground'] || (mode === 'dark' ? '#94a3b8' : '#64748b');
  const primary = vars['--primary'] || '#3b82f6';
  const accentSurface = vars['--ui-accent'] || (mode === 'dark' ? '#1e293b' : '#f1f5f9');
  const border = vars['--border'] || (mode === 'dark' ? 'rgba(255,255,255,0.12)' : '#e2e8f0');
  const radius = vars['--radius'] || '0.625rem';

  // Card style is applied through these shared surface variables, not
  // per-component rules: every panel, hero, dialog and drawer in the app
  // reads one of them, so making them translucent makes the *whole* UI
  // translucent/glassy in one place.
  // Floating menus (--bg-overlay: date picker, selects, toasts) stay fully
  // opaque - translucent overlays over the board make text unreadable.
  // Dialogs/drawer (--surface-modal) keep a higher alpha for a soft glass feel
  // without turning into a see-through mess.
  const surfaceAlpha = cardStyle === 'glass' ? 52 : cardStyle === 'soft' ? 72 : 100;
  const modalAlpha = cardStyle === 'glass' ? 78 : cardStyle === 'soft' ? 88 : 100;
  const translucent = (color: string, pct: number) =>
    pct >= 100 ? color : `color-mix(in oklch, ${color} ${pct}%, transparent)`;

  vars['--bg-base'] = bg;
  vars['--bg-surface'] = translucent(card, surfaceAlpha);
  vars['--bg-raised'] = translucent(card, surfaceAlpha);
  vars['--bg-overlay'] = popover;
  vars['--bg-input'] = bg;
  vars['--bg-hover'] = accentSurface;
  vars['--border-strong'] = `color-mix(in oklch, ${border} 78%, ${fg})`;
  vars['--text'] = fg;
  vars['--text-secondary'] = `color-mix(in oklch, ${fg} 78%, ${mutedFg})`;
  vars['--text-muted'] = mutedFg;
  vars['--text-dim'] = `color-mix(in oklch, ${mutedFg} 78%, ${bg})`;
  vars['--accent'] = primary;
  vars['--accent-soft'] =
    mode === 'dark'
      ? `color-mix(in oklch, ${primary} 74%, #ffffff)`
      : `color-mix(in oklch, ${primary} 88%, #000000)`;
  vars['--accent-dim'] = `color-mix(in oklch, ${primary} 16%, transparent)`;
  vars['--accent-glow'] = `color-mix(in oklch, ${primary} 28%, transparent)`;
  vars['--surface-topbar'] = `color-mix(in oklch, ${card} 86%, transparent)`;
  vars['--surface-filters'] =
    cardStyle === 'glass'
      ? translucent(card, surfaceAlpha)
      : `color-mix(in oklch, ${card} 74%, transparent)`;
  if (cardStyle === 'solid') {
    vars['--surface-panel'] = `linear-gradient(180deg, color-mix(in oklch, ${card} 94%, ${fg} 6%), ${card})`;
    vars['--surface-panel-deep'] = `linear-gradient(180deg, ${card}, ${bg})`;
    vars['--surface-modal'] = `linear-gradient(180deg, ${popover}, ${bg})`;
  } else {
    // Translucent: flatten the gradients to a single tinted layer so the
    // wallpaper shows through. Heroes keep their accent radial on top
    // because they layer it over var(--surface-panel-deep).
    vars['--surface-panel'] = translucent(card, surfaceAlpha);
    vars['--surface-panel-deep'] = translucent(card, surfaceAlpha);
    vars['--surface-modal'] = translucent(popover, modalAlpha);
  }
  vars['--surface-inset'] = mode === 'dark' ? 'rgba(0, 0, 0, 0.26)' : 'rgba(15, 23, 42, 0.045)';
  vars['--surface-subtle'] = mode === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.035)';
  vars['--radius-sm'] = `calc(${radius} * 0.85)`;
  vars['--radius-lg'] = `calc(${radius} * 1.45)`;

  if (fonts) {
    vars['--font'] = resolveFontStack(fonts.body, 'dm-sans');
    vars['--font-display'] = resolveFontStack(fonts.heading, 'source-serif-4');
  }
  return vars;
}

function varsToCssBlock(selector: string, vars: Record<string, string>): string {
  const body = Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  return `${selector} {\n${body}\n}`;
}

function tokensToCssBlock(
  selector: string,
  tokens: ShadcnTokenSet,
  fonts: CustomTheme['fonts'] | undefined,
  mode: 'light' | 'dark',
  cardStyle: CustomTheme['cardStyle'] = 'solid',
): string {
  return varsToCssBlock(selector, buildThemeBridgeVars(tokens, fonts, mode, cardStyle));
}

export function injectCustomThemeTokens(theme: CustomTheme, wallpapers?: WallpaperAsset[]) {
  const normalized = normalizeCustomTheme(theme);
  const el = ensureCustomStyleEl();
  // Wallpaper travels with the theme (shared Light/Dark). Image is applied
  // directly to `body::before` (not a CSS custom property) so large GIFs
  // (>= 2 MB base64) don't hit Chromium's CSS custom property byte limit.
  const wpImage = resolveWallpaperBackgroundImage(normalized.wallpaper, wallpapers);
  const wallpaperVarsBlock = varsToCssBlock(
    'html[data-theme="custom"]:root, html[data-theme="custom"], html[data-theme="custom"].dark',
    wallpaperCssVars(normalized.wallpaper),
  );
  const wallpaperImageBlock = `html[data-theme="custom"] body::before {\n  background-image: ${wpImage ?? 'none'};\n}`;
  const tokensCss = [
    tokensToCssBlock('html[data-theme="custom"]:root, html[data-theme="custom"]', normalized.light, normalized.fonts, 'light', normalized.cardStyle),
    tokensToCssBlock('html[data-theme="custom"].dark', normalized.dark, normalized.fonts, 'dark', normalized.cardStyle),
    wallpaperVarsBlock,
  ].join('\n');
  const fullCss = `${tokensCss}\n${wallpaperImageBlock}`;
  el.textContent = fullCss;
  // Cache only the lightweight token CSS (~3 KB) for instant first-paint
  // theming (incl. loaders). Never stuff multi-MB base64 wallpapers/GIFs into
  // localStorage - that exhausts the ~5 MB quota and can cause stale
  // `daybook-theme` / `daybook-custom-css` values to stick across restarts.
  try {
    localStorage.setItem(CUSTOM_CSS_CACHE_KEY, tokensCss);
  } catch {
    /* ignore */
  }
}

function triggerThemeTransition(root: HTMLElement) {
  root.classList.remove('db-theme-entering');
  void root.offsetWidth;
  root.classList.add('db-theme-entering');
  if (themeEnterTimer !== null) window.clearTimeout(themeEnterTimer);
  themeEnterTimer = window.setTimeout(() => {
    root.classList.remove('db-theme-entering');
    themeEnterTimer = null;
  }, 950);
}

/** Apply Daybook preset + optional color mode. Animates transitions across all themes. */
export function applyAppearance(opts: ApplyAppearanceOpts) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const preset = (opts.preset || 'default') as string;
  const prev = lastAppliedFullPreset ?? readStoredPreset();
  const changed = lastAppliedFullPreset !== null && prev !== preset;
  lastAppliedFullPreset = preset;
  const themes = migrateCustomThemes(opts.customThemes || []);

  root.setAttribute('data-theme', preset.startsWith('custom:') ? 'custom' : preset);

  if (preset === 'spider-verse') {
    clearCustomStyle();
    clearMenuBarAttr(root);
    clearCardStyleAttr(root);
    root.classList.remove('db-theme-entering');
    if (!opts.skipModeClass) {
      root.classList.add('dark');
    }
    if (changed) {
      root.classList.remove('sv-entering');
      void root.offsetWidth;
      root.classList.add('sv-entering');
      window.setTimeout(() => root.classList.remove('sv-entering'), 1600);
    }
  } else if (isCustomPreset(preset)) {
    root.classList.remove('sv-entering');
    const id = customThemeIdFromPreset(preset);
    const theme = themes.find((t) => t.id === id);
    if (theme) {
      injectCustomThemeTokens(theme, opts.wallpapers);
      applyMenuBar(root, theme);
      applyCardStyle(root, theme);
    } else {
      clearCustomStyle();
      clearMenuBarAttr(root);
      clearCardStyleAttr(root);
    }
    if (changed) triggerThemeTransition(root);
  } else {
    clearCustomStyle();
    clearMenuBarAttr(root);
    clearCardStyleAttr(root);
    root.classList.remove('sv-entering');
    if (changed) triggerThemeTransition(root);
  }

  try {
    localStorage.setItem('daybook-theme', preset);
    if (opts.mode) localStorage.setItem('daybook-color-mode', opts.mode);
  } catch {
    /* ignore */
  }

  if (typeof window !== 'undefined' && (window as any).wtt) {
    const iconTheme = preset === 'spider-verse' ? 'spider-verse' : 'default';
    (window as any).wtt.invoke('app:setThemeIcon', iconTheme).catch(() => {});
  }
}

/** @deprecated Prefer applyAppearance */
export function applyTheme(theme: string) {
  applyAppearance({
    preset: isLockedPreset(theme) || isCustomPreset(theme) ? theme : 'default',
  });
}

export function readStoredPreset(): string {
  try {
    return localStorage.getItem('daybook-theme') || 'default';
  } catch {
    return 'default';
  }
}

export function readStoredColorMode(): ColorMode {
  try {
    const m = localStorage.getItem('daybook-color-mode');
    if (m === 'light' || m === 'dark' || m === 'system') return m;
  } catch {
    /* ignore */
  }
  return 'dark';
}

export type { ThemePresetId, ColorMode, CustomTheme, ShadcnTokenSet };
