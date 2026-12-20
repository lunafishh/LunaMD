import React, { useState } from 'react';
import {
  Database,
  Download,
  FileArchive,
  FileText,
  Pencil,
  Upload,
  X,
} from 'lucide-react';
import { formatDateTimeFR } from '../lib/luna';
import { PWAInstallButton } from './PWAInstallButton';

export type BackupImportMode = 'merge' | 'replace';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  notesCount: number;
  lastBackupAt?: string;
  templateName: string;
  hasCustomTemplate: boolean;
  activeDate: string;
  onClose: () => void;
  onToggleTheme: () => void;
  onExportJson: () => void;
  onImportJson: (e: React.ChangeEvent<HTMLInputElement>, mode: BackupImportMode) => void;
  onEditTemplate: () => void;
  onApplyTemplate: () => void;
  onRenameTemplate: (name: string) => void;
  onImportMd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportMd: () => void;
  onExportAllZip: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  notesCount,
  lastBackupAt,
  templateName,
  hasCustomTemplate,
  activeDate,
  onClose,
  onToggleTheme,
  onExportJson,
  onImportJson,
  onEditTemplate,
  onApplyTemplate,
  onRenameTemplate,
  onImportMd,
  onExportMd,
  onExportAllZip,
}) => {
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [confirmApply, setConfirmApply] = useState(false);
  const [editingTemplateName, setEditingTemplateName] = useState(false);
  const [templateNameDraft, setTemplateNameDraft] = useState(templateName);

  if (!open) return null;

  const formattedLastBackup = formatDateTimeFR(lastBackupAt);
  const notesLabel = `${notesCount} note${notesCount > 1 ? 's' : ''} locale${notesCount > 1 ? 's' : ''}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/45 backdrop-blur-sm"
      />
      <div className="glass-modal relative w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100">
        {/* En-tête */}
        <div className="px-5 py-4 border-b border-black/[0.07] dark:border-white/[0.09] flex items-center justify-between gap-3">
          <h2 id="settings-title" className="font-display font-bold text-base tracking-tight">
            Paramètres
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenu */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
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

          {/* Sauvegarde JSON */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-500" />
                <span>Sauvegarde JSON</span>
              </h3>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                {notesLabel}
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                {formattedLastBackup
                  ? `Dernier export : ${formattedLastBackup}`
                  : 'Exportez toutes vos notes et votre modèle dans un seul fichier JSON.'}
              </p>
            </div>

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
                ? 'Conserve vos notes existantes et garde la version la plus récente en cas de doublon.'
                : 'Attention : remplace toutes les notes et le modèle actuels par ceux du fichier JSON.'}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter JSON</span>
              </button>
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
            </div>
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
                Variables gérées : <code className="font-mono">{'{{date}}'}</code>,{' '}
                <code className="font-mono">{'{{date:dddd DD MMMM YYYY}}'}</code>,{' '}
                <code className="font-mono">{'{{date_fr}}'}</code>.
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

          {/* Fichiers locaux (.md) */}
          <section className="pt-4 border-t border-black/[0.07] dark:border-white/[0.09] space-y-2.5">
            <h3 className="font-display font-bold text-sm tracking-tight">
              Fichiers locaux (.md)
            </h3>
            <div className="grid grid-cols-2 gap-2">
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
              <button
                type="button"
                onClick={onExportMd}
                className="glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                <span>Exporter .md</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onExportAllZip}
              className="w-full glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap"
            >
              <FileArchive className="w-3.5 h-3.5 text-emerald-500" />
              <span>Tout exporter (.zip)</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
