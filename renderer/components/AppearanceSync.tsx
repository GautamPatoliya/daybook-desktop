'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { api } from '../lib/api';
import { applyAppearance, readStoredColorMode, readStoredPreset } from '../lib/theme';
import { migrateCustomThemes, type WallpaperAsset } from '../lib/theme-presets';

/**
 * Boots appearance once from settings / localStorage and keeps next-themes in sync.
 * Spider-Verse always forces dark mode.
 *
 * Note: next-themes recreates `setTheme` whenever `theme` changes, so we hold it in
 * a ref - otherwise switching Light/Dark in Settings would re-run boot() and revert
 * the live preview back to the last saved colorMode.
 */
export function AppearanceSync() {
  const { setTheme, forcedTheme } = useTheme();
  const setThemeRef = useRef(setTheme);
  setThemeRef.current = setTheme;

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      let preset = readStoredPreset();
      let mode = readStoredColorMode();
      let customThemes = migrateCustomThemes([]);
      let wallpapers: WallpaperAsset[] = [];

      try {
        const s = await api.getSettings();
        if (cancelled || !s) return;
        preset = s.themePreset || s.theme || preset;
        mode = s.colorMode || mode;
        customThemes = migrateCustomThemes(s.customThemes || []);
        wallpapers = s.wallpapers ?? [];
      } catch {
        /* offline boot from localStorage */
      }

      if (cancelled) return;

      if (preset === 'spider-verse') {
        setThemeRef.current('dark');
        applyAppearance({ preset, mode: 'dark', customThemes, wallpapers, skipModeClass: true });
      } else {
        setThemeRef.current(mode);
        applyAppearance({ preset, mode, customThemes, wallpapers, skipModeClass: true });
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (forcedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    }
  }, [forcedTheme]);

  return null;
}
