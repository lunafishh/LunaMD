import { marked } from 'marked';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  sanitizeNotificationSettings,
  type NotificationSettings,
} from './notifications';

export { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettings };

export interface NoteRecord {
  content: string;
  updatedAt: string;
}

export interface BackgroundMeta {
  filename: string;
  mimeType: string;
  opacity: number;
  blur: number;
  updatedAt: string;
}

export type FreeNoteColorId = 'default' | 'emerald' | 'sky' | 'violet' | 'amber' | 'rose' | 'orange';
export type FreeNoteSortOption = 'updated-desc' | 'updated-asc' | 'title-asc' | 'title-desc';

export const FREE_NOTE_COLORS: Array<{
  id: FreeNoteColorId;
  label: string;
  swatchClass: string;
  cardClass: string;
  cardActiveClass: string;
}> = [
  {
    id: 'default',
    label: 'Aucune',
    swatchClass: 'bg-slate-200 dark:bg-slate-700 border border-slate-400/50',
    cardClass: 'border border-transparent hover:bg-black/[0.045] dark:hover:bg-white/[0.06]',
    cardActiveClass: 'glass-note-active',
  },
  {
    id: 'emerald',
    label: 'Émeraude',
    swatchClass: 'bg-emerald-500',
    cardClass:
      'bg-emerald-500/[0.13] dark:bg-emerald-400/[0.14] border border-emerald-500/25 dark:border-emerald-400/25 hover:bg-emerald-500/[0.20] dark:hover:bg-emerald-400/[0.21]',
    cardActiveClass:
      'bg-emerald-500/[0.24] dark:bg-emerald-400/[0.26] border border-emerald-500/60 dark:border-emerald-400/65 shadow-sm',
  },
  {
    id: 'sky',
    label: 'Bleu',
    swatchClass: 'bg-sky-500',
    cardClass:
      'bg-sky-500/[0.13] dark:bg-sky-400/[0.14] border border-sky-500/25 dark:border-sky-400/25 hover:bg-sky-500/[0.20] dark:hover:bg-sky-400/[0.21]',
    cardActiveClass:
      'bg-sky-500/[0.24] dark:bg-sky-400/[0.26] border border-sky-500/60 dark:border-sky-400/65 shadow-sm',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatchClass: 'bg-violet-500',
    cardClass:
      'bg-violet-500/[0.13] dark:bg-violet-400/[0.15] border border-violet-500/25 dark:border-violet-400/25 hover:bg-violet-500/[0.20] dark:hover:bg-violet-400/[0.22]',
    cardActiveClass:
      'bg-violet-500/[0.24] dark:bg-violet-400/[0.28] border border-violet-500/60 dark:border-violet-400/65 shadow-sm',
  },
  {
    id: 'amber',
    label: 'Ambre',
    swatchClass: 'bg-amber-400',
    cardClass:
      'bg-amber-400/[0.18] dark:bg-amber-400/[0.15] border border-amber-500/30 dark:border-amber-400/25 hover:bg-amber-400/[0.26] dark:hover:bg-amber-400/[0.22]',
    cardActiveClass:
      'bg-amber-400/[0.30] dark:bg-amber-400/[0.27] border border-amber-500/65 dark:border-amber-400/65 shadow-sm',
  },
  {
    id: 'orange',
    label: 'Orange',
    swatchClass: 'bg-orange-500',
    cardClass:
      'bg-orange-500/[0.13] dark:bg-orange-400/[0.15] border border-orange-500/25 dark:border-orange-400/25 hover:bg-orange-500/[0.20] dark:hover:bg-orange-400/[0.22]',
    cardActiveClass:
      'bg-orange-500/[0.24] dark:bg-orange-400/[0.27] border border-orange-500/60 dark:border-orange-400/65 shadow-sm',
  },
  {
    id: 'rose',
    label: 'Rose',
    swatchClass: 'bg-rose-500',
    cardClass:
      'bg-rose-500/[0.13] dark:bg-rose-400/[0.15] border border-rose-500/25 dark:border-rose-400/25 hover:bg-rose-500/[0.20] dark:hover:bg-rose-400/[0.22]',
    cardActiveClass:
      'bg-rose-500/[0.24] dark:bg-rose-400/[0.27] border border-rose-500/60 dark:border-rose-400/65 shadow-sm',
  },
];

export const FREE_NOTE_EMOJIS = [
  '📝', '💡', '📌', '⭐', '🔥', '✅',
  '📚', '🎯', '💭', '🛒', '💼', '💰',
  '🎨', '🎵', '🍳', '✈️', '🏠', '❤️',
  '🌙', '🌿', '⚡', '🎁', '🧠', '🔒',
];

export function getFreeNoteColorPreset(colorId?: string) {
  return FREE_NOTE_COLORS.find((c) => c.id === colorId) || FREE_NOTE_COLORS[0];
}

export interface FreeNoteRecord {
  id: string;
  title: string;
  content: string;
  icon?: string;
  color?: FreeNoteColorId;
  createdAt: string;
  updatedAt: string;
}

export interface LunaState {
  notes: Record<string, NoteRecord>;
  freeNotes: Record<string, FreeNoteRecord>;
  darkMode: boolean;
  templateName: string;
  template: string;
  templateUpdatedAt?: string;
  birthdays: string;
  birthdaysUpdatedAt?: string;
  backgroundMeta?: BackgroundMeta;
  notifications: NotificationSettings;
  lastBackupAt?: string;
}

export interface LunaBackupPayload {
  app: 'LunaMD';
  version: 2;
  exportedAt: string;
  templateName: string;
  template: string;
  templateUpdatedAt?: string;
  birthdays?: string;
  birthdaysUpdatedAt?: string;
  backgroundMeta?: BackgroundMeta;
  backgroundDataUrl?: string;
  notifications?: NotificationSettings;
  notes: Record<string, NoteRecord>;
  freeNotes?: Record<string, FreeNoteRecord>;
}

export const STORAGE_KEY = 'lunamd_v1_data';
export const DEFAULT_TEMPLATE_NAME = '0. Modèle.md';
export const DEFAULT_BIRTHDAYS_NAME = 'Anniversaires.md';
export const MAX_JSON_BG_BYTES = 10 * 1024 * 1024; // 10 MB cap for JSON-embedded background dataUrl

export function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatFrenchLongDate(key: string): string {
  const d = parseDateKey(key);
  const str = d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function formatSidebarDate(key: string): string {
  const d = parseDateKey(key);
  return d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatShortFR(key: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTimeFR(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizeFilename(name: string): string {
  return (name || '').normalize('NFC').trim().toLowerCase();
}

export function isTemplateFilename(filename: string, templateName = DEFAULT_TEMPLATE_NAME): boolean {
  const norm = normalizeFilename(filename);
  if (!norm) return false;
  if (norm === normalizeFilename(templateName || DEFAULT_TEMPLATE_NAME)) return true;
  if (norm === normalizeFilename(DEFAULT_TEMPLATE_NAME)) return true;
  return /^0\.\s*mod[eè]le\.md$/i.test(filename.normalize('NFC').trim());
}

export function isBirthdaysFilename(filename: string): boolean {
  const norm = normalizeFilename(filename);
  if (!norm) return false;
  return /^(?:anniversaires?|birthdays?)\.md$/i.test(norm);
}

const MONTHS_FR: Array<{ name: string; num: string; days: number }> = [
  { name: 'Janvier', num: '01', days: 31 },
  { name: 'Février', num: '02', days: 29 },
  { name: 'Mars', num: '03', days: 31 },
  { name: 'Avril', num: '04', days: 30 },
  { name: 'Mai', num: '05', days: 31 },
  { name: 'Juin', num: '06', days: 30 },
  { name: 'Juillet', num: '07', days: 31 },
  { name: 'Août', num: '08', days: 31 },
  { name: 'Septembre', num: '09', days: 30 },
  { name: 'Octobre', num: '10', days: 31 },
  { name: 'Novembre', num: '11', days: 30 },
  { name: 'Décembre', num: '12', days: 31 },
];

function stripAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const MONTH_NAME_TO_NUM: Record<string, string> = Object.fromEntries(
  MONTHS_FR.map((m) => [stripAccents(m.name).toLowerCase(), m.num])
);

export function createDefaultBirthdaysTemplate(): string {
  return MONTHS_FR.map((m) => {
    const lines = [`${m.name}:`];
    for (let d = 1; d <= m.days; d++) {
      lines.push(`${String(d).padStart(2, '0')}: `);
    }
    return lines.join('\n');
  }).join('\n\n');
}

export function parseBirthdays(text: string): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  if (!text || typeof text !== 'string') return map;

  let currentMonth: string | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    // Month heading e.g. "Janvier:" or "Février"
    const monthCandidate = stripAccents(line.replace(/:$/, '').trim()).toLowerCase();
    if (MONTH_NAME_TO_NUM[monthCandidate]) {
      currentMonth = MONTH_NAME_TO_NUM[monthCandidate];
      continue;
    }

    if (!currentMonth) continue;

    // Day line e.g. "02: Marie, Paul"
    const dayMatch = line.match(/^(\d{1,2})\s*[:\-]\s*(.+)$/);
    if (!dayMatch) continue;
    const dayNum = Number(dayMatch[1]);
    if (dayNum < 1 || dayNum > 31) continue;
    const names = dayMatch[2]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== '(entrer un prénom)');
    if (names.length === 0) continue;

    const mmdd = `${currentMonth}-${String(dayNum).padStart(2, '0')}`;
    map[mmdd] = map[mmdd] ? [...map[mmdd], ...names] : names;
  }

  return map;
}

export function getBirthdaysForDate(
  dateKey: string,
  birthdaysMap: Record<string, string[]>
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];
  const mmdd = dateKey.slice(5);
  return birthdaysMap[mmdd] || [];
}

export function countBirthdays(birthdaysMap: Record<string, string[]>): number {
  let total = 0;
  for (const names of Object.values(birthdaysMap)) {
    total += names.length;
  }
  return total;
}

const BIRTHDAY_MD_BLOCK_REGEX =
  /^>[ \t]*(?:🎂[ \t]*\*\*Anniversaires?(?:[ \t]+du[ \t]+jour)?[ \t]*:\*\*.*|\[!(?:birthday|anniversaire)\][ \t]*.*)\r?\n?/gim;

export function formatBirthdayMarkdownLine(names: string[]): string {
  const label = names.length > 1 ? 'Anniversaires du jour' : 'Anniversaire du jour';
  return `> 🎂 **${label} :** ${names.join(', ')}`;
}

export function syncBirthdayBlockInMarkdown(
  content: string,
  dateKey: string,
  birthdaysMap: Record<string, string[]>
): string {
  if (typeof content !== 'string') content = '';
  const names = getBirthdaysForDate(dateKey, birthdaysMap);
  const fmMatch = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  const frontmatter = fmMatch ? fmMatch[0] : '';
  const body = fmMatch ? content.slice(frontmatter.length) : content;

  const cleanedBody = body
    .replace(BIRTHDAY_MD_BLOCK_REGEX, '')
    .replace(/^\r?\n+/, '');

  if (names.length === 0) {
    if (!frontmatter) return cleanedBody;
    return cleanedBody ? `${frontmatter}\n${cleanedBody}` : frontmatter;
  }

  const line = formatBirthdayMarkdownLine(names);
  if (!frontmatter) {
    return cleanedBody ? `${line}\n\n${cleanedBody}` : `${line}\n`;
  }
  const fmClean = frontmatter.endsWith('\n') ? frontmatter : `${frontmatter}\n`;
  return cleanedBody ? `${fmClean}\n${line}\n\n${cleanedBody}` : `${fmClean}\n${line}\n`;
}

export function enhanceBirthdayCallouts(rootEl: HTMLElement): void {
  const cakeSvg =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-800 dark:text-amber-200"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/></svg>';

  rootEl.querySelectorAll('blockquote').forEach((bq) => {
    const rawText = (bq.textContent || '').trim();
    let namesText = '';

    const emojiMatch = rawText.match(/^🎂\s*Anniversaires?(?:\s+du\s+jour)?\s*:\s*(.+)$/i);
    const calloutMatch = rawText.match(/^\[!(?:birthday|anniversaire)\]\s*(?:🎂\s*)?(?:Anniversaires?(?:\s+du\s+jour)?\s*:\s*)?(.+)$/i);

    if (emojiMatch) namesText = emojiMatch[1].trim();
    else if (calloutMatch) namesText = calloutMatch[1].trim();
    if (!namesText) return;

    const isPlural = namesText.includes(',');
    const card = document.createElement('div');
    card.className =
      'my-4 px-4 py-3 rounded-2xl bg-amber-300/35 dark:bg-amber-400/20 border border-amber-400/65 dark:border-amber-300/45 backdrop-blur-md flex items-center gap-3 text-amber-950 dark:text-amber-100 shadow-sm';

    const iconWrap = document.createElement('span');
    iconWrap.className =
      'w-8 h-8 rounded-xl bg-amber-400/50 dark:bg-amber-400/30 flex items-center justify-center flex-shrink-0';
    iconWrap.innerHTML = cakeSvg;

    const textWrap = document.createElement('div');
    textWrap.className = 'min-w-0';

    const labelEl = document.createElement('p');
    labelEl.className = 'text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300';
    labelEl.textContent = isPlural ? 'Anniversaires du jour' : 'Anniversaire du jour';

    const namesEl = document.createElement('p');
    namesEl.className = 'text-sm font-semibold truncate';
    namesEl.textContent = namesText;

    textWrap.appendChild(labelEl);
    textWrap.appendChild(namesEl);
    card.appendChild(iconWrap);
    card.appendChild(textWrap);
    bq.replaceWith(card);
  });
}

const WEEKDAY_TAG_TO_JS_DAY: Record<string, number[]> = {
  dimanche: [0],
  lundi: [1],
  mardi: [2],
  mercredi: [3],
  jeudi: [4],
  vendredi: [5],
  samedi: [6],
  semaine: [1, 2, 3, 4, 5],
  weekend: [0, 6],
  'week-end': [0, 6],
};

const WEEKDAY_TAG_REGEX =
  /(^|[\s(])#(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|semaine|week-?end)(?=$|[\s).,;:!?])/gi;

export function filterTemplateByWeekday(template: string, dateKey: string): string {
  if (!template || typeof template !== 'string') return template;
  const jsDay = parseDateKey(dateKey).getDay();

  const lines = template.split(/\r?\n/);
  const kept: string[] = [];

  for (const line of lines) {
    const matchedDays: number[] = [];
    let match: RegExpExecArray | null;
    WEEKDAY_TAG_REGEX.lastIndex = 0;
    while ((match = WEEKDAY_TAG_REGEX.exec(line)) !== null) {
      const tag = match[2].toLowerCase();
      const days = WEEKDAY_TAG_TO_JS_DAY[tag];
      if (days) matchedDays.push(...days);
    }

    if (matchedDays.length === 0) {
      kept.push(line);
      continue;
    }

    if (matchedDays.includes(jsDay)) {
      const cleaned = line
        .replace(WEEKDAY_TAG_REGEX, '$1')
        .replace(/[ \t]{2,}/g, ' ')
        .trimEnd();
      kept.push(cleaned);
    }
  }

  return kept.join('\n').replace(/\n{3,}/g, '\n\n');
}

export interface MarkdownTask {
  index: number;
  text: string;
  checked: boolean;
}

export const TEMPLATE_TAG_SUGGESTIONS = [
  '#lundi',
  '#mardi',
  '#mercredi',
  '#jeudi',
  '#vendredi',
  '#samedi',
  '#dimanche',
  '#semaine',
  '#weekend',
  '#recurrent',
] as const;

const RECURRENT_TAG_REGEX = /(^|[\s(])#r[eé]current(?=$|[\s).,;:!?])/i;

export function extractTasksFromMarkdown(content: string): MarkdownTask[] {
  if (!content || typeof content !== 'string') return [];
  const tasks: MarkdownTask[] = [];
  const regex = /^\s*[-*]\s+\[([ xX])\]\s*(.*)$/gm;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(content)) !== null) {
    const text = match[2].trim();
    const checked = match[1].toLowerCase() === 'x';
    if (text.length > 0 && !RECURRENT_TAG_REGEX.test(text)) {
      tasks.push({ index: idx, text, checked });
    }
    idx++;
  }
  return tasks;
}

export function applyTemplateVariables(template: string, dateKey: string): string {
  const d = parseDateKey(dateKey);
  const yearFull = String(d.getFullYear());
  const yearShort = yearFull.slice(-2);
  const monthNum = String(d.getMonth() + 1);
  const monthPad = monthNum.padStart(2, '0');
  const dayNum = String(d.getDate());
  const dayPad = dayNum.padStart(2, '0');
  const weekdayLong = d.toLocaleDateString('fr-FR', { weekday: 'long' });
  const weekdayShort = d.toLocaleDateString('fr-FR', { weekday: 'short' });
  const monthLong = d.toLocaleDateString('fr-FR', { month: 'long' });
  const monthShort = d.toLocaleDateString('fr-FR', { month: 'short' });
  const longFR = formatFrenchLongDate(dateKey);

  const formatWithPattern = (pattern: string): string => {
    const trimmed = pattern.trim();
    if (trimmed.toLowerCase() === 'long') return longFR;
    const tokenMap: Record<string, string> = {
      YYYY: yearFull,
      YY: yearShort,
      MMMM: monthLong,
      MMM: monthShort,
      MM: monthPad,
      M: monthNum,
      dddd: weekdayLong,
      ddd: weekdayShort,
      DD: dayPad,
      D: dayNum,
    };
    const result = trimmed.replace(/YYYY|YY|MMMM|MMM|MM|M|dddd|ddd|DD|D/g, (t) => tokenMap[t] ?? t);
    if (trimmed.startsWith('dddd') && result.length > 0) {
      return result.charAt(0).toUpperCase() + result.slice(1);
    }
    return result;
  };

  return template
    .replace(/\{\{\s*date\s*:\s*([^}]+?)\s*\}\}/gi, (_, fmt: string) => formatWithPattern(fmt))
    .replace(/\{\{\s*date_fr\s*\}\}/gi, longFR)
    .replace(/\{\{\s*date\s*\}\}/gi, dateKey)
    .replace(/\{\{\s*title\s*\}\}/gi, dateKey)
    .replace(/\{\{\s*year\s*\}\}/gi, yearFull)
    .replace(/\{\{\s*month\s*\}\}/gi, monthPad)
    .replace(/\{\{\s*day\s*\}\}/gi, dayPad)
    .replace(/\{\{\s*weekday\s*\}\}/gi, weekdayLong);
}

export function defaultTemplate(dateKey: string, customTemplate?: string): string {
  if (typeof customTemplate === 'string' && customTemplate.trim().length > 0) {
    const filtered = filterTemplateByWeekday(customTemplate, dateKey);
    return applyTemplateVariables(filtered, dateKey);
  }
  return `---\ndate: ${dateKey}\ntags:\n  - daily\n---\n\n# ${formatFrenchLongDate(dateKey)}\n\n## Mes tâches\n\n- [ ] \n`;
}

function sanitizeNotesMap(rawNotes: unknown): Record<string, NoteRecord> {
  const cleanNotes: Record<string, NoteRecord> = {};
  if (!rawNotes || typeof rawNotes !== 'object' || Array.isArray(rawNotes)) {
    return cleanNotes;
  }
  for (const [k, v] of Object.entries(rawNotes as Record<string, unknown>)) {
    if (typeof v === 'string') {
      cleanNotes[k] = { content: v, updatedAt: new Date().toISOString() };
    } else if (v && typeof v === 'object') {
      const rec = v as Partial<NoteRecord>;
      cleanNotes[k] = {
        content: typeof rec.content === 'string' ? rec.content : '',
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
      };
    }
  }
  return cleanNotes;
}

export function createFreeNoteId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function slugifyFilename(title: string): string {
  const cleaned = (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return cleaned || 'note';
}

export function getFreeNoteFilename(title: string): string {
  return `${slugifyFilename(title)}.md`;
}

function sanitizeFreeNotesMap(rawFreeNotes: unknown): Record<string, FreeNoteRecord> {
  const clean: Record<string, FreeNoteRecord> = {};
  if (!rawFreeNotes || typeof rawFreeNotes !== 'object' || Array.isArray(rawFreeNotes)) {
    return clean;
  }
  const validColors = new Set<string>(FREE_NOTE_COLORS.map((c) => c.id));
  const nowIso = new Date().toISOString();
  for (const [k, v] of Object.entries(rawFreeNotes as Record<string, unknown>)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const rec = v as Partial<FreeNoteRecord>;
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : k;
    const title = typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : 'Nouvelle note';
    const content = typeof rec.content === 'string' ? rec.content : '';
    const icon = typeof rec.icon === 'string' && rec.icon.trim() ? rec.icon.trim().slice(0, 8) : undefined;
    const color =
      typeof rec.color === 'string' && validColors.has(rec.color) && rec.color !== 'default'
        ? (rec.color as FreeNoteColorId)
        : undefined;
    const updatedAt = typeof rec.updatedAt === 'string' ? rec.updatedAt : nowIso;
    const createdAt = typeof rec.createdAt === 'string' ? rec.createdAt : updatedAt;
    clean[id] = {
      id,
      title,
      content,
      ...(icon ? { icon } : {}),
      ...(color ? { color } : {}),
      createdAt,
      updatedAt,
    };
  }
  return clean;
}

export function buildBackupJson(
  state: LunaState,
  backgroundDataUrl?: string
): string {
  const payload: LunaBackupPayload = {
    app: 'LunaMD',
    version: 2,
    exportedAt: new Date().toISOString(),
    templateName: state.templateName || DEFAULT_TEMPLATE_NAME,
    template: state.template || '',
    ...(state.templateUpdatedAt ? { templateUpdatedAt: state.templateUpdatedAt } : {}),
    birthdays: state.birthdays || createDefaultBirthdaysTemplate(),
    ...(state.birthdaysUpdatedAt ? { birthdaysUpdatedAt: state.birthdaysUpdatedAt } : {}),
    ...(state.backgroundMeta ? { backgroundMeta: state.backgroundMeta } : {}),
    ...(backgroundDataUrl ? { backgroundDataUrl } : {}),
    notifications: sanitizeNotificationSettings(state.notifications),
    notes: sanitizeNotesMap(state.notes),
    freeNotes: sanitizeFreeNotesMap(state.freeNotes),
  };
  return JSON.stringify(payload, null, 2);
}

function sanitizeBackgroundMeta(raw: unknown): BackgroundMeta | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Partial<BackgroundMeta>;
  if (typeof obj.filename !== 'string' || !obj.filename.trim()) return undefined;
  const opacity =
    typeof obj.opacity === 'number' && !Number.isNaN(obj.opacity)
      ? Math.min(1, Math.max(0.05, obj.opacity))
      : 0.35;
  const blur =
    typeof obj.blur === 'number' && !Number.isNaN(obj.blur)
      ? Math.min(24, Math.max(0, obj.blur))
      : 2;
  return {
    filename: obj.filename.trim(),
    mimeType: typeof obj.mimeType === 'string' && obj.mimeType.trim() ? obj.mimeType : 'image/png',
    opacity,
    blur,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function parseBackupJson(rawText: string): {
  notes: Record<string, NoteRecord>;
  freeNotes?: Record<string, FreeNoteRecord>;
  templateName?: string;
  template?: string;
  templateUpdatedAt?: string;
  birthdays?: string;
  birthdaysUpdatedAt?: string;
  backgroundMeta?: BackgroundMeta;
  backgroundDataUrl?: string;
  notifications?: NotificationSettings;
} | null {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (!obj.notes || typeof obj.notes !== 'object' || Array.isArray(obj.notes)) {
      return null;
    }
    const notes = sanitizeNotesMap(obj.notes);
    const freeNotes =
      obj.freeNotes && typeof obj.freeNotes === 'object' && !Array.isArray(obj.freeNotes)
        ? sanitizeFreeNotesMap(obj.freeNotes)
        : undefined;
    const backgroundMeta = sanitizeBackgroundMeta(obj.backgroundMeta);
    const notifications =
      obj.notifications && typeof obj.notifications === 'object'
        ? sanitizeNotificationSettings(obj.notifications)
        : undefined;
    return {
      notes,
      ...(freeNotes !== undefined ? { freeNotes } : {}),
      ...(typeof obj.templateName === 'string' && obj.templateName.trim()
        ? { templateName: obj.templateName.trim() }
        : {}),
      ...(typeof obj.template === 'string' ? { template: obj.template } : {}),
      ...(typeof obj.templateUpdatedAt === 'string'
        ? { templateUpdatedAt: obj.templateUpdatedAt }
        : {}),
      ...(typeof obj.birthdays === 'string' ? { birthdays: obj.birthdays } : {}),
      ...(typeof obj.birthdaysUpdatedAt === 'string'
        ? { birthdaysUpdatedAt: obj.birthdaysUpdatedAt }
        : {}),
      ...(backgroundMeta ? { backgroundMeta } : {}),
      ...(typeof obj.backgroundDataUrl === 'string' && obj.backgroundDataUrl.startsWith('data:')
        ? { backgroundDataUrl: obj.backgroundDataUrl }
        : {}),
      ...(notifications ? { notifications } : {}),
    };
  } catch {
    return null;
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(isoString?: string): { dosTime: number; dosDate: number } {
  const parsed = isoString ? new Date(isoString) : new Date();
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  const dosDate = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  return { dosTime, dosDate };
}

export interface ZipEntryInput {
  name: string;
  content: string | Uint8Array;
  updatedAt?: string;
}

export function createZipBlob(entries: ZipEntryInput[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const safeName = entry.name.replace(/^\/+/, '');
    const nameBytes = encoder.encode(safeName);
    const dataBytes =
      typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const checksum = crc32(dataBytes);
    const { dosTime, dosDate } = toDosDateTime(entry.updatedAt);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, endRecord] as BlobPart[], {
    type: 'application/zip',
  });
}

export interface ZipBackgroundInput {
  filename: string;
  bytes: Uint8Array;
  dataUrl?: string;
  updatedAt?: string;
}

export function buildNotesZipBlob(
  state: LunaState,
  background?: ZipBackgroundInput
): {
  blob: Blob;
  count: number;
  freeNotesCount: number;
  exportedAt: string;
} {
  const exportedAt = new Date().toISOString();
  const todayKey = getTodayKey();
  const entries: ZipEntryInput[] = [];

  // 1. Sauvegarde JSON complète
  entries.push({
    name: `sauvegarde/lunamd-backup-${todayKey}.json`,
    content: buildBackupJson(state, background?.dataUrl),
    updatedAt: exportedAt,
  });

  // 2. Modèle (.md) — personnalisé ou modèle par défaut si vide
  const templateFilename = (state.templateName || DEFAULT_TEMPLATE_NAME).replace(/^\/+/, '');
  const templateContent =
    state.template && state.template.trim().length > 0
      ? state.template
      : `---\ndate: {{date}}\ntags:\n  - daily\n---\n\n# {{date:dddd DD MMMM YYYY}}\n\n## Mes tâches\n\n- [ ] \n`;
  entries.push({
    name: `modele/${templateFilename}`,
    content: templateContent,
    updatedAt: state.templateUpdatedAt || exportedAt,
  });

  // 3. Anniversaires (.md)
  entries.push({
    name: `anniversaires/${DEFAULT_BIRTHDAYS_NAME}`,
    content: state.birthdays || createDefaultBirthdaysTemplate(),
    updatedAt: state.birthdaysUpdatedAt || exportedAt,
  });

  // 4. Fond d'écran personnalisé (image / GIF binaire)
  if (background && background.bytes.length > 0) {
    const safeBgName = background.filename.replace(/^[\\/]+/, '').replace(/[\\/]+/g, '_') || 'background';
    entries.push({
      name: `fond-ecran/${safeBgName}`,
      content: background.bytes,
      updatedAt: background.updatedAt || exportedAt,
    });
  }

  // 5. Toutes les notes quotidiennes .md rangées par année (avec encadré anniversaire synchronisé)
  const birthdaysMap = parseBirthdays(state.birthdays || '');
  const sortedKeys = Object.keys(state.notes).sort((a, b) => a.localeCompare(b));
  for (const key of sortedKeys) {
    const note = state.notes[key];
    const yearMatch = key.match(/^(\d{4})-\d{2}-\d{2}$/);
    const folder = yearMatch ? `notes/${yearMatch[1]}` : 'notes/autres';
    const noteContent = yearMatch
      ? syncBirthdayBlockInMarkdown(note?.content || '', key, birthdaysMap)
      : note?.content || '';
    entries.push({
      name: `${folder}/${key}.md`,
      content: noteContent,
      updatedAt: note?.updatedAt,
    });
  }

  // 6. Prises de notes libres (.md) dans un dossier dédié
  const freeNotesList = Object.values(state.freeNotes || {}).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
  const usedSlugs = new Set<string>();
  for (const fn of freeNotesList) {
    const base = slugifyFilename(fn.title);
    let slug = base;
    let suffix = 2;
    while (usedSlugs.has(slug.toLowerCase())) {
      slug = `${base}-${suffix++}`;
    }
    usedSlugs.add(slug.toLowerCase());
    entries.push({
      name: `prises-de-notes/${slug}.md`,
      content: fn.content || '',
      updatedAt: fn.updatedAt || exportedAt,
    });
  }

  return {
    blob: createZipBlob(entries),
    count: sortedKeys.length,
    freeNotesCount: freeNotesList.length,
    exportedAt,
  };
}

export function loadLunaState(): LunaState {
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;

  const fallback: LunaState = {
    notes: {},
    freeNotes: {},
    darkMode: prefersDark,
    templateName: DEFAULT_TEMPLATE_NAME,
    template: '',
    birthdays: createDefaultBirthdaysTemplate(),
    notifications: { ...DEFAULT_NOTIFICATION_SETTINGS },
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback;
    }
    const obj = parsed as Partial<LunaState>;
    const backgroundMeta = sanitizeBackgroundMeta(obj.backgroundMeta);
    return {
      notes: sanitizeNotesMap(obj.notes),
      freeNotes: sanitizeFreeNotesMap(obj.freeNotes),
      darkMode: typeof obj.darkMode === 'boolean' ? obj.darkMode : prefersDark,
      templateName:
        typeof obj.templateName === 'string' && obj.templateName.trim()
          ? obj.templateName.trim()
          : DEFAULT_TEMPLATE_NAME,
      template: typeof obj.template === 'string' ? obj.template : '',
      ...(typeof obj.templateUpdatedAt === 'string'
        ? { templateUpdatedAt: obj.templateUpdatedAt }
        : {}),
      birthdays:
        typeof obj.birthdays === 'string' && obj.birthdays.trim()
          ? obj.birthdays
          : createDefaultBirthdaysTemplate(),
      ...(typeof obj.birthdaysUpdatedAt === 'string'
        ? { birthdaysUpdatedAt: obj.birthdaysUpdatedAt }
        : {}),
      ...(backgroundMeta ? { backgroundMeta } : {}),
      notifications: sanitizeNotificationSettings(obj.notifications),
      ...(typeof obj.lastBackupAt === 'string' ? { lastBackupAt: obj.lastBackupAt } : {}),
    };
  } catch {
    return fallback;
  }
}

export function saveLunaState(next: LunaState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function parseFrontmatter(md: string): {
  props: Record<string, string | string[]>;
  body: string;
} {
  if (typeof md !== 'string') return { props: {}, body: '' };
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { props: {}, body: md };

  const yaml = match[1];
  const body = md.slice(match[0].length);
  const props: Record<string, string | string[]> = {};
  const lines = yaml.split(/\r?\n/);
  let currentKey: string | null = null;

  for (const line of lines) {
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey) {
      if (!Array.isArray(props[currentKey])) props[currentKey] = [];
      (props[currentKey] as string[]).push(listMatch[1].trim());
      continue;
    }
    const kvMatch = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kvMatch) {
      currentKey = kvMatch[1].trim();
      const val = kvMatch[2].trim();
      if (!val) {
        props[currentKey] = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        props[currentKey] = val
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      } else {
        props[currentKey] = val;
      }
    }
  }
  return { props, body };
}

export function toggleCheckboxInMarkdown(content: string, targetIndex: number): string {
  let count = 0;
  return content.replace(/^(\s*[-*]\s+)\[([ xX])\]/gm, (match, prefix: string, stateChar: string) => {
    if (count === targetIndex) {
      count++;
      const nextChar = stateChar.toLowerCase() === 'x' ? ' ' : 'x';
      return `${prefix}[${nextChar}]`;
    }
    count++;
    return match;
  });
}

const ALLOWED_FORMAT_CLASSES = new Set([
  'hl-amber',
  'hl-emerald',
  'hl-sky',
  'hl-violet',
  'hl-rose',
  'tc-emerald',
  'tc-sky',
  'tc-violet',
  'tc-amber',
  'tc-orange',
  'tc-rose',
  'align-left',
  'align-center',
  'align-right',
]);

export function sanitizeMarkdownHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  const blocked = ['script', 'iframe', 'object', 'embed', 'style', 'link', 'meta', 'form'];
  for (const tag of blocked) {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  }
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith('on') || name === 'style') {
        el.removeAttribute(attr.name);
      } else if (name === 'class') {
        const kept = attr.value
          .split(/\s+/)
          .filter((cls) => ALLOWED_FORMAT_CLASSES.has(cls));
        if (kept.length > 0) el.setAttribute('class', kept.join(' '));
        else el.removeAttribute('class');
      } else if (
        (name === 'href' || name === 'src') &&
        (value.startsWith('javascript:') ||
          value.startsWith('vbscript:') ||
          value.startsWith('data:'))
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

function preprocessMarkdownFormatting(body: string): string {
  // Temporarily protect fenced code blocks and inline code
  const placeholders: string[] = [];
  const protect = (match: string) => {
    const idx = placeholders.push(match) - 1;
    return `\u0000CODE${idx}\u0000`;
  };

  let out = body
    .replace(/```[\s\S]*?```/g, protect)
    .replace(/`[^`\n]+`/g, protect);

  // Support ==highlight== Markdown syntax
  out = out.replace(/==([^=\n](?:[^=\n]*?[^=\n])?)==/g, '<mark class="hl-amber">$1</mark>');

  // Ensure alignment <div> tags allow inner Markdown to parse nicely
  out = out.replace(
    /<div class="(align-(?:left|center|right))">([\s\S]*?)<\/div>/gi,
    (_m, cls: string, inner: string) => `<div class="${cls}">\n\n${inner.trim()}\n\n</div>`
  );

  // Restore protected code spans/blocks
  out = out.replace(/\u0000CODE(\d+)\u0000/g, (_m, idxStr: string) => placeholders[Number(idxStr)] || '');
  return out;
}

export function renderMarkdownSafe(body: string): string {
  try {
    const prepared = preprocessMarkdownFormatting(typeof body === 'string' ? body : '');
    const raw = marked.parse(prepared, {
      gfm: true,
      breaks: true,
      async: false,
    });
    return sanitizeMarkdownHtml(typeof raw === 'string' ? raw : '');
  } catch (err) {
    console.error('Markdown render error:', err);
    return String(body || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
  }
}

const CALLOUT_META: Record<string, { label: string; icon: string; cls: string }> = {
  box: { label: '', icon: '', cls: 'luna-callout-box' },
  note: { label: 'Note', icon: 'ℹ️', cls: 'luna-callout-note' },
  info: { label: 'Info', icon: 'ℹ️', cls: 'luna-callout-note' },
  tip: { label: 'Astuce', icon: '💡', cls: 'luna-callout-tip' },
  warn: { label: 'Important', icon: '⚠️', cls: 'luna-callout-warn' },
  warning: { label: 'Attention', icon: '⚠️', cls: 'luna-callout-warn' },
  love: { label: 'Coup de cœur', icon: '❤️', cls: 'luna-callout-love' },
  star: { label: 'Favori', icon: '⭐', cls: 'luna-callout-star' },
};

export function enhanceCalloutBlocks(rootEl: HTMLElement): void {
  rootEl.querySelectorAll('blockquote').forEach((bq) => {
    const firstP = bq.querySelector('p');
    if (!firstP) return;
    const rawHtml = firstP.innerHTML.trim();
    const match = rawHtml.match(/^\[!(box|note|info|tip|warn|warning|love|star)\](?:[ \t]*([^\n<]*))?(?:<br\s*\/?>\s*([\s\S]*))?$/i);
    if (!match) return;

    const typeKey = match[1].toLowerCase();
    const meta = CALLOUT_META[typeKey] || CALLOUT_META.box;
    const customTitle = (match[2] || '').trim();
    const restOfFirstP = (match[3] || '').trim();

    const card = document.createElement('div');
    card.className = `luna-callout ${meta.cls}`;

    const titleText = customTitle || meta.label;
    if (titleText || meta.icon) {
      const header = document.createElement('div');
      header.className = 'luna-callout-title';
      header.textContent = meta.icon ? `${meta.icon} ${titleText}`.trim() : titleText;
      card.appendChild(header);
    }

    const body = document.createElement('div');
    body.className = 'luna-callout-body';

    if (restOfFirstP) {
      const p = document.createElement('p');
      p.innerHTML = restOfFirstP;
      body.appendChild(p);
    }

    let next = firstP.nextSibling;
    while (next) {
      const toMove = next;
      next = next.nextSibling;
      body.appendChild(toMove);
    }

    if (body.childNodes.length > 0) {
      card.appendChild(body);
    }

    bq.replaceWith(card);
  });
}

export function highlightInlineTags(rootEl: HTMLElement, options?: { hide?: boolean }): void {
  const hide = Boolean(options?.hide);
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const parent = current.parentElement;
    if (!parent) continue;
    if (parent.closest('a, code, pre, script, style')) continue;
    if (/(^|[\s(])#[a-zA-ZÀ-ÿ0-9_-]+/.test(current.nodeValue || '')) {
      nodes.push(current as Text);
    }
  }
  const tagRegex = /(^|[\s(])#([a-zA-ZÀ-ÿ0-9_-]+)/g;
  nodes.forEach((textNode) => {
    const text = textNode.nodeValue || '';
    if (hide) {
      const cleaned = text
        .replace(tagRegex, (_m, prefix: string) => (prefix === '(' ? '(' : ' '))
        .replace(/\(\s*\)/g, '')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/[ \t]+([.,;:!?])/g, '$1')
        .replace(/,[ \t]*([.!?])/g, '$1')
        .trimEnd();
      textNode.nodeValue = text.startsWith(' ') && cleaned ? ` ${cleaned.trimStart()}` : cleaned.trimStart();
      return;
    }
    const frag = document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    tagRegex.lastIndex = 0;
    while ((match = tagRegex.exec(text)) !== null) {
      const prefix = match[1];
      const tagName = match[2];
      const startIdx = match.index;
      if (startIdx > lastIndex) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex, startIdx)));
      }
      if (prefix) frag.appendChild(document.createTextNode(prefix));
      const span = document.createElement('span');
      span.className = 'luna-tag';
      span.textContent = `#${tagName}`;
      frag.appendChild(span);
      lastIndex = startIdx + match[0].length;
    }
    if (lastIndex < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
    textNode.replaceWith(frag);
  });
}
