import { marked } from 'marked';

export interface NoteRecord {
  content: string;
  updatedAt: string;
}

export interface LunaState {
  notes: Record<string, NoteRecord>;
  darkMode: boolean;
  templateName: string;
  template: string;
  templateUpdatedAt?: string;
  lastBackupAt?: string;
}

export interface LunaBackupPayload {
  app: 'LunaMD';
  version: 1;
  exportedAt: string;
  templateName: string;
  template: string;
  templateUpdatedAt?: string;
  notes: Record<string, NoteRecord>;
}

export const STORAGE_KEY = 'lunamd_v1_data';
export const DEFAULT_TEMPLATE_NAME = '0. Modèle.md';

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
    return applyTemplateVariables(customTemplate, dateKey);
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

export function buildBackupJson(state: LunaState): string {
  const payload: LunaBackupPayload = {
    app: 'LunaMD',
    version: 1,
    exportedAt: new Date().toISOString(),
    templateName: state.templateName || DEFAULT_TEMPLATE_NAME,
    template: state.template || '',
    ...(state.templateUpdatedAt ? { templateUpdatedAt: state.templateUpdatedAt } : {}),
    notes: sanitizeNotesMap(state.notes),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): {
  notes: Record<string, NoteRecord>;
  templateName?: string;
  template?: string;
  templateUpdatedAt?: string;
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
    return {
      notes,
      ...(typeof obj.templateName === 'string' && obj.templateName.trim()
        ? { templateName: obj.templateName.trim() }
        : {}),
      ...(typeof obj.template === 'string' ? { template: obj.template } : {}),
      ...(typeof obj.templateUpdatedAt === 'string'
        ? { templateUpdatedAt: obj.templateUpdatedAt }
        : {}),
    };
  } catch {
    return null;
  }
}

export function loadLunaState(): LunaState {
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;

  const fallback: LunaState = {
    notes: {},
    darkMode: prefersDark,
    templateName: DEFAULT_TEMPLATE_NAME,
    template: '',
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback;
    }
    const obj = parsed as Partial<LunaState>;
    return {
      notes: sanitizeNotesMap(obj.notes),
      darkMode: typeof obj.darkMode === 'boolean' ? obj.darkMode : prefersDark,
      templateName:
        typeof obj.templateName === 'string' && obj.templateName.trim()
          ? obj.templateName.trim()
          : DEFAULT_TEMPLATE_NAME,
      template: typeof obj.template === 'string' ? obj.template : '',
      ...(typeof obj.templateUpdatedAt === 'string'
        ? { templateUpdatedAt: obj.templateUpdatedAt }
        : {}),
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
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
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

export function renderMarkdownSafe(body: string): string {
  try {
    const raw = marked.parse(typeof body === 'string' ? body : '', {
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

export function highlightInlineTags(rootEl: HTMLElement): void {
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
