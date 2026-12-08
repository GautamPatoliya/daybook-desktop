'use client';

import { useEffect, useState } from 'react';
import { Moon, Monitor, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { api } from '../lib/api';
import { notifyError } from '../lib/notify';
import type { ColorMode } from '../lib/theme-presets';

const ORDER: ColorMode[] = ['light', 'dark', 'system'];

const META: Record<ColorMode, { label: string; icon: typeof Sun }> = {
  light: { label: 'Light', icon: Sun },
  dark: { label: 'Dark', icon: Moon },
  system: { label: 'System', icon: Monitor },
};

/**
 * Header color-mode switcher - one button that cycles Light → Dark → System.
 * next-themes applies the class and remembers it locally; the choice is also
 * saved to settings. Spider-Verse is dark-only, so the button is disabled there.
 */
export function ColorModeButton() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [spidey, setSpidey] = useState(false);

  useEffect(() => {
    setMounted(true);
    const check = () =>
      setSpidey(document.documentElement.getAttribute('data-theme') === 'spider-verse');
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  // next-themes has no value on the server - render a same-size shell until mounted.
  if (!mounted) return <span className="topbar-mode-btn" aria-hidden />;

  const mode: ColorMode = spidey
    ? 'dark'
    : theme === 'light' || theme === 'dark' || theme === 'system'
      ? theme
      : 'dark';
  const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
  const ModeIcon = META[mode].icon;
  const label = spidey
    ? 'Color mode: Dark (Spider-Verse is dark-only)'
    : `Color mode: ${META[mode].label} - click for ${META[next].label}`;

  return (
    <button
      type="button"
      className="topbar-mode-btn"
      onClick={() => {
        setTheme(next);
        void api.saveSettings({ colorMode: next }).catch(() => {
          notifyError('Could not save color mode');
        });
      }}
      disabled={spidey}
      aria-label={label}
      title={label}
    >
      <ModeIcon key={mode} size={16} strokeWidth={2} className="topbar-mode-icon" aria-hidden />
    </button>
  );
}
