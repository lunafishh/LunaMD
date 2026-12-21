import React, { useState } from 'react';
import {
  BookOpen,
  Cake,
  ChevronDown,
  Database,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatDateTimeFR, type BackgroundMeta } from '../lib/luna';
import { PWAInstallButton } from './PWAInstallButton';

export type BackupImportMode = 'merge' | 'replace';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  notesCount: number;
  birthdaysCount: number;
  lastBackupAt?: string;
  templateName: string;
  hasCustomTemplate: boolean;
  activeDate: string;
  backgroundMeta?: BackgroundMeta;
  backgroundUrl: string | null;
  onClose: () => void;
  onToggleTheme: () => void;
  onImportJson: (e: React.ChangeEvent<HTMLInputElement>, mode: BackupImportMode) => void;
  onEditTemplate: () => void;
  onApplyTemplate: () => void;
  onRenameTemplate: (name: string) => void;
  onEditBirthdays: () => void;
  onImportBackground: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveBackground: () => void;
  onUpdateBackgroundStyle: (patch: { opacity?: number; blur?: number }) => void;
  onImportMd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportAllZip: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  notesCount,
  birthdaysCount,
  lastBackupAt,
  templateName,
  hasCustomTemplate,
  activeDate,
  backgroundMeta,
  backgroundUrl,
  onClose,
  onToggleTheme,
  onImportJson,
  onEditTemplate,
  onApplyTemplate,
  onRenameTemplate,
  onEditBirthdays,
  onImportBackground,
  onRemoveBackground,
  onUpdateBackgroundStyle,
  onImportMd,
  onExportAllZip,
}) => {
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [confirmApply, setConfirmApply] = useState(false);
  const [editingTemplateName, setEditingTemplateName] = useState(false);
  const [templateNameDraft, setTemplateNameDraft] = useState(templateName);
  const [guideOpen, setGuideOpen] = useState(false);

  if (!open) return null;

  const formattedLastBackup = formatDateTimeFR(lastBackupAt);
  const notesLabel = `${notesCount} note${notesCount > 1 ? 's' : ''} locale${notesCount > 1 ? 's' : ''}`;
  const birthdaysLabel =
    birthdaysCount === 0
      ? 'Aucun enregistré'
      : `${birthdaysCount} anniversaire${birthdaysCount > 1 ? 's' : ''}`;

  const bgOpacityPct = Math.round((backgroundMeta?.opacity ?? 0.35) * 100);
  const bgBlurPx = Math.round(backgroundMeta?.blur ?? 2);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#F3F6FA]/[0.97] dark:bg-[#0B0F17]/[0.97] backdrop-blur-xl text-slate-900 dark:text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      {/* En-tête plein écran */}
      <div className="glass-header safe-header-pad flex items-center justify-between gap-3">
        <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-3">
          <h2 id="settings-title" className="font-display font-bold text-lg tracking-tight">
            Paramètres
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Contenu scrollable plein écran */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 safe-scroll-pb">
        <div className="w-full max-w-2xl mx-auto space-y-6 pb-8">
          {/* Installation PWA (masqué si déjà installé) */}
          <PWAInstallButton />

          {/* Apparence */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-black/[0.07] dark:border-white/[0.09]">
            <div>
              <p className="text-sm font-semibold">Thème sombre</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adaptation du contraste et des gradients ambiants
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Activer le thème sombre"
              onClick={onToggleTheme}
              className={`relative w-10 h-[22px] rounded-full transition-colors flex-shrink-0 ${
                darkMode ? 'bg-emerald-500' : 'bg-slate-400/50'
              }`}
            >
              <span
                className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-transform ${
                  darkMode ? 'translate-x-[18px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Sauvegarde & export */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-500" />
                <span>Sauvegarde & export</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                {notesLabel}
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                {formattedLastBackup
                  ? `Dernier export : ${formattedLastBackup}`
                  : 'Tout exporter crée un .zip avec le JSON, le modèle, les anniversaires, le fond et vos notes .md classées par année.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onExportAllZip}
              className="w-full py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <FileArchive className="w-3.5 h-3.5" />
              <span>Tout exporter</span>
            </button>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                  importMode === 'merge'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Fusionner
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                  importMode === 'replace'
                    ? 'bg-white dark:bg-white/15 text-amber-700 dark:text-amber-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Tout remplacer
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {importMode === 'merge'
                ? 'Import JSON : conserve vos notes existantes et garde la version la plus récente en cas de doublon.'
                : 'Attention : l’import JSON remplace toutes les notes, le modèle et les anniversaires actuels.'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <label
                className={`glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap ${
                  importMode === 'replace'
                    ? 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : ''
                }`}
              >
                <Upload className={`w-3.5 h-3.5 ${importMode === 'replace' ? 'text-amber-500' : 'text-emerald-500'}`} />
                <span>Importer JSON</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => onImportJson(e, importMode)}
                  className="hidden"
                />
              </label>
              <label className="glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 text-emerald-500" />
                <span>Importer .md</span>
                <input
                  type="file"
                  accept=".md,.txt,.markdown"
                  multiple
                  onChange={onImportMd}
                  className="hidden"
                />
              </label>
            </div>
          </section>

          {/* Fond d'écran personnalisé */}
          <section className="pt-4 border-t border-black/[0.07] dark:border-white/[0.09] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-500" />
                <span>Fond d’écran</span>
              </h3>
              {backgroundMeta && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                  {backgroundMeta.filename}
                </span>
              )}
            </div>

            {backgroundUrl && (
              <div className="space-y-3 p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.09]">
                <div className="relative h-20 w-full rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.10]">
                  <img
                    src={backgroundUrl}
                    alt="Aperçu du fond d’écran"
                    className="w-full h-full object-cover"
                    style={{
                      opacity: backgroundMeta?.opacity ?? 0.35,
                      filter: `blur(${bgBlurPx}px)`,
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <label className="flex items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Opacité</span>
                    <span className="font-mono tabular-nums">{bgOpacityPct}%</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={bgOpacityPct}
                    onChange={(e) =>
                      onUpdateBackgroundStyle({ opacity: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <label className="flex items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Flou</span>
                    <span className="font-mono tabular-nums">{bgBlurPx}px</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    step={1}
                    value={bgBlurPx}
                    onChange={(e) => onUpdateBackgroundStyle({ blur: Number(e.target.value) })}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className={backgroundUrl ? 'grid grid-cols-2 gap-2' : ''}>
              <label className="glass-chip-btn w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 text-emerald-500" />
                <span>{backgroundUrl ? 'Changer (img/GIF)' : 'Importer image / GIF'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onImportBackground}
                  className="hidden"
                />
              </label>
              {backgroundUrl && (
                <button
                  type="button"
                  onClick={onRemoveBackground}
                  className="glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Retirer</span>
                </button>
              )}
            </div>
          </section>

          {/* Anniversaires */}
          <section className="pt-4 border-t border-black/[0.07] dark:border-white/[0.09] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <Cake className="w-4 h-4 text-amber-500" />
                <span>Anniversaires</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                {birthdaysLabel}
              </span>
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-amber-400/12 dark:bg-amber-400/10 border border-amber-400/35 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
              Format : <code className="font-mono">Janvier:</code> puis{' '}
              <code className="font-mono">02: Marie, Paul</code>. Affiché en doré dans le calendrier et en haut de la note du jour.
            </div>

            <button
              type="button"
              onClick={onEditBirthdays}
              className="w-full glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-amber-400/15 active:scale-[0.98] transition whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-500" />
              <span>Ouvrir les anniversaires</span>
            </button>
          </section>

          {/* Modèle de note quotidienne */}
          <section className="pt-4 border-t border-black/[0.07] dark:border-white/[0.09] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-500" />
                <span>Modèle</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {hasCustomTemplate ? 'Personnalisé' : 'Par défaut'}
              </span>
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.09] space-y-2">
              {!editingTemplateName ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                      Fichier modèle
                    </p>
                    <p className="text-xs font-mono font-semibold truncate">{templateName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateNameDraft(templateName);
                      setEditingTemplateName(true);
                    }}
                    className="glass-chip-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition whitespace-nowrap flex-shrink-0"
                  >
                    Renommer
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = templateNameDraft.trim();
                    if (cleaned) {
                      onRenameTemplate(cleaned.endsWith('.md') ? cleaned : `${cleaned}.md`);
                    }
                    setEditingTemplateName(false);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={templateNameDraft}
                    onChange={(e) => setTemplateNameDraft(e.target.value)}
                    placeholder="0. Modèle.md"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-white/70 dark:bg-black/25 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
                  />
                  <button
                    type="submit"
                    className="glass-chip-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0"
                  >
                    OK
                  </button>
                </form>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Variables : <code className="font-mono">{'{{date}}'}</code>,{' '}
                <code className="font-mono">{'{{date_fr}}'}</code>. Jours récurrents :{' '}
                <code className="font-mono">#lundi</code>…<code className="font-mono">#dimanche</code>,{' '}
                <code className="font-mono">#semaine</code>,{' '}
                <code className="font-mono">#weekend</code>.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onEditTemplate}
                className="glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 text-emerald-500" />
                <span>Ouvrir le modèle</span>
              </button>
              {!confirmApply ? (
                <button
                  type="button"
                  onClick={() => setConfirmApply(true)}
                  className="glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Appliquer au jour</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onApplyTemplate();
                    setConfirmApply(false);
                  }}
                  className="py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 active:scale-[0.98] transition whitespace-nowrap"
                >
                  Remplacer {activeDate.slice(5)}
                </button>
              )}
            </div>
          </section>

          {/* Guide & astuces (tuto) */}
          <section className="pt-4 border-t border-black/[0.07] dark:border-white/[0.09]">
            <button
              type="button"
              onClick={() => setGuideOpen((prev) => !prev)}
              aria-expanded={guideOpen}
              className="w-full flex items-center justify-between gap-2 py-1 text-left"
            >
              <span className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-500" />
                <span>Guide & astuces</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform ${
                  guideOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {guideOpen && (
              <div className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                <div className="p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Modèle intelligent & tâches récurrentes
                  </p>
                  <p>
                    Ajoutez <code className="font-mono">#lundi</code> à{' '}
                    <code className="font-mono">#dimanche</code>,{' '}
                    <code className="font-mono">#semaine</code> ou{' '}
                    <code className="font-mono">#weekend</code> à une ligne du modèle : elle ne
                    s’affichera que les jours correspondants (et le tag est retiré automatiquement).
                    Vous pouvez cumuler plusieurs jours :{' '}
                    <code className="font-mono">- [ ] Sport #lundi #jeudi</code>.
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Variables utiles : <code className="font-mono">{'{{date}}'}</code>,{' '}
                    <code className="font-mono">{'{{date_fr}}'}</code>,{' '}
                    <code className="font-mono">{'{{date:dddd DD MMMM YYYY}}'}</code>.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">Anniversaires</p>
                  <p>
                    Ouvrez <code className="font-mono">Anniversaires.md</code> et inscrivez les
                    prénoms sous chaque mois (<code className="font-mono">02: Marie, Paul</code>).
                    Ils apparaissent en doré dans le calendrier et dans un encadré jaune en haut de
                    la note du jour.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Vue Tâches & Fond d’écran
                  </p>
                  <p>
                    L’onglet <strong>Tâches</strong> de la barre latérale regroupe vos tâches
                    d’aujourd’hui, de demain et de la semaine avec cases à cocher directes. Le fond
                    d’écran accepte les images et GIFs animés.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Export complet (.zip) & raccourcis
                  </p>
                  <p>
                    <strong>Tout exporter</strong> range tout dans des dossiers :{' '}
                    <code className="font-mono">sauvegarde/</code>,{' '}
                    <code className="font-mono">modele/</code>,{' '}
                    <code className="font-mono">anniversaires/</code>,{' '}
                    <code className="font-mono">fond-ecran/</code> et{' '}
                    <code className="font-mono">notes/AAAA/</code>.
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Raccourcis : <code className="font-mono">Cmd/Ctrl+E</code> Lire/Éditer ·{' '}
                    <code className="font-mono">Cmd/Ctrl+S</code> Sauver ·{' '}
                    <code className="font-mono">Cmd/Ctrl+,</code> Paramètres ·{' '}
                    <code className="font-mono">Échap</code> Fermer.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
