'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../../lib/api';
import { notify, notifyError, notifySuccess } from '../../lib/notify';
import { applyAppearance } from '../../lib/theme';
import {
  MAX_WALLPAPER_ASSETS,
  customThemeIdFromPreset,
  duplicateCustomTheme,
  isCustomPreset,
  migrateCustomThemes,
  migrateLegacyWallpapers,
  newAssetId,
  normalizeCustomTheme,
  normalizeWallpaperAssets,
  type CustomTheme,
  type WallpaperAsset,
} from '../../lib/theme-presets';
import { ThemeEditorWorkspace } from '../../components/theme-editor/ThemeEditorWorkspace';
import { useDialog } from '../../components/DialogProvider';
import SpideyLoader from '../../components/SpideyLoader';
import type { AppSettings } from '../../../shared/types';

export default function ThemeEditorPage() {
  const router = useRouter();
  const dialog = useDialog();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [draft, setDraft] = useState<CustomTheme | null>(null);
  const [savedSnap, setSavedSnap] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [booting, setBooting] = useState(true);

  const redirectLocked = useCallback(() => {
    notifyError('Select or create a custom theme to open the Theme Editor.');
    router.replace('/settings/');
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const s = await api.getSettings();
        if (cancelled) return;
        let themes = migrateCustomThemes(s.customThemes || []);
        let wallpapers = normalizeWallpaperAssets(s.wallpapers);
        // Lift any legacy inline photos into the library (once, silent).
        const migrated = migrateLegacyWallpapers(themes, wallpapers);
        if (migrated.changed) {
          themes = migrated.themes;
          wallpapers = migrated.assets;
          const next = await api.saveSettings({ customThemes: themes, wallpapers });
          if (cancelled) return;
          themes = migrateCustomThemes(next.customThemes || themes);
          wallpapers = normalizeWallpaperAssets(next.wallpapers ?? wallpapers);
        }
        const queryId =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('id')
            : null;
        const preset = s.themePreset || s.theme || 'default';
        const targetId = queryId || (isCustomPreset(preset) ? customThemeIdFromPreset(preset) : null);
        if (!targetId) {
          redirectLocked();
          return;
        }
        const current = themes.find((t) => t.id === targetId);
        if (!current) {
          redirectLocked();
          return;
        }
        const normalized = normalizeCustomTheme(current);
        setSettings({ ...s, customThemes: themes, wallpapers });
        setDraft(normalized);
        setSavedSnap(JSON.stringify(normalized));
      } catch {
        if (!cancelled) redirectLocked();
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [redirectLocked]);

  const dirty = useMemo(() => {
    if (!draft) return false;
    return JSON.stringify(draft) !== savedSnap;
  }, [draft, savedSnap]);

  const isApplied = useMemo(() => {
    if (!draft || !settings) return false;
    const preset = settings.themePreset || settings.theme || 'default';
    return preset === `custom:${draft.id}`;
  }, [draft, settings]);

  const savedTheme = useMemo<CustomTheme | null>(() => {
    try {
      return savedSnap ? (JSON.parse(savedSnap) as CustomTheme) : null;
    } catch {
      return null;
    }
  }, [savedSnap]);

  const onDiscard = useCallback(() => {
    if (!savedTheme) return;
    setDraft(savedTheme);
    notify('Changes discarded');
  }, [savedTheme]);

  const persistList = useCallback(
    async (list: CustomTheme[], preset?: string) => {
      if (!settings) return null;
      const payload: Partial<AppSettings> = { customThemes: list };
      if (preset !== undefined) {
        payload.themePreset = preset;
        payload.theme = preset;
      }
      const next = await api.saveSettings(payload);
      setSettings(next);
      return next;
    },
    [settings],
  );

  /**
   * Wallpaper LIBRARY: uploads become stored files that any theme can pick at
   * any time. Only the file store is written here - which photo a theme uses,
   * plus its visibility/blur, are draft edits saved with the theme.
   */
  const addWallpaperAsset = useCallback(
    async (dataUrl: string, name?: string): Promise<WallpaperAsset | null> => {
      if (!settings) return null;
      const current = normalizeWallpaperAssets(settings.wallpapers);
      if (current.length >= MAX_WALLPAPER_ASSETS) {
        notifyError(`Wallpaper library is full (${MAX_WALLPAPER_ASSETS}) - delete one first.`);
        return null;
      }
      const asset: WallpaperAsset = {
        id: newAssetId(),
        name: (name || `Photo ${current.length + 1}`).trim().slice(0, 60) || `Photo ${current.length + 1}`,
        dataUrl,
        addedAt: new Date().toISOString(),
      };
      try {
        const next = await api.saveSettings({ wallpapers: [...current, asset] });
        setSettings(next);
        return asset;
      } catch {
        notifyError('Could not store that photo');
        return null;
      }
    },
    [settings],
  );

  const removeWallpaperAsset = useCallback(
    async (assetId: string) => {
      if (!settings) return;
      try {
        const wallpapers = normalizeWallpaperAssets(settings.wallpapers).filter(
          (a) => a.id !== assetId,
        );
        // File only: themes are not rewritten. A theme still pointing at the
        // deleted photo resolves to "no wallpaper" until it is edited again.
        const next = await api.saveSettings({ wallpapers });
        setSettings(next);
        if (isApplied && draft) {
          // Re-apply the SAVED theme (not the draft) so the app drops the photo.
          applyAppearance({
            preset: `custom:${draft.id}`,
            mode: next?.colorMode || settings.colorMode || 'dark',
            customThemes: migrateCustomThemes(next?.customThemes ?? settings.customThemes),
            wallpapers: normalizeWallpaperAssets(next?.wallpapers ?? wallpapers),
            skipModeClass: true,
          });
        }
        notify('Photo removed from library');
      } catch {
        notifyError('Could not remove that photo');
      }
    },
    [settings, draft, isApplied],
  );

  // Local-only draft update - never mutates the live app until Save / Apply.
  const onChange = useCallback((next: CustomTheme) => {
    setDraft(normalizeCustomTheme(next));
  }, []);

  const saveDraft = useCallback(
    async (applyNow: boolean) => {
      if (!draft || !settings) return;
      setSaving(true);
      try {
        const list = migrateCustomThemes(settings.customThemes).map((t) =>
          t.id === draft.id ? draft : normalizeCustomTheme(t as CustomTheme),
        );
        const has = list.some((t) => t.id === draft.id);
        const themes = has ? list : [...list, draft];
        const targetPreset = applyNow ? `custom:${draft.id}` : undefined;
        const next = await persistList(themes, targetPreset);
        setSavedSnap(JSON.stringify(draft));
        if (applyNow || isApplied) {
          applyAppearance({
            preset: `custom:${draft.id}`,
            mode: next?.colorMode || settings.colorMode || 'dark',
            customThemes: themes,
            wallpapers: normalizeWallpaperAssets(next?.wallpapers ?? settings.wallpapers),
            skipModeClass: true,
          });
        }
        notifySuccess(applyNow ? 'Theme saved and applied' : 'Theme saved');
      } catch {
        notifyError('Could not save theme');
      } finally {
        setSaving(false);
      }
    },
    [draft, isApplied, persistList, settings],
  );

  const onSave = useCallback(() => void saveDraft(false), [saveDraft]);
  const onSaveAndApply = useCallback(() => void saveDraft(true), [saveDraft]);

  const onDuplicate = useCallback(async () => {
    if (!draft || !settings) return;
    const copy = duplicateCustomTheme(draft);
    const list = [
      ...migrateCustomThemes(settings.customThemes).map((t) =>
        normalizeCustomTheme(t as CustomTheme),
      ),
      copy,
    ];
    try {
      await persistList(list);
      setDraft(copy);
      setSavedSnap(JSON.stringify(copy));
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('id', copy.id);
        window.history.replaceState({}, '', url.toString());
      }
      notifySuccess('Theme duplicated');
    } catch {
      notifyError('Could not duplicate theme');
    }
  }, [draft, persistList, settings]);

  const onDelete = useCallback(async () => {
    if (!draft || !settings) return;
    const ok = await dialog.confirm({
      title: 'Delete theme?',
      message: `Delete “${draft.name}”? This cannot be undone.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    const list = migrateCustomThemes(settings.customThemes)
      .map((t) => normalizeCustomTheme(t as CustomTheme))
      .filter((t) => t.id !== draft.id);
    try {
      if (isApplied) {
        await persistList(list, 'default');
        applyAppearance({
          preset: 'default',
          mode: settings.colorMode || 'dark',
          customThemes: list,
          skipModeClass: true,
        });
      } else {
        await persistList(list);
      }
      notify('Theme deleted');
      router.replace('/settings/');
    } catch {
      notifyError('Could not delete theme');
    }
  }, [dialog, draft, isApplied, persistList, router, settings]);

  if (booting || !draft) {
    return (
      <div className="page settings-loading">
        <SpideyLoader label="Loading theme editor…" />
      </div>
    );
  }

  return (
    <ThemeEditorWorkspace
      theme={draft}
      wallpapers={normalizeWallpaperAssets(settings?.wallpapers)}
      savedTheme={savedTheme}
      dirty={dirty}
      isApplied={isApplied}
      saving={saving}
      initialPreviewMode={settings?.colorMode === 'light' ? 'light' : 'dark'}
      onChange={onChange}
      onUploadWallpaper={(dataUrl, name) => addWallpaperAsset(dataUrl, name)}
      onRemoveWallpaperAsset={(assetId) => void removeWallpaperAsset(assetId)}
      onSave={onSave}
      onSaveAndApply={onSaveAndApply}
      onDiscard={onDiscard}
      onDuplicate={() => void onDuplicate()}
      onDelete={() => void onDelete()}
      onBack={() => router.push('/settings/')}
    />
  );
}
