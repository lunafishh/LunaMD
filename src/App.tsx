import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  List,
  Menu,
  Moon,
  NotebookPen,
  Pencil,
  Plus,
  Settings,
  Sun,
  Tag,
  X,
} from 'lucide-react';
import {
  DEFAULT_BIRTHDAYS_NAME,
  DEFAULT_TEMPLATE_NAME,
  MAX_JSON_BG_BYTES,
  TEMPLATE_TAG_SUGGESTIONS,
  buildNotesZipBlob,
  countBirthdays,
  createDefaultBirthdaysTemplate,
  createFreeNoteId,
  defaultTemplate,
  enhanceBirthdayCallouts,
  enhanceCalloutBlocks,
  extractTasksFromMarkdown,
  formatDateKey,
  formatShortFR,
  getBirthdaysForDate,
  getFreeNoteFilename,
  getTodayKey,
  highlightInlineTags,
  isBirthdaysFilename,
  isTemplateFilename,
  loadLunaState,
  parseBackupJson,
  parseBirthdays,
  parseDateKey,
  parseFrontmatter,
  renderMarkdownSafe,
  saveLunaState,
  syncBirthdayBlockInMarkdown,
  toggleCheckboxInMarkdown,
  type FreeNoteColorId,
  type FreeNoteRecord,
  type LunaState,
  type NoteRecord,
  type NotificationSettings,
  type ZipBackgroundInput,
} from './lib/luna';
import {
  currentHHMM,
  getNotificationPermission,
  requestNotificationPermission,
  sendLocalNotification,
} from './lib/notifications';
import {
  blobToDataUrl,
  dataUrlToBlob,
  deleteBackgroundBlob,
  loadBackgroundBlob,
  saveBackgroundBlob,
} from './lib/backgroundStore';
import { EditorToolbar } from './components/EditorToolbar';
import { FreeNoteStylePicker } from './components/FreeNoteStylePicker';
import { SettingsModal, type BackupImportMode } from './components/SettingsModal';
import { SidebarCalendar } from './components/SidebarCalendar';
import { SidebarFreeNotes } from './components/SidebarFreeNotes';
import { SidebarTasks } from './components/SidebarTasks';
import {
  TransferLoadingOverlay,
  type TransferOverlayState,
} from './components/TransferLoadingOverlay';

function waitNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.setTimeout(resolve, 16));
  });
}

async function ensureMinDuration(startMs: number, minMs = 480): Promise<void> {
  const remaining = minMs - (Date.now() - startMs);
  if (remaining > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, remaining));
  }
}

interface ToastItem {
  id: number;
  message: string;
}

type EditorDocType = 'note' | 'template' | 'birthdays';
type WorkspaceMode = 'journal' | 'notes';

function getLatestFreeNoteId(freeNotes: Record<string, FreeNoteRecord>): string | null {
  const list = Object.values(freeNotes);
  if (list.length === 0) return null;
  list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return list[0].id;
}

export default function App() {
  const [state, setState] = useState<LunaState>(() => {
    const initial = loadLunaState();
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get('date');
    const startKey = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : getTodayKey();
    const bMap = parseBirthdays(initial.birthdays);
    if (!initial.notes[startKey]) {
      initial.notes[startKey] = {
        content: syncBirthdayBlockInMarkdown(
          defaultTemplate(startKey, initial.template),
          startKey,
          bMap
        ),
        updatedAt: new Date().toISOString(),
      };
      saveLunaState(initial);
    } else {
      const synced = syncBirthdayBlockInMarkdown(initial.notes[startKey].content, startKey, bMap);
      if (synced !== initial.notes[startKey].content) {
        initial.notes[startKey] = {
          ...initial.notes[startKey],
          content: synced,
          updatedAt: new Date().toISOString(),
        };
        saveLunaState(initial);
      }
    }
    return initial;
  });

  const [activeDate, setActiveDate] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const paramDate = params.get('date');
    return paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : getTodayKey();
  });

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('journal');
  const [activeFreeNoteId, setActiveFreeNoteId] = useState<string | null>(() =>
    getLatestFreeNoteId(state.freeNotes)
  );
  const [pendingDeleteFreeNoteId, setPendingDeleteFreeNoteId] = useState<string | null>(null);
  const [editingFreeNoteTitle, setEditingFreeNoteTitle] = useState(false);
  const [freeNoteTitleDraft, setFreeNoteTitleDraft] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editorDoc, setEditorDoc] = useState<EditorDocType>('note');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'calendar' | 'tasks'>('calendar');
  const [saveLabel, setSaveLabel] = useState('Sauvegardé');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [transferOverlay, setTransferOverlay] = useState<TransferOverlayState | null>(null);
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null);
  const [pendingDeleteDate, setPendingDeleteDate] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermission());
  const [tagAutocomplete, setTagAutocomplete] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const navDirRef = useRef<'next' | 'prev' | 'fade'>('fade');
  const prevActiveDateRef = useRef(activeDate);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyContainerRef = useRef<HTMLDivElement | null>(null);
  const toastIdRef = useRef(1);
  const bgUrlRef = useRef<string | null>(null);

  const applyBgObjectUrl = useCallback((blob: Blob | null) => {
    if (bgUrlRef.current) {
      URL.revokeObjectURL(bgUrlRef.current);
      bgUrlRef.current = null;
    }
    if (!blob) {
      setBackgroundUrl(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    bgUrlRef.current = url;
    setBackgroundUrl(url);
  }, []);

  // Load persisted custom background from IndexedDB on mount
  useEffect(() => {
    let active = true;
    void loadBackgroundBlob().then((record) => {
      if (!active || !record) return;
      applyBgObjectUrl(record.blob);
      setState((prev) => {
        if (prev.backgroundMeta) return prev;
        const next: LunaState = {
          ...prev,
          backgroundMeta: {
            filename: record.filename,
            mimeType: record.mimeType,
            opacity: 0.35,
            blur: 2,
            updatedAt: record.updatedAt,
          },
        };
        saveLunaState(next);
        return next;
      });
    });
    return () => {
      active = false;
      if (bgUrlRef.current) {
        URL.revokeObjectURL(bgUrlRef.current);
        bgUrlRef.current = null;
      }
    };
  }, [applyBgObjectUrl]);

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

  // Sync theme class on <html> and browser status bar theme-color
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.darkMode);
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', state.darkMode ? '#0B0F17' : '#F3F6FA');
    }
  }, [state.darkMode]);

  // Birthdays parsed map
  const birthdaysMap = useMemo(() => parseBirthdays(state.birthdays), [state.birthdays]);
  const birthdaysCount = useMemo(() => countBirthdays(birthdaysMap), [birthdaysMap]);

  // Navigation
  const openDate = useCallback(
    (dateKey: string) => {
      const prevKey = prevActiveDateRef.current;
      if (dateKey > prevKey) navDirRef.current = 'next';
      else if (dateKey < prevKey) navDirRef.current = 'prev';
      else navDirRef.current = 'fade';
      prevActiveDateRef.current = dateKey;
      setWorkspaceMode('journal');
      setEditingFreeNoteTitle(false);
      setEditorDoc('note');
      setActiveDate(dateKey);
      persistState((prev) => {
        const bMap = parseBirthdays(prev.birthdays);
        const existing = prev.notes[dateKey];
        if (!existing) {
          return {
            ...prev,
            notes: {
              ...prev.notes,
              [dateKey]: {
                content: syncBirthdayBlockInMarkdown(
                  defaultTemplate(dateKey, prev.template),
                  dateKey,
                  bMap
                ),
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }
        const synced = syncBirthdayBlockInMarkdown(existing.content, dateKey, bMap);
        if (synced === existing.content) return prev;
        return {
          ...prev,
          notes: {
            ...prev.notes,
            [dateKey]: {
              ...existing,
              content: synced,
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

  const handleToggleNotesWorkspace = useCallback(() => {
    navDirRef.current = 'fade';
    setEditingFreeNoteTitle(false);
    setTagAutocomplete(null);
    if (workspaceMode === 'notes') {
      setWorkspaceMode('journal');
      return;
    }
    const curFree = stateRef.current.freeNotes;
    if (!activeFreeNoteId || !curFree[activeFreeNoteId]) {
      setActiveFreeNoteId(getLatestFreeNoteId(curFree));
    }
    setWorkspaceMode('notes');
  }, [activeFreeNoteId, workspaceMode]);

  const handleSelectFreeNote = useCallback((id: string) => {
    navDirRef.current = 'fade';
    setWorkspaceMode('notes');
    setActiveFreeNoteId(id);
    setEditingFreeNoteTitle(false);
    setTagAutocomplete(null);
    setDrawerOpen(false);
  }, []);

  const handleCreateFreeNote = useCallback(() => {
    const id = createFreeNoteId();
    const now = new Date().toISOString();
    const newNote: FreeNoteRecord = {
      id,
      title: 'Nouvelle note',
      content: '# Nouvelle note\n\n',
      createdAt: now,
      updatedAt: now,
    };
    persistState((prev) => ({
      ...prev,
      freeNotes: {
        ...prev.freeNotes,
        [id]: newNote,
      },
    }));
    navDirRef.current = 'fade';
    setWorkspaceMode('notes');
    setActiveFreeNoteId(id);
    setEditingFreeNoteTitle(false);
    setTagAutocomplete(null);
    setIsEditing(true);
    setDrawerOpen(false);
    window.requestAnimationFrame(() => editorRef.current?.focus());
  }, [persistState]);

  const handleRenameFreeNote = useCallback(
    (id: string, newTitle: string) => {
      const cleaned = newTitle.trim() || 'Nouvelle note';
      setEditingFreeNoteTitle(false);
      persistState((prev) => {
        const existing = prev.freeNotes[id];
        if (!existing || existing.title === cleaned) return prev;
        return {
          ...prev,
          freeNotes: {
            ...prev.freeNotes,
            [id]: {
              ...existing,
              title: cleaned,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [persistState]
  );

  const handleUpdateFreeNoteStyle = useCallback(
    (id: string, patch: { icon?: string | null; color?: FreeNoteColorId | null }) => {
      persistState((prev) => {
        const existing = prev.freeNotes[id];
        if (!existing) return prev;
        const next: FreeNoteRecord = { ...existing, updatedAt: new Date().toISOString() };
        if ('icon' in patch) {
          if (patch.icon) next.icon = patch.icon;
          else delete next.icon;
        }
        if ('color' in patch) {
          if (patch.color && patch.color !== 'default') next.color = patch.color;
          else delete next.color;
        }
        return {
          ...prev,
          freeNotes: {
            ...prev.freeNotes,
            [id]: next,
          },
        };
      });
    },
    [persistState]
  );

  const handleDeleteFreeNote = useCallback(
    (id: string) => {
      const currentFreeNotes = stateRef.current.freeNotes;
      const targetTitle = currentFreeNotes[id]?.title || 'Note';
      const remaining = { ...currentFreeNotes };
      delete remaining[id];
      const nextId = id === activeFreeNoteId ? getLatestFreeNoteId(remaining) : activeFreeNoteId;

      setPendingDeleteFreeNoteId(null);
      setEditingFreeNoteTitle(false);
      persistState((prev) => {
        if (!prev.freeNotes[id]) return prev;
        const nextFreeNotes = { ...prev.freeNotes };
        delete nextFreeNotes[id];
        return { ...prev, freeNotes: nextFreeNotes };
      });
      if (id === activeFreeNoteId) {
        setActiveFreeNoteId(nextId);
        if (!nextId) setIsEditing(false);
      }
      showToast(`Note « ${targetTitle} » supprimée`);
    },
    [activeFreeNoteId, persistState, showToast]
  );

  // Toggle Lecture / Édition
  const toggleMode = useCallback(() => {
    if (workspaceMode === 'notes' && (!activeFreeNoteId || !stateRef.current.freeNotes[activeFreeNoteId])) {
      return;
    }
    setIsEditing((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => editorRef.current?.focus());
      }
      return next;
    });
  }, [activeFreeNoteId, workspaceMode]);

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
        if (pendingDeleteFreeNoteId) setPendingDeleteFreeNoteId(null);
        else if (pendingDeleteDate) setPendingDeleteDate(null);
        else if (editingFreeNoteTitle) setEditingFreeNoteTitle(false);
        else if (settingsOpen) setSettingsOpen(false);
        else setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingFreeNoteTitle, pendingDeleteDate, pendingDeleteFreeNoteId, settingsOpen, showToast, toggleMode]);

  // Notifications locales Chrome Android (PWA)
  const checkScheduledNotifications = useCallback(async () => {
    const cur = stateRef.current;
    const notif = cur.notifications;
    if (!notif?.enabled) return;
    if (getNotificationPermission() !== 'granted') return;

    const today = getTodayKey();
    const nowHHMM = currentHHMM();
    const patch: Partial<NotificationSettings> = {};

    if (
      notif.dailyReminder &&
      notif.lastDailySentDate !== today &&
      nowHHMM >= notif.dailyTime
    ) {
      const ok = await sendLocalNotification(
        'LunaMD — Note du jour',
        `N’oublie pas de remplir ta note du ${formatShortFR(today)}.`,
        'lunamd-daily',
        today
      );
      if (ok) patch.lastDailySentDate = today;
    }

    if (
      notif.birthdayAlerts &&
      notif.lastBirthdaySentDate !== today &&
      nowHHMM >= notif.birthdayTime
    ) {
      const names = getBirthdaysForDate(today, parseBirthdays(cur.birthdays));
      if (names.length > 0) {
        const ok = await sendLocalNotification(
          `Anniversaire${names.length > 1 ? 's' : ''} aujourd’hui`,
          names.join(', '),
          'lunamd-birthday',
          today
        );
        if (ok) patch.lastBirthdaySentDate = today;
      }
    }

    if (
      notif.tasksReminder &&
      notif.lastTasksSentDate !== today &&
      nowHHMM >= notif.tasksTime
    ) {
      const todayNote = cur.notes[today];
      const remaining = todayNote
        ? extractTasksFromMarkdown(todayNote.content).filter((t) => !t.checked).length
        : 0;
      if (remaining > 0) {
        const ok = await sendLocalNotification(
          'LunaMD — Tâches restantes',
          `${remaining} tâche${remaining > 1 ? 's' : ''} non cochée${remaining > 1 ? 's' : ''} aujourd’hui.`,
          'lunamd-tasks',
          today
        );
        if (ok) patch.lastTasksSentDate = today;
      }
    }

    if (Object.keys(patch).length > 0) {
      persistState((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, ...patch },
      }));
    }
  }, [persistState]);

  useEffect(() => {
    void checkScheduledNotifications();
    const interval = window.setInterval(() => void checkScheduledNotifications(), 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setNotificationPermission(getNotificationPermission());
        void checkScheduledNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [checkScheduledNotifications]);

  const handleUpdateNotifications = useCallback(
    (patch: Partial<NotificationSettings>) => {
      persistState((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, ...patch },
      }));
    },
    [persistState]
  );

  const handleRequestNotificationPermission = useCallback(async () => {
    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      persistState((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, enabled: true },
      }));
      showToast('Notifications autorisées');
    } else if (result === 'denied') {
      showToast('Notifications bloquées dans les réglages du navigateur');
    }
  }, [persistState, showToast]);

  const handleTestNotification = useCallback(async () => {
    let perm = getNotificationPermission();
    if (perm === 'default') {
      perm = await requestNotificationPermission();
      setNotificationPermission(perm);
    }
    if (perm !== 'granted') {
      showToast('Autorisez d’abord les notifications');
      return;
    }
    const ok = await sendLocalNotification(
      'LunaMD',
      'Les notifications locales fonctionnent sur cet appareil.',
      'lunamd-test',
      getTodayKey()
    );
    showToast(ok ? 'Notification envoyée' : 'Impossible d’afficher la notification');
  }, [showToast]);

  const handleDeleteNote = useCallback(
    (dateKey: string) => {
      setPendingDeleteDate(null);
      let nextToOpen: string | null = null;
      persistState((prev) => {
        if (!prev.notes[dateKey]) return prev;
        const nextNotes = { ...prev.notes };
        delete nextNotes[dateKey];
        if (dateKey === activeDate) {
          const remaining = Object.keys(nextNotes).sort((a, b) => b.localeCompare(a));
          nextToOpen = remaining[0] || getTodayKey();
          if (!nextNotes[nextToOpen]) {
            const bMap = parseBirthdays(prev.birthdays);
            nextNotes[nextToOpen] = {
              content: syncBirthdayBlockInMarkdown(
                defaultTemplate(nextToOpen, prev.template),
                nextToOpen,
                bMap
              ),
              updatedAt: new Date().toISOString(),
            };
          }
        }
        return { ...prev, notes: nextNotes };
      });
      if (nextToOpen) {
        setEditorDoc('note');
        setActiveDate(nextToOpen);
      }
      showToast(`Note ${dateKey}.md supprimée`);
    },
    [activeDate, persistState, showToast]
  );

  const updateTagAutocomplete = useCallback(
    (val: string, cursorPos: number | null) => {
      if (editorDoc !== 'template' || cursorPos === null) {
        setTagAutocomplete(null);
        return;
      }
      const before = val.slice(0, cursorPos);
      const match = before.match(/(^|[\s(])#([a-zA-ZÀ-ÿ-]*)$/);
      if (!match) {
        setTagAutocomplete(null);
        return;
      }
      const query = match[2].toLowerCase();
      const start = cursorPos - match[2].length - 1;
      setTagAutocomplete({ start, end: cursorPos, query });
    },
    [editorDoc]
  );

  const applyTemplateTagSuggestion = useCallback(
    (tag: string) => {
      const editor = editorRef.current;
      if (!editor) return;
      const val = editor.value;
      const start = tagAutocomplete ? tagAutocomplete.start : editor.selectionStart;
      const end = tagAutocomplete ? tagAutocomplete.end : editor.selectionEnd;
      const needsLeadingSpace =
        !tagAutocomplete && start > 0 && !/[\s(\n]/.test(val[start - 1]);
      const needsTrailingSpace = end < val.length ? !/[\s).,;:!?\n]/.test(val[end]) : true;
      const insertion = `${needsLeadingSpace ? ' ' : ''}${tag}${needsTrailingSpace ? ' ' : ''}`;
      const nextVal = val.slice(0, start) + insertion + val.slice(end);
      const nextCursor = start + insertion.length;
      setTagAutocomplete(null);
      persistState((prev) => ({
        ...prev,
        template: nextVal,
        templateUpdatedAt: new Date().toISOString(),
      }));
      setSaveLabel('Sauvegardé');
      window.requestAnimationFrame(() => {
        editor.focus();
        editor.setSelectionRange(nextCursor, nextCursor);
      });
    },
    [persistState, tagAutocomplete]
  );

  const handleEditorChange = (val: string) => {
    if (workspaceMode === 'notes') {
      setTagAutocomplete(null);
      if (!activeFreeNoteId) return;
      persistState((prev) => {
        const existing = prev.freeNotes[activeFreeNoteId];
        if (!existing) return prev;
        return {
          ...prev,
          freeNotes: {
            ...prev.freeNotes,
            [activeFreeNoteId]: {
              ...existing,
              content: val,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
      setSaveLabel('Sauvegardé');
      return;
    }
    if (editorDoc === 'template') {
      persistState((prev) => ({
        ...prev,
        template: val,
        templateUpdatedAt: new Date().toISOString(),
      }));
      updateTagAutocomplete(val, editorRef.current?.selectionStart ?? null);
      setSaveLabel('Sauvegardé');
      return;
    }
    setTagAutocomplete(null);
    if (editorDoc === 'birthdays') {
      persistState((prev) => ({
        ...prev,
        birthdays: val,
        birthdaysUpdatedAt: new Date().toISOString(),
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

  const insertSnippet = (before: string, after: string, fallbackText?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = editor.value.slice(start, end);
    const hasSelection = selected.length > 0;
    const inner = hasSelection ? selected : fallbackText || '';
    const nextText = before + inner + after;
    editor.setRangeText(nextText, start, end, 'end');
    editor.focus();
    if (!hasSelection && fallbackText) {
      editor.setSelectionRange(start + before.length, start + before.length + inner.length);
    }
    handleEditorChange(editor.value);
  };

  const handleToggleTask = useCallback(
    (taskIndex: number) => {
      if (workspaceMode === 'notes') {
        if (!activeFreeNoteId) return;
        persistState((prev) => {
          const existing = prev.freeNotes[activeFreeNoteId];
          if (!existing) return prev;
          return {
            ...prev,
            freeNotes: {
              ...prev.freeNotes,
              [activeFreeNoteId]: {
                ...existing,
                content: toggleCheckboxInMarkdown(existing.content || '', taskIndex),
                updatedAt: new Date().toISOString(),
              },
            },
          };
        });
        return;
      }
      if (editorDoc === 'template') {
        persistState((prev) => ({
          ...prev,
          template: toggleCheckboxInMarkdown(prev.template || '', taskIndex),
          templateUpdatedAt: new Date().toISOString(),
        }));
        return;
      }
      if (editorDoc === 'birthdays') return;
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
    [activeDate, activeFreeNoteId, editorDoc, persistState, workspaceMode]
  );

  const handleToggleTaskForDate = useCallback(
    (dateKey: string, taskIndex: number) => {
      persistState((prev) => {
        const existing = prev.notes[dateKey];
        if (!existing) return prev;
        return {
          ...prev,
          notes: {
            ...prev.notes,
            [dateKey]: {
              ...existing,
              content: toggleCheckboxInMarkdown(existing.content || '', taskIndex),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    [persistState]
  );

  // Sauvegarde JSON (import)
  const handleImportJson = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>, mode: BackupImportMode) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      const startedAt = Date.now();
      setTransferOverlay({
        kind: 'import',
        title: 'Importation JSON…',
        subtitle: file.name,
      });
      await waitNextPaint();

      let parsed;
      try {
        const raw = await file.text();
        parsed = parseBackupJson(raw);
      } catch {
        setTransferOverlay(null);
        showToast('Impossible de lire le fichier JSON');
        return;
      }

      if (!parsed) {
        setTransferOverlay(null);
        showToast('Fichier JSON invalide');
        return;
      }

      // Restore custom background if embedded in backup JSON
      let restoredBgMeta = parsed.backgroundMeta;
      if (parsed.backgroundDataUrl && parsed.backgroundMeta) {
        setTransferOverlay({
          kind: 'import',
          title: 'Importation JSON…',
          subtitle: 'Restauration du fond d’écran',
        });
        const blob = dataUrlToBlob(parsed.backgroundDataUrl);
        if (blob) {
          await saveBackgroundBlob(
            blob,
            parsed.backgroundMeta.filename,
            parsed.backgroundMeta.mimeType,
            parsed.backgroundMeta.updatedAt
          );
          applyBgObjectUrl(blob);
        } else {
          restoredBgMeta = undefined;
        }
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
        const nextBirthdays =
          parsed.birthdays !== undefined ? parsed.birthdays : stateRef.current.birthdays;

        if (!nextNotes[nextActive]) {
          nextNotes[nextActive] = {
            content: defaultTemplate(nextActive, nextTemplate),
            updatedAt: new Date().toISOString(),
          };
        }

        persistState((prev) => ({
          ...prev,
          notes: nextNotes,
          ...(parsed.freeNotes !== undefined ? { freeNotes: { ...parsed.freeNotes } } : {}),
          template: nextTemplate,
          templateName: nextTemplateName,
          ...(parsed.templateUpdatedAt
            ? { templateUpdatedAt: parsed.templateUpdatedAt }
            : {}),
          birthdays: nextBirthdays,
          ...(parsed.birthdaysUpdatedAt
            ? { birthdaysUpdatedAt: parsed.birthdaysUpdatedAt }
            : {}),
          ...(restoredBgMeta ? { backgroundMeta: restoredBgMeta } : {}),
        }));
        if (parsed.freeNotes !== undefined) {
          setActiveFreeNoteId(getLatestFreeNoteId(parsed.freeNotes));
        }
        setEditorDoc('note');
        setActiveDate(nextActive);
        const freeCount = parsed.freeNotes ? Object.keys(parsed.freeNotes).length : 0;
        await ensureMinDuration(startedAt);
        setTransferOverlay(null);
        showToast(
          freeCount > 0
            ? `Sauvegarde restaurée (${appliedCount} note(s), ${freeCount} libre(s))`
            : `Sauvegarde restaurée (${appliedCount} note(s))`
        );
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

        let nextBirthdays = prev.birthdays;
        let nextBirthdaysUpdatedAt = prev.birthdaysUpdatedAt;
        if (parsed.birthdays !== undefined && parsed.birthdays.trim().length > 0) {
          const incBdMs = parsed.birthdaysUpdatedAt
            ? new Date(parsed.birthdaysUpdatedAt).getTime()
            : 0;
          const locBdMs = prev.birthdaysUpdatedAt
            ? new Date(prev.birthdaysUpdatedAt).getTime()
            : 0;
          if (!prev.birthdaysUpdatedAt || incBdMs > locBdMs) {
            nextBirthdays = parsed.birthdays;
            nextBirthdaysUpdatedAt = parsed.birthdaysUpdatedAt || new Date().toISOString();
          }
        }

        const nextFreeNotes: Record<string, FreeNoteRecord> = { ...prev.freeNotes };
        if (parsed.freeNotes) {
          for (const [id, incoming] of Object.entries(parsed.freeNotes)) {
            const existing = nextFreeNotes[id];
            if (!existing) {
              nextFreeNotes[id] = incoming;
              appliedCount++;
            } else {
              const incomingMs = new Date(incoming.updatedAt).getTime();
              const existingMs = new Date(existing.updatedAt).getTime();
              if (
                !Number.isNaN(incomingMs) &&
                (Number.isNaN(existingMs) || incomingMs > existingMs)
              ) {
                nextFreeNotes[id] = incoming;
                appliedCount++;
              }
            }
          }
        }

        return {
          ...prev,
          notes: nextNotes,
          freeNotes: nextFreeNotes,
          template: nextTemplate,
          templateName: nextTemplateName,
          ...(nextTemplateUpdatedAt ? { templateUpdatedAt: nextTemplateUpdatedAt } : {}),
          birthdays: nextBirthdays,
          ...(nextBirthdaysUpdatedAt ? { birthdaysUpdatedAt: nextBirthdaysUpdatedAt } : {}),
          ...(restoredBgMeta ? { backgroundMeta: restoredBgMeta } : {}),
          ...(parsed.notifications ? { notifications: parsed.notifications } : {}),
        };
      });

      await ensureMinDuration(startedAt);
      setTransferOverlay(null);
      showToast(
        appliedCount > 0
          ? `${appliedCount} note(s) importée(s) / mise(s) à jour`
          : 'Toutes les notes sont déjà à jour'
      );
    },
    [activeDate, applyBgObjectUrl, persistState, showToast]
  );

  // Import .md
  const handleImportMd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const startedAt = Date.now();
    setTransferOverlay({
      kind: 'import',
      title: 'Importation des notes…',
      subtitle: `${files.length} fichier${files.length > 1 ? 's' : ''} Markdown`,
    });
    await waitNextPaint();

    const updates: Record<string, NoteRecord> = {};
    const freeUpdates: Record<string, FreeNoteRecord> = {};
    const touched: string[] = [];
    let importedFreeCount = 0;
    let firstFreeId: string | null = null;
    let importedTemplate: { name: string; content: string } | null = null;
    let importedBirthdays: string | null = null;

    try {
      for (const file of files) {
        const text = await file.text();
        if (isTemplateFilename(file.name, stateRef.current.templateName)) {
          importedTemplate = { name: file.name, content: text };
          continue;
        }
        if (isBirthdaysFilename(file.name)) {
          importedBirthdays = text;
          continue;
        }
        const match = file.name.match(/(\d{4}-\d{2}-\d{2})/);
        if (match) {
          const dateKey = match[1];
          const existing = stateRef.current.notes[dateKey];
          updates[dateKey] = {
            ...existing,
            content: text,
            updatedAt: new Date().toISOString(),
          };
          touched.push(dateKey);
        } else {
          const title = file.name.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Note importée';
          const id = createFreeNoteId();
          const now = new Date().toISOString();
          freeUpdates[id] = { id, title, content: text, createdAt: now, updatedAt: now };
          if (!firstFreeId) firstFreeId = id;
          importedFreeCount++;
        }
      }

      persistState((prev) => ({
        ...prev,
        notes: { ...prev.notes, ...updates },
        ...(importedFreeCount > 0 ? { freeNotes: { ...prev.freeNotes, ...freeUpdates } } : {}),
        ...(importedTemplate
          ? {
              templateName: importedTemplate.name,
              template: importedTemplate.content,
              templateUpdatedAt: new Date().toISOString(),
            }
          : {}),
        ...(importedBirthdays !== null
          ? {
              birthdays: importedBirthdays,
              birthdaysUpdatedAt: new Date().toISOString(),
            }
          : {}),
      }));
      if (firstFreeId && touched.length === 0 && !importedTemplate && importedBirthdays === null) {
        setActiveFreeNoteId(firstFreeId);
      }
      await ensureMinDuration(startedAt);
      setTransferOverlay(null);
      if (importedBirthdays !== null && !importedTemplate && touched.length === 0 && importedFreeCount === 0) {
        showToast('Anniversaires importés');
      } else if (importedTemplate && touched.length === 0 && importedFreeCount === 0) {
        showToast(`Modèle « ${importedTemplate.name} » importé`);
      } else if (importedFreeCount > 0 && touched.length === 0) {
        showToast(`${importedFreeCount} note(s) libre(s) importée(s)`);
      } else {
        showToast(`${files.length} fichier(s) .md importé(s)`);
      }
    } catch {
      setTransferOverlay(null);
      showToast('Erreur lors de l’importation .md');
    }
  };

  // Fond d'écran personnalisé
  const handleImportBackground = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('Veuillez choisir une image ou un GIF');
        return;
      }
      const startedAt = Date.now();
      setTransferOverlay({
        kind: 'background',
        title: 'Importation du fond…',
        subtitle: file.name,
      });
      await waitNextPaint();

      const updatedAt = new Date().toISOString();
      const saved = await saveBackgroundBlob(file, file.name, file.type, updatedAt);
      if (!saved) {
        setTransferOverlay(null);
        showToast('Impossible d’enregistrer l’image');
        return;
      }
      applyBgObjectUrl(file);
      persistState((prev) => ({
        ...prev,
        backgroundMeta: {
          filename: file.name,
          mimeType: file.type,
          opacity: prev.backgroundMeta?.opacity ?? 0.35,
          blur: prev.backgroundMeta?.blur ?? 2,
          updatedAt,
        },
      }));
      await ensureMinDuration(startedAt);
      setTransferOverlay(null);
      showToast('Fond d’écran appliqué');
    },
    [applyBgObjectUrl, persistState, showToast]
  );

  const handleRemoveBackground = useCallback(async () => {
    await deleteBackgroundBlob();
    applyBgObjectUrl(null);
    persistState((prev) => {
      const next = { ...prev };
      delete next.backgroundMeta;
      return next;
    });
    showToast('Fond d’écran retiré');
  }, [applyBgObjectUrl, persistState, showToast]);

  const handleUpdateBackgroundStyle = useCallback(
    (patch: { opacity?: number; blur?: number }) => {
      persistState((prev) => {
        if (!prev.backgroundMeta) return prev;
        return {
          ...prev,
          backgroundMeta: {
            ...prev.backgroundMeta,
            ...(patch.opacity !== undefined ? { opacity: patch.opacity } : {}),
            ...(patch.blur !== undefined ? { blur: patch.blur } : {}),
          },
        };
      });
    },
    [persistState]
  );

  // Export complet (.zip)
  const handleExportAllZip = useCallback(async () => {
    const startedAt = Date.now();
    setTransferOverlay({
      kind: 'export',
      title: 'Export en cours…',
      subtitle: 'Préparation de l’archive .zip',
    });
    await waitNextPaint();

    try {
      let bgInput: ZipBackgroundInput | undefined;
      const storedBg = await loadBackgroundBlob();
      if (storedBg) {
        setTransferOverlay({
          kind: 'export',
          title: 'Export en cours…',
          subtitle: 'Ajout du fond d’écran',
        });
        const buf = await storedBg.blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let dataUrl: string | undefined;
        if (storedBg.blob.size <= MAX_JSON_BG_BYTES) {
          try {
            dataUrl = await blobToDataUrl(storedBg.blob);
          } catch {
            dataUrl = undefined;
          }
        }
        bgInput = {
          filename: stateRef.current.backgroundMeta?.filename || storedBg.filename,
          bytes,
          dataUrl,
          updatedAt: storedBg.updatedAt,
        };
      }

      setTransferOverlay({
        kind: 'export',
        title: 'Export en cours…',
        subtitle: 'Compression des notes et sauvegardes',
      });
      await waitNextPaint();

      const { blob, count, freeNotesCount, exportedAt } = buildNotesZipBlob(stateRef.current, bgInput);
      persistState((prev) => ({ ...prev, lastBackupAt: exportedAt }));
      const filename = `lunamd-export-${getTodayKey()}.zip`;
      const file = new File([blob], filename, { type: 'application/zip' });
      const toastMsg =
        freeNotesCount > 0
          ? `Export complet (.zip) — ${count} note(s), ${freeNotesCount} libre(s)`
          : `Export complet (.zip) — ${count} note(s)`;

      await ensureMinDuration(startedAt);
      setTransferOverlay(null);

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: filename });
          showToast(toastMsg);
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
      showToast(toastMsg);
    } catch {
      setTransferOverlay(null);
      showToast('Erreur lors de la création de l’archive .zip');
    }
  }, [persistState, showToast]);

  // Template & Birthdays handlers
  const handleEditTemplate = useCallback(() => {
    persistState((prev) => {
      if (prev.template && prev.template.trim()) return prev;
      return {
        ...prev,
        template: `---\ndate: {{date}}\ntags:\n  - daily\n---\n\n# {{date:dddd DD MMMM YYYY}}\n\n## Mes tâches\n\n- [ ] \n`,
        templateUpdatedAt: new Date().toISOString(),
      };
    });
    setWorkspaceMode('journal');
    setEditingFreeNoteTitle(false);
    setEditorDoc('template');
    setSettingsOpen(false);
    setDrawerOpen(false);
  }, [persistState]);

  const handleEditBirthdays = useCallback(() => {
    persistState((prev) => {
      if (prev.birthdays && prev.birthdays.trim()) return prev;
      return {
        ...prev,
        birthdays: createDefaultBirthdaysTemplate(),
        birthdaysUpdatedAt: new Date().toISOString(),
      };
    });
    setWorkspaceMode('journal');
    setEditingFreeNoteTitle(false);
    setEditorDoc('birthdays');
    setIsEditing(true);
    setSettingsOpen(false);
    setDrawerOpen(false);
    window.requestAnimationFrame(() => editorRef.current?.focus());
  }, [persistState]);

  const handleApplyTemplate = useCallback(() => {
    persistState((prev) => {
      const bMap = parseBirthdays(prev.birthdays);
      const content = syncBirthdayBlockInMarkdown(
        defaultTemplate(activeDate, prev.template),
        activeDate,
        bMap
      );
      return {
        ...prev,
        notes: {
          ...prev.notes,
          [activeDate]: {
            ...(prev.notes[activeDate] || { content: '', updatedAt: '' }),
            content,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
    setWorkspaceMode('journal');
    setEditingFreeNoteTitle(false);
    setEditorDoc('note');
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
  const activeFreeNote =
    workspaceMode === 'notes' && activeFreeNoteId ? state.freeNotes[activeFreeNoteId] ?? null : null;
  const activeTemplateName = state.templateName || DEFAULT_TEMPLATE_NAME;
  const activeHeaderName =
    workspaceMode === 'notes'
      ? activeFreeNote
        ? getFreeNoteFilename(activeFreeNote.title)
        : 'Prise de notes'
      : editorDoc === 'template'
        ? activeTemplateName
        : editorDoc === 'birthdays'
          ? DEFAULT_BIRTHDAYS_NAME
          : `${activeDate}.md`;
  const activeDisplayTitle =
    workspaceMode === 'notes'
      ? activeFreeNote?.title || 'Prise de notes'
      : editorDoc === 'template'
        ? activeTemplateName
        : editorDoc === 'birthdays'
          ? DEFAULT_BIRTHDAYS_NAME
          : activeDate;
  const activeNoteContent =
    workspaceMode === 'notes'
      ? activeFreeNote?.content || ''
      : editorDoc === 'template'
        ? state.template || ''
        : editorDoc === 'birthdays'
          ? state.birthdays || ''
          : state.notes[activeDate]?.content || '';
  const showTagsInReadMode = workspaceMode === 'journal' && editorDoc === 'template';
  const activeViewKey =
    workspaceMode === 'notes'
      ? `free-${activeFreeNote?.id || 'empty'}`
      : `${editorDoc}-${activeDate}`;

  const { props: yamlProps, body: markdownBody } = useMemo(
    () => parseFrontmatter(activeNoteContent),
    [activeNoteContent]
  );
  const renderedHtml = useMemo(() => renderMarkdownSafe(markdownBody), [markdownBody]);

  useEffect(() => {
    if (isEditing) return;
    if (workspaceMode === 'notes' && !activeFreeNote) return;
    const container = bodyContainerRef.current;
    if (!container) return;

    container.innerHTML = renderedHtml;
    if (workspaceMode === 'journal' && editorDoc === 'note') {
      enhanceBirthdayCallouts(container);
    }
    enhanceCalloutBlocks(container);
    highlightInlineTags(container, { hide: !showTagsInReadMode });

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
  }, [activeFreeNote, editorDoc, handleToggleTask, isEditing, renderedHtml, showTagsInReadMode, workspaceMode]);

  const todayKey = getTodayKey();
  const notesCount = useMemo(() => Object.keys(state.notes).length, [state.notes]);
  const freeNotesCount = useMemo(() => Object.keys(state.freeNotes).length, [state.freeNotes]);
  const propEntries = Object.entries(yamlProps).filter(
    ([key]) => showTagsInReadMode || key.toLowerCase() !== 'tags'
  );
  const bgOpacity = state.backgroundMeta?.opacity ?? 0.35;
  const bgBlur = state.backgroundMeta?.blur ?? 2;
  const contentAnimClass =
    navDirRef.current === 'next'
      ? 'anim-slide-next'
      : navDirRef.current === 'prev'
        ? 'anim-slide-prev'
        : 'anim-fade-up';

  return (
    <div className="h-full w-full flex overflow-hidden relative text-slate-900 dark:text-slate-100">
      {/* Gradients ambiants fluides + fond d'écran personnalisé */}
      <div className="ambient-bg" aria-hidden="true">
        {backgroundUrl ? (
          <>
            <img
              src={backgroundUrl}
              alt=""
              className="w-full h-full object-cover select-none scale-105"
              style={{
                opacity: bgOpacity,
                filter: bgBlur > 0 ? `blur(${bgBlur}px)` : undefined,
              }}
            />
            <div className="absolute inset-0 bg-[#F3F6FA]/30 dark:bg-[#0B0F17]/35" />
          </>
        ) : (
          <>
            <div className="ambient-orb orb-1" />
            <div className="ambient-orb orb-2" />
            <div className="ambient-orb orb-3" />
          </>
        )}
      </div>

      {/* Backdrop mobile */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="anim-fade-in fixed inset-0 bg-black/45 backdrop-blur-[3px] z-30 md:hidden"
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

        {workspaceMode === 'notes' ? (
          <div key="workspace-notes" className="anim-panel-enter flex-1 flex flex-col min-h-0">
            <SidebarFreeNotes
              freeNotes={state.freeNotes}
              activeFreeNoteId={activeFreeNoteId}
              onSelectNote={handleSelectFreeNote}
              onCreateNote={handleCreateFreeNote}
              onRequestDeleteNote={(id) => setPendingDeleteFreeNoteId(id)}
            />
          </div>
        ) : (
          <div key="workspace-journal" className="anim-panel-enter flex-1 flex flex-col min-h-0">
            {/* Sélecteur Calendrier / Tâches */}
            <div className="px-3 pb-2.5">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setSidebarTab('calendar')}
                  className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    sidebarTab === 'calendar'
                      ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>Calendrier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('tasks')}
                  className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    sidebarTab === 'tasks'
                      ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Tâches</span>
                </button>
              </div>
            </div>

            <div key={sidebarTab} className="anim-panel-enter flex-1 flex flex-col min-h-0">
              {sidebarTab === 'calendar' ? (
                <SidebarCalendar
                  activeDate={activeDate}
                  isNoteDoc={editorDoc === 'note'}
                  notes={state.notes}
                  birthdaysMap={birthdaysMap}
                  onSelectDate={(key) => {
                    openDate(key);
                    setDrawerOpen(false);
                  }}
                  onRequestDeleteNote={(key) => setPendingDeleteDate(key)}
                />
              ) : (
                <SidebarTasks
                  notes={state.notes}
                  activeDate={activeDate}
                  isNoteDoc={editorDoc === 'note'}
                  onSelectDate={(key) => {
                    openDate(key);
                    setDrawerOpen(false);
                  }}
                  onToggleTask={handleToggleTaskForDate}
                  onRequestDeleteNote={(key) => setPendingDeleteDate(key)}
                />
              )}
            </div>
          </div>
        )}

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
      <main className="relative z-10 flex-1 flex flex-col overflow-hidden">
        {/* Contrôles supérieurs flottants sans barre */}
        <header className="safe-header-pad relative z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Ouvrir la barre latérale"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition flex-shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            {workspaceMode === 'notes' ? (
              activeFreeNote ? (
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <FreeNoteStylePicker
                    icon={activeFreeNote.icon}
                    color={activeFreeNote.color}
                    onChangeIcon={(icon) =>
                      handleUpdateFreeNoteStyle(activeFreeNote.id, { icon: icon ?? null })
                    }
                    onChangeColor={(color) =>
                      handleUpdateFreeNoteStyle(activeFreeNote.id, { color: color ?? null })
                    }
                  />
                  {editingFreeNoteTitle ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleRenameFreeNote(activeFreeNote.id, freeNoteTitleDraft);
                      }}
                      className="flex items-center gap-1.5 min-w-0 flex-1 max-w-xs"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={freeNoteTitleDraft}
                        onChange={(e) => setFreeNoteTitleDraft(e.target.value)}
                        onBlur={() => handleRenameFreeNote(activeFreeNote.id, freeNoteTitleDraft)}
                        aria-label="Renommer la note"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/75 dark:bg-black/30 border border-emerald-500/60 outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFreeNoteTitleDraft(activeFreeNote.title);
                        setEditingFreeNoteTitle(true);
                      }}
                      title="Cliquer pour renommer la note"
                      className="px-2 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition min-w-0 flex items-center gap-1.5"
                    >
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {activeHeaderName}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <span className="px-2 py-1.5 font-display text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                  Prise de notes
                </span>
              )
            ) : (
              <>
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
                    {activeHeaderName}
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
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleToggleNotesWorkspace}
              title={workspaceMode === 'notes' ? 'Revenir au journal' : 'Prise de notes'}
              aria-label={workspaceMode === 'notes' ? 'Revenir au journal' : 'Prise de notes'}
              className={`w-9 h-9 flex items-center justify-center rounded-xl transition active:scale-95 ${
                workspaceMode === 'notes'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'glass-chip-btn text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <NotebookPen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goToToday}
              title={`Aujourd'hui (${formatShortFR(todayKey)})`}
              aria-label="Aller à aujourd'hui"
              className={`w-9 h-9 flex items-center justify-center rounded-xl transition active:scale-95 ${
                workspaceMode === 'journal' && editorDoc === 'note' && activeDate === todayKey
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'glass-chip-btn text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Calendar className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleMode}
              disabled={workspaceMode === 'notes' && !activeFreeNote}
              title={isEditing ? 'Passer en lecture (Cmd+E)' : 'Éditer la note (Cmd+E)'}
              aria-label={isEditing ? 'Passer en lecture' : 'Éditer la note'}
              className="glass-chip-btn w-9 h-9 flex items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              {isEditing ? <BookOpen className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Contenu */}
        <div className="flex-1 relative overflow-hidden">
          {workspaceMode === 'notes' && !activeFreeNote ? (
            <div className="anim-fade-up w-full h-full flex flex-col items-center justify-center px-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center">
                <NotebookPen className="w-6 h-6 text-emerald-500" />
              </div>
              <div className="space-y-1 max-w-xs">
                <h2 className="font-display font-bold text-lg tracking-tight">Aucune note libre</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Créez une note pour garder vos idées, listes ou brouillons hors du journal quotidien.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateFreeNote}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition"
              >
                <Plus className="w-4 h-4" />
                <span>Nouvelle note</span>
              </button>
            </div>
          ) : !isEditing ? (
            <div className="w-full h-full overflow-y-auto px-5 sm:px-10 py-6 sm:py-8 safe-scroll-pb">
              <div
                key={`read-${activeViewKey}`}
                className={`${contentAnimClass} max-w-2xl mx-auto pb-8`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight tabular-nums min-w-0 break-words flex items-center gap-2.5">
                    {workspaceMode === 'notes' && activeFreeNote?.icon && (
                      <span className="leading-none select-none flex-shrink-0" aria-hidden="true">
                        {activeFreeNote.icon}
                      </span>
                    )}
                    <span className="min-w-0 break-words">{activeDisplayTitle}</span>
                  </h1>
                  {workspaceMode === 'notes' && activeFreeNote && (
                    <button
                      type="button"
                      onClick={() => {
                        setFreeNoteTitleDraft(activeFreeNote.title);
                        setEditingFreeNoteTitle(true);
                      }}
                      title="Renommer la note"
                      aria-label="Renommer la note"
                      className="mt-1 w-8 h-8 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition flex-shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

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
            <div key={`edit-${activeViewKey}`} className="anim-fade-up relative w-full h-full">
              <textarea
                ref={editorRef}
                id="md-editor"
                spellCheck
                value={activeNoteContent}
                onChange={(e) => handleEditorChange(e.target.value)}
                onClick={() => {
                  if (workspaceMode === 'journal') {
                    updateTagAutocomplete(
                      editorRef.current?.value || '',
                      editorRef.current?.selectionStart ?? null
                    );
                  }
                }}
                onKeyUp={() => {
                  if (workspaceMode === 'journal') {
                    updateTagAutocomplete(
                      editorRef.current?.value || '',
                      editorRef.current?.selectionStart ?? null
                    );
                  }
                }}
                placeholder={
                  workspaceMode === 'notes'
                    ? `# ${activeFreeNote?.title || 'Nouvelle note'}\n\nÉcrivez librement en Markdown…\n`
                    : editorDoc === 'template'
                      ? `---\ndate: {{date}}\ntags:\n  - daily\n---\n\n# {{date:dddd DD MMMM YYYY}}\n`
                      : editorDoc === 'birthdays'
                        ? `Janvier:\n01: \n02: Marie, Paul\n`
                        : `---\ndate: ${activeDate}\ntags:\n  - daily\n---\n\n# ${activeDate}\n`
                }
                className="w-full h-full px-5 sm:px-10 py-6 bg-transparent font-mono text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400/50 overflow-y-auto"
              />
              {workspaceMode === 'journal' &&
                editorDoc === 'template' &&
                tagAutocomplete &&
                TEMPLATE_TAG_SUGGESTIONS.some((t) =>
                  t.slice(1).startsWith(tagAutocomplete.query)
                ) && (
                  <div className="anim-modal-in glass-modal fixed sm:absolute bottom-24 sm:bottom-3 left-4 right-4 sm:left-10 sm:right-auto sm:max-w-md z-30 rounded-xl p-1.5 flex flex-wrap gap-1 shadow-lg">
                    {TEMPLATE_TAG_SUGGESTIONS.filter((t) =>
                      t.slice(1).startsWith(tagAutocomplete.query)
                    ).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyTemplateTagSuggestion(tag)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-semibold transition active:scale-95 ${
                          tag === '#recurrent'
                            ? 'bg-amber-400/25 text-amber-800 dark:text-amber-200 hover:bg-amber-400/40'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          )}
        </div>

        {/* Barre de proposition de tags dans le modèle */}
        {isEditing && workspaceMode === 'journal' && editorDoc === 'template' && (
          <div className="glass-toolbar px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto border-b border-black/[0.06] dark:border-white/[0.08]">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex-shrink-0">
              Tags
            </span>
            {TEMPLATE_TAG_SUGGESTIONS.map((tag) => (
              <button
                key={tag}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTemplateTagSuggestion(tag)}
                className={`px-2 py-1 rounded-lg font-mono text-[11px] font-semibold flex-shrink-0 transition active:scale-95 ${
                  tag === '#recurrent'
                    ? 'bg-amber-400/20 text-amber-800 dark:text-amber-200 border border-amber-400/35'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-emerald-500/20 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Toolbar d'édition glassmorphique */}
        {isEditing && (workspaceMode === 'journal' || activeFreeNote) && (
          <EditorToolbar saveLabel={saveLabel} onInsert={insertSnippet} />
        )}
      </main>

      {/* Modale Paramètres (plein écran par onglets) */}
      <SettingsModal
        open={settingsOpen}
        darkMode={state.darkMode}
        notesCount={notesCount}
        freeNotesCount={freeNotesCount}
        birthdaysCount={birthdaysCount}
        lastBackupAt={state.lastBackupAt}
        templateName={activeTemplateName}
        hasCustomTemplate={Boolean(state.template && state.template.trim())}
        activeDate={activeDate}
        backgroundMeta={state.backgroundMeta}
        backgroundUrl={backgroundUrl}
        notifications={state.notifications}
        notificationPermission={notificationPermission}
        onClose={() => setSettingsOpen(false)}
        onToggleTheme={() => persistState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
        onImportJson={(e, mode) => void handleImportJson(e, mode)}
        onEditTemplate={handleEditTemplate}
        onApplyTemplate={handleApplyTemplate}
        onRenameTemplate={handleRenameTemplate}
        onEditBirthdays={handleEditBirthdays}
        onImportBackground={(e) => void handleImportBackground(e)}
        onRemoveBackground={() => void handleRemoveBackground()}
        onUpdateBackgroundStyle={handleUpdateBackgroundStyle}
        onUpdateNotifications={handleUpdateNotifications}
        onRequestNotificationPermission={() => void handleRequestNotificationPermission()}
        onTestNotification={() => void handleTestNotification()}
        onImportMd={handleImportMd}
        onExportAllZip={() => void handleExportAllZip()}
      />

      {/* Modale confirmation suppression de note */}
      {(pendingDeleteDate || pendingDeleteFreeNoteId) && (() => {
        const isFreeDelete = Boolean(pendingDeleteFreeNoteId);
        const freeTarget = pendingDeleteFreeNoteId ? state.freeNotes[pendingDeleteFreeNoteId] : null;
        const filenameLabel = isFreeDelete
          ? getFreeNoteFilename(freeTarget?.title || 'note')
          : `${pendingDeleteDate}.md`;
        const closeModal = () => {
          setPendingDeleteDate(null);
          setPendingDeleteFreeNoteId(null);
        };
        const confirmDelete = () => {
          if (pendingDeleteFreeNoteId) handleDeleteFreeNote(pendingDeleteFreeNoteId);
          else if (pendingDeleteDate) handleDeleteNote(pendingDeleteDate);
        };
        return (
          <div
            className="fixed inset-0 z-[55] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-note-title"
          >
            <div
              onClick={closeModal}
              className="anim-fade-in absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <div className="anim-modal-in glass-modal relative w-full max-w-sm rounded-2xl p-5 space-y-4 text-slate-900 dark:text-slate-100">
              <div className="space-y-1.5">
                <h3 id="delete-note-title" className="font-display font-bold text-base tracking-tight">
                  Supprimer cette note ?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Le fichier <code className="font-mono font-semibold">{filenameLabel}</code>{' '}
                  sera supprimé définitivement de cet appareil.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="glass-chip-btn py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-rose-500 text-white hover:bg-rose-600 active:scale-[0.98] transition"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Écran de chargement import / export */}
      <TransferLoadingOverlay state={transferOverlay} />

      {/* Toasts glassmorphiques */}
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="anim-fade-up glass-toast px-4 py-2 rounded-xl text-xs font-semibold text-center"
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
