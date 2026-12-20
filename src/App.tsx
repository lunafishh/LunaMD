import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudCheck,
  List,
  Menu,
  Moon,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Sun,
  Tag,
  WifiOff,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  defaultTemplate,
  formatDateKey,
  formatShortFR,
  formatSidebarDate,
  formatTimeFR,
  getTodayKey,
  highlightInlineTags,
  loadLunaState,
  parseDateKey,
  parseFrontmatter,
  renderMarkdownSafe,
  saveLunaState,
  toggleCheckboxInMarkdown,
  type DriveConfig,
  type LunaState,
  type NoteRecord,
} from './lib/luna';
import {
  DRIVE_FOLDER_NAME,
  GOOGLE_CLIENT_ID,
  createDriveFolderApi,
  downloadDriveFile,
  findOrCreateDriveFolder,
  listDriveFoldersApi,
  listDriveMarkdownFiles,
  openDriveFolderPicker,
  requestGoogleToken,
  revokeGoogleToken,
  uploadNoteToDriveApi,
  type DriveFolderMeta,
} from './lib/drive';
import { SettingsModal } from './components/SettingsModal';

const AUTO_SYNC_DEBOUNCE_MS = 1500;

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
        content: defaultTemplate(startKey),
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [saveLabel, setSaveLabel] = useState('Sauvegardé');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Google Drive runtime state (access token strictly in memory)
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveTokenExpiresAt, setDriveTokenExpiresAt] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [folders, setFolders] = useState<DriveFolderMeta[]>([]);
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyContainerRef = useRef<HTMLDivElement | null>(null);
  const autoSyncTimerRef = useRef<number | null>(null);
  const pendingDatesRef = useRef<Set<string>>(new Set());
  const toastIdRef = useRef(1);
  const tokenRef = useRef<string | null>(null);
  const tokenExpRef = useRef(0);
  tokenRef.current = driveToken;
  tokenExpRef.current = driveTokenExpiresAt;

  const isTokenValid = Boolean(driveToken && Date.now() < driveTokenExpiresAt);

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

  // Network listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleUnauthorized = useCallback(() => {
    setDriveToken(null);
    setDriveTokenExpiresAt(0);
    setFolders([]);
    tokenRef.current = null;
    tokenExpRef.current = 0;
  }, []);

  const ensureDriveFolderId = useCallback(
    async (token: string, forceRefresh = false): Promise<string> => {
      const existingId = stateRef.current.drive.folderId.trim();
      if (existingId && !forceRefresh) return existingId;
      const targetName = stateRef.current.drive.folderName?.trim() || DRIVE_FOLDER_NAME;
      const folder = await findOrCreateDriveFolder(token, targetName, handleUnauthorized);
      persistState((prev) => ({
        ...prev,
        drive: {
          ...prev.drive,
          folderId: folder.id,
          folderName: folder.name || targetName,
        },
      }));
      return folder.id;
    },
    [handleUnauthorized, persistState]
  );

  const pushSingleNote = useCallback(
    async (dateKey: string, notify: boolean) => {
      const token = tokenRef.current;
      const valid = Boolean(token && Date.now() < tokenExpRef.current);
      const current = stateRef.current;
      if (!navigator.onLine || !valid || !token) return;
      const note = current.notes[dateKey];
      if (!note) return;

      setIsSyncing(true);
      try {
        const folderId = await ensureDriveFolderId(token);
        const uploaded = await uploadNoteToDriveApi(
          token,
          folderId,
          dateKey,
          note,
          handleUnauthorized
        );
        const syncedAt = uploaded.modifiedTime || new Date().toISOString();
        persistState((prev) => ({
          ...prev,
          notes: {
            ...prev.notes,
            [dateKey]: {
              ...(prev.notes[dateKey] || note),
              driveFileId: uploaded.id,
              lastSyncedAt: syncedAt,
            },
          },
          drive: {
            ...prev.drive,
            lastSyncAt: new Date().toISOString(),
            lastSyncStatus: 'success',
            lastSyncMessage: `${dateKey}.md synchronisé`,
          },
        }));
        if (notify) showToast(`${dateKey}.md synchronisé`);
      } catch (err) {
        const message = err instanceof Error ? err.message : `Échec envoi ${dateKey}.md`;
        persistState((prev) => ({
          ...prev,
          drive: {
            ...prev.drive,
            lastSyncStatus: 'error',
            lastSyncMessage: message,
          },
        }));
      } finally {
        setIsSyncing(false);
      }
    },
    [ensureDriveFolderId, handleUnauthorized, persistState, showToast]
  );

  const scheduleAutoSync = useCallback(
    (dateKey: string) => {
      const current = stateRef.current;
      const valid = Boolean(tokenRef.current && Date.now() < tokenExpRef.current);
      if (!current.drive.autoSync || !navigator.onLine || !valid) {
        return;
      }
      pendingDatesRef.current.add(dateKey);
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = window.setTimeout(async () => {
        const dates = Array.from(pendingDatesRef.current);
        pendingDatesRef.current.clear();
        for (const key of dates) {
          await pushSingleNote(key, false);
        }
      }, AUTO_SYNC_DEBOUNCE_MS);
    },
    [pushSingleNote]
  );

  const syncNow = useCallback(
    async (explicitToken?: string, explicitFolderId?: string) => {
      const token = explicitToken || tokenRef.current;
      const exp = explicitToken ? Date.now() + 60_000 : tokenExpRef.current;

      if (isSyncing) return;
      if (!navigator.onLine) {
        showToast('Hors ligne : mode local actif');
        return;
      }
      if (!token || Date.now() >= exp) {
        showToast('Connectez-vous avec Google');
        return;
      }

      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      setIsSyncing(true);

      let pulled = 0;
      let pushed = 0;

      try {
        let folderId = explicitFolderId || (await ensureDriveFolderId(token));
        let remoteFiles;
        try {
          remoteFiles = await listDriveMarkdownFiles(token, folderId, handleUnauthorized);
        } catch (err) {
          // If cached folderId was removed/trashed on Drive, locate or recreate it automatically
          if (err instanceof Error && err.message.includes('(404)')) {
            folderId = await ensureDriveFolderId(token, true);
            remoteFiles = await listDriveMarkdownFiles(token, folderId, handleUnauthorized);
          } else {
            throw err;
          }
        }
        const remoteByDate: Record<string, (typeof remoteFiles)[number]> = {};

        for (const file of remoteFiles) {
          if (!file.name || !file.name.toLowerCase().endsWith('.md')) continue;
          const m = file.name.match(/^(\d{4}-\d{2}-\d{2})\.md$/i);
          if (!m) continue;
          const dateKey = m[1];
          const prev = remoteByDate[dateKey];
          if (!prev || new Date(file.modifiedTime) > new Date(prev.modifiedTime)) {
            remoteByDate[dateKey] = file;
          }
        }

        const nextNotes: Record<string, NoteRecord> = { ...stateRef.current.notes };

        // PULL
        for (const [dateKey, file] of Object.entries(remoteByDate)) {
          const localNote = nextNotes[dateKey];
          const remoteMs = new Date(file.modifiedTime).getTime();
          const localMs = localNote?.updatedAt ? new Date(localNote.updatedAt).getTime() : 0;
          const isUntouchedTemplate =
            Boolean(localNote) &&
            !localNote.driveFileId &&
            !localNote.lastSyncedAt &&
            localNote.content.trim() === defaultTemplate(dateKey).trim();

          if (!localNote || isUntouchedTemplate || remoteMs > localMs + 500) {
            const text = await downloadDriveFile(token, file.id, handleUnauthorized);
            nextNotes[dateKey] = {
              content: text,
              updatedAt: file.modifiedTime,
              driveFileId: file.id,
              lastSyncedAt: file.modifiedTime,
            };
            pulled++;
          } else if (!localNote.driveFileId) {
            nextNotes[dateKey] = { ...localNote, driveFileId: file.id };
          }
        }

        // PUSH
        for (const dateKey of Object.keys(nextNotes)) {
          const note = nextNotes[dateKey];
          const isUntouchedTemplate =
            !note.driveFileId &&
            !note.lastSyncedAt &&
            note.content.trim() === defaultTemplate(dateKey).trim();
          if (isUntouchedTemplate) continue;

          const localMs = note.updatedAt ? new Date(note.updatedAt).getTime() : 0;
          const syncedMs = note.lastSyncedAt ? new Date(note.lastSyncedAt).getTime() : 0;
          const remoteFile = remoteByDate[dateKey];
          const remoteMs = remoteFile ? new Date(remoteFile.modifiedTime).getTime() : 0;

          const needsUpload =
            !note.driveFileId || localMs > syncedMs + 500 || (remoteFile && localMs > remoteMs + 500);
          if (!needsUpload) continue;

          const uploaded = await uploadNoteToDriveApi(
            token,
            folderId,
            dateKey,
            note,
            handleUnauthorized
          );
          nextNotes[dateKey] = {
            ...note,
            driveFileId: uploaded.id,
            lastSyncedAt: uploaded.modifiedTime || new Date().toISOString(),
          };
          pushed++;
        }

        const summary = `${pulled} reçue(s), ${pushed} envoyée(s)`;
        persistState((prev) => ({
          ...prev,
          notes: nextNotes,
          drive: {
            ...prev.drive,
            lastSyncAt: new Date().toISOString(),
            lastSyncStatus: 'success',
            lastSyncMessage: summary,
          },
        }));
        showToast(`Sync terminée · ${summary}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Échec de synchronisation';
        persistState((prev) => ({
          ...prev,
          drive: {
            ...prev.drive,
            lastSyncStatus: 'error',
            lastSyncMessage: message,
          },
        }));
        showToast('Erreur de synchronisation Drive');
      } finally {
        setIsSyncing(false);
        pendingDatesRef.current.clear();
      }
    },
    [ensureDriveFolderId, handleUnauthorized, isSyncing, persistState, showToast]
  );

  // Navigation
  const openDate = useCallback(
    (dateKey: string) => {
      setActiveDate(dateKey);
      persistState((prev) => {
        if (prev.notes[dateKey]) return prev;
        return {
          ...prev,
          notes: {
            ...prev.notes,
            [dateKey]: {
              content: defaultTemplate(dateKey),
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
        const valid = Boolean(tokenRef.current && Date.now() < tokenExpRef.current);
        if (navigator.onLine && valid && stateRef.current.drive.autoSync) {
          if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
          pushSingleNote(activeDate, true);
        } else {
          showToast('Sauvegardé localement');
        }
      } else if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDate, pushSingleNote, settingsOpen, showToast, toggleMode]);

  const handleEditorChange = (val: string) => {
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
    scheduleAutoSync(activeDate);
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
      scheduleAutoSync(activeDate);
    },
    [activeDate, persistState, scheduleAutoSync]
  );

  // Import / Export .md
  const handleImportMd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const updates: Record<string, NoteRecord> = {};
    const touched: string[] = [];

    for (const file of files) {
      const text = await file.text();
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
    }));
    e.target.value = '';
    showToast(`${files.length} fichier(s) .md importé(s)`);
    touched.forEach((d) => scheduleAutoSync(d));
  };

  const exportCurrentMd = async () => {
    const filename = `${activeDate}.md`;
    const content = state.notes[activeDate]?.content || '';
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

  // Drive modal handlers
  const handleUpdateDrive = (patch: Partial<DriveConfig>) => {
    persistState((prev) => ({
      ...prev,
      drive: { ...prev.drive, ...patch },
    }));
  };

  const handleConnectToggle = () => {
    if (isTokenValid) {
      revokeGoogleToken(driveToken);
      handleUnauthorized();
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      pendingDatesRef.current.clear();
      handleUpdateDrive({ lastSyncStatus: 'idle', lastSyncMessage: '' });
      showToast('Déconnecté de Google Drive');
      return;
    }

    if (!navigator.onLine) {
      showToast('Mode hors ligne : impossible de se connecter');
      return;
    }

    requestGoogleToken(
      GOOGLE_CLIENT_ID,
      'drive',
      (token, expiresAt) => {
        setDriveToken(token);
        setDriveTokenExpiresAt(expiresAt);
        tokenRef.current = token;
        tokenExpRef.current = expiresAt;
        handleUpdateDrive({ lastSyncStatus: 'connected', lastSyncMessage: '' });
        showToast('Connecté à Google Drive');
        void syncNow(token);
      },
      (msg) => {
        handleUpdateDrive({ lastSyncStatus: 'error', lastSyncMessage: msg });
        showToast('Connexion Google refusée');
      }
    );
  };

  const handleLoadFolders = useCallback(async () => {
    const token = tokenRef.current;
    if (!navigator.onLine || !token || Date.now() >= tokenExpRef.current) return;
    setIsLoadingFolders(true);
    try {
      const list = await listDriveFoldersApi(token, handleUnauthorized);
      setFolders(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Impossible de charger les dossiers';
      showToast(message);
    } finally {
      setIsLoadingFolders(false);
    }
  }, [handleUnauthorized, showToast]);

  const handleSelectFolder = useCallback(
    (folder: DriveFolderMeta) => {
      const prev = stateRef.current;
      const changed = folder.id !== prev.drive.folderId;
      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      pendingDatesRef.current.clear();

      const nextNotes: Record<string, NoteRecord> = changed
        ? Object.fromEntries(
            Object.entries(prev.notes).map(([key, note]) => [
              key,
              { content: note.content, updatedAt: note.updatedAt },
            ])
          )
        : prev.notes;

      const nextState: LunaState = {
        ...prev,
        notes: nextNotes,
        drive: {
          ...prev.drive,
          folderId: folder.id,
          folderName: folder.name,
          lastSyncStatus: 'connected',
          lastSyncMessage: '',
        },
      };

      stateRef.current = nextState;
      persistState(() => nextState);
      setFolders((curr) =>
        curr.some((f) => f.id === folder.id)
          ? curr
          : [...curr, folder].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      );
      showToast(`Dossier « ${folder.name} » sélectionné`);
      if (tokenRef.current && Date.now() < tokenExpRef.current && navigator.onLine) {
        void syncNow(tokenRef.current, folder.id);
      }
    },
    [persistState, showToast, syncNow]
  );

  const handleCreateFolder = useCallback(
    async (name: string) => {
      const token = tokenRef.current;
      if (!navigator.onLine || !token || Date.now() >= tokenExpRef.current) {
        showToast('Connectez-vous avec Google');
        return;
      }
      setIsCreatingFolder(true);
      try {
        const created = await createDriveFolderApi(token, name, handleUnauthorized);
        setFolders((curr) =>
          curr.some((f) => f.id === created.id)
            ? curr
            : [...curr, created].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
        );
        handleSelectFolder(created);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur création dossier';
        persistState((prev) => ({
          ...prev,
          drive: { ...prev.drive, lastSyncStatus: 'error', lastSyncMessage: message },
        }));
        showToast(message);
      } finally {
        setIsCreatingFolder(false);
      }
    },
    [handleSelectFolder, handleUnauthorized, persistState, showToast]
  );

  const handleOpenPicker = useCallback(() => {
    const token = tokenRef.current;
    if (!navigator.onLine || !token || Date.now() >= tokenExpRef.current) {
      showToast('Connectez-vous avec Google');
      return;
    }
    openDriveFolderPicker(
      token,
      (folder) => handleSelectFolder(folder),
      (msg) => {
        persistState((prev) => ({
          ...prev,
          drive: { ...prev.drive, lastSyncStatus: 'error', lastSyncMessage: msg },
        }));
        showToast(msg);
      }
    );
  }, [handleSelectFolder, persistState, showToast]);

  // Reading view content parsing & DOM enhancement
  const activeNoteContent = state.notes[activeDate]?.content || '';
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

  // Compact sidebar sync icon & tooltip
  let sbSyncIcon = <Cloud className="w-4 h-4" />;
  let sbSyncLabel = 'Local';
  if (isSyncing) {
    sbSyncIcon = <RefreshCw className="w-4 h-4 text-emerald-500 animate-spin" />;
    sbSyncLabel = 'Synchro…';
  } else if (!isOnline) {
    sbSyncIcon = <WifiOff className="w-4 h-4 text-amber-500" />;
    sbSyncLabel = 'Hors ligne';
  } else if (state.drive.lastSyncStatus === 'error' && state.drive.lastSyncMessage) {
    sbSyncIcon = <AlertCircle className="w-4 h-4 text-rose-500" />;
    sbSyncLabel = 'Erreur';
  } else if (isTokenValid) {
    sbSyncIcon = <CloudCheck className="w-4 h-4 text-emerald-500" />;
    sbSyncLabel = state.drive.lastSyncAt ? formatTimeFR(state.drive.lastSyncAt) : 'Prêt';
  }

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
                    const isActive = key === activeDate;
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

        {/* Pied de barre latérale minimal : icône Paramètres & icône statut synchro */}
        <div className="p-2.5 border-t border-black/[0.07] dark:border-white/[0.09]">
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(true);
              setDrawerOpen(false);
            }}
            title={`Paramètres · ${sbSyncLabel} (Cmd+,)`}
            aria-label={`Paramètres (${sbSyncLabel})`}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition"
          >
            <Settings className="w-4 h-4" />
            <span className="inline-flex items-center justify-center">{sbSyncIcon}</span>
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
                {activeDate}.md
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
                  {activeDate}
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
              placeholder={`---\ndate: ${activeDate}\ntags:\n  - daily\n---\n\n# ${activeDate}\n`}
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

      {/* Modale Paramètres & Google Drive */}
      <SettingsModal
        open={settingsOpen}
        darkMode={state.darkMode}
        drive={state.drive}
        isConnected={isTokenValid}
        isOnline={isOnline}
        isSyncing={isSyncing}
        folders={folders}
        isLoadingFolders={isLoadingFolders}
        isCreatingFolder={isCreatingFolder}
        onClose={() => setSettingsOpen(false)}
        onToggleTheme={() => persistState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
        onUpdateDrive={handleUpdateDrive}
        onConnectToggle={handleConnectToggle}
        onSyncNow={() => void syncNow()}
        onLoadFolders={() => void handleLoadFolders()}
        onSelectFolder={handleSelectFolder}
        onCreateFolder={handleCreateFolder}
        onOpenPicker={handleOpenPicker}
        onImportMd={handleImportMd}
        onExportMd={exportCurrentMd}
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
