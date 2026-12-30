import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Check, NotebookPen, Plus, Search, X } from 'lucide-react';
import {
  getFreeNoteColorPreset,
  type FreeNoteRecord,
  type FreeNoteSortOption,
} from '../lib/luna';

const SORT_STORAGE_KEY = 'lunamd_free_notes_sort';

const SORT_OPTIONS: Array<{ id: FreeNoteSortOption; label: string; shortLabel: string }> = [
  { id: 'updated-desc', label: 'Plus récent', shortLabel: 'Récent' },
  { id: 'updated-asc', label: 'Plus ancien', shortLabel: 'Ancien' },
  { id: 'title-asc', label: 'Titre A → Z', shortLabel: 'A → Z' },
  { id: 'title-desc', label: 'Titre Z → A', shortLabel: 'Z → A' },
];

function loadSortOption(): FreeNoteSortOption {
  try {
    const raw = localStorage.getItem(SORT_STORAGE_KEY);
    if (raw === 'updated-desc' || raw === 'updated-asc' || raw === 'title-asc' || raw === 'title-desc') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'updated-desc';
}

interface SidebarFreeNotesProps {
  freeNotes: Record<string, FreeNoteRecord>;
  activeFreeNoteId: string | null;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onRequestDeleteNote: (id: string) => void;
}

function getPreviewLine(content: string, title: string): string {
  const lines = (content || '').split(/\r?\n/);
  const normTitle = title.trim().toLowerCase();
  for (const raw of lines) {
    const trimmed = raw
      .replace(/^#+\s*/, '')
      .replace(/^[-*]\s+\[[ xX]\]\s*/, '')
      .replace(/^[-*]\s+/, '')
      .replace(/[*_`>~]/g, '')
      .replace(/(^|[\s(])#[a-zA-ZÀ-ÿ0-9_-]+/g, '')
      .trim();
    if (!trimmed) continue;
    if (trimmed.toLowerCase() === normTitle) continue;
    return trimmed;
  }
  return 'Note vide';
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export const SidebarFreeNotes: React.FC<SidebarFreeNotesProps> = ({
  freeNotes,
  activeFreeNoteId,
  onSelectNote,
  onCreateNote,
  onRequestDeleteNote,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<FreeNoteSortOption>(loadSortOption);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [sortMenuOpen]);

  const handleSelectSort = (option: FreeNoteSortOption) => {
    setSortBy(option);
    setSortMenuOpen(false);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, option);
    } catch {
      // ignore
    }
  };

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const getLongPressHandlers = (id: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button === 2) return;
      longPressFiredRef.current = false;
      clearPressTimer();
      pressStartRef.current = { x: e.clientX, y: e.clientY };
      pressTimerRef.current = window.setTimeout(() => {
        longPressFiredRef.current = true;
        if (navigator.vibrate) {
          try {
            navigator.vibrate(25);
          } catch {
            // ignore
          }
        }
        onRequestDeleteNote(id);
      }, 520);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      const start = pressStartRef.current;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
        clearPressTimer();
      }
    },
    onPointerUp: clearPressTimer,
    onPointerLeave: clearPressTimer,
    onPointerCancel: clearPressTimer,
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
    },
    onClick: () => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      onSelectNote(id);
    },
  });

  const sortedNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(freeNotes)
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.icon && n.icon.includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'updated-asc') return a.updatedAt.localeCompare(b.updatedAt);
        if (sortBy === 'title-asc') {
          return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
        }
        if (sortBy === 'title-desc') {
          return b.title.localeCompare(a.title, 'fr', { sensitivity: 'base' });
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [freeNotes, query, sortBy]);

  const activeSortOption = SORT_OPTIONS.find((o) => o.id === sortBy) || SORT_OPTIONS[0];
  const totalCount = Object.keys(freeNotes).length;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* En-tête + création rapide */}
      <div className="px-3 pb-2.5 space-y-2 border-b border-black/[0.07] dark:border-white/[0.09]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <NotebookPen className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
            <span className="font-display font-bold text-xs tracking-tight truncate">
              Prise de notes
            </span>
          </div>
          <button
            type="button"
            onClick={onCreateNote}
            title="Nouvelle note"
            aria-label="Créer une nouvelle note"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-sm active:scale-95 transition flex-shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {totalCount > 0 && (
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher…"
                aria-label="Rechercher dans les notes"
                className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-black/[0.045] dark:bg-white/[0.06] border border-transparent focus:border-emerald-500/50 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 transition"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Menu de tri */}
            <div ref={sortMenuRef} className="relative flex-shrink-0">
              <button
                type="button"
                onClick={() => setSortMenuOpen((prev) => !prev)}
                title={`Trier : ${activeSortOption.label}`}
                aria-label="Options de tri"
                aria-expanded={sortMenuOpen}
                className={`h-[30px] px-2 rounded-xl flex items-center gap-1 text-[11px] font-semibold transition whitespace-nowrap ${
                  sortMenuOpen
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'bg-black/[0.045] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-black/[0.08] dark:hover:bg-white/[0.10] border border-transparent'
                }`}
              >
                <ArrowUpDown className="w-3 h-3 flex-shrink-0" />
                <span>{activeSortOption.shortLabel}</span>
              </button>

              {sortMenuOpen && (
                <div className="anim-modal-in glass-modal absolute right-0 top-full mt-1.5 w-40 rounded-xl p-1 z-30 shadow-lg space-y-0.5">
                  {SORT_OPTIONS.map((opt) => {
                    const selected = opt.id === sortBy;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectSort(opt.id)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition ${
                          selected
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Liste des notes */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5">
        {sortedNotes.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {totalCount === 0
                ? 'Aucune note pour l’instant.'
                : 'Aucune note ne correspond à la recherche.'}
            </p>
            {totalCount === 0 && (
              <button
                type="button"
                onClick={onCreateNote}
                className="glass-chip-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-500/15 active:scale-[0.98] transition"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-500" />
                <span>Nouvelle note</span>
              </button>
            )}
          </div>
        ) : (
          sortedNotes.map((note) => {
            const isActive = note.id === activeFreeNoteId;
            const colorPreset = getFreeNoteColorPreset(note.color);
            return (
              <button
                key={note.id}
                type="button"
                {...getLongPressHandlers(note.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition select-none flex items-start gap-2.5 ${
                  isActive
                    ? `${colorPreset.cardActiveClass} text-slate-900 dark:text-white`
                    : `${colorPreset.cardClass} text-slate-800 dark:text-slate-200`
                }`}
              >
                {note.icon && (
                  <span
                    className="text-base leading-none mt-0.5 flex-shrink-0 select-none"
                    aria-hidden="true"
                  >
                    {note.icon}
                  </span>
                )}
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{note.title}</span>
                    <span className="text-[10px] font-mono text-slate-500/80 dark:text-slate-400/80 tabular-nums flex-shrink-0">
                      {formatShortDate(note.updatedAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600/90 dark:text-slate-300/80 truncate">
                    {getPreviewLine(note.content, note.title)}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <p className="px-3 py-1.5 text-[10px] text-center text-slate-400 dark:text-slate-500 tabular-nums">
        {totalCount === 0
          ? 'Appui long pour supprimer'
          : `${totalCount} note${totalCount > 1 ? 's' : ''} libre${totalCount > 1 ? 's' : ''}`}
      </p>
    </div>
  );
};
