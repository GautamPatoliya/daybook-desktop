'use client';

import React, { useEffect, useState } from 'react';
import Cobweb from './spider/Cobweb';
import BrandMark from './BrandMark';

/** Brand-led page loader - polished for Default and Spider-Verse. */
export default function SpideyLoader({ label }: { label: string }) {
  const [spidey, setSpidey] = useState(false);

  useEffect(() => {
    const check = () =>
      setSpidey(document.documentElement.getAttribute('data-theme') === 'spider-verse');
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  if (!spidey) {
    return (
      <div className="db-loader" role="status" aria-live="polite" aria-busy="true">
        <div className="db-loader-stage">
          <div className="db-loader-badge" aria-hidden>
            <BrandMark size={40} />
          </div>
          <div className="db-loader-copy">
            <p className="db-loader-brand">Daybook</p>
            <p className="db-loader-label">{label}</p>
          </div>
          <div className="db-loader-rail" aria-hidden>
            <span className="db-loader-rail-fill" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sv-loader" role="status" aria-live="polite" aria-busy="true">
      <div className="sv-loader-stage">
        <span className="sv-loader-web sv-loader-web--tl" aria-hidden>
          <Cobweb size={92} corner="top-left" opacity={0.28} />
        </span>
        <span className="sv-loader-web sv-loader-web--br" aria-hidden>
          <Cobweb size={84} corner="bottom-right" opacity={0.22} />
        </span>

        <span className="sv-loader-kicker">EARTH-1610</span>

        <div className="sv-loader-hero sv-loader-hero--brand" aria-hidden>
          <div className="sv-loader-emblem">
            <BrandMark size={44} className="sv-loader-brand-mark" />
          </div>
        </div>

        <p className="sv-loader-brand">DAYBOOK</p>
        <p className="sv-loader-label">{label}</p>
        <div className="sv-loader-bar" aria-hidden>
          <span className="sv-loader-bar-fill" />
        </div>
      </div>
    </div>
  );
}
