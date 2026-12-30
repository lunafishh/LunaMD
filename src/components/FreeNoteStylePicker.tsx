import React, { useEffect, useRef, useState } from 'react';
import { Palette, X } from 'lucide-react';
import {
  FREE_NOTE_COLORS,
  FREE_NOTE_EMOJIS,
  getFreeNoteColorPreset,
  type FreeNoteColorId,
} from '../lib/luna';

interface FreeNoteStylePickerProps {
  icon?: string;
  color?: FreeNoteColorId;
  onChangeIcon: (icon?: string) => void;
  onChangeColor: (color?: FreeNoteColorId) => void;
}

export const FreeNoteStylePicker: React.FC<FreeNoteStylePickerProps> = ({
  icon,
  color,
  onChangeIcon,
  onChangeColor,
}) => {
  const [open, setOpen] = useState(false);
  const [customEmoji, setCustomEmoji] = useState('');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeColor = color || 'default';
  const preset = getFreeNoteColorPreset(activeColor);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customEmoji.trim();
    if (!trimmed) return;
    onChangeIcon(trimmed.slice(0, 8));
    setCustomEmoji('');
  };

  return (
    <div ref={wrapRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Icône émoji & couleur"
        aria-label="Personnaliser l’émoji et la couleur"
        aria-expanded={open}
        className={`w-9 h-9 rounded-xl flex items-center justify-center transition active:scale-95 ${
          activeColor !== 'default'
            ? `${preset.cardActiveClass} text-slate-900 dark:text-white`
            : 'glass-chip-btn text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        {icon ? (
          <span className="text-base leading-none select-none">{icon}</span>
        ) : (
          <Palette className="w-4 h-4" />
        )}
      </button>

      {open && (
        <div className="anim-modal-in glass-modal fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto top-16 sm:top-full sm:mt-2 w-auto sm:w-64 rounded-2xl p-3.5 z-40 shadow-xl space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-xs tracking-tight text-slate-900 dark:text-white">
              Icône & couleur
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer"
              className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Couleur de l'encadré */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Couleur
            </span>
            <div className="flex items-center justify-between gap-1.5">
              {FREE_NOTE_COLORS.map((c) => {
                const selected = c.id === activeColor;
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    aria-label={`Couleur ${c.label}`}
                    onClick={() => onChangeColor(c.id === 'default' ? undefined : c.id)}
                    className={`w-7 h-7 rounded-full transition active:scale-90 flex items-center justify-center ${
                      c.swatchClass
                    } ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-emerald-500 ring-offset-white dark:ring-offset-slate-900'
                        : 'hover:scale-110'
                    }`}
                  >
                    {c.id === 'default' && (
                      <X className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Émoji */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Émoji
              </span>
              {icon && (
                <button
                  type="button"
                  onClick={() => onChangeIcon(undefined)}
                  className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Retirer
                </button>
              )}
            </div>

            <div className="grid grid-cols-6 gap-1">
              {FREE_NOTE_EMOJIS.map((em) => {
                const selected = icon === em;
                return (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onChangeIcon(em)}
                    className={`h-8 rounded-lg flex items-center justify-center text-base transition active:scale-90 ${
                      selected
                        ? 'bg-emerald-500/20 ring-1 ring-emerald-500/50'
                        : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                    }`}
                  >
                    {em}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleApplyCustom} className="flex gap-1.5">
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value)}
                placeholder="Autre émoji…"
                aria-label="Saisir un émoji personnalisé"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-black/[0.045] dark:bg-white/[0.07] border border-transparent focus:border-emerald-500/50 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="glass-chip-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0 active:scale-95 transition"
              >
                OK
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
