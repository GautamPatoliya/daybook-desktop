'use client';

import { useMemo, useRef, useState } from 'react';
import { Icon, I } from '@/lib/icons';
import { notifyError, notifySuccess } from '@/lib/notify';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import {
  BASE_PRESETS,
  CARD_STYLES,
  CHART_TOKEN_KEYS,
  CURATED_STARTER_THEMES,
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
  FONT_CATALOG,
  MENU_BAR_STYLES,
  TOKEN_LABELS,
  WALLPAPER_PRESETS,
  compressWallpaperFile,
  generateTokensFromBase,
  isAnimatedGifDataUrl,
  normalizeWallpaper,
  parseRadiusRem,
  resolveWallpaperBackgroundImage,
  shortWallpaperName,
  tokenToHex,
  type CardStyle,
  type CuratedStarterTheme,
  type CustomTheme,
  type FontCatalogId,
  type MenuBarStyle,
  type ShadcnTokenSet,
  type Wallpaper,
  type WallpaperAsset,
  type WallpaperPresetId,
} from '@/lib/theme-presets';
import { ColorField } from './ColorField';
import { ThemePreview } from './ThemePreview';
import { useDialog } from '../DialogProvider';

type Props = {
  theme: CustomTheme;
  wallpapers: WallpaperAsset[];
  savedTheme: CustomTheme | null;
  dirty: boolean;
  isApplied: boolean;
  saving: boolean;
  initialPreviewMode?: 'light' | 'dark';
  onChange: (next: CustomTheme) => void;
  /** Adds a photo to the wallpaper library (the file is stored; choosing it is a draft edit). */
  onUploadWallpaper: (dataUrl: string, name?: string) => Promise<WallpaperAsset | null>;
  /** Deletes a photo from the wallpaper library (file only; themes are not rewritten). */
  onRemoveWallpaperAsset: (assetId: string) => void;
  onSave: () => void;
  onSaveAndApply: () => void;
  onDiscard: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onBack: () => void;
};

const CORNER_PRESETS: Array<{ label: string; rem: number }> = [
  { label: 'Sharp', rem: 0.25 },
  { label: 'Balanced', rem: 0.625 },
  { label: 'Rounded', rem: 0.875 },
  { label: 'Soft', rem: 1.15 },
];

const ADVANCED_COLOR_FIELDS: Array<{
  key: keyof ShadcnTokenSet;
  label: string;
  hint: string;
}> = [
  { key: '--muted', label: 'Subtle surface', hint: 'Muted pills, tracks, and quiet areas' },
  { key: '--muted-foreground', label: 'Secondary text', hint: 'Subtitles, timestamps, and hints' },
  { key: '--border', label: 'Borders', hint: 'Card outlines and hairline dividers' },
  { key: '--primary-foreground', label: 'Button text', hint: 'Text inside primary accent buttons' },
  { key: '--destructive', label: 'Danger / delete', hint: 'Delete buttons and high-priority alerts' },
];

export function ThemeEditorWorkspace({
  theme,
  wallpapers,
  savedTheme,
  dirty,
  isApplied,
  saving,
  initialPreviewMode = 'dark',
  onChange,
  onUploadWallpaper,
  onRemoveWallpaperAsset,
  onSave,
  onSaveAndApply,
  onDiscard,
  onDuplicate,
  onDelete,
  onBack,
}: Props) {
  const dialog = useDialog();
  // Strictly scoped to this page's preview & editor - NEVER mutates the app's global Light/Dark mode.
  const [editMode, setEditMode] = useState<'light' | 'dark'>(initialPreviewMode);
  const [matchCharts, setMatchCharts] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [uploading, setUploading] = useState(false);
  const customColorRef = useRef<HTMLInputElement>(null);
  const wallpaperFileRef = useRef<HTMLInputElement>(null);
  // The theme as it was just before a curated look was applied (for click-again-to-revert).
  const preLookRef = useRef<{
    themeId: string;
    snapshot: Pick<CustomTheme, 'light' | 'dark' | 'fonts' | 'menuBarStyle' | 'cardStyle' | 'baseColor' | 'wallpaper'>;
  } | null>(null);

  const tokens = editMode === 'light' ? theme.light : theme.dark;
  const wallpaper: Wallpaper = normalizeWallpaper(theme.wallpaper);
  const wallpaperImage = resolveWallpaperBackgroundImage(wallpaper, wallpapers);
  // A library photo that was deleted resolves to no image - treat it as "no wallpaper".
  const wallpaperActive = wallpaperImage !== null;
  const activeAsset =
    wallpaper.preset === 'asset' ? wallpapers.find((a) => a.id === wallpaper.assetId) : null;
  const wallpaperLabel =
    wallpaper.preset === 'custom'
      ? 'My photo'
      : activeAsset
        ? activeAsset.name
        : (WALLPAPER_PRESETS.find((p) => p.id === wallpaper.preset)?.label ?? 'None');
  const baseHex = tokenToHex(
    (editMode === 'light' ? theme.baseColor?.light : theme.baseColor?.dark) ||
      tokens['--primary'] ||
      '#3b82f6',
  );
  const isCustomBase = !BASE_PRESETS.some((p) => p.hex.toLowerCase() === baseHex.toLowerCase());
  const radius = useMemo(() => parseRadiusRem(tokens['--radius']), [tokens]);

  function patchTokens(patch: Partial<ShadcnTokenSet>) {
    onChange({
      ...theme,
      [editMode]: { ...tokens, ...patch },
    });
  }

  /**
   * Clicking any Quick Palette swatch or picking a custom color immediately builds
   * cohesive Light AND Dark palettes from that base color so switching Light <-> Dark
   * never snaps back to an old preset.
   */
  function isLookActive(starter: CuratedStarterTheme): boolean {
    return (
      tokenToHex(theme.dark['--background'] || '') ===
        tokenToHex(starter.dark['--background'] || '') &&
      tokenToHex(theme.dark['--primary'] || '') === tokenToHex(starter.dark['--primary'] || '')
    );
  }

  /** Clicking the active look again undoes it: back to exactly what the theme was before. */
  function revertCuratedStarter(starter: CuratedStarterTheme) {
    const snap = preLookRef.current?.themeId === theme.id ? preLookRef.current.snapshot : null;
    preLookRef.current = null;
    onChange({
      ...theme,
      ...(snap ?? {
        // No "before" on record (the look was already saved): fall back to the
        // plain Daybook starting point, keeping the user's wallpaper strength.
        light: { ...DEFAULT_LIGHT_TOKENS },
        dark: { ...DEFAULT_DARK_TOKENS },
        fonts: { body: 'dm-sans' as const, heading: 'source-serif-4' as const },
        menuBarStyle: 'frosted' as const,
        cardStyle: 'solid' as const,
        baseColor: { light: '#3b82f6', dark: '#60a5fa' },
        wallpaper: { preset: 'none' as const, opacity: wallpaper.opacity, blur: wallpaper.blur },
      }),
    });
    notifySuccess(`${starter.name} removed`);
  }

  async function applyCuratedStarter(starter: CuratedStarterTheme) {
    if (isLookActive(starter)) {
      revertCuratedStarter(starter);
      return;
    }
    // A curated look carries its own wallpaper - warn before it silently
    // replaces a photo the user uploaded (otherwise it feels like the photo
    // "disappeared"). Library photos are never deleted by this - they stay
    // in "Your wallpapers" ready to re-pick.
    if (wallpaper.preset === 'asset') {
      const asset = wallpapers.find((a) => a.id === wallpaper.assetId);
      const ok = await dialog.confirm({
        title: 'Stop using this photo?',
        message: `“${starter.name}” comes with its own wallpaper. Applying this look will stop using “${asset?.name || 'your photo'}”, but it stays in your wallpaper library - you can pick it again anytime.`,
        confirmLabel: 'Apply look',
        variant: 'warning',
      });
      if (!ok) return;
    } else if (wallpaper.preset === 'custom') {
      const ok = await dialog.confirm({
        title: 'Replace your photo wallpaper?',
        message: `“${starter.name}” comes with its own wallpaper. Applying this look will replace your uploaded photo. You can always re-upload it afterwards.`,
        confirmLabel: 'Apply look & replace',
        variant: 'warning',
      });
      if (!ok) return;
    }
    // Remember what the theme looked like before the FIRST look, so clicking
    // the look again (or hopping between looks, then off) restores it.
    const alreadyOnLook = CURATED_STARTER_THEMES.some(isLookActive);
    if (!alreadyOnLook || preLookRef.current?.themeId !== theme.id) {
      preLookRef.current = {
        themeId: theme.id,
        snapshot: {
          light: { ...theme.light },
          dark: { ...theme.dark },
          fonts: { ...theme.fonts },
          menuBarStyle: theme.menuBarStyle,
          cardStyle: theme.cardStyle || 'solid',
          baseColor: theme.baseColor ? { ...theme.baseColor } : undefined,
          wallpaper: { ...wallpaper },
        },
      };
    }
    onChange({
      ...theme,
      light: { ...starter.light },
      dark: { ...starter.dark },
      fonts: { ...starter.fonts },
      menuBarStyle: starter.menuBarStyle,
      cardStyle: starter.cardStyle,
      baseColor: { ...starter.baseColor },
      wallpaper: {
        preset: starter.wallpaperPreset,
        opacity: wallpaper.opacity,
        blur: wallpaper.blur,
      },
    });
  }

  // Draft-only like every other control here: the preview updates at once,
  // and the app/storage change only on Save / Save & Apply.
  function updateWallpaper(patch: Partial<Wallpaper>) {
    onChange({
      ...theme,
      wallpaper: { ...wallpaper, ...patch },
    });
  }

  function applyWallpaperPreset(preset: Exclude<WallpaperPresetId, 'custom'>) {
    updateWallpaper({ preset, imageDataUrl: undefined });
  }

  async function onWallpaperFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressWallpaperFile(file);
      const asset = await onUploadWallpaper(dataUrl, file.name);
      // The photo now lives in the library - select it in the draft.
      if (asset) {
        updateWallpaper({ preset: 'asset', assetId: asset.id, imageDataUrl: undefined });
        notifySuccess('Photo added to your wallpapers');
      }
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Could not use that image.');
    } finally {
      setUploading(false);
    }
  }

  function applyBaseColor(hex: string) {
    const nextLight = generateTokensFromBase(hex, 'light', {
      resetCharts: matchCharts,
      existing: theme.light,
    });
    const nextDark = generateTokensFromBase(hex, 'dark', {
      resetCharts: matchCharts,
      existing: theme.dark,
    });
    onChange({
      ...theme,
      light: nextLight,
      dark: nextDark,
      baseColor: { light: hex, dark: hex },
    });
  }

  function resetModeTokens() {
    const defaults = editMode === 'dark' ? DEFAULT_DARK_TOKENS : DEFAULT_LIGHT_TOKENS;
    onChange({
      ...theme,
      [editMode]: { ...defaults },
      baseColor: {
        light: editMode === 'light' ? '#3b82f6' : theme.baseColor?.light || '#3b82f6',
        dark: editMode === 'dark' ? '#3b82f6' : theme.baseColor?.dark || '#3b82f6',
      },
    });
    notifySuccess(`Reset ${editMode} colors to default`);
  }

  function copyCss() {
    const block = (sel: string, set: ShadcnTokenSet) =>
      `${sel} {\n${Object.entries(set)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n')}\n}`;
    const css = [block(':root', theme.light), block('.dark', theme.dark)].join('\n\n');
    void navigator.clipboard?.writeText(css).then(() => notifySuccess('Theme CSS copied'));
  }

  function copyJson() {
    void navigator.clipboard
      ?.writeText(JSON.stringify(theme, null, 2))
      .then(() => notifySuccess('Theme JSON copied'));
  }

  return (
    <div className="te-studio">
      {/* ── Top Studio Bar (full width, clean & minimal) ── */}
      <header className="te-studio-header">
        <div className="te-studio-left">
          <button type="button" className="btn btn-ghost te-back-btn" onClick={onBack}>
            <Icon icon={I.chevronLeft} width={15} />
            <span>Appearance</span>
          </button>
          <span className="te-header-sep" aria-hidden />
          <input
            id="te-theme-name"
            className="te-name-input"
            value={theme.name}
            onChange={(e) => onChange({ ...theme, name: e.target.value })}
            placeholder="Untitled theme"
            aria-label="Theme name"
          />
        </div>

        <div className="te-studio-center">
          <div className="te-mode-switch" role="group" aria-label="Preview light or dark mode">
            <button
              type="button"
              className={editMode === 'light' ? 'is-active' : ''}
              onClick={() => setEditMode('light')}
              aria-pressed={editMode === 'light'}
            >
              Light
            </button>
            <button
              type="button"
              className={editMode === 'dark' ? 'is-active' : ''}
              onClick={() => setEditMode('dark')}
              aria-pressed={editMode === 'dark'}
            >
              Dark
            </button>
          </div>
        </div>

        <div className="te-studio-right">
          <button type="button" className="btn" onClick={onDuplicate}>
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onDelete}
            aria-label="Delete theme"
            title="Delete theme"
          >
            <Icon icon={I.trash} width={14} />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!dirty || saving}
            onClick={onSave}
          >
            <Icon icon={I.save} width={14} />
            <span>{saving ? 'Saving…' : 'Save theme'}</span>
          </button>
        </div>
      </header>

      {/* ── Full-Width Two-Pane Workspace ── */}
      <div className="te-studio-body">
        {/* Left: Calm, Plain-English Controls */}
        <aside className="te-inspector" aria-label="Theme controls">
          <div className="te-inspector-scroll">
            {/* 0. Curated Multi-Hue Looks */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>Curated looks</h2>
                <p>
                  Ready-made looks for work, focus, coding, accessibility - or fun. Click a look
                  again to undo it.
                </p>
              </div>
              <div className="te-curated-grid">
                {CURATED_STARTER_THEMES.map((starter) => {
                  const pal = editMode === 'light' ? starter.light : starter.dark;
                  const active = isLookActive(starter);
                  return (
                    <button
                      key={starter.id}
                      type="button"
                      className={`te-curated-card${active ? ' is-active' : ''}`}
                      onClick={() => void applyCuratedStarter(starter)}
                      aria-pressed={active}
                      title={active ? `Click to remove ${starter.name}` : `Apply ${starter.name}`}
                    >
                      <span className="te-curated-swatches" aria-hidden>
                        <i style={{ background: pal['--primary'] }} />
                        <i style={{ background: pal['--chart-2'] }} />
                        <i style={{ background: pal['--background'] }} />
                      </span>
                      <span className="te-curated-meta">
                        <strong>{starter.name}</strong>
                        <span>{starter.tagline}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 1. Quick Palette */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>Quick palette</h2>
                <p>Pick a color to build matching Light &amp; Dark palettes in one click.</p>
              </div>

              <div className="te-swatch-bar">
                {BASE_PRESETS.map((p) => {
                  const selected = baseHex.toLowerCase() === p.hex.toLowerCase();
                  return (
                    <button
                      key={p.hex}
                      type="button"
                      className={`te-starter-dot${selected ? ' is-selected' : ''}`}
                      style={{ background: p.hex }}
                      title={p.label}
                      aria-label={`Use ${p.label}`}
                      aria-pressed={selected}
                      onClick={() => applyBaseColor(p.hex)}
                    />
                  );
                })}
                <div className="te-custom-color-wrap">
                  <button
                    type="button"
                    className={`te-custom-color-dot${isCustomBase ? ' is-selected' : ''}`}
                    style={isCustomBase ? { background: baseHex, color: '#ffffff' } : undefined}
                    title="Pick any custom palette color"
                    aria-label="Pick custom starter color"
                    onClick={() => customColorRef.current?.click()}
                  >
                    <Icon icon={I.plus} width={14} />
                  </button>
                  <input
                    ref={customColorRef}
                    type="color"
                    className="te-hidden-color-input"
                    value={baseHex}
                    tabIndex={-1}
                    aria-hidden
                    onChange={(e) => applyBaseColor(e.target.value)}
                  />
                </div>
              </div>

              <label className="te-inline-toggle">
                <Switch checked={matchCharts} onCheckedChange={setMatchCharts} />
                <span>Also update chart colors when picking a palette</span>
              </label>
            </section>

            {/* 2. Main Colors (only the 4 essentials for the current editMode) */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>Main colors ({editMode})</h2>
                <p>Fine-tune the four surfaces you see everywhere.</p>
              </div>

              <div className="te-color-list">
                <ColorField
                  id="te-primary"
                  label="Accent"
                  hint="Buttons, links, and active tabs"
                  value={tokens['--primary'] || ''}
                  onChange={(v) => patchTokens({ '--primary': v, '--ring': v })}
                />
                <ColorField
                  id="te-bg"
                  label="Background"
                  hint="Main canvas behind your board"
                  value={tokens['--background'] || ''}
                  onChange={(v) => patchTokens({ '--background': v })}
                />
                <ColorField
                  id="te-card"
                  label="Cards & panels"
                  hint="Task cards, panels, and dialogs"
                  value={tokens['--card'] || ''}
                  onChange={(v) => patchTokens({ '--card': v, '--popover': v })}
                />
                <ColorField
                  id="te-fg"
                  label="Text"
                  hint="Headings and body copy"
                  value={tokens['--foreground'] || ''}
                  onChange={(v) =>
                    patchTokens({
                      '--foreground': v,
                      '--card-foreground': v,
                      '--popover-foreground': v,
                    })
                  }
                />
              </div>

              <button
                type="button"
                className="te-disclosure-btn"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((v) => !v)}
              >
                <span>More colors &amp; charts</span>
                <Icon
                  icon={I.chevronDown}
                  width={15}
                  style={{
                    transform: showAdvanced ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.16s ease',
                  }}
                />
              </button>

              {showAdvanced ? (
                <div className="te-advanced-panel">
                  <div className="te-color-list">
                    {ADVANCED_COLOR_FIELDS.map((item) => (
                      <ColorField
                        key={item.key}
                        id={`te-adv-${item.key}`}
                        label={item.label}
                        hint={item.hint}
                        value={tokens[item.key] || ''}
                        onChange={(v) => {
                          if (item.key === '--border') {
                            patchTokens({ '--border': v, '--input': v });
                          } else {
                            patchTokens({ [item.key]: v });
                          }
                        }}
                      />
                    ))}
                  </div>

                  <div className="te-subhead">Analytics chart colors</div>
                  <div className="te-color-list">
                    {CHART_TOKEN_KEYS.map((key) => (
                      <ColorField
                        key={key}
                        id={`te-chart-${key}`}
                        label={TOKEN_LABELS[key] || key}
                        value={tokens[key] || ''}
                        onChange={(v) => patchTokens({ [key]: v })}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            {/* 3. App wallpaper - travels with this theme, covers the whole app */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>App wallpaper</h2>
                <p>Photos you upload are kept in your wallpaper library on this device - add as many as you like and use any of them whenever you want, in any theme.</p>
              </div>

              <div
                className="te-wallpaper-current"
                style={wallpaperImage ? { backgroundImage: wallpaperImage } : undefined}
                aria-label={`Current wallpaper: ${wallpaperLabel}`}
              >
                <strong>
                  <Icon icon={I.layers} width={13} />
                  {wallpaperLabel}
                  {activeAsset && isAnimatedGifDataUrl(activeAsset.dataUrl) ? (
                    <span className="te-wallpaper-gif-badge is-inline">GIF</span>
                  ) : null}
                </strong>
                {wallpaperActive ? (
                  <button
                    type="button"
                    className="te-wallpaper-hover-delete"
                    aria-label="Remove wallpaper"
                    title="Remove wallpaper"
                    onClick={() => applyWallpaperPreset('none')}
                  >
                    <Icon icon={I.trash} width={11} />
                  </button>
                ) : null}
              </div>

              <div className="te-wallpaper-grid" role="group" aria-label="Wallpaper presets">
                {WALLPAPER_PRESETS.map((preset) => {
                  const active = wallpaper.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`te-wallpaper-tile${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => applyWallpaperPreset(preset.id)}
                    >
                      <span
                        className="te-wallpaper-swatch"
                        style={preset.css ? { backgroundImage: preset.css } : undefined}
                        aria-hidden
                      >
                        {preset.id === 'none' ? <Icon icon={I.close} width={14} /> : null}
                      </span>
                      <span className="te-wallpaper-tile-label">
                        {active ? <Icon icon={I.check} width={11} /> : null}
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {wallpapers.length > 0 ? (
                <div className="te-subhead">Your wallpapers</div>
              ) : null}
              {wallpapers.length > 0 || (wallpaper.preset === 'custom' && wallpaper.imageDataUrl) ? (
                <div className="te-wallpaper-grid" role="group" aria-label="Your wallpapers">
                  {wallpaper.preset === 'custom' && wallpaper.imageDataUrl ? (
                    <div className="te-wallpaper-tile-wrap">
                      <button
                        type="button"
                        className="te-wallpaper-tile is-active"
                        aria-pressed
                        onClick={() => wallpaperFileRef.current?.click()}
                        title="Upload a new photo to replace this one"
                      >
                        <span
                          className="te-wallpaper-swatch"
                          style={{ backgroundImage: `url("${wallpaper.imageDataUrl}")` }}
                          aria-hidden
                        />
                        <span className="te-wallpaper-tile-label">
                          <Icon icon={I.check} width={11} />
                          My photo
                        </span>
                      </button>
                      <button
                        type="button"
                        className="te-wallpaper-hover-delete"
                        aria-label="Stop using this photo (keeps it out of your library)"
                        title="Stop using this photo"
                        onClick={() => applyWallpaperPreset('none')}
                      >
                        <Icon icon={I.trash} width={11} />
                      </button>
                    </div>
                  ) : null}
                  {wallpapers.map((asset) => {
                    const active = wallpaper.preset === 'asset' && wallpaper.assetId === asset.id;
                    return (
                      <div key={asset.id} className="te-wallpaper-tile-wrap">
                        <button
                          type="button"
                          className={`te-wallpaper-tile${active ? ' is-active' : ''}`}
                          aria-pressed={active}
                          title={`Use ${asset.name} for this theme`}
                          onClick={() => updateWallpaper({ preset: 'asset', assetId: asset.id, imageDataUrl: undefined })}
                        >
                          <span
                            className="te-wallpaper-swatch"
                            style={{ backgroundImage: `url("${asset.dataUrl}")` }}
                            aria-hidden
                          >
                            {isAnimatedGifDataUrl(asset.dataUrl) ? (
                              <span className="te-wallpaper-gif-badge">GIF</span>
                            ) : null}
                          </span>
                          <span className="te-wallpaper-tile-label">
                            {active ? <Icon icon={I.check} width={11} /> : null}
                            {shortWallpaperName(asset.name)}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="te-wallpaper-hover-delete"
                          aria-label={`Delete ${asset.name} from your wallpapers`}
                          title="Delete from your wallpapers"
                          onClick={() => onRemoveWallpaperAsset(asset.id)}
                        >
                          <Icon icon={I.trash} width={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              <div className="te-wallpaper-actions">
                <button
                  type="button"
                  className="te-wallpaper-upload"
                  disabled={uploading}
                  onClick={() => wallpaperFileRef.current?.click()}
                >
                  <Icon icon={I.plus} width={14} />
                  {uploading ? 'Adding photo…' : 'Upload my photo'}
                </button>
                <input
                  ref={wallpaperFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="te-hidden-file-input"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => void onWallpaperFile(e)}
                />
                {wallpaperActive ? (
                  <button
                    type="button"
                    className="te-wallpaper-remove"
                    onClick={() => applyWallpaperPreset('none')}
                  >
                    <Icon icon={I.trash} width={12} />
                    Remove wallpaper
                  </button>
                ) : null}
              </div>

              <div className="te-subhead">Visibility</div>
              <div className="te-slider-row">
                <Slider
                  min={15}
                  max={100}
                  step={1}
                  value={[wallpaper.opacity]}
                  disabled={!wallpaperActive}
                  onValueChange={([v]) => updateWallpaper({ opacity: v })}
                  aria-label="Wallpaper visibility"
                />
                <span className="te-slider-val">{wallpaper.opacity}%</span>
              </div>

              <div className="te-subhead">Softness (blur)</div>
              <div className="te-slider-row">
                <Slider
                  min={0}
                  max={12}
                  step={0.5}
                  value={[wallpaper.blur]}
                  disabled={!wallpaperActive}
                  onValueChange={([v]) => updateWallpaper({ blur: v })}
                  aria-label="Wallpaper blur"
                />
                <span className="te-slider-val">{wallpaper.blur}px</span>
              </div>

              <p className="te-wallpaper-note">
                Lower visibility for a calmer, more readable desk. Photos are resized on this device - nothing uploads.
              </p>
            </section>

            {/* 4. Typography */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>Fonts</h2>
                <p>Choose a font pair for headings and daily notes.</p>
              </div>

              <div className="te-font-selects">
                <div className="te-font-field">
                  <label htmlFor="te-body-font">Body text</label>
                  <div className="te-font-pills" id="te-body-font" role="group" aria-label="Body font">
                    {FONT_CATALOG.map((f) => {
                      const active = theme.fonts.body === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          className={`te-font-pill${active ? ' is-active' : ''}`}
                          style={{ fontFamily: f.stack }}
                          aria-pressed={active}
                          onClick={() =>
                            onChange({
                              ...theme,
                              fonts: { ...theme.fonts, body: f.id as FontCatalogId },
                            })
                          }
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="te-font-field">
                  <label htmlFor="te-heading-font">Headings</label>
                  <div
                    className="te-font-pills"
                    id="te-heading-font"
                    role="group"
                    aria-label="Heading font"
                  >
                    {FONT_CATALOG.map((f) => {
                      const active = theme.fonts.heading === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          className={`te-font-pill${active ? ' is-active' : ''}`}
                          style={{ fontFamily: f.stack }}
                          aria-pressed={active}
                          onClick={() =>
                            onChange({
                              ...theme,
                              fonts: { ...theme.fonts, heading: f.id as FontCatalogId },
                            })
                          }
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Corners, cards & top bar */}
            <section className="te-group">
              <div className="te-group-head">
                <h2>Shape, cards &amp; top bar</h2>
                <p>Adjust corner roundness, the surface style for the whole UI, and how the top bar blends in.</p>
              </div>

              <div className="te-subhead">Corner roundness</div>
              <div className="te-choice-row">
                {CORNER_PRESETS.map((preset) => {
                  const active = Math.abs(radius - preset.rem) < 0.06;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      className={`te-choice-btn${active ? ' is-active' : ''}`}
                      onClick={() => patchTokens({ '--radius': `${preset.rem}rem` })}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <div className="te-slider-row">
                <Slider
                  min={0}
                  max={1.25}
                  step={0.025}
                  value={[radius]}
                  onValueChange={([v]) => patchTokens({ '--radius': `${v.toFixed(3)}rem` })}
                  aria-label="Corner roundness"
                />
                <span className="te-slider-val">{Math.round(radius * 16)}px</span>
              </div>

              <div className="te-subhead">Card style (whole UI)</div>
              <div className="te-choice-row">
                {CARD_STYLES.map((opt) => {
                  const active = (theme.cardStyle || 'solid') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`te-choice-btn${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      title={opt.hint}
                      onClick={() => onChange({ ...theme, cardStyle: opt.id as CardStyle })}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {(theme.cardStyle || 'solid') !== 'solid' ? (
                <p className="te-wallpaper-note">
                  {wallpaperActive
                    ? 'Applies to the whole UI - cards, panels, dialogs and the side drawer. Apple Glass blurs the wallpaper behind them.'
                    : 'Tip: add a wallpaper above and Translucent / Apple Glass will let it shine through cards, panels, dialogs and the drawer.'}
                </p>
              ) : null}

              <div className="te-subhead">Top bar style</div>
              <div className="te-choice-row">
                {MENU_BAR_STYLES.map((opt) => {
                  const active = theme.menuBarStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`te-choice-btn${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => onChange({ ...theme, menuBarStyle: opt.id as MenuBarStyle })}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 5. Quiet utilities */}
            <section className="te-group te-group--footer">
              <button type="button" className="te-text-action" onClick={resetModeTokens}>
                <Icon icon={I.undo} width={13} /> Reset {editMode}
              </button>
              <button type="button" className="te-text-action" onClick={copyCss}>
                <Icon icon={I.copy} width={13} /> Copy CSS
              </button>
              <button type="button" className="te-text-action" onClick={copyJson}>
                <Icon icon={I.copy} width={13} /> Copy JSON
              </button>
            </section>
          </div>
        </aside>

        {/* Right: Full-Width Real-Component Live Preview */}
        <ThemePreview
          theme={theme}
          wallpapers={wallpapers}
          editMode={editMode}
          dirty={dirty}
          isApplied={isApplied}
          saving={saving}
          canDiscard={Boolean(savedTheme)}
          onSave={onSave}
          onSaveAndApply={onSaveAndApply}
          onDiscard={onDiscard}
        />
      </div>
    </div>
  );
}
