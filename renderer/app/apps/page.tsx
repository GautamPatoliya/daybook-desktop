'use client';

import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { notify } from '../../lib/notify';
import { Icon, I } from '../../lib/icons';
import { COMPANION_APPS, downloadUrl, releasesUrl, type CompanionApp } from '../../lib/apps';

type Os = 'mac' | 'win';

function detectOs(): Os {
  if (typeof navigator === 'undefined') return 'win';
  return /Mac/i.test(navigator.platform || navigator.userAgent) ? 'mac' : 'win';
}

async function open(url: string) {
  try {
    await api.openExternal(url);
  } catch {
    notify('Couldn’t open the browser');
  }
}

function AppCard({ app, os }: { app: CompanionApp; os: Os }) {
  const other: Os = os === 'mac' ? 'win' : 'mac';
  const label = (o: Os) => (o === 'mac' ? 'Mac' : 'Windows');
  return (
    <article className="card apps-card">
      <div className="apps-card-main">
        <img className="apps-icon" src={app.icon} alt="" width={72} height={72} />
        <div className="apps-copy">
          <div className="apps-title">
            <h2>{app.name}</h2>
            <span className="apps-ver">v{app.version}</span>
          </div>
          <p className="apps-tagline">{app.tagline}</p>
          <p className="apps-desc">{app.description}</p>
          <ul className="apps-points">
            {app.points.map((p) => (
              <li key={p}>
                <Icon icon={I.check} width={15} />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="apps-actions">
          <button type="button" className="btn btn-primary" onClick={() => void open(downloadUrl(app, os))}>
            <Icon icon={I.download} width={16} />
            Download for {label(os)}
          </button>
          <button type="button" className="btn btn-ghost apps-alt" onClick={() => void open(downloadUrl(app, other))}>
            Get it for {label(other)}
          </button>
          <button type="button" className="btn btn-ghost apps-alt" onClick={() => void open(releasesUrl(app))}>
            <Icon icon={I.external} width={14} />
            Release notes
          </button>
        </div>
      </div>
      {os === 'mac' && app.macFirstOpen && (
        <div className="apps-mac">
          <p>
            <strong>First time on a Mac:</strong> open the download, drag {app.name} to Applications, then open it.
            If macOS says it can’t be opened, paste this into Terminal:
          </p>
          <div className="apps-cmd">
            <code>{app.macFirstOpen}</code>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(app.macFirstOpen!);
                  notify('Command copied');
                } catch {
                  notify('Couldn’t copy - select the line and copy it');
                }
              }}
            >
              <Icon icon={I.copy} width={14} />
              Copy
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function AppsPage() {
  const [os, setOs] = useState<Os>('win');
  useEffect(() => setOs(detectOs()), []);

  return (
    <div className="page apps-page animate-fade-in">
      <header className="pj-hero">
        <div className="pj-hero-copy">
          <p className="pj-kicker">Apps</p>
          <h1>More for your workday</h1>
          <p className="pj-sub">
            Small companion apps that work alongside Daybook. Each one installs as its own app, updates itself, and
            uninstalls from {os === 'mac' ? 'your Applications folder' : 'Windows Settings → Apps'} like any other.
          </p>
        </div>
      </header>

      <div className="apps-list">
        {COMPANION_APPS.map((app) => (
          <AppCard key={app.id} app={app} os={os} />
        ))}
      </div>
    </div>
  );
}
