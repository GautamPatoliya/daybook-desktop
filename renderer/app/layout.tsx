'use client';

import './globals.css';
import './spider-verse.css';
import '../lib/bridge';
import AppToaster from '../components/AppToaster';
import PixelSkylineScene from '../components/PixelSkylineScene';
import SpiderVerseDecor from '../components/SpiderVerseDecor';
import ScreenWebDecor from '../components/spider/ScreenWebDecor';
import ActionCast from '../components/spider/ActionCast';
import { UpdateModal } from '../components/UpdateModal';
import { GlobalActionRouter } from '../components/GlobalActionRouter';
import { DialogProvider } from '../components/DialogProvider';
import { ThemeProvider } from '../components/theme-provider';
import { AppearanceSync } from '../components/AppearanceSync';
import BrandMark from '../components/BrandMark';
import { ColorModeButton } from '../components/ColorModeButton';
import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Icon, I } from '../lib/icons';

const LINKS = [
  { href: '/', label: 'Board', icon: I.list },
  { href: '/projects/', label: 'Projects', icon: I.projects },
  { href: '/analytics/', label: 'Analytics', icon: I.chart },
  { href: '/models/', label: 'Local AI', icon: I.cpu },
  { href: '/apps/', label: 'Apps', icon: I.logo },
  { href: '/settings/', label: 'Settings', icon: I.settings },
  { href: '/updates/', label: 'Updates', icon: I.refresh },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome = pathname?.startsWith('/onboarding');

  useEffect(() => {
    const syncHidden = () => {
      document.documentElement.classList.toggle('db-window-hidden', document.hidden);
    };
    syncHidden();
    document.addEventListener('visibilitychange', syncHidden);
    return () => document.removeEventListener('visibilitychange', syncHidden);
  }, []);

  // Exposes the current route so utility screens (e.g. onboarding) can
  // suppress the custom-theme wallpaper layer in CSS.
  useEffect(() => {
    document.documentElement.dataset.route = pathname ?? '';
  }, [pathname]);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var preset = localStorage.getItem('daybook-theme') || 'default';
                var mode = localStorage.getItem('daybook-color-mode') || 'dark';
                var dataTheme = preset.indexOf('custom:') === 0 ? 'custom' : preset;
                document.documentElement.setAttribute('data-theme', dataTheme);
                if (dataTheme === 'custom') {
                  var cachedCss = localStorage.getItem('daybook-custom-css');
                  if (cachedCss) {
                    var s = document.getElementById('daybook-custom-theme');
                    if (!s) {
                      s = document.createElement('style');
                      s.id = 'daybook-custom-theme';
                      document.head.appendChild(s);
                    }
                    s.textContent = cachedCss;
                  }
                }
                if (preset === 'spider-verse' || mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                } else if (mode === 'light') {
                  document.documentElement.classList.remove('dark');
                } else {
                  document.documentElement.classList.add('dark');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider
          attribute="class"
          storageKey="daybook-color-mode"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AppearanceSync />
          <DialogProvider>
            <PixelSkylineScene />

            <div className={`app-shell${hideChrome ? ' app-shell--onboarding' : ''}`}>
              <SpiderVerseDecor />
              {!hideChrome && (
                <header className="topbar">
                  <div className="brand">
                    <div className="brand-mark" aria-hidden>
                      <BrandMark size={40} />
                    </div>
                    <div>
                      <div className="brand-name">Daybook</div>
                    </div>
                  </div>
                  <nav className="nav-links" aria-label="Main">
                    {LINKS.map((l) => {
                      const active =
                        pathname === l.href ||
                        (l.href !== '/' && pathname?.startsWith(l.href.replace(/\/$/, '')));
                      return (
                        <Link
                          key={l.href}
                          href={l.href}
                          className={`nav-link${active ? ' active' : ''}`}
                          aria-current={active ? 'page' : undefined}
                        >
                          <Icon icon={l.icon} width={15} />
                          {l.label}
                        </Link>
                      );
                    })}
                  </nav>
                  <ColorModeButton />
                </header>
              )}
              <div className="sv-stage">
                <ScreenWebDecor />
                {children}
              </div>
            </div>
            <ActionCast />
            <UpdateModal />
            <GlobalActionRouter />
            <AppToaster />
          </DialogProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
