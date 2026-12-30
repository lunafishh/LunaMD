import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Cake,
  Database,
  FileArchive,
  FileText,
  Image as ImageIcon,
  Pencil,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  formatDateTimeFR,
  type BackgroundMeta,
  type NotificationSettings,
} from '../lib/luna';
import { PWAInstallButton } from './PWAInstallButton';

export type BackupImportMode = 'merge' | 'replace';
type SettingsTab = 'general' | 'data' | 'template' | 'notifications' | 'guide';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  notesCount: number;
  freeNotesCount: number;
  birthdaysCount: number;
  lastBackupAt?: string;
  templateName: string;
  hasCustomTemplate: boolean;
  activeDate: string;
  backgroundMeta?: BackgroundMeta;
  backgroundUrl: string | null;
  notifications: NotificationSettings;
  notificationPermission: NotificationPermission | 'unsupported';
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
  onUpdateNotifications: (patch: Partial<NotificationSettings>) => void;
  onRequestNotificationPermission: () => void;
  onTestNotification: () => void;
  onImportMd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportAllZip: () => void;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'Général', icon: SlidersHorizontal },
  { id: 'data', label: 'Données', icon: Database },
  { id: 'template', label: 'Modèle', icon: FileText },
  { id: 'notifications', label: 'Notifs', icon: Bell },
  { id: 'guide', label: 'Guide', icon: BookOpen },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  notesCount,
  freeNotesCount,
  birthdaysCount,
  lastBackupAt,
  templateName,
  hasCustomTemplate,
  activeDate,
  backgroundMeta,
  backgroundUrl,
  notifications,
  notificationPermission,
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
  onUpdateNotifications,
  onRequestNotificationPermission,
  onTestNotification,
  onImportMd,
  onExportAllZip,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [confirmApply, setConfirmApply] = useState(false);
  const [editingTemplateName, setEditingTemplateName] = useState(false);
  const [templateNameDraft, setTemplateNameDraft] = useState(templateName);

  if (!open) return null;

  const formattedLastBackup = formatDateTimeFR(lastBackupAt);
  const notesLabel =
    freeNotesCount > 0
      ? `${notesCount} note${notesCount > 1 ? 's' : ''} · ${freeNotesCount} libre${freeNotesCount > 1 ? 's' : ''}`
      : `${notesCount} note${notesCount > 1 ? 's' : ''} locale${notesCount > 1 ? 's' : ''}`;
  const birthdaysLabel =
    birthdaysCount === 0
      ? 'Aucun enregistré'
      : `${birthdaysCount} anniversaire${birthdaysCount > 1 ? 's' : ''}`;

  const bgOpacityPct = Math.round((backgroundMeta?.opacity ?? 0.35) * 100);
  const bgBlurPx = Math.round(backgroundMeta?.blur ?? 2);

  const renderToggle = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative w-10 h-[22px] rounded-full transition-colors flex-shrink-0 ${
        checked ? 'bg-emerald-500' : 'bg-slate-400/50'
      }`}
    >
      <span
        className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );

  const permissionLabel =
    notificationPermission === 'granted'
      ? 'Autorisées'
      : notificationPermission === 'denied'
        ? 'Bloquées dans le navigateur'
        : notificationPermission === 'unsupported'
          ? 'Non supportées ici'
          : 'Non activées';

  const permissionClass =
    notificationPermission === 'granted'
      ? 'text-emerald-600 dark:text-emerald-400'
      : notificationPermission === 'denied'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-500 dark:text-slate-400';

  return (
    <div
      className="anim-page-enter fixed inset-0 z-50 flex flex-col bg-[#F3F6FA]/[0.97] dark:bg-[#0B0F17]/[0.97] backdrop-blur-xl text-slate-900 dark:text-slate-100"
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

      {/* Barre d'onglets */}
      <div className="border-b border-black/[0.07] dark:border-white/[0.09] px-3 sm:px-8">
        <div className="w-full max-w-2xl mx-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex-1 min-w-[66px] flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-3 px-2 text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute bottom-0 inset-x-2 h-0.5 rounded-full bg-emerald-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenu de l'onglet actif */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 safe-scroll-pb">
        <div key={activeTab} className="anim-panel-enter w-full max-w-2xl mx-auto space-y-6 pb-8">
          {activeTab === 'general' && (
            <>
              <PWAInstallButton />

              {/* Thème */}
              <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Thème sombre</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Adaptation du contraste et des gradients ambiants
                  </p>
                </div>
                {renderToggle(darkMode, onToggleTheme, 'Activer le thème sombre')}
              </section>

              {/* Fond d'écran personnalisé */}
              <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-emerald-500" />
                    <span>Fond d’écran</span>
                  </h3>
                  {backgroundMeta && (
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                      {backgroundMeta.filename}
                    </span>
                  )}
                </div>

                {backgroundUrl && (
                  <div className="space-y-3 p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.09]">
                    <div className="relative h-24 w-full rounded-lg overflow-hidden border border-black/[0.08] dark:border-white/[0.10]">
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
            </>
          )}

          {activeTab === 'data' && (
            <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                  <Database className="w-4 h-4 text-emerald-500" />
                  <span>Sauvegarde & export</span>
                </h3>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                  {notesLabel}
                </span>
              </div>

              <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  {formattedLastBackup
                    ? `Dernier export : ${formattedLastBackup}`
                    : 'Tout exporter crée un .zip avec le JSON, le modèle, les anniversaires, le fond, vos notes .md par année et le dossier prises-de-notes/.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onExportAllZip}
                className="w-full py-3 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <FileArchive className="w-4 h-4" />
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
                  <Upload
                    className={`w-3.5 h-3.5 ${
                      importMode === 'replace' ? 'text-amber-500' : 'text-emerald-500'
                    }`}
                  />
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
          )}

          {activeTab === 'template' && (
            <>
              {/* Modèle quotidien */}
              <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-500" />
                    <span>Modèle quotidien</span>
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
                    <code className="font-mono">{'{{date_fr}}'}</code>. Tags :{' '}
                    <code className="font-mono">#lundi</code>…
                    <code className="font-mono">#dimanche</code>,{' '}
                    <code className="font-mono">#semaine</code>,{' '}
                    <code className="font-mono">#weekend</code>,{' '}
                    <code className="font-mono">#recurrent</code>.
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

              {/* Anniversaires */}
              <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 space-y-3">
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
                  <code className="font-mono">02: Marie, Paul</code>. Affiché en doré dans le
                  calendrier et écrit dans un encadré jaune en haut de la note du jour.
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
            </>
          )}

          {activeTab === 'notifications' && (
            <section className="rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                  <Bell className="w-4 h-4 text-emerald-500" />
                  <span>Notifications (Chrome Android)</span>
                </h3>
                <span className={`text-[11px] font-semibold whitespace-nowrap ${permissionClass}`}>
                  {permissionLabel}
                </span>
              </div>

              <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                Fonctionne en local via Chrome Android / PWA lorsque l’application est ouverte ou
                en arrière-plan récent (aucun serveur utilisé).
              </div>

              {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={onRequestNotificationPermission}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Autoriser les notifications</span>
                </button>
              )}

              {/* Interrupteur principal */}
              <div className="flex items-center justify-between gap-3 py-2 border-b border-black/[0.07] dark:border-white/[0.09]">
                <div>
                  <p className="text-sm font-semibold">Activer les rappels</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Déclenche au plus une fois par jour chaque rappel activé
                  </p>
                </div>
                {renderToggle(
                  notifications.enabled,
                  () => onUpdateNotifications({ enabled: !notifications.enabled }),
                  'Activer les rappels'
                )}
              </div>

              {/* Rappel quotidien */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">Rappel de note quotidienne</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pense à écrire ta journée
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <input
                    type="time"
                    value={notifications.dailyTime}
                    onChange={(e) => onUpdateNotifications({ dailyTime: e.target.value })}
                    aria-label="Heure du rappel quotidien"
                    className="px-2 py-1 text-xs font-mono rounded-lg bg-white/70 dark:bg-black/30 border border-black/[0.10] dark:border-white/[0.12] outline-none"
                  />
                  {renderToggle(
                    notifications.dailyReminder,
                    () => onUpdateNotifications({ dailyReminder: !notifications.dailyReminder }),
                    'Activer le rappel quotidien'
                  )}
                </div>
              </div>

              {/* Anniversaires */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">Alertes anniversaires</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Prévient lorsqu’un anniversaire tombe aujourd’hui
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <input
                    type="time"
                    value={notifications.birthdayTime}
                    onChange={(e) => onUpdateNotifications({ birthdayTime: e.target.value })}
                    aria-label="Heure des alertes anniversaires"
                    className="px-2 py-1 text-xs font-mono rounded-lg bg-white/70 dark:bg-black/30 border border-black/[0.10] dark:border-white/[0.12] outline-none"
                  />
                  {renderToggle(
                    notifications.birthdayAlerts,
                    () => onUpdateNotifications({ birthdayAlerts: !notifications.birthdayAlerts }),
                    'Activer les alertes anniversaires'
                  )}
                </div>
              </div>

              {/* Tâches restantes */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">Rappel des tâches restantes</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Indique le nombre de tâches non cochées du jour
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <input
                    type="time"
                    value={notifications.tasksTime}
                    onChange={(e) => onUpdateNotifications({ tasksTime: e.target.value })}
                    aria-label="Heure du rappel des tâches"
                    className="px-2 py-1 text-xs font-mono rounded-lg bg-white/70 dark:bg-black/30 border border-black/[0.10] dark:border-white/[0.12] outline-none"
                  />
                  {renderToggle(
                    notifications.tasksReminder,
                    () => onUpdateNotifications({ tasksReminder: !notifications.tasksReminder }),
                    'Activer le rappel des tâches'
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onTestNotification}
                disabled={notificationPermission === 'unsupported'}
                className="w-full glass-chip-btn flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition disabled:opacity-45"
              >
                <Bell className="w-3.5 h-3.5 text-emerald-500" />
                <span>Tester une notification</span>
              </button>
            </section>
          )}

          {activeTab === 'guide' && (
            <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] space-y-1.5">
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Modèle intelligent & tags de jours
                </p>
                <p>
                  Ajoutez <code className="font-mono">#lundi</code> à{' '}
                  <code className="font-mono">#dimanche</code>,{' '}
                  <code className="font-mono">#semaine</code> ou{' '}
                  <code className="font-mono">#weekend</code> à une ligne du modèle : elle ne
                  s’affichera que les jours correspondants (tag retiré automatiquement). Cumul
                  possible : <code className="font-mono">- [ ] Sport #lundi #jeudi</code>.
                </p>
                <p>
                  Ajoutez <code className="font-mono">#recurrent</code> sur une tâche pour qu’elle
                  reste dans votre note du jour sans encombrer la vue <strong>Tâches</strong>. Des
                  suggestions de tags apparaissent automatiquement en éditant le modèle.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] space-y-1.5">
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Anniversaires
                </p>
                <p>
                  Ouvrez <code className="font-mono">Anniversaires.md</code> (onglet{' '}
                  <strong>Modèle</strong>) et inscrivez les prénoms sous chaque mois (
                  <code className="font-mono">02: Marie, Paul</code>). Ils apparaissent en doré dans
                  le calendrier et sont écrits directement en encadré jaune en haut de la note{' '}
                  <code className="font-mono">.md</code>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] space-y-1.5">
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Supprimer une note & vue Tâches
                </p>
                <p>
                  <strong>Appui long</strong> sur un jour contenant une note dans le calendrier ou
                  sur une note de la liste mensuelle pour demander sa suppression (avec confirmation).
                  L’onglet <strong>Tâches</strong> regroupe vos tâches d’aujourd’hui, de demain et
                  de la semaine (hors <code className="font-mono">#recurrent</code>).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] space-y-1.5">
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Prise de notes libre
                </p>
                <p>
                  Le bouton carnet à gauche d’<strong>Aujourd’hui</strong> ouvre votre espace{' '}
                  <strong>Prise de notes</strong> : vos notes libres s’affichent dans le panneau de
                  gauche (créer, rechercher, renommer en cliquant sur le titre, appui long pour
                  supprimer).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/[0.045] border border-black/[0.07] dark:border-white/[0.09] space-y-1.5">
                <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  Export complet (.zip) & raccourcis
                </p>
                <p>
                  <strong>Tout exporter</strong> range tout dans des dossiers :{' '}
                  <code className="font-mono">sauvegarde/</code>,{' '}
                  <code className="font-mono">modele/</code>,{' '}
                  <code className="font-mono">anniversaires/</code>,{' '}
                  <code className="font-mono">fond-ecran/</code>,{' '}
                  <code className="font-mono">notes/AAAA/</code> et{' '}
                  <code className="font-mono">prises-de-notes/</code>.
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

          <footer className="pt-4 pb-2 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide select-none">
            v0.2 • made by lunafish
          </footer>
        </div>
      </div>
    </div>
  );
};
