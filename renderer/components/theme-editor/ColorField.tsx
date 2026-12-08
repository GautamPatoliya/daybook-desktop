'use client';

import { useEffect, useState } from 'react';
import { tokenToHex } from '@/lib/theme-presets';

type Props = {
  id: string;
  label: string;
  hint?: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

/**
 * Clean, human-friendly color row: swatch, plain label, short description, hex input.
 * No raw oklch() jargon exposed to everyday users; still accepts hex edits cleanly.
 */
export function ColorField({ id, label, hint, value, disabled, onChange }: Props) {
  const hex = tokenToHex(value || '#808080');
  const [text, setText] = useState(hex);

  useEffect(() => {
    setText(hex);
  }, [hex]);

  function handleTextChange(raw: string) {
    setText(raw);
    const trimmed = raw.trim();
    if (/^#[0-9a-f]{6}$/i.test(trimmed) || /^#[0-9a-f]{3}$/i.test(trimmed)) {
      onChange(trimmed);
    }
  }

  return (
    <div className="te-color-row">
      <input
        type="color"
        aria-label={label}
        className="te-color-swatch"
        value={hex}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="te-color-meta">
        <label htmlFor={id} className="te-color-label">
          {label}
        </label>
        {hint ? <span className="te-color-hint">{hint}</span> : null}
      </div>
      <input
        id={id}
        aria-label={`${label} hex value`}
        value={text}
        disabled={disabled}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={() => setText(hex)}
        className="te-color-input"
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  );
}
