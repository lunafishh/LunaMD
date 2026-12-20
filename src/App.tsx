import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Menu,
  Moon,
  Pencil,
  Search,
  Settings,
  Share2,
  Sun,
  Tag,
  X,
} from 'lucide-react';
import {
  DEFAULT_TEMPLATE_NAME,
  buildBackupJson,
  buildNotesZipBlob,
  defaultTemplate,
  formatDateKey,
  formatShortFR,
  formatSidebarDate,
  getTodayKey,
  highlightInlineTags,
  isTemplateFilename,
  loadLunaState,
  parseBackupJson,
  parseDateKey,
  parseFrontmatter,
  renderMarkdownSafe,
  saveLunaState,
  toggleCheckboxInMarkdown,
  type LunaState,
  type NoteRecord,
} from './lib/luna';
import { SettingsModal, type BackupImportMode } from './components/SettingsModal';

interface ToastItem {
  id: number;
  message: string;
}

export default function App() {
  const [state, setState] = useState<LunaState>(() => {
    const initial = loadLunaState();
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get('date');
    const startKey = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : getTodayKey();
    if (!initial.notes[startKey]) {
      initial.notes[startKey] = {
        content: defaultTemplate(startKey, initial.template),
        updatedAt: new Date().toISOString(),
      };
      saveLunaState(initial);
    }
    return initial;
  });

  const [activeDate, setActiveDate] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get('date');
    return paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : getTodayKey();
  });

  const [isEditing, setIsEditing] = useState(false);
  const [isTemplateMode, setIsTemplateMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [saveLabel, setSaveLabel] = useState('Sauvegardé');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyContainerRef = useRef<HTMLDivElement | null>(null);
  const toastIdRef = useRef(1);

  const showToast = useCallback((message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev, { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  const persistState = useCallback(
    (updater: (prev: LunaState) => LunaState) => {
      setState((prev) => {
        const next = updater(prev);
        if (!saveLunaState(next)) {
          showToast('Stockage local plein');
        }
        return next;
      });
    },
    [showToast]
  );

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode);
  }, [state.darkMode]);

  // Navigation
  const openDate = useCallback(
    (dateKey: string) => {
      setIsTemplateMode(false);
      setActiveDate(dateKey);
      persistState((prev) => {
        if (prev.notes[dateKey]) return prev;
        return {
          ...prev,
          notes: {
            ...prev.notes,
            [dateKey]: {
              content: defaultTemplate(dateKey, prev.template),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [persistState]
  );

  const goToToday = useCallback(() => {
    openDate(getTodayKey());
  }, [openDate]);

  const shiftDay = useCallback(
    (delta: number) => {
      const d = parseDateKey(activeDate);
      d.setDate(d.getDate() + delta);
      openDate(formatDateKey(d));
    },
    [activeDate, openDate]
  );

  // Toggle Lecture / Édition
  const toggleMode = useCallback(() => {
    setIsEditing((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => editorRef.current?.focus());
      }
      return next;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setSettingsOpen(false);
        toggleMode();
      } else if (mod && e.key === ',') {
        e.preventDefault();
        setSettingsOpen((prev) => !prev);
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSaveLabel('Sauvegardé');
        showToast('Sauvegardé localement');
      } else if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, showToast, toggleMode]);

  const handleEditorChange = (val: string) => {
    if (isTemplateMode) {
      persistState((prev) => ({
        ...prev,
        template: val,
        templateUpdatedAt: new Date().toISOString(),
      }));
      setSaveLabel('Sauvegardé');
      return;
    }
    persistState((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [activeDate]: {
          ...(prev.notes[activeDate] || { content: '', updatedAt: '' }),
          content: val,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
    setSaveLabel('Sauvegardé');
  };

  const insertSnippet = (before: string, after: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = editor.value.slice(start, end);
    editor.setRangeText(before + selected + after, start, end, 'end');
    editor.focus();
    handleEditorChange(editor.value);
  };

  const handleToggleTask = useCallback(
    (taskIndex: number) => {
      if (isTemplateMode) {
        persistState((prev) => ({
          ...prev,
          template: toggleCheckboxInMarkdown(prev.template || '', taskIndex),
          templateUpdatedAt: new Date().toISOString(),
        }));
        return;
      }
      persistState((prev) => {
        const existing = prev.notes[activeDate] || { content: '', updatedAt: '' };
        const updated = toggleCheckboxInMarkdown(existing.content || '', taskIndex);
        return {
          ...prev,
          notes: {
            ...prev.notes,
            [activeDate]: {
              ...existing,
              content: updated,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [activeDate, isTemplateMode, persistState]
  );

  // Sauvegarde JSON (export / import)
  const handleExportJson = useCallback(async () => {
    const exportedAt = new Date().toISOString();
    const json = buildBackupJson(stateRef.current);
    const filename = `lunamd-backup-${getTodayKey()}.json`;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const file = new File([blob], filename, { type: 'application/json' });

    persistState((prev) => ({ ...prev, lastBackupAt: exportedAt }));

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        showToast('Sauvegarde JSON exportée');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sauvegarde JSON exportée');
  }, [persistState, showToast]);

  const handleImportJson = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>, mode: BackupImportMode) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      let parsed;
      try {
        const raw = await file.text();
        parsed = parseBackupJson(raw);
      } catch {
        showToast('Impossible de lire le fichier JSON');
        return;
      }

      if (!parsed) {
        showToast('Fichier JSON invalide');
        return;
      }

      const incomingEntries = Object.entries(parsed.notes);
      let appliedCount = 0;

      if (mode === 'replace') {
        const nextNotes: Record<string, NoteRecord> = { ...parsed.notes };
        appliedCount = incomingEntries.length;
        const sortedKeys = Object.keys(nextNotes).sort((a, b) => b.localeCompare(a));
        const nextActive =
          nextNotes[activeDate] !== undefined
            ? activeDate
            : sortedKeys[0] || getTodayKey();
        const nextTemplate =
          parsed.template !== undefined ? parsed.template : stateRef.current.template;
        const nextTemplateName =
          parsed.templateName || stateRef.current.templateName || DEFAULT_TEMPLATE_NAME;

        if (!nextNotes[nextActive]) {
          nextNotes[nextActive] = {
            content: defaultTemplate(nextActive, nextTemplate),
            updatedAt: new Date().toISOString(),
          };
        }

        persistState((prev) => ({
          ...prev,
          notes: nextNotes,
          template: nextTemplate,
          templateName: nextTemplateName,
          ...(parsed.templateUpdatedAt
            ? { templateUpdatedAt: parsed.templateUpdatedAt }
            : {}),
        }));
        setIsTemplateMode(false);
        setActiveDate(nextActive);
        showToast(`Sauvegarde restaurée (${appliedCount} note(s))`);
        return;
      }

      // Mode fusion : conserve la version la plus récente pour chaque date
      persistState((prev) => {
        const nextNotes: Record<string, NoteRecord> = { ...prev.notes };
        for (const [dateKey, incoming] of incomingEntries) {
          const existing = nextNotes[dateKey];
          if (!existing) {
            nextNotes[dateKey] = incoming;
            appliedCount++;
          } else {
            const incomingMs = new Date(incoming.updatedAt).getTime();
            const existingMs = new Date(existing.updatedAt).getTime();
            if (
              !Number.isNaN(incomingMs) &&
              (Number.isNaN(existingMs) || incomingMs > existingMs)
            ) {
              nextNotes[dateKey] = incoming;
              appliedCount++;
            }
          }
        }

        let nextTemplate = prev.template;
        let nextTemplateName = prev.templateName;
        let nextTemplateUpdatedAt = prev.templateUpdatedAt;
        if (parsed.template !== undefined && parsed.template.trim().length > 0) {
          const localEmpty = !prev.template || !prev.template.trim();
          const incTplMs = parsed.templateUpdatedAt
            ? new Date(parsed.templateUpdatedAt).getTime()
            : 0;
          const locTplMs = prev.templateUpdatedAt
            ? new Date(prev.templateUpdatedAt).getTime()
            : 0;
          if (localEmpty || incTplMs > locTplMs) {
            nextTemplate = parsed.template;
            nextTemplateName = parsed.templateName || prev.templateName || DEFAULT_TEMPLATE_NAME;
            nextTemplateUpdatedAt = parsed.templateUpdatedAt || new Date().toISOString();
          }
        }

        return {
          ...prev,
          notes: nextNotes,
          template: nextTemplate,
          templateName: nextTemplateName,
          ...(nextTemplateUpdatedAt ? { templateUpdatedAt: nextTemplateUpdatedAt } : {}),
        };
      });

      showToast(
        appliedCount > 0
          ? `${appliedCount} note(s) importée(s) / mise(s) à jour`
          : 'Toutes les notes sont déjà à jour'
      );
    },
    [activeDate, persistState, showToast]
  );

  // Import / Export .md
  const handleImportMd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const updates: Record<string, NoteRecord> = {};
    const touched: string[] = [];
    let importedTemplate: { name: string; content: string } | null = null;

    for (const file of files) {
      const text = await file.text();
      if (isTemplateFilename(file.name, stateRef.current.templateName)) {
        importedTemplate = { name: file.name, content: text };
        continue;
      }
      const match = file.name.match(/(\d{4}-\d{2}-\d{2})/);
      const dateKey = match ? match[1] : activeDate;
      const existing = stateRef.current.notes[dateKey];
      updates[dateKey] = {
        ...existing,
        content: text,
        updatedAt: new Date().toISOString(),
      };
      touched.push(dateKey);
    }

    persistState((prev) => ({
      ...prev,
      notes: { ...prev.notes, ...updates },
      ...(importedTemplate
        ? {
            templateName: importedTemplate.name,
            template: importedTemplate.content,
            templateUpdatedAt: new Date().toISOString(),
          }
        : {}),
    }));
    e.target.value = '';
    if (importedTemplate && touched.length === 0) {
      showToast(`Modèle « ${importedTemplate.name} » importé`);
    } else if (importedTemplate) {
      showToast(`${touched.length} note(s) + modèle importés`);
    } else {
      showToast(`${files.length} fichier(s) .md importé(s)`);
    }
  };

  const exportCurrentMd = async () => {
    const filename = isTemplateMode
      ? state.templateName || DEFAULT_TEMPLATE_NAME
      : `${activeDate}.md`;
    const content = isTemplateMode
      ? state.template || ''
      : state.notes[activeDate]?.content || '';
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const file = new File([blob], filename, { type: 'text/markdown' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${filename} exporté`);
  };

  const handleExportAllZip = useCallback(async () => {
    const { blob, count } = buildNotesZipBlob(stateRef.current);
    if (count === 0) {
      showToast('Aucune note à exporter');
      return;
    }
    const filename = `lunamd-notes-${getTodayKey()}.zip`;
    const file = new File([blob], filename, { type: 'application/zip' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        showToast(`${count} fichier(s) exporté(s) en .zip`);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${count} fichier(s) exporté(s) en .zip`);
  }, [showToast]);

  // Template handlers
  const handleEditTemplate = useCallback(() => {
    persistState((prev) => {
      if (prev.template && prev.template.trim()) return prev;
      return {
        ...prev,
        template: `---\ndate: {{date}}\ntags:\n  - daily\n---\n\n# {{date:dddd DD MMMM YYYY}}\n\n## Mes tâches\n\n- [ ] \n`,
        templateUpdatedAt: new Date().toISOString(),
      };
    });
    setIsTemplateMode(true);
    setSettingsOpen(false);
    setDrawerOpen(false);
  }, [persistState]);

  const handleApplyTemplate = useCallback(() => {
    const content = defaultTemplate(activeDate, stateRef.current.template);
    persistState((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [activeDate]: {
          ...(prev.notes[activeDate] || { content: '', updatedAt: '' }),
          content,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
    setIsTemplateMode(false);
    setSettingsOpen(false);
    showToast(`Modèle appliqué à ${activeDate}`);
  }, [activeDate, persistState, showToast]);

  const handleRenameTemplate = useCallback(
    (newName: string) => {
      const cleaned = newName.trim() || DEFAULT_TEMPLATE_NAME;
      persistState((prev) => {
        if (cleaned === prev.templateName) return prev;
        return {
          ...prev,
          templateName: cleaned,
        };
      });
      showToast(`Modèle renommé en « ${cleaned} »`);
    },
    [persistState, showToast]
  );

  // Reading view content parsing & DOM enhancement
  const activeTemplateName = state.templateName || DEFAULT_TEMPLATE_NAME;
  const activeNoteContent = isTemplateMode
    ? state.template || ''
    : state.notes[activeDate]?.content || '';
  const { props: yamlProps, body: markdownBody } = useMemo(
    () => parseFrontmatter(activeNoteContent),
    [activeNoteContent]
  );
  const renderedHtml = useMemo(() => renderMarkdownSafe(markdownBody), [markdownBody]);

  useEffect(() => {
    if (isEditing) return;
    const container = bodyContainerRef.current;
    if (!container) return;

    container.innerHTML = renderedHtml;
    highlightInlineTags(container);

    let taskIdx = 0;
    container.querySelectorAll('li').forEach((li) => {
      const cb = li.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (!cb) return;
      const ul = li.parentElement;
      if (ul) ul.classList.add('luna-task-list');
      li.classList.add('luna-task-item');

      const checked = cb.checked;
      const currentIdx = taskIdx++;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', checked ? 'Marquer comme non fait' : 'Marquer comme fait');
      btn.className = `luna-checkbox ${checked ? 'checked' : ''}`;
      if (checked) {
        btn.innerHTML =
          '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      }
      btn.onclick = () => handleToggleTask(currentIdx);
      cb.replaceWith(btn);

      const textWrap = document.createElement('span');
      textWrap.className = `flex-1 min-w-0 ${checked ? 'luna-task-done' : ''}`;
      while (btn.nextSibling) {
        textWrap.appendChild(btn.nextSibling);
      }
      li.appendChild(textWrap);
    });

    container.querySelectorAll('a').forEach((a) => {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    });
  }, [handleToggleTask, isEditing, renderedHtml]);

  // Sidebar grouped by year
  const todayKey = getTodayKey();
  const notesCount = useMemo(() => Object.keys(state.notes).length, [state.notes]);
  const groupedNotes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const keys = Object.keys(state.notes).sort((a, b) => b.localeCompare(a));
    const filtered = keys.filter((k) => {
      if (!q) return true;
      const readableDate = formatSidebarDate(k).toLowerCase();
      return (
        k.includes(q) ||
        readableDate.includes(q) ||
        (state.notes[k]?.content || '').toLowerCase().includes(q)
      );
    });

    const grouped: Record<string, string[]> = {};
    for (const key of filtered) {
      const year = key.slice(0, 4);
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(key);
    }
    return Object.keys(grouped)
      .sort((a, b) => b.localeCompare(a))
      .map((year) => ({ year, keys: grouped[year] }));
  }, [searchQuery, state.notes]);

  const propEntries = Object.entries(yamlProps);

  return (
    <div className="h-[100dvh] flex overflow-hidden relative text-slate-900 dark:text-slate-100">
      {/* Gradients ambiants fluides */}
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-orb orb-1" />
        <div className="ambient-orb orb-2" />
        <div className="ambient-orb orb-3" />
      </div>

      {/* Backdrop mobile */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 bg-black/45 backdrop-blur-[3px] z-30 md:hidden"
        />
      )}

      {/* Barre latérale / Tiroir mobile */}
      <aside
        className={`glass-sidebar fixed md:static inset-y-0 left-0 z-40 w-72 flex flex-col transition-transform duration-200 ease-out safe-pt safe-pb ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Nom seul : aucune icône avant, aucun sous-titre dessous */}
        <div className="px-4 pt-4 pb-3 flex items-center justify-between">
          <h1 className="font-display font-bold text-base tracking-tight leading-none whitespace-nowrap">
            LunaMD
          </h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => persistState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
              title="Clair / Sombre"
              aria-label="Changer le thème"
              className="w-10 h-10 md:w-9 md:h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition"
            >
              {state.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Fermer le menu"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bouton Aujourd'hui */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => {
              goToToday();
              setDrawerOpen(false);
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold shadow-sm active:scale-[0.98] transition whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">Aujourd'hui ({formatSidebarDate(todayKey)})</span>
          </button>
        </div>

        {/* Recherche */}
        <div className="px-3 pb-2.5">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-3 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Chercher date, tag, texte..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-black/[0.045] dark:bg-white/[0.07] border border-transparent focus:border-emerald-500/45 focus:bg-white/80 dark:focus:bg-white/[0.11] outline-none transition placeholder:text-slate-500/80 dark:placeholder:text-slate-400/80"
            />
          </div>
        </div>

        {/* Liste des notes par année (sans extrait) */}
        <div className="flex-1 overflow-y-auto px-2.5 py-1 space-y-3">
          {groupedNotes.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Aucune note trouvée
            </div>
          ) : (
            groupedNotes.map(({ year, keys }) => (
              <div key={year} className="space-y-1">
                <div className="px-3 pt-1 pb-0.5 text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400 tabular-nums">
                  {year}
                </div>
                <div className="space-y-0.5">
                  {keys.map((key) => {
                    const isActive = !isTemplateMode && key === activeDate;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          openDate(key);
                          setDrawerOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-center justify-between gap-2 ${
                          isActive
                            ? 'glass-note-active font-semibold text-slate-900 dark:text-white'
                            : 'border border-transparent hover:bg-black/[0.045] dark:hover:bg-white/[0.06] text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="text-xs capitalize truncate">{formatSidebarDate(key)}</span>
                        {key === todayKey && (
                          <span className="luna-tag !text-[9px] !py-0 !px-1.5 flex-shrink-0 !m-0">
                            Jour
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pied de barre latérale minimal : uniquement la roue crantée */}
        <div className="p-2.5 border-t border-black/[0.07] dark:border-white/[0.09]">
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(true);
              setDrawerOpen(false);
            }}
            title="Paramètres (Cmd+,)"
            aria-label="Paramètres"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Espace principal */}
      <main className="relative z-10 flex-1 flex flex-col overflow-hidden safe-pt safe-pb">
        {/* Barre supérieure glassmorphique */}
        <header className="glass-header flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Ouvrir la liste des notes"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              title="Jour précédent"
              aria-label="Jour précédent"
              className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 transition flex-shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="px-2 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition min-w-0"
            >
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                {isTemplateMode ? activeTemplateName : `${activeDate}.md`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => shiftDay(1)}
              title="Jour suivant"
              aria-label="Jour suivant"
              className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 transition flex-shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={toggleMode}
              title="Basculer Lecture / Édition (Cmd+E)"
              className="glass-chip-btn h-9 px-3 flex items-center gap-1.5 rounded-xl text-xs font-semibold transition active:scale-95 whitespace-nowrap"
            >
              {isEditing ? <BookOpen className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              <span>{isEditing ? 'Lire' : 'Éditer'}</span>
            </button>
            <button
              type="button"
              onClick={exportCurrentMd}
              title="Exporter / Partager .md"
              aria-label="Exporter ou partager"
              className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 transition"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Contenu */}
        <div className="flex-1 relative overflow-hidden">
          {!isEditing ? (
            <div className="w-full h-full overflow-y-auto px-5 sm:px-10 py-6 sm:py-8">
              <div className="max-w-2xl mx-auto pb-8">
                <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight mb-4 tabular-nums">
                  {isTemplateMode ? activeTemplateName : activeDate}
                </h1>
                {propEntries.length > 0 && (
                  <div className="luna-properties">
                    {propEntries.map(([key, value]) => {
                      const lower = key.toLowerCase();
                      return (
                        <div key={key} className="luna-prop-row">
                          <div className="luna-prop-key">
                            {lower === 'date' ? (
                              <Calendar className="w-3.5 h-3.5" />
                            ) : lower === 'tags' ? (
                              <Tag className="w-3.5 h-3.5" />
                            ) : (
                              <List className="w-3.5 h-3.5" />
                            )}
                            <span>{key}</span>
                          </div>
                          <div>
                            {lower === 'date' ? (
                              <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                                <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                {formatShortFR(String(value))}
                              </span>
                            ) : Array.isArray(value) ? (
                              value.map((t, i) => (
                                <span key={`${key}-${i}`} className="luna-tag">
                                  {t}
                                </span>
                              ))
                            ) : (
                              <span>{String(value)}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div ref={bodyContainerRef} className="luna-body" />
              </div>
            </div>
          ) : (
            <textarea
              ref={editorRef}
              id="md-editor"
              spellCheck
              value={activeNoteContent}
              onChange={(e) => handleEditorChange(e.target.value)}
              placeholder={
                isTemplateMode
                  ? `---\ndate: {{date}}\ntags:\n  - daily\n---\n\n# {{date:dddd DD MMMM YYYY}}\n`
                  : `---\ndate: ${activeDate}\ntags:\n  - daily\n---\n\n# ${activeDate}\n`
              }
              className="w-full h-full px-5 sm:px-10 py-6 bg-transparent font-mono text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400/50 overflow-y-auto"
            />
          )}
        </div>

        {/* Toolbar d'édition glassmorphique */}
        {isEditing && (
          <footer className="glass-toolbar flex items-center justify-between gap-1 px-2.5 py-2 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertSnippet('# ', '')}
                className="glass-chip-btn h-9 px-2.5 rounded-lg text-xs font-display font-extrabold active:scale-95 transition"
              >
                H1
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('## ', '')}
                className="glass-chip-btn h-9 px-2.5 rounded-lg text-xs font-display font-bold active:scale-95 transition"
              >
                H2
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('**', '**')}
                aria-label="Gras"
                className="glass-chip-btn h-9 w-9 flex items-center justify-center rounded-lg active:scale-95 transition"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('- [ ] ', '')}
                aria-label="Tâche"
                className="glass-chip-btn h-9 w-9 flex items-center justify-center rounded-lg active:scale-95 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('- ', '')}
                aria-label="Liste"
                className="glass-chip-btn h-9 w-9 flex items-center justify-center rounded-lg active:scale-95 transition"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('#', '')}
                className="glass-chip-btn h-9 px-2.5 rounded-lg text-xs font-mono font-bold active:scale-95 transition"
              >
                #tag
              </button>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2 flex-shrink-0 whitespace-nowrap flex items-center gap-1">
              <Check className="w-3 h-3 text-emerald-500" />
              {saveLabel}
            </span>
          </footer>
        )}
      </main>

      {/* Modale Paramètres */}
      <SettingsModal
        open={settingsOpen}
        darkMode={state.darkMode}
        notesCount={notesCount}
        lastBackupAt={state.lastBackupAt}
        templateName={activeTemplateName}
        hasCustomTemplate={Boolean(state.template && state.template.trim())}
        activeDate={activeDate}
        onClose={() => setSettingsOpen(false)}
        onToggleTheme={() => persistState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
        onExportJson={() => void handleExportJson()}
        onImportJson={(e, mode) => void handleImportJson(e, mode)}
        onEditTemplate={handleEditTemplate}
        onApplyTemplate={handleApplyTemplate}
        onRenameTemplate={handleRenameTemplate}
        onImportMd={handleImportMd}
        onExportMd={exportCurrentMd}
        onExportAllZip={() => void handleExportAllZip()}
      />

      {/* Toasts glassmorphiques */}
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="glass-toast px-4 py-2 rounded-xl text-xs font-semibold text-center"
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
