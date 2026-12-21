import React, { useMemo, useRef, useState } from 'react';
import { Cake, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatDateKey,
  formatSidebarDate,
  getBirthdaysForDate,
  getTodayKey,
  parseDateKey,
  type NoteRecord,
} from '../lib/luna';

interface SidebarCalendarProps {
  activeDate: string;
  isNoteDoc: boolean;
  notes: Record<string, NoteRecord>;
  birthdaysMap: Record<string, string[]>;
  onSelectDate: (dateKey: string) => void;
  onRequestDeleteNote: (dateKey: string) => void;
}

const WEEKDAYS_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const SidebarCalendar: React.FC<SidebarCalendarProps> = ({
  activeDate,
  isNoteDoc,
  notes,
  birthdaysMap,
  onSelectDate,
  onRequestDeleteNote,
}) => {
  const initialDate = parseDateKey(activeDate);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [lastActiveDate, setLastActiveDate] = useState(activeDate);

  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
  };

  const getLongPressHandlers = (key: string, enabled: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!enabled || e.button === 2) return;
      longPressFiredRef.current = false;
      pressStartRef.current = { x: e.clientX, y: e.clientY };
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
        onRequestDeleteNote(key);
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
      if (enabled) e.preventDefault();
    },
    onClick: () => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      onSelectDate(key);
    },
  });

  // Follow activeDate month when user navigates via arrows or "Aujourd'hui"
  if (activeDate !== lastActiveDate) {
    const d = parseDateKey(activeDate);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setLastActiveDate(activeDate);
  }

  const todayKey = getTodayKey();

  const { monthLabel, cells, monthKeys } = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const labelRaw = firstOfMonth.toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric',
    });
    const label = labelRaw.charAt(0).toUpperCase() + labelRaw.slice(1);

    // Monday = 0, Sunday = 6
    const startWeekday = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const grid: Array<{ key: string; day: number; inMonth: boolean }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      grid.push({ key: formatDateKey(d), day: d.getDate(), inMonth: false });
    }

    const keysInMonth: string[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      const key = formatDateKey(d);
      if (notes[key]) keysInMonth.push(key);
      grid.push({ key, day, inMonth: true });
    }

    const remainder = grid.length % 7;
    if (remainder !== 0) {
      const extra = 7 - remainder;
      for (let day = 1; day <= extra; day++) {
        const d = new Date(viewYear, viewMonth + 1, day);
        grid.push({ key: formatDateKey(d), day: d.getDate(), inMonth: false });
      }
    }

    keysInMonth.sort((a, b) => b.localeCompare(a));

    return { monthLabel: label, cells: grid, monthKeys: keysInMonth };
  }, [notes, viewMonth, viewYear]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Calendrier compact intégré */}
      <div className="px-3 pt-0.5 pb-2.5 border-b border-black/[0.07] dark:border-white/[0.09]">
        <div className="flex items-center justify-between gap-1 mb-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Mois précédent"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display font-bold text-xs tracking-tight text-slate-900 dark:text-slate-100 text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Mois suivant"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {WEEKDAYS_FR.map((label, idx) => (
            <div
              key={`${label}-${idx}`}
              className="text-[10px] font-bold text-slate-500 dark:text-slate-400 py-0.5"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map(({ key, day, inMonth }) => {
            const hasNote = Boolean(notes[key]);
            const dayBirthdays = getBirthdaysForDate(key, birthdaysMap);
            const hasBirthday = dayBirthdays.length > 0;
            const isSelected = isNoteDoc && key === activeDate;
            const isToday = key === todayKey;

            let cellStyle = '';
            if (isSelected && hasBirthday) {
              cellStyle =
                'bg-amber-400 text-slate-950 font-bold shadow-sm ring-2 ring-amber-300/80';
            } else if (isSelected) {
              cellStyle = 'bg-emerald-500 text-slate-950 font-bold shadow-sm';
            } else if (hasBirthday && inMonth) {
              cellStyle =
                'bg-amber-400/25 dark:bg-amber-400/20 text-amber-800 dark:text-amber-200 ring-1 ring-amber-400/75 font-semibold hover:bg-amber-400/35 dark:hover:bg-amber-400/30';
            } else if (hasBirthday) {
              cellStyle =
                'bg-amber-400/12 text-amber-700/75 dark:text-amber-300/65 ring-1 ring-amber-400/40 hover:bg-amber-400/20';
            } else if (isToday) {
              cellStyle =
                'ring-1 ring-emerald-500/70 font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]';
            } else if (inMonth) {
              cellStyle =
                'text-slate-800 dark:text-slate-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]';
            } else {
              cellStyle =
                'text-slate-400 dark:text-slate-600 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]';
            }

            const title = hasBirthday
              ? `Anniversaire : ${dayBirthdays.join(', ')}`
              : hasNote
                ? `${key} (note existante)`
                : key;

            return (
              <button
                key={key}
                type="button"
                title={hasNote ? `${title} — appui long pour supprimer` : title}
                aria-label={title}
                {...getLongPressHandlers(key, hasNote)}
                className={`relative aspect-square rounded-lg flex flex-col items-center justify-center text-[11px] leading-none tabular-nums transition active:scale-95 select-none [-webkit-touch-callout:none] ${cellStyle}`}
              >
                {hasBirthday ? (
                  <Cake
                    className={`w-2.5 h-2.5 mb-0.5 ${
                      isSelected
                        ? 'text-slate-950'
                        : inMonth
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-amber-600/60 dark:text-amber-300/60'
                    }`}
                  />
                ) : null}
                <span>{day}</span>
                {hasNote && !hasBirthday && (
                  <span
                    className={`w-1 h-1 rounded-full mt-0.5 ${
                      isSelected
                        ? 'bg-slate-950/75'
                        : inMonth
                          ? 'bg-emerald-500'
                          : 'bg-emerald-500/45'
                    }`}
                  />
                )}
                {hasNote && hasBirthday && (
                  <span
                    className={`absolute top-0.5 right-0.5 w-1 h-1 rounded-full ${
                      isSelected ? 'bg-slate-950/70' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-[10px] font-medium text-slate-500 dark:text-slate-400 text-center tabular-nums">
          {monthKeys.length} note{monthKeys.length > 1 ? 's' : ''} ce mois-ci
        </p>
      </div>

      {/* Notes du mois affiché */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
        {monthKeys.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Aucune note ce mois-ci
          </div>
        ) : (
          monthKeys.map((key) => {
            const isActive = isNoteDoc && key === activeDate;
            const dayBirthdays = getBirthdaysForDate(key, birthdaysMap);
            return (
              <button
                key={key}
                type="button"
                title="Appui long pour supprimer"
                {...getLongPressHandlers(key, true)}
                className={`w-full text-left px-3 py-2 rounded-xl transition flex items-center justify-between gap-2 select-none [-webkit-touch-callout:none] ${
                  isActive
                    ? 'glass-note-active font-semibold text-slate-900 dark:text-white'
                    : 'border border-transparent hover:bg-black/[0.045] dark:hover:bg-white/[0.06] text-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="text-xs capitalize truncate">{formatSidebarDate(key)}</span>
                <span className="flex items-center gap-1 flex-shrink-0">
                  {dayBirthdays.length > 0 && (
                    <span
                      title={`Anniversaire : ${dayBirthdays.join(', ')}`}
                      className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-amber-400/25 text-amber-700 dark:text-amber-300"
                    >
                      <Cake className="w-3 h-3" />
                    </span>
                  )}
                  {key === todayKey && (
                    <span className="luna-tag !text-[9px] !py-0 !px-1.5 !m-0">Jour</span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
