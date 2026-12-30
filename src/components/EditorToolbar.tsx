import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  BoxSelect,
  Check,
  CheckCircle2,
  CornerDownLeft,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Table,
  Underline,
  X,
} from 'lucide-react';

type ToolbarPopover = 'highlight' | 'color' | 'callout' | 'align' | null;

interface EditorToolbarProps {
  saveLabel: string;
  onInsert: (before: string, after: string, fallbackText?: string) => void;
}

const HIGHLIGHT_OPTIONS = [
  { id: 'amber', label: 'Jaune', before: '==', after: '==', swatch: 'bg-amber-300' },
  { id: 'emerald', label: 'Vert', before: '<mark class="hl-emerald">', after: '</mark>', swatch: 'bg-emerald-400' },
  { id: 'sky', label: 'Bleu', before: '<mark class="hl-sky">', after: '</mark>', swatch: 'bg-sky-400' },
  { id: 'violet', label: 'Violet', before: '<mark class="hl-violet">', after: '</mark>', swatch: 'bg-violet-400' },
  { id: 'rose', label: 'Rose', before: '<mark class="hl-rose">', after: '</mark>', swatch: 'bg-rose-400' },
];

const TEXT_COLOR_OPTIONS = [
  { id: 'emerald', label: 'Émeraude', cls: 'tc-emerald', swatch: 'bg-emerald-500' },
  { id: 'sky', label: 'Bleu', cls: 'tc-sky', swatch: 'bg-sky-500' },
  { id: 'violet', label: 'Violet', cls: 'tc-violet', swatch: 'bg-violet-500' },
  { id: 'amber', label: 'Ambre', cls: 'tc-amber', swatch: 'bg-amber-500' },
  { id: 'orange', label: 'Orange', cls: 'tc-orange', swatch: 'bg-orange-500' },
  { id: 'rose', label: 'Rose', cls: 'tc-rose', swatch: 'bg-rose-500' },
];

const CALLOUT_OPTIONS = [
  { id: 'box', label: 'Cadre verre', icon: '▢', prefix: '\n> [!box]\n> ', fallback: 'Texte encadré' },
  { id: 'note', label: 'Note / Info', icon: 'ℹ️', prefix: '\n> [!note] Note\n> ', fallback: 'Information importante' },
  { id: 'tip', label: 'Astuce', icon: '💡', prefix: '\n> [!tip] Astuce\n> ', fallback: 'Mon astuce' },
  { id: 'warn', label: 'Important', icon: '⚠️', prefix: '\n> [!warn] Important\n> ', fallback: 'À retenir' },
  { id: 'love', label: 'Coup de cœur', icon: '❤️', prefix: '\n> [!love] Coup de cœur\n> ', fallback: 'Mon favori' },
  { id: 'star', label: 'Favori', icon: '⭐', prefix: '\n> [!star] Top\n> ', fallback: 'Note 95/100' },
];

const ALIGN_OPTIONS = [
  { id: 'left', label: 'Gauche', cls: 'align-left', Icon: AlignLeft },
  { id: 'center', label: 'Centré', cls: 'align-center', Icon: AlignCenter },
  { id: 'right', label: 'Droite', cls: 'align-right', Icon: AlignRight },
];

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ saveLabel, onInsert }) => {
  const [openPopover, setOpenPopover] = useState<ToolbarPopover>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;
    const onMouseDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPopover]);

  const toggle = (name: Exclude<ToolbarPopover, null>) => {
    setOpenPopover((prev) => (prev === name ? null : name));
  };

  const applyAndClose = (before: string, after: string, fallback?: string) => {
    onInsert(before, after, fallback);
    setOpenPopover(null);
  };

  const btnBase =
    'glass-chip-btn h-9 min-w-[36px] px-2 flex items-center justify-center rounded-lg text-xs active:scale-95 transition flex-shrink-0';
  const popoverBtnActive = 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300';

  return (
    <div ref={wrapRef} className="relative z-20 flex-shrink-0">
      {/* Popover flottant au-dessus de la barre (jamais coupé par le scroll horizontal) */}
      {openPopover && (
        <div className="anim-modal-in glass-modal absolute bottom-full mb-2 left-3 right-3 sm:left-auto sm:right-auto sm:ml-3 sm:w-max max-w-[calc(100vw-1.5rem)] rounded-2xl p-2.5 shadow-xl space-y-2">
          <div className="flex items-center justify-between gap-4 px-1">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {openPopover === 'highlight'
                ? 'Surlignage'
                : openPopover === 'color'
                  ? 'Couleur du texte'
                  : openPopover === 'callout'
                    ? 'Encadré'
                    : 'Alignement'}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenPopover(null)}
              aria-label="Fermer"
              className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {openPopover === 'highlight' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {HIGHLIGHT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyAndClose(opt.before, opt.after, 'texte surligné')}
                  className="px-2.5 py-1.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] flex items-center gap-1.5 text-xs font-medium active:scale-95 transition"
                >
                  <span className={`w-3.5 h-3.5 rounded-full ${opt.swatch}`} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}

          {openPopover === 'color' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {TEXT_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    applyAndClose(`<span class="${opt.cls}">`, '</span>', 'texte coloré')
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] flex items-center gap-1.5 text-xs font-medium active:scale-95 transition"
                >
                  <span className={`w-3.5 h-3.5 rounded-full ${opt.swatch}`} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}

          {openPopover === 'callout' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {CALLOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyAndClose(opt.prefix, '\n', opt.fallback)}
                  className="px-2.5 py-2 rounded-xl bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] flex items-center gap-1.5 text-xs font-medium text-left active:scale-95 transition whitespace-nowrap"
                >
                  <span className="text-sm leading-none">{opt.icon}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          )}

          {openPopover === 'align' && (
            <div className="flex items-center gap-1.5">
              {ALIGN_OPTIONS.map(({ id, label, cls, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    applyAndClose(`\n<div class="${cls}">\n\n`, '\n\n</div>\n', 'Texte aligné')
                  }
                  className="px-3 py-1.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.07] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] flex items-center gap-1.5 text-xs font-medium active:scale-95 transition"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Barre d'outils scrollable horizontalement */}
      <footer className="glass-toolbar safe-toolbar-pad flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5">
          {/* Titres */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('# ', '')}
            title="Titre 1"
            className={`${btnBase} font-display font-extrabold`}
          >
            H1
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('## ', '')}
            title="Titre 2"
            className={`${btnBase} font-display font-bold`}
          >
            H2
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('### ', '')}
            title="Titre 3"
            className={`${btnBase} font-display font-semibold`}
          >
            H3
          </button>

          <span className="w-px h-5 bg-black/[0.10] dark:bg-white/[0.12] flex-shrink-0 mx-0.5" />

          {/* Styles de texte */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('**', '**')}
            title="Gras"
            aria-label="Gras"
            className={btnBase}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('*', '*')}
            title="Italique"
            aria-label="Italique"
            className={btnBase}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('<u>', '</u>')}
            title="Souligné"
            aria-label="Souligné"
            className={btnBase}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('~~', '~~')}
            title="Barré"
            aria-label="Barré"
            className={btnBase}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-5 bg-black/[0.10] dark:bg-white/[0.12] flex-shrink-0 mx-0.5" />

          {/* Surlignage, Couleur, Encadré, Alignement */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('highlight')}
            title="Surlignage"
            aria-label="Surlignage"
            aria-expanded={openPopover === 'highlight'}
            className={`${btnBase} ${openPopover === 'highlight' ? popoverBtnActive : ''}`}
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('color')}
            title="Couleur du texte"
            aria-label="Couleur du texte"
            aria-expanded={openPopover === 'color'}
            className={`${btnBase} ${openPopover === 'color' ? popoverBtnActive : ''}`}
          >
            <Baseline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('callout')}
            title="Encadré"
            aria-label="Encadré"
            aria-expanded={openPopover === 'callout'}
            className={`${btnBase} ${openPopover === 'callout' ? popoverBtnActive : ''}`}
          >
            <BoxSelect className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggle('align')}
            title="Alignement"
            aria-label="Alignement"
            aria-expanded={openPopover === 'align'}
            className={`${btnBase} ${openPopover === 'align' ? popoverBtnActive : ''}`}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-5 bg-black/[0.10] dark:bg-white/[0.12] flex-shrink-0 mx-0.5" />

          {/* Listes & structure */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('- [ ] ', '')}
            title="Tâche"
            aria-label="Tâche"
            className={btnBase}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('- ', '')}
            title="Liste à puces"
            aria-label="Liste à puces"
            className={btnBase}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('1. ', '')}
            title="Liste numérotée"
            aria-label="Liste numérotée"
            className={btnBase}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('> ', '')}
            title="Citation"
            aria-label="Citation"
            className={btnBase}
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('\n\n<br>\n\n', '')}
            title="Sauter une ligne"
            aria-label="Sauter une ligne"
            className={btnBase}
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('\n---\n', '')}
            title="Ligne séparatrice"
            aria-label="Ligne séparatrice"
            className={btnBase}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              onInsert('\n| Titre | Note |\n| :--- | :---: |\n| ', ' | 90/100 |\n', 'Élément')
            }
            title="Tableau"
            aria-label="Insérer un tableau"
            className={btnBase}
          >
            <Table className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert('#', '')}
            title="Tag"
            className={`${btnBase} font-mono font-bold`}
          >
            #tag
          </button>
        </div>

        <span className="hidden sm:flex text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1 flex-shrink-0 whitespace-nowrap items-center gap-1">
          <Check className="w-3 h-3 text-emerald-500" />
          {saveLabel}
        </span>
      </footer>
    </div>
  );
};
