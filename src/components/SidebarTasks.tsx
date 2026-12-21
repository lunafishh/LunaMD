import React, { useMemo, useRef } from 'react';
import { CalendarClock, CalendarDays, Check, CheckSquare } from 'lucide-react';
import {
  extractTasksFromMarkdown,
  formatDateKey,
  formatSidebarDate,
  getTodayKey,
  parseDateKey,
  type MarkdownTask,
  type NoteRecord,
} from '../lib/luna';

interface SidebarTasksProps {
  notes: Record<string, NoteRecord>;
  activeDate: string;
  isNoteDoc: boolean;
  onSelectDate: (dateKey: string) => void;
  onToggleTask: (dateKey: string, taskIndex: number) => void;
  onRequestDeleteNote?: (dateKey: string) => void;
}

interface DayTaskGroup {
  key: string;
  label: string;
  hasNote: boolean;
  tasks: MarkdownTask[];
}

export const SidebarTasks: React.FC<SidebarTasksProps> = ({
  notes,
  activeDate,
  isNoteDoc,
  onSelectDate,
  onToggleTask,
  onRequestDeleteNote,
}) => {
  const todayKey = getTodayKey();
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

  const getLongPressHandlers = (key: string, hasNote: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!hasNote || !onRequestDeleteNote || e.button === 2) return;
      longPressFiredRef.current = false;
      pressStartRef.current = { x: e.clientX, y: e.clientY };
      clearPressTimer();
      pressStartRef.current = { x: e.clientX, y: e.clientY };
      pressTimerRef.current = window.setTimeout(() => {
        longPressFiredRef.current = true;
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
      if (hasNote && onRequestDeleteNote) e.preventDefault();
    },
    onClick: () => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      onSelectDate(key);
    },
  });

  const { todayGroup, tomorrowGroup, weekGroups, weekCounts } = useMemo(() => {
    const todayDate = parseDateKey(todayKey);
    const tomorrowDate = new Date(todayDate);
    tomorrowDate.setDate(todayDate.getDate() + 1);
    const tomorrowKey = formatDateKey(tomorrowDate);

    const buildGroup = (key: string, label: string): DayTaskGroup => {
      const note = notes[key];
      return {
        key,
        label,
        hasNote: Boolean(note),
        tasks: note ? extractTasksFromMarkdown(note.content) : [],
      };
    };

    const todayG = buildGroup(todayKey, formatSidebarDate(todayKey));
    const tomorrowG = buildGroup(tomorrowKey, formatSidebarDate(tomorrowKey));

    // Remaining days of the current week (Mon=0 .. Sun=6) excluding today & tomorrow
    const weekdayIdx = (todayDate.getDay() + 6) % 7;
    const monday = new Date(todayDate);
    monday.setDate(todayDate.getDate() - weekdayIdx);

    const weekG: DayTaskGroup[] = [];
    let total = 0;
    let done = 0;

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const k = formatDateKey(d);
      if (k === todayKey || k === tomorrowKey) continue;
      const g = buildGroup(k, formatSidebarDate(k));
      if (g.tasks.length > 0) {
        total += g.tasks.length;
        done += g.tasks.filter((t) => t.checked).length;
        weekG.push(g);
      }
    }

    return {
      todayGroup: todayG,
      tomorrowGroup: tomorrowG,
      weekGroups: weekG,
      weekCounts: { done, total },
    };
  }, [notes, todayKey]);

  const renderTaskRow = (dateKey: string, task: MarkdownTask) => (
    <div
      key={`${dateKey}-${task.index}`}
      className="flex items-start gap-2 py-1 text-xs leading-snug"
    >
      <button
        type="button"
        onClick={() => onToggleTask(dateKey, task.index)}
        aria-label={task.checked ? 'Marquer comme non fait' : 'Marquer comme fait'}
        className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 transition active:scale-90 ${
          task.checked
            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
            : 'border-slate-400/70 dark:border-slate-500/80 hover:border-emerald-500'
        }`}
      >
        {task.checked && <Check className="w-2.5 h-2.5 stroke-[3.2]" />}
      </button>
      <button
        type="button"
        onClick={() => onSelectDate(dateKey)}
        className={`flex-1 min-w-0 text-left break-words transition ${
          task.checked
            ? 'line-through text-slate-400 dark:text-slate-500'
            : 'text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400'
        }`}
      >
        {task.text}
      </button>
    </div>
  );

  const renderSectionBadge = (tasks: MarkdownTask[]) => {
    if (tasks.length === 0) return null;
    const done = tasks.filter((t) => t.checked).length;
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/[0.06] dark:bg-white/[0.10] text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
        {done}/{tasks.length}
      </span>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 py-1 space-y-2.5">
      {/* Encadré : Aujourd'hui */}
      <section className="rounded-xl bg-white/55 dark:bg-white/[0.055] border border-emerald-500/25 dark:border-emerald-400/20 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            {...getLongPressHandlers(todayGroup.key, todayGroup.hasNote)}
            className="flex items-center gap-1.5 min-w-0 text-left group select-none [-webkit-touch-callout:none]"
          >
            <CheckSquare className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
            <span className="text-xs font-display font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition truncate">
              Aujourd’hui
            </span>
          </button>
          {renderSectionBadge(todayGroup.tasks)}
        </div>
        {todayGroup.tasks.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 py-0.5">
            Aucune tâche pour aujourd’hui.
          </p>
        ) : (
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {todayGroup.tasks.map((t) => renderTaskRow(todayGroup.key, t))}
          </div>
        )}
      </section>

      {/* Encadré : Demain */}
      <section className="rounded-xl bg-white/45 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            {...getLongPressHandlers(tomorrowGroup.key, tomorrowGroup.hasNote)}
            className="flex items-center gap-1.5 min-w-0 text-left group select-none [-webkit-touch-callout:none]"
          >
            <CalendarClock className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
            <span className="text-xs font-display font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition truncate">
              Demain
            </span>
          </button>
          {renderSectionBadge(tomorrowGroup.tasks)}
        </div>
        {tomorrowGroup.tasks.length === 0 ? (
          <div className="flex items-center justify-between gap-2 py-0.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {tomorrowGroup.hasNote ? 'Aucune tâche prévue.' : 'Note non créée.'}
            </p>
            {!tomorrowGroup.hasNote && (
              <button
                type="button"
                onClick={() => onSelectDate(tomorrowGroup.key)}
                className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Ouvrir
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {tomorrowGroup.tasks.map((t) => renderTaskRow(tomorrowGroup.key, t))}
          </div>
        )}
      </section>

      {/* Encadré : Cette semaine */}
      <section className="rounded-xl bg-white/45 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <CalendarDays className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
            <span className="text-xs font-display font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Cette semaine
            </span>
          </div>
          {weekCounts.total > 0 && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/[0.06] dark:bg-white/[0.10] text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {weekCounts.done}/{weekCounts.total}
            </span>
          )}
        </div>

        {weekGroups.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 py-0.5">
            Aucune autre tâche cette semaine.
          </p>
        ) : (
          <div className="space-y-2.5">
            {weekGroups.map((group) => {
              const isSelected = isNoteDoc && activeDate === group.key;
              return (
                <div
                  key={group.key}
                  className={`rounded-lg px-2 py-1.5 ${
                    isSelected
                      ? 'bg-emerald-500/10 border border-emerald-500/25'
                      : 'bg-black/[0.025] dark:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    {...getLongPressHandlers(group.key, group.hasNote)}
                    className="w-full flex items-center justify-between gap-2 mb-1 text-left select-none [-webkit-touch-callout:none]"
                  >
                    <span className="text-[11px] font-semibold capitalize text-slate-600 dark:text-slate-300 truncate hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                      {group.label}
                    </span>
                    {renderSectionBadge(group.tasks)}
                  </button>
                  <div className="space-y-0.5">
                    {group.tasks.map((t) => renderTaskRow(group.key, t))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
