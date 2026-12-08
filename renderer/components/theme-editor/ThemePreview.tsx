'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Icon, I } from '@/lib/icons';
import { ToggleSwitch } from '@/components/ToggleSwitch';
import { buildThemeBridgeVars } from '@/lib/theme';
import {
  CHART_TOKEN_KEYS,
  contrastRatio,
  normalizeWallpaper,
  resolveWallpaperBackgroundImage,
  type CustomTheme,
  type WallpaperAsset,
} from '@/lib/theme-presets';

type Props = {
  theme: CustomTheme;
  wallpapers: WallpaperAsset[];
  editMode: 'light' | 'dark';
  dirty: boolean;
  isApplied: boolean;
  saving: boolean;
  canDiscard: boolean;
  onSave: () => void;
  onSaveAndApply: () => void;
  onDiscard: () => void;
};

type PreviewScreen = 'board' | 'analytics' | 'settings';

const PREVIEW_SCREENS: Array<{ id: PreviewScreen; label: string; icon: string }> = [
  { id: 'board', label: 'Board', icon: I.list },
  { id: 'analytics', label: 'Analytics', icon: I.chart },
  { id: 'settings', label: 'Settings', icon: I.settings },
];

const CHART_BARS = [
  { label: 'Mon', pct: 46 },
  { label: 'Tue', pct: 74 },
  { label: 'Wed', pct: 58 },
  { label: 'Thu', pct: 92 },
  { label: 'Fri', pct: 66 },
];

export function ThemePreview({
  theme,
  wallpapers,
  editMode,
  dirty,
  isApplied,
  saving,
  canDiscard,
  onSave,
  onSaveAndApply,
  onDiscard,
}: Props) {
  const [screen, setScreen] = useState<PreviewScreen>('board');
  const [activeProject, setActiveProject] = useState<'all' | 'general' | 'design'>('all');
  const [sampleToggleA, setSampleToggleA] = useState(true);
  const [sampleToggleB, setSampleToggleB] = useState(false);

  const tokens = editMode === 'light' ? theme.light : theme.dark;

  const scopedVars = useMemo(() => {
    const vars = buildThemeBridgeVars(tokens, theme.fonts, editMode, theme.cardStyle || 'solid');
    vars['colorScheme'] = editMode;
    return vars as CSSProperties;
  }, [tokens, theme.fonts, editMode, theme.cardStyle]);

  // Set wallpaper image directly as `background-image` (not via a CSS custom
  // property) so large animated GIFs (>= 2 MB base64) don't hit Chromium's
  // 2 MB CSS custom property limit.
  const wallpaperStyle = useMemo<CSSProperties>(() => {
    const norm = normalizeWallpaper(theme.wallpaper);
    const image = resolveWallpaperBackgroundImage(norm, wallpapers);
    return {
      backgroundImage: image ?? 'none',
      opacity: image ? norm.opacity / 100 : 0,
      filter: `blur(${norm.blur > 0 ? `${norm.blur}px` : '0px'}) saturate(1.06)`,
    };
  }, [theme.wallpaper, wallpapers]);

  const readability = useMemo(() => {
    const textOnBg = contrastRatio(tokens['--foreground'] || '', tokens['--background'] || '');
    const textOnCard = contrastRatio(tokens['--card-foreground'] || '', tokens['--card'] || '');
    const btnOnPrimary = contrastRatio(
      tokens['--primary-foreground'] || '',
      tokens['--primary'] || '',
    );
    const ratios = [textOnBg, textOnCard, btnOnPrimary].filter(
      (r): r is number => r != null,
    );
    const min = ratios.length ? Math.min(...ratios) : null;
    if (min == null) return { status: 'ok' as const, label: 'Live preview', detail: '' };
    if (min >= 4.5) {
      return {
        status: 'ok' as const,
        label: 'Easy to read',
        detail: `Minimum contrast ${min.toFixed(1)}:1 (AA pass)`,
      };
    }
    if (min >= 3) {
      return {
        status: 'warn' as const,
        label: 'Soft contrast',
        detail: `Minimum contrast ${min.toFixed(1)}:1 - consider stronger text or accent contrast`,
      };
    }
    return {
      status: 'low' as const,
      label: 'Hard to read',
      detail: `Contrast dropped to ${min.toFixed(1)}:1 - text may be hard to read`,
    };
  }, [tokens]);

  const topbarStyleClass =
    theme.menuBarStyle === 'solid'
      ? 'te-prev-topbar--solid'
      : theme.menuBarStyle === 'transparent'
        ? 'te-prev-topbar--transparent'
        : 'te-prev-topbar--frosted';

  return (
    <section className="te-preview-pane" aria-label="Live preview">
      <div className="te-preview-bar">
        <div className="te-preview-tabs" role="tablist" aria-label="Preview screen">
          {PREVIEW_SCREENS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={screen === tab.id}
              className={`te-preview-tab${screen === tab.id ? ' is-active' : ''}`}
              onClick={() => setScreen(tab.id)}
            >
              <Icon icon={tab.icon} width={14} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="te-preview-status">
          <span
            className={`te-readability-pill is-${readability.status}`}
            title={readability.detail}
          >
            <span className="te-readability-dot" aria-hidden />
            {readability.label}
          </span>
          <span className="te-preview-mode-tag">
            {editMode === 'light' ? 'Light preview' : 'Dark preview'}
          </span>
        </div>
      </div>

      <div className="te-preview-viewport">
        <div
          className={`te-preview-stage${editMode === 'dark' ? ' is-dark' : ' is-light'}`}
          data-preview-mode={editMode}
          data-cardstyle={theme.cardStyle || 'solid'}
          style={scopedVars}
        >
          <div className="te-preview-wallpaper" style={wallpaperStyle} aria-hidden />
          {/* Exact Daybook Topbar structure */}
          <header className={`topbar te-prev-topbar ${topbarStyleClass}`}>
            <div className="brand">
              <span className="te-prev-logo" aria-hidden>
                <Icon icon={I.logo} width={15} />
              </span>
              <span className="brand-name">Daybook</span>
            </div>
            <nav className="nav" aria-label="Preview navigation">
              <button
                type="button"
                className={`nav-link${screen === 'board' ? ' active' : ''}`}
                onClick={() => setScreen('board')}
              >
                <Icon icon={I.list} width={15} /> Board
              </button>
              <button
                type="button"
                className={`nav-link${screen === 'analytics' ? ' active' : ''}`}
                onClick={() => setScreen('analytics')}
              >
                <Icon icon={I.chart} width={15} /> Analytics
              </button>
              <button
                type="button"
                className={`nav-link${screen === 'settings' ? ' active' : ''}`}
                onClick={() => setScreen('settings')}
              >
                <Icon icon={I.settings} width={15} /> Settings
              </button>
            </nav>
          </header>

          {/* Screen 1: Exact Daybook Board structure */}
          {screen === 'board' ? (
            <div className="te-prev-board-shell">
              <div className="filters">
                <div className="filters-left">
                  <div className="date-nav">
                    <button type="button" className="icon-btn" aria-label="Previous day" tabIndex={-1}>
                      <Icon icon={I.chevronLeft} width={16} />
                    </button>
                    <button type="button" className="date-btn" tabIndex={-1}>
                      <Icon icon={I.calendar} width={14} />
                      <span>Wed, 2 Dec</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Next day"
                      disabled
                      style={{ opacity: 0.3 }}
                      tabIndex={-1}
                    >
                      <Icon icon={I.chevronRight} width={16} />
                    </button>
                  </div>
                  <span className="stat-pill">
                    <strong>3 tasks</strong>
                  </span>
                  <span className="stat-pill wip">
                    <strong>1</strong> in progress
                  </span>
                  <span className="stat-pill done">
                    <strong>1</strong> done
                  </span>
                </div>

                <div className="filters-projects">
                  <button
                    type="button"
                    className={`chip${activeProject === 'all' ? ' active' : ''}`}
                    onClick={() => setActiveProject('all')}
                  >
                    <span className="chip-label">All projects</span>
                  </button>
                  <button
                    type="button"
                    className={`chip${activeProject === 'general' ? ' active' : ''}`}
                    onClick={() => setActiveProject('general')}
                  >
                    <span className="dot" style={{ background: 'var(--chart-1)' }} />
                    <span className="chip-label">General</span>
                  </button>
                  <button
                    type="button"
                    className={`chip${activeProject === 'design' ? ' active' : ''}`}
                    onClick={() => setActiveProject('design')}
                  >
                    <span className="dot" style={{ background: 'var(--chart-2)' }} />
                    <span className="chip-label">Daybook UI</span>
                  </button>
                </div>

                <div className="filters-actions">
                  <button type="button" className="btn">
                    <Icon icon={I.mail} width={15} /> Email draft
                  </button>
                  <button type="button" className="btn btn-primary">
                    <Icon icon={I.plus} width={15} /> New task
                  </button>
                </div>
              </div>

              <div className="board te-prev-board-grid">
                <section className="column col-none">
                  <header className="column-header">
                    <div className="column-header-inner">
                      <span className="column-icon" style={{ color: '#64748b' }}>
                        <Icon icon={I.none} width={18} />
                      </span>
                      <span>Backlog</span>
                      <span className="column-count">1</span>
                    </div>
                  </header>
                  <div className="column-body">
                    <article
                      className="card status-none"
                      style={{ '--card-accent': '#64748b' } as CSSProperties}
                    >
                      <div className="card-top">
                        <span className="card-grip" aria-hidden>
                          <Icon icon={I.grip} width={15} />
                        </span>
                        <div className="card-body-btn">
                          <h3 className="card-title">Prepare v1.3 release notes</h3>
                          <div className="card-meta">
                            <span className="tag">
                              <span className="dot" style={{ background: 'var(--chart-5)' }} />
                              Release
                            </span>
                            <span className="tag">
                              <Icon icon={I.tag} width={12} /> Other
                            </span>
                          </div>
                        </div>
                      </div>
                      <footer className="card-foot">
                        <span className="card-time">
                          <Icon icon={I.clock} width={13} /> 9:15 AM
                        </span>
                        <span>Normal</span>
                      </footer>
                    </article>
                  </div>
                </section>

                <section className="column col-in_progress">
                  <header className="column-header">
                    <div className="column-header-inner">
                      <span className="column-icon" style={{ color: '#f59e0b' }}>
                        <Icon icon={I.wip} width={18} />
                      </span>
                      <span>In progress</span>
                      <span className="column-count">1</span>
                    </div>
                  </header>
                  <div className="column-body">
                    <article
                      className="card status-in_progress"
                      style={{ '--card-accent': '#f59e0b' } as CSSProperties}
                    >
                      <div className="card-top">
                        <span className="card-grip" aria-hidden>
                          <Icon icon={I.grip} width={15} />
                        </span>
                        <div className="card-body-btn">
                          <h3 className="card-title">Refine daily workspace theme</h3>
                          <div className="card-meta">
                            <span className="tag">
                              <span className="dot" style={{ background: 'var(--chart-2)' }} />
                              Daybook UI
                            </span>
                            <span className="tag priority-high">
                              <Icon icon={I.flag} width={12} /> High
                            </span>
                          </div>
                          <ul className="card-subs">
                            <li>
                              <Icon icon={I.dot} width={8} className="sub-dot" />
                              <span>Check contrast across cards &amp; buttons</span>
                            </li>
                            <li>
                              <Icon icon={I.dot} width={8} className="sub-dot" />
                              <span>Preview Light and Dark modes safely</span>
                            </li>
                          </ul>
                        </div>
                      </div>
                      <footer className="card-foot">
                        <span className="card-time">
                          <Icon icon={I.clock} width={13} /> 10:40 AM
                        </span>
                        <span>High</span>
                      </footer>
                    </article>
                  </div>
                </section>

                <section className="column col-done">
                  <header className="column-header">
                    <div className="column-header-inner">
                      <span className="column-icon" style={{ color: '#22c55e' }}>
                        <Icon icon={I.check} width={18} />
                      </span>
                      <span>Done</span>
                      <span className="column-count">1</span>
                    </div>
                  </header>
                  <div className="column-body">
                    <article
                      className="card status-done"
                      style={{ '--card-accent': '#22c55e' } as CSSProperties}
                    >
                      <div className="card-top">
                        <span className="card-grip" aria-hidden>
                          <Icon icon={I.grip} width={15} />
                        </span>
                        <div className="card-body-btn">
                          <h3 className="card-title">Send daily summary email</h3>
                          <div className="card-meta">
                            <span className="tag">
                              <span className="dot" style={{ background: 'var(--chart-1)' }} />
                              General
                            </span>
                            <span className="tag">
                              <Icon icon={I.tag} width={12} /> Ops
                            </span>
                          </div>
                        </div>
                      </div>
                      <footer className="card-foot">
                        <span className="card-time">
                          <Icon icon={I.clock} width={13} /> 11:05 AM
                        </span>
                        <span>Normal</span>
                      </footer>
                    </article>
                  </div>
                </section>
              </div>
            </div>
          ) : null}

          {/* Screen 2: Exact Daybook Analytics structure */}
          {screen === 'analytics' ? (
            <div className="page an-page te-prev-page-pad">
              <header className="an-hero">
                <div className="an-hero-copy">
                  <p className="an-kicker">Analytics</p>
                  <h1>This week</h1>
                  <p className="an-sub">Your weekly completion rate and chart series colors.</p>
                </div>
                <button type="button" className="btn btn-primary">
                  <Icon icon={I.download} width={15} /> Export task report
                </button>
              </header>

              <section className="an-metrics te-prev-metrics-3">
                <div className="an-metric">
                  <span className="an-metric-label">Completion</span>
                  <strong className="an-metric-value">78%</strong>
                  <span className="an-metric-hint">14 done</span>
                </div>
                <div className="an-metric">
                  <span className="an-metric-label">Tasks logged</span>
                  <strong className="an-metric-value">18</strong>
                  <span className="an-metric-hint">This week</span>
                </div>
                <div className="an-metric">
                  <span className="an-metric-label">Active streak</span>
                  <strong className="an-metric-value">5d</strong>
                  <span className="an-metric-hint">Consecutive days</span>
                </div>
              </section>

              <section className="an-panel">
                <div className="an-panel-head">
                  <h2>Chart palette</h2>
                  <p>Live preview of your 5 Analytics series colors</p>
                </div>
                <div className="te-prev-bars">
                  {CHART_TOKEN_KEYS.map((key, idx) => (
                    <div key={key} className="te-prev-bar-col">
                      <div className="te-prev-bar-track">
                        <span
                          className="te-prev-bar-fill"
                          style={{
                            height: `${CHART_BARS[idx]?.pct || 50}%`,
                            background: `var(${key})`,
                          }}
                        />
                      </div>
                      <span>{CHART_BARS[idx]?.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="an-panel">
                <div className="an-panel-head">
                  <h2>Day breakdown</h2>
                  <p>Shareable table for the selected range</p>
                </div>
                <div className="table-panel">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Logged</th>
                        <th>Done</th>
                        <th>WIP</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>2 Dec 2026</td>
                        <td><strong>6</strong></td>
                        <td><span className="table-stat table-stat--done">4</span></td>
                        <td><span className="table-stat table-stat--wip">2</span></td>
                      </tr>
                      <tr>
                        <td>1 Dec 2026</td>
                        <td><strong>8</strong></td>
                        <td><span className="table-stat table-stat--done">7</span></td>
                        <td><span className="table-stat table-stat--wip">1</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : null}

          {/* Screen 3: Exact Daybook Settings panel structure */}
          {screen === 'settings' ? (
            <div className="page te-prev-page-pad">
              <section className="settings-panel te-prev-settings-panel">
                <header className="settings-panel-header">
                  <div className="settings-panel-icon">
                    <Icon icon={I.settings} width={18} />
                  </div>
                  <div>
                    <h2>Behavior</h2>
                    <p>Startup &amp; polish preferences</p>
                  </div>
                </header>
                <div className="settings-panel-body te-prev-settings-body">
                  <div className="te-prev-form-grid">
                    <div className="field">
                      <label htmlFor="te-prev-name">Your name</label>
                      <input
                        id="te-prev-name"
                        className="ui-input"
                        type="text"
                        defaultValue="Alex Rivera"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="te-prev-project">Default project</label>
                      <input
                        id="te-prev-project"
                        className="ui-input"
                        type="text"
                        defaultValue="Daybook UI"
                      />
                    </div>
                  </div>

                  <div className="settings-switch-stack">
                    <ToggleSwitch
                      id="te-prev-switch-a"
                      checked={sampleToggleA}
                      onChange={setSampleToggleA}
                      label="Start Daybook on OS login"
                      description="Keeps tray timers and reminders ready after you sign in."
                    />
                    <ToggleSwitch
                      id="te-prev-switch-b"
                      checked={sampleToggleB}
                      onChange={setSampleToggleB}
                      label="Include Backlog tasks"
                      description="Off by default - drafts list In progress and Done only."
                    />
                  </div>
                </div>
                <footer className="settings-panel-footer te-prev-settings-foot">
                  <button type="button" className="btn btn-danger">
                    <Icon icon={I.trash} width={14} /> Clear history
                  </button>
                  <button type="button" className="btn btn-primary">
                    <Icon icon={I.save} width={14} /> Save changes
                  </button>
                </footer>
              </section>
            </div>
          ) : null}
        </div>
      </div>

      {/* Floating Unsaved / Apply Bar - pinned at center-bottom of Live Preview */}
      {(() => {
        const open = dirty || !isApplied;
        return (
          <div
            className={`te-preview-unsaved-bar${open ? ' is-open' : ''}`}
            role="status"
            aria-live="polite"
            aria-hidden={!open}
          >
            <span className="te-unsaved-copy">
              <span
                className={`te-unsaved-dot${dirty ? '' : ' is-draft'}`}
                aria-hidden
              />
              {dirty ? 'Unsaved changes' : 'Not applied yet'}
            </span>
            <span className="te-unsaved-divider" aria-hidden />
            <div className="te-unsaved-actions">
              {dirty && canDiscard ? (
                <button
                  type="button"
                  className="te-unsaved-discard"
                  onClick={onDiscard}
                  disabled={saving || !open}
                  tabIndex={open ? 0 : -1}
                >
                  Discard
                </button>
              ) : null}
              {dirty && !isApplied ? (
                <button
                  type="button"
                  className="te-unsaved-secondary"
                  onClick={onSave}
                  disabled={saving || !open}
                  tabIndex={open ? 0 : -1}
                >
                  <Icon icon={I.save} width={14} />
                  <span>{saving ? 'Saving…' : 'Save'}</span>
                </button>
              ) : null}
              {!isApplied ? (
                <button
                  type="button"
                  className="te-unsaved-save"
                  onClick={onSaveAndApply}
                  disabled={saving || !open}
                  tabIndex={open ? 0 : -1}
                >
                  <Icon icon={I.check} width={14} />
                  <span>{saving ? 'Applying…' : dirty ? 'Save & Apply' : 'Apply theme'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="te-unsaved-save"
                  onClick={onSave}
                  disabled={saving || !open}
                  tabIndex={open ? 0 : -1}
                >
                  <Icon icon={I.save} width={14} />
                  <span>{saving ? 'Saving…' : 'Save theme'}</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}
    </section>
  );
}
