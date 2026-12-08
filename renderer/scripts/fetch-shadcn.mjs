/**
 * Non-interactive fetch of shadcn new-york (Radix) components into components/ui.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const UI = path.join(ROOT, 'components', 'ui');
const STYLE = 'new-york';

const COMPONENTS = [
  'button',
  'card',
  'tabs',
  'slider',
  'label',
  'input',
  'select',
  'separator',
  'badge',
  'scroll-area',
  'popover',
  'switch',
];

const deps = new Set();

async function fetchOne(name) {
  const url = `https://ui.shadcn.com/r/styles/${STYLE}/${name}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const json = await res.json();
  for (const d of json.dependencies || []) deps.add(d);
  for (const file of json.files || []) {
    const target = path.join(UI, `${name}.tsx`);
    let content = file.content;
    content = content.replace(/@\/lib\/utils/g, '@/lib/utils');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    console.log('wrote', path.relative(ROOT, target));
  }
}

for (const name of COMPONENTS) {
  await fetchOne(name);
}

console.log('radix deps:', [...deps].join(' '));
