import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AppSettings, ProjectMeta, SubItem, Task, TaskPriority, TaskStatus, TaskStore } from './types';
import { DEFAULT_SETTINGS, PROJECT_COLORS, activeProjectNames, normalizeProjects } from './types';
import {
  normalizeRecipientHistory,
  parseEmailList,
  serializeEmailList,
} from './emailRecipients';
import { normalizeFeatureHighlightStarts } from './featureHighlights';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class DataRoot {
  constructor(public root: string) {}

  get settingsPath() {
    return path.join(this.root, 'settings.json');
  }
  get dataDir() {
    return path.join(this.root, 'data');
  }
  get modelsDir() {
    return path.join(this.root, 'models');
  }

  ensureDirs() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.modelsDir, { recursive: true });
  }
}

export function assertDate(date: string): string {
  if (!DATE_RE.test(date)) throw new Error(`Invalid date: ${date}`);
  return date;
}

export function newId(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function readSettings(root: DataRoot): AppSettings {
  root.ensureDirs();
  if (!fs.existsSync(root.settingsPath)) {
    writeSettings(root, DEFAULT_SETTINGS);
    return structuredClone(DEFAULT_SETTINGS);
  }
  const raw = JSON.parse(fs.readFileSync(root.settingsPath, 'utf8')) as Partial<AppSettings> & {
    projects?: unknown;
  };
  const projects = normalizeProjects(raw.projects);
  const categories =
    Array.isArray(raw.categories) && raw.categories.length
      ? raw.categories.map((c) => String(c).trim()).filter(Boolean)
      : [...DEFAULT_SETTINGS.categories];
  const defaultCategory =
    raw.defaultCategory && categories.some((c) => c === raw.defaultCategory)
      ? raw.defaultCategory
      : categories.includes('Other')
        ? 'Other'
        : categories[0];
  const legacyTheme =
    typeof raw.theme === 'string' && raw.theme.trim() ? raw.theme.trim() : 'default';
  let themePreset =
    typeof (raw as AppSettings).themePreset === 'string' && (raw as AppSettings).themePreset.trim()
      ? (raw as AppSettings).themePreset.trim()
      : legacyTheme === 'spider-verse'
        ? 'spider-verse'
        : legacyTheme.startsWith('custom:')
          ? legacyTheme
          : 'default';
  if (themePreset !== 'default' && themePreset !== 'spider-verse' && !themePreset.startsWith('custom:')) {
    themePreset = 'default';
  }
  const colorModeRaw = (raw as AppSettings).colorMode;
  const colorMode =
    colorModeRaw === 'light' || colorModeRaw === 'dark' || colorModeRaw === 'system'
      ? colorModeRaw
      : DEFAULT_SETTINGS.colorMode;
  const customThemesRaw = Array.isArray((raw as AppSettings).customThemes)
    ? (raw as AppSettings).customThemes.filter(
        (t) => t && typeof t.id === 'string' && typeof t.name === 'string' && t.light && t.dark,
      )
    : [];
  const customThemes = customThemesRaw.map((t) => {
    const fonts = t.fonts && typeof t.fonts.body === 'string' && typeof t.fonts.heading === 'string'
      ? t.fonts
      : { body: 'dm-sans', heading: 'source-serif-4' };
    const menuBarStyle =
      t.menuBarStyle === 'solid' || t.menuBarStyle === 'frosted' || t.menuBarStyle === 'transparent'
        ? t.menuBarStyle
        : 'frosted';
    const cardStyle =
      t.cardStyle === 'solid' || t.cardStyle === 'soft' || t.cardStyle === 'glass'
        ? t.cardStyle
        : 'solid';
    const baseColor =
      t.baseColor && typeof t.baseColor.light === 'string' && typeof t.baseColor.dark === 'string'
        ? t.baseColor
        : undefined;
    const wp = t.wallpaper as { preset?: unknown; imageDataUrl?: unknown; assetId?: unknown; opacity?: unknown; blur?: unknown } | undefined;
    const VALID_WP = new Set(['none', 'matcha-mist', 'cyber-lime', 'aura-lilac', 'peach-sunset', 'cherry-glow', 'chrome-haze', 'aurora', 'dusk', 'doom-steel', 'barbie-dream', 'terminal-grid', 'custom', 'asset']);
    const wpPreset = wp && typeof wp.preset === 'string' && VALID_WP.has(wp.preset) ? (wp.preset as string) : 'none';
    const wpImage = wpPreset === 'custom' && typeof wp?.imageDataUrl === 'string' && (wp.imageDataUrl as string).startsWith('data:image/')
      ? (wp.imageDataUrl as string)
      : undefined;
    const wpAssetId = wpPreset === 'asset' && typeof wp?.assetId === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(wp.assetId)
      ? (wp.assetId as string)
      : undefined;
    const wallpaper = wpPreset === 'custom' && !wpImage
      ? { preset: 'none', opacity: 55, blur: 0 }
      : wpPreset === 'asset' && !wpAssetId
        ? { preset: 'none', opacity: 55, blur: 0 }
        : {
            preset: wpPreset,
            ...(wpImage ? { imageDataUrl: wpImage } : {}),
            ...(wpAssetId ? { assetId: wpAssetId } : {}),
            opacity: typeof wp?.opacity === 'number' && Number.isFinite(wp.opacity) ? Math.min(100, Math.max(15, Math.round(wp.opacity))) : 55,
            blur: typeof wp?.blur === 'number' && Number.isFinite(wp.blur) ? Math.min(12, Math.max(0, Math.round(wp.blur * 10) / 10)) : 0,
          };
    return { ...t, fonts, menuBarStyle, cardStyle, baseColor, wallpaper };
  });
  // Wallpaper library: normalize stored assets (drop anything unusable).
  const wallpapersRaw = Array.isArray((raw as AppSettings).wallpapers)
    ? (raw as AppSettings).wallpapers
    : [];
  const wallpapers = wallpapersRaw
    .filter(
      (a): a is { id: string; name: string; dataUrl: string; addedAt: string } =>
        Boolean(a && typeof a.id === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(a.id) && typeof a.dataUrl === 'string' && a.dataUrl.startsWith('data:image/')),
    )
    .map((a) => ({
      id: a.id,
      name: typeof a.name === 'string' && a.name.trim() ? a.name.trim().slice(0, 60) : 'Photo',
      dataUrl: a.dataUrl,
      addedAt: typeof a.addedAt === 'string' ? a.addedAt : new Date().toISOString(),
    }))
    .slice(0, 12);
  // Migrate legacy inline photos into the library as assets (once, lazily).
  for (const t of customThemes) {
    const w = t.wallpaper as { preset?: string; imageDataUrl?: string; assetId?: string; opacity?: number; blur?: number } | undefined;
    if (w?.preset !== 'custom' || !w.imageDataUrl) continue;
    if (wallpapers.length >= 12) continue;
    const asset = {
      id: newId().slice(0, 8),
      name: 'Photo',
      dataUrl: w.imageDataUrl,
      addedAt: new Date().toISOString(),
    };
    wallpapers.push(asset);
    t.wallpaper = {
      preset: 'asset',
      assetId: asset.id,
      opacity: typeof w.opacity === 'number' ? w.opacity : 55,
      blur: typeof w.blur === 'number' ? w.blur : 0,
    } as NonNullable<AppSettings['customThemes'][number]['wallpaper']>;
  }
  const theme =
    themePreset === 'spider-verse'
      ? 'spider-verse'
      : themePreset.startsWith('custom:')
        ? themePreset
        : 'default';

  const merged: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...raw,
    projects,
    categories,
    defaultCategory,
    emailTo:
      typeof raw.emailTo === 'string'
        ? serializeEmailList(parseEmailList(raw.emailTo))
        : DEFAULT_SETTINGS.emailTo,
    emailCc:
      typeof raw.emailCc === 'string'
        ? serializeEmailList(parseEmailList(raw.emailCc))
        : DEFAULT_SETTINGS.emailCc,
    emailRecipientHistory: normalizeRecipientHistory(
      raw.emailRecipientHistory,
      typeof raw.emailTo === 'string' ? raw.emailTo : DEFAULT_SETTINGS.emailTo,
      typeof raw.emailCc === 'string' ? raw.emailCc : DEFAULT_SETTINGS.emailCc,
    ),
    featureHighlightStarts: normalizeFeatureHighlightStarts(raw.featureHighlightStarts),
    defaultProject:
      raw.defaultProject && projects.some((p) => p.name === raw.defaultProject && !p.archived)
        ? raw.defaultProject
        : activeProjectNames(projects)[0] || 'General',
    theme,
    themePreset,
    colorMode: themePreset === 'spider-verse' ? 'dark' : colorMode,
    customThemes,
    wallpapers,
  };
  return merged;
}

export function writeSettings(root: DataRoot, settings: AppSettings): void {
  root.ensureDirs();
  const next = { ...settings, projects: normalizeProjects(settings.projects) };
  fs.writeFileSync(root.settingsPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
}

export function ensureProject(root: DataRoot, name: string): ProjectMeta[] {
  const project = name.trim();
  const settings = readSettings(root);
  if (!project || project.toLowerCase() === 'master') return settings.projects;
  const idx = settings.projects.findIndex((p) => p.name.toLowerCase() === project.toLowerCase());
  if (idx >= 0) {
    if (settings.projects[idx].archived) {
      settings.projects[idx] = { ...settings.projects[idx], archived: false };
      writeSettings(root, settings);
    }
    return settings.projects;
  }
  settings.projects = [
    ...settings.projects,
    {
      name: project,
      color: PROJECT_COLORS[settings.projects.length % PROJECT_COLORS.length],
      archived: false,
    },
  ];
  writeSettings(root, settings);
  return settings.projects;
}

export function upsertProject(
  root: DataRoot,
  payload: { name: string; color?: string; notes?: string; renameFrom?: string },
): ProjectMeta[] {
  const settings = readSettings(root);
  const name = payload.name.trim();
  if (!name) throw new Error('Project name is required');
  if (payload.renameFrom) {
    const from = payload.renameFrom.trim();
    const idx = settings.projects.findIndex((p) => p.name === from);
    if (idx < 0) throw new Error('Project not found');
    const clash = settings.projects.some(
      (p, i) => i !== idx && p.name.toLowerCase() === name.toLowerCase(),
    );
    if (clash) throw new Error('A project with that name already exists');
    settings.projects[idx] = {
      ...settings.projects[idx],
      name,
      color: payload.color || settings.projects[idx].color,
      notes: payload.notes ?? settings.projects[idx].notes,
    };
    if (settings.defaultProject === from) settings.defaultProject = name;
    writeSettings(root, settings);
    return settings.projects;
  }
  ensureProject(root, name);
  const next = readSettings(root);
  const idx = next.projects.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
  if (idx >= 0) {
    next.projects[idx] = {
      ...next.projects[idx],
      color: payload.color || next.projects[idx].color,
      notes: payload.notes ?? next.projects[idx].notes,
      archived: false,
    };
    writeSettings(root, next);
  }
  return readSettings(root).projects;
}

export function setProjectArchived(root: DataRoot, name: string, archived: boolean): ProjectMeta[] {
  const settings = readSettings(root);
  const idx = settings.projects.findIndex((p) => p.name === name);
  if (idx < 0) throw new Error('Project not found');
  const active = settings.projects.filter((p) => !p.archived && p.name !== name);
  if (archived && active.length === 0) throw new Error('Keep at least one active project');
  settings.projects[idx] = { ...settings.projects[idx], archived };
  if (archived && settings.defaultProject === name) {
    settings.defaultProject = active[0]?.name || settings.projects.find((p) => !p.archived)?.name || name;
  }
  writeSettings(root, settings);
  return settings.projects;
}

export function deleteProject(root: DataRoot, name: string): ProjectMeta[] {
  const settings = readSettings(root);
  const remaining = settings.projects.filter((p) => p.name !== name);
  if (!remaining.some((p) => !p.archived)) throw new Error('Keep at least one active project');
  settings.projects = remaining;
  if (settings.defaultProject === name) {
    settings.defaultProject = remaining.find((p) => !p.archived)?.name || remaining[0].name;
  }
  writeSettings(root, settings);
  return settings.projects;
}

export function normalizePriority(priority: unknown): TaskPriority {
  if (priority === 'high' || priority === 'low') return priority;
  return 'medium';
}

export function nowInTz(timezone: string): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return new Date(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:00`);
}

export function todayDate(timezone: string): string {
  const n = nowInTz(timezone);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export function displayDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(dt);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}, ${weekday}`;
}

export function hhmm(timezone: string): string {
  const n = nowInTz(timezone);
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
}

export function normalizeStatus(status: unknown): TaskStatus {
  if (status === 'done' || status === 'wip') return status;
  return 'none';
}

export function dayDir(root: DataRoot, date: string): string {
  return path.join(root.dataDir, assertDate(date));
}

export function readStore(root: DataRoot, date: string): TaskStore {
  const file = path.join(dayDir(root, date), 'tasks.json');
  if (!fs.existsSync(file)) return { version: 2, tasks: [] };
  try {
    let raw = fs.readFileSync(file, 'utf8');
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
    const store = JSON.parse(raw) as TaskStore;
    store.tasks = Array.isArray(store.tasks)
      ? store.tasks.filter(Boolean).map((t) => ({
          ...t,
          status: normalizeStatus(t.status),
          priority: normalizePriority((t as Task).priority),
          subItems: normalizeSubItems(t.subItems),
        }))
      : [];
    return store;
  } catch {
    return { version: 2, tasks: [] };
  }
}

export function writeStore(root: DataRoot, date: string, store: TaskStore): void {
  const dir = dayDir(root, date);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'tasks.json'), `${JSON.stringify(store, null, 2)}\n`, 'utf8');
}

export function statsOf(tasks: Task[]) {
  return {
    total: tasks.length,
    done: tasks.filter((t) => t.status === 'done').length,
    wip: tasks.filter((t) => t.status === 'wip').length,
    none: tasks.filter((t) => t.status === 'none').length,
  };
}

export function previousBusinessDate(date: string, workingDays: number[]): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 14; i++) {
    dt.setUTCDate(dt.getUTCDate() - 1);
    const dow = dt.getUTCDay();
    if (workingDays.includes(dow)) {
      return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    }
  }
  dt.setUTCDate(dt.getUTCDate());
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function listExistingDates(root: DataRoot): string[] {
  if (!fs.existsSync(root.dataDir)) return [];
  return fs
    .readdirSync(root.dataDir)
    .filter((n) => DATE_RE.test(n) && fs.existsSync(path.join(root.dataDir, n, 'tasks.json')))
    .sort();
}

/** True if this source-day task was already copied to a later day */
function taskAlreadyCarriedForward(root: DataRoot, sourceDate: string, task: Task): boolean {
  if (task.carriedAwayAt) return true;
  const later = listExistingDates(root).filter((d) => d > sourceDate);
  for (const d of later) {
    const store = readStore(root, d);
    if (
      store.tasks.some(
        (t) =>
          t.sourceTaskId === task.id ||
          (t.carriedFrom === sourceDate &&
            t.title === task.title &&
            t.project === task.project &&
            t.category === task.category),
      )
    ) {
      return true;
    }
  }
  return false;
}

export function initDayWithCarry(root: DataRoot, date: string, settings: AppSettings) {
  assertDate(date);
  const store = readStore(root, date);
  const alreadyCarried = Boolean(store.carriedAt);
  const hasTasks = store.tasks.length > 0;
  if (alreadyCarried || hasTasks) {
    return { carried: 0, from: alreadyCarried ? previousBusinessDate(date, settings.workingDays) : null };
  }

  const existing = listExistingDates(root).filter((d) => d < date);
  let from: string | null = null;
  let sourceTasks: Task[] = [];
  let sourceDate: string | null = null;

  for (let i = existing.length - 1; i >= 0; i--) {
    const day = existing[i];
    const prev = readStore(root, day);
    const open = prev.tasks.filter(
      (t) =>
        (t.status === 'wip' || t.status === 'none') &&
        !taskAlreadyCarriedForward(root, day, t),
    );
    if (open.length) {
      from = day;
      sourceDate = day;
      sourceTasks = open;
      break;
    }
  }

  if (!sourceTasks.length || !sourceDate) {
    store.carriedAt = date;
    writeStore(root, date, store);
    return { carried: 0, from: null };
  }

  const sourceStore = readStore(root, sourceDate);
  const carriedIds = new Set(sourceTasks.map((t) => t.id));

  const carried: Task[] = sourceTasks.map((t) => ({
    ...t,
    id: newId(),
    sourceTaskId: t.id,
    status: t.status === 'done' ? 'wip' : normalizeStatus(t.status),
    priority: normalizePriority(t.priority),
    createdAt: hhmm(settings.timezone),
    updatedAt: hhmm(settings.timezone),
    carriedFrom: from!,
  }));

  sourceStore.tasks = sourceStore.tasks.map((t) =>
    carriedIds.has(t.id) ? { ...t, carriedAwayAt: date } : t,
  );
  writeStore(root, sourceDate, sourceStore);

  store.tasks = carried;
  store.carriedAt = date;
  writeStore(root, date, store);
  return { carried: carried.length, from };
}

export function appendAudit(root: DataRoot, date: string, entry: Record<string, unknown>) {
  const dir = dayDir(root, date);
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'entries.jsonl'), `${JSON.stringify(entry)}\n`, 'utf8');
}

export function normalizeSubItems(items: Array<string | SubItem> | undefined): SubItem[] {
  return (items || [])
    .map((s) => (typeof s === 'string' ? { text: s.trim() } : { text: (s.text || '').trim(), enhanced: s.enhanced }))
    .filter((s) => s.text);
}

function assertCategoryName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Category name is required');
  if (trimmed.length > 60) throw new Error('Category names max 60 characters');
  return trimmed;
}

export function addCategory(root: DataRoot, name: string): AppSettings {
  const settings = readSettings(root);
  const next = assertCategoryName(name);
  if (settings.categories.some((c) => c.toLowerCase() === next.toLowerCase())) {
    throw new Error('A category with that name already exists');
  }
  settings.categories = [...settings.categories, next];
  writeSettings(root, settings);
  return readSettings(root);
}

export function renameCategory(root: DataRoot, from: string, to: string): AppSettings {
  const settings = readSettings(root);
  const source = from.trim();
  const next = assertCategoryName(to);
  const idx = settings.categories.findIndex((c) => c === source);
  if (idx < 0) throw new Error('Category not found');
  if (settings.categories.some((c, i) => i !== idx && c.toLowerCase() === next.toLowerCase())) {
    throw new Error('A category with that name already exists');
  }
  settings.categories[idx] = next;
  if (settings.defaultCategory === source) settings.defaultCategory = next;
  for (const date of listExistingDates(root)) {
    const store = readStore(root, date);
    let changed = false;
    store.tasks = store.tasks.map((t) => {
      if (t.category !== source) return t;
      changed = true;
      return { ...t, category: next };
    });
    if (changed) writeStore(root, date, store);
  }
  writeSettings(root, settings);
  return readSettings(root);
}

export function reorderCategories(root: DataRoot, order: string[]): AppSettings {
  const settings = readSettings(root);
  if (!Array.isArray(order) || order.length !== settings.categories.length) {
    throw new Error('Invalid category order');
  }
  const set = new Set(settings.categories);
  if (order.some((c) => !set.has(c)) || new Set(order).size !== order.length) {
    throw new Error('Invalid category order');
  }
  settings.categories = order;
  writeSettings(root, settings);
  return readSettings(root);
}

export function setDefaultCategory(root: DataRoot, name: string): AppSettings {
  const settings = readSettings(root);
  const next = name.trim();
  if (!settings.categories.includes(next)) throw new Error('Category not found');
  settings.defaultCategory = next;
  writeSettings(root, settings);
  return readSettings(root);
}

/** Delete category and reassign all matching tasks to Other across day files. */
export function deleteCategory(root: DataRoot, name: string): AppSettings {
  const settings = readSettings(root);
  const target = name.trim();
  if (!settings.categories.includes(target)) throw new Error('Category not found');
  if (settings.categories.length <= 1) throw new Error('Keep at least one category');

  if (!settings.categories.includes('Other')) {
    settings.categories = [...settings.categories, 'Other'];
  }

  for (const date of listExistingDates(root)) {
    const store = readStore(root, date);
    let changed = false;
    store.tasks = store.tasks.map((t) => {
      if (t.category !== target) return t;
      changed = true;
      return { ...t, category: 'Other' };
    });
    if (changed) writeStore(root, date, store);
  }

  settings.categories = settings.categories.filter((c) => c !== target);
  if (settings.defaultCategory === target) settings.defaultCategory = 'Other';
  writeSettings(root, settings);
  return readSettings(root);
}
