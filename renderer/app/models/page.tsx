'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, I } from '../../lib/icons';
import { api } from '../../lib/api';
import { notify } from '../../lib/notify';
import { useDialog } from '../../components/DialogProvider';
import type { AppSettings, ModelCatalogItem } from '../../../shared/types';

type ModelRow = ModelCatalogItem & {
  installed: boolean;
  path?: string;
  downloading: boolean;
  paused?: boolean;
  received: number;
  total: number;
  percent: number;
};

type LiveProgress = {
  received: number;
  total: number;
  percent: number;
  error?: string;
  reason?: string;
};

function sizeLabel(bytes: number) {
  const gb = bytes / 1e9;
  if (gb >= 1) return `~${Math.round(gb * 10) / 10} GB`;
  return `~${Math.round(bytes / 1e6)} MB`;
}

function formatBytes(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)} MB`;
  return `${Math.round(n / 1e3)} KB`;
}

export default function ModelsPage() {
  const { confirm } = useDialog();
  const [models, setModels] = useState<ModelRow[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [progress, setProgress] = useState<Record<string, LiveProgress>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [engine, setEngine] = useState<{
    installed: boolean;
    version: string | null;
    installing: boolean;
    platformPackage: string | null;
  } | null>(null);
  const [enginePct, setEnginePct] = useState(0);
  const [engineBusy, setEngineBusy] = useState(false);
  const smoothRef = useRef<Record<string, number>>({});

  const refresh = useCallback(async () => {
    const list = await api.listModels();
    setModels(list);
    setSettings(await api.getSettings());
    setEngine(await api.engineStatus());
    setProgress((prev) => {
      const next = { ...prev };
      for (const m of list) {
        if (m.downloading) {
          next[m.id] = {
            received: m.received,
            total: m.total,
            percent: m.percent,
            error: undefined,
            reason: undefined,
          };
          smoothRef.current[m.id] = m.percent;
        } else if (m.installed) {
          delete next[m.id];
          delete smoothRef.current[m.id];
        } else if (m.paused || (m.received > 0 && !m.installed)) {
          next[m.id] = {
            received: m.received,
            total: m.total,
            percent: m.percent,
            error: next[m.id]?.error,
            reason: next[m.id]?.reason || 'paused',
          };
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    void refresh();
    const offModels = window.wtt?.on('models:progress', (p) => {
      const prog = p as {
        id: string;
        received: number;
        total: number;
        done?: boolean;
        error?: string;
        percent?: number;
        reason?: string;
      };
      const pct =
        typeof prog.percent === 'number'
          ? prog.percent
          : prog.total > 0
            ? (prog.received / prog.total) * 100
            : 0;

      if (prog.done) {
        setBusyId(null);
        if (prog.reason === 'cancelled') {
          setProgress((prev) => {
            const next = { ...prev };
            delete next[prog.id];
            return next;
          });
          delete smoothRef.current[prog.id];
          notify('Download cancelled');
          void refresh();
          return;
        }
        if (prog.reason === 'paused') {
          setProgress((prev) => ({
            ...prev,
            [prog.id]: {
              received: prog.received,
              total: prog.total,
              percent: pct,
              reason: 'paused',
            },
          }));
          notify('Download paused — you can resume anytime');
          void refresh();
          return;
        }
        if (prog.error) {
          setProgress((prev) => ({
            ...prev,
            [prog.id]: {
              received: prog.received,
              total: prog.total,
              percent: pct,
              error: prog.error,
              reason: prog.reason,
            },
          }));
          notify(prog.error);
          void refresh();
          return;
        }
        setProgress((prev) => {
          const next = { ...prev };
          delete next[prog.id];
          return next;
        });
        delete smoothRef.current[prog.id];
        notify('Download complete. This model is ready to use offline.');
        void refresh();
        return;
      }

      setProgress((prev) => ({
        ...prev,
        [prog.id]: {
          received: prog.received,
          total: prog.total,
          percent: pct,
          error: undefined,
          reason: undefined,
        },
      }));
      smoothRef.current[prog.id] = pct;
    });

    const offEngine = window.wtt?.on('engine:progress', (p) => {
      const prog = p as { phase: string; percent?: number; error?: string; packageName?: string };
      setEnginePct(Math.round(prog.percent || 0));
      if (prog.phase === 'done') {
        setEngineBusy(false);
        notify('AI engine installed. You can download a model below.');
        void refresh();
      }
      if (prog.phase === 'error') {
        setEngineBusy(false);
        notify(prog.error || 'AI engine install failed');
        void refresh();
      }
    });

    return () => {
      offModels?.();
      offEngine?.();
    };
  }, [refresh]);

  // Only poll while an active download/install is in flight — never for paused leftovers.
  const anyDownloading = models.some((m) => m.downloading);
  useEffect(() => {
    if (!engineBusy && !engine?.installing && !anyDownloading) return;
    const poll = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(poll);
  }, [engineBusy, engine?.installing, anyDownloading, refresh]);

  const installedCount = useMemo(() => models.filter((m) => m.installed).length, [models]);
  const activeModel = useMemo(
    () => models.find((m) => m.id === settings?.selectedModelId) || null,
    [models, settings?.selectedModelId],
  );
  const engineReady = Boolean(engine?.installed);

  return (
    <div className="page ai-page animate-fade-in">
      <header className="ai-hero">
        <div className="ai-hero-copy">
          <p className="ai-kicker">Local AI</p>
          <h1>{engineReady ? 'On-device polish' : 'Optional AI engine'}</h1>
          <p className="ai-sub">
            Daybook stays light by default. Install a small CPU engine only if you want wording polish —
            models download separately and stay on this PC.
          </p>
        </div>
        <div className="ai-hero-actions">
          {!engineReady ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={engineBusy || !engine?.platformPackage}
                onClick={async () => {
                  setEngineBusy(true);
                  setEnginePct(0);
                  try {
                    const res = await api.installEngine();
                    if (!res.ok) notify(res.error || 'Install failed');
                  } finally {
                    setEngineBusy(false);
                    await refresh();
                  }
                }}
              >
                <Icon icon={I.download} width={15} />
                {engineBusy ? `Installing… ${enginePct}%` : 'Install AI engine'}
              </button>
              {engineBusy ? (
                <button type="button" className="btn" onClick={() => void api.cancelEngineInstall().then(refresh)}>
                  Cancel
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Remove Local AI engine',
                  message: 'Remove the Local AI engine from this PC? Downloaded models are kept.',
                  confirmLabel: 'Remove engine',
                  variant: 'warning',
                });
                if (!ok) return;
                await api.uninstallEngine();
                await api.saveSettings({ aiEnhanceEnabled: false, selectedModelId: null });
                notify('AI engine removed');
                await refresh();
              }}
            >
              <Icon icon={I.trash} width={15} />
              Remove engine
            </button>
          )}
        </div>
        {(engineBusy || engine?.installing) && (
          <div className="ai-engine-progress">
            <div className="ai-engine-progress-meta">
              <span>Installing engine</span>
              <strong>{enginePct}%</strong>
            </div>
            <div className="ai-progress-track" role="progressbar" aria-valuenow={enginePct} aria-valuemin={0} aria-valuemax={100}>
              <span className="ai-progress-fill" style={{ width: `${enginePct}%` }} />
            </div>
          </div>
        )}
      </header>

      <section className="ai-metrics" aria-label="Local AI summary">
        <div className="ai-metric">
          <span className="ai-metric-label">Engine</span>
          <strong className="ai-metric-value ai-metric-value--sm">
            {engineReady ? 'Ready' : engineBusy ? 'Installing' : 'Not installed'}
          </strong>
          <span className="ai-metric-hint">
            {engineReady ? `CPU v${engine?.version || '?'}` : 'Optional · ~45–100 MB'}
          </span>
        </div>
        <div className="ai-metric">
          <span className="ai-metric-label">Models</span>
          <strong className="ai-metric-value">{installedCount}</strong>
          <span className="ai-metric-hint">
            {installedCount === 1 ? 'Downloaded on this PC' : 'Downloaded on this PC'}
          </span>
        </div>
        <div className="ai-metric">
          <span className="ai-metric-label">Active</span>
          <strong className="ai-metric-value ai-metric-value--sm">
            {activeModel?.name || 'None'}
          </strong>
          <span className="ai-metric-hint">
            {settings?.aiEnhanceEnabled ? 'Polish enabled in Settings' : 'Enable polish in Settings'}
          </span>
        </div>
      </section>

      <section className="ai-panel" aria-label="Models">
        <div className="ai-panel-head">
          <div>
            <h2>Models</h2>
            <p>Download a GGUF after the engine is installed. Pause or cancel anytime.</p>
          </div>
          <span className="ai-panel-count">{models.length} options</span>
        </div>

        <div className="ai-model-stack">
          {models.map((m) => {
            const live = progress[m.id];
            const downloading = m.downloading;
            const hasError = Boolean(live?.error);
            const incomplete =
              !m.installed && !downloading && ((m.paused ?? false) || m.received > 0 || hasError);
            const pct = m.installed ? 100 : (live?.percent ?? m.percent ?? 0);
            const received = live?.received ?? m.received;
            const total = live?.total || m.total || m.sizeBytes;
            const selected = settings?.selectedModelId === m.id;
            const statusLabel = downloading
              ? `${Math.floor(pct)}% completed`
              : hasError
                ? 'Interrupted'
                : incomplete
                  ? 'Paused'
                  : null;

            return (
              <article
                key={m.id}
                className={`panel-card model-card${selected ? ' model-card--active' : ''}${m.recommended ? ' model-card--recommended' : ''}`}
              >
                <div className="model-card-top">
                  <div className="model-card-copy">
                    <div className="model-card-title-row">
                      <h3>{m.name}</h3>
                      <div className="model-card-badges">
                        {m.recommended ? (
                          <span className="model-badge model-badge--recommended">Recommended</span>
                        ) : null}
                        {m.installed ? (
                          <span className="model-badge model-badge--ready">Ready</span>
                        ) : null}
                        {selected ? (
                          <span className="model-badge model-badge--active">Active</span>
                        ) : null}
                      </div>
                    </div>
                    <p className="model-card-desc">{m.description}</p>
                    {hasError && live?.error ? (
                      <p className="model-card-error">{live.error}</p>
                    ) : null}
                  </div>

                  <div className="model-card-meta">
                    <span>
                      <Icon icon={I.empty} width={14} />
                      Size {sizeLabel(m.sizeBytes)}
                    </span>
                    <span>
                      <Icon icon={I.cpu} width={14} />
                      RAM {m.ramHintGb}GB+
                    </span>
                  </div>

                  <div className="model-card-actions">
                    {m.installed ? (
                      <>
                        <button
                          type="button"
                          className={`btn ${selected ? 'btn-primary' : ''}`}
                          disabled={!engineReady}
                          title={engineReady ? undefined : 'Install the AI engine first'}
                          onClick={async () => {
                            if (!engineReady) {
                              notify('Install the AI engine first, then choose a model.');
                              return;
                            }
                            const next = await api.saveSettings({
                              selectedModelId: m.id,
                              aiEnhanceEnabled: true,
                            });
                            setSettings(next);
                            notify(`${m.name} is now your active model`);
                          }}
                        >
                          {selected ? 'In use' : 'Use for polish'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger icon-btn"
                          title="Remove model"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Remove model',
                              message: `Remove ${m.name} from this PC? You can download it again later.`,
                              confirmLabel: 'Remove',
                              variant: 'danger',
                            });
                            if (!ok) return;
                            await api.deleteModel(m.id);
                            if (selected) await api.saveSettings({ selectedModelId: null });
                            await refresh();
                          }}
                        >
                          <Icon icon={I.trash} width={15} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={downloading || busyId === m.id}
                          onClick={async () => {
                            setBusyId(m.id);
                            try {
                              await api.downloadModel(m.id);
                              notify(
                                incomplete ? 'Resuming download…' : 'Download started in the background',
                              );
                              await refresh();
                            } catch (err) {
                              notify((err as Error).message);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        >
                          <Icon
                            icon={downloading ? I.loading : I.download}
                            width={14}
                            style={{ animation: downloading ? 'spin 1.5s linear infinite' : 'none' }}
                          />
                          {downloading ? 'Downloading…' : incomplete ? 'Resume' : 'Download'}
                        </button>
                        {downloading ? (
                          <>
                            <button
                              type="button"
                              className="btn"
                              disabled={busyId === m.id}
                              onClick={async () => {
                                setBusyId(m.id);
                                try {
                                  await api.pauseDownload(m.id);
                                  await refresh();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                            >
                              <Icon icon={I.pause} width={14} /> Pause
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={busyId === m.id}
                              onClick={async () => {
                                setBusyId(m.id);
                                try {
                                  await api.cancelDownload(m.id);
                                  setProgress((prev) => {
                                    const next = { ...prev };
                                    delete next[m.id];
                                    return next;
                                  });
                                  await refresh();
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                            >
                              Cancel
                            </button>
                          </>
                        ) : null}
                        {incomplete && !downloading ? (
                          <button
                            type="button"
                            className="btn"
                            disabled={busyId === m.id}
                            onClick={async () => {
                              const ok = await confirm({
                                title: 'Discard download',
                                message: `Discard the partial download for ${m.name}?`,
                                confirmLabel: 'Discard',
                                variant: 'warning',
                              });
                              if (!ok) return;
                              setBusyId(m.id);
                              try {
                                await api.cancelDownload(m.id);
                                setProgress((prev) => {
                                  const next = { ...prev };
                                  delete next[m.id];
                                  return next;
                                });
                                await refresh();
                              } finally {
                                setBusyId(null);
                              }
                            }}
                          >
                            Discard
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>

                {(downloading || incomplete) && !m.installed ? (
                  <div className="model-card-progress">
                    <div className="model-card-progress-meta">
                      <span>{statusLabel}</span>
                      <span>
                        {formatBytes(received)} / {formatBytes(total)}
                      </span>
                    </div>
                    <div className="ai-progress-track">
                      <div
                        className="ai-progress-fill"
                        style={{
                          width: `${Math.max(0.8, Math.min(100, pct))}%`,
                          background: hasError
                            ? 'linear-gradient(90deg, var(--danger), rgba(223,42,47,0.5))'
                            : undefined,
                        }}
                      />
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
