import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudCheck,
  CloudOff,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  RefreshCw,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { formatTimeFR, type DriveConfig } from '../lib/luna';
import type { DriveFolderMeta } from '../lib/drive';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  drive: DriveConfig;
  isConnected: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  folders: DriveFolderMeta[];
  isLoadingFolders: boolean;
  isCreatingFolder: boolean;
  onClose: () => void;
  onToggleTheme: () => void;
  onUpdateDrive: (patch: Partial<DriveConfig>) => void;
  onConnectToggle: () => void;
  onSyncNow: () => void;
  onLoadFolders: () => void;
  onSelectFolder: (folder: DriveFolderMeta) => void;
  onCreateFolder: (name: string) => Promise<void>;
  onOpenPicker: () => void;
  onImportMd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportMd: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  drive,
  isConnected,
  isOnline,
  isSyncing,
  folders,
  isLoadingFolders,
  isCreatingFolder,
  onClose,
  onToggleTheme,
  onUpdateDrive,
  onConnectToggle,
  onSyncNow,
  onLoadFolders,
  onSelectFolder,
  onCreateFolder,
  onOpenPicker,
  onImportMd,
  onExportMd,
}) => {
  const [showFolderChooser, setShowFolderChooser] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  if (!open) return null;

  const activeFolderLabel = drive.folderName || 'LunaMD';

  let statusIcon = <CloudOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
  let statusLabel = 'Non connecté';
  let statusDetail = drive.lastSyncAt
    ? `Déconnecté (dernière synchro : ${formatTimeFR(drive.lastSyncAt)}). Vos notes restent enregistrées sur cet appareil.`
    : 'Connectez votre compte Google pour sauvegarder et synchroniser vos notes dans le dossier de votre choix.';

  if (isSyncing) {
    statusIcon = <RefreshCw className="w-4 h-4 text-emerald-500 animate-spin" />;
    statusLabel = 'Synchro en cours…';
    statusDetail = `Synchronisation avec « ${activeFolderLabel} »…`;
  } else if (!isOnline) {
    statusIcon = <WifiOff className="w-4 h-4 text-amber-500" />;
    statusLabel = 'Hors ligne';
    statusDetail = 'Connexion réseau absente. Vos notes continuent d’être sauvegardées en local.';
  } else if (drive.lastSyncStatus === 'error' && drive.lastSyncMessage) {
    statusIcon = <AlertCircle className="w-4 h-4 text-rose-500" />;
    statusLabel = 'Erreur';
    statusDetail = `Erreur : ${drive.lastSyncMessage}`;
  } else if (isConnected) {
    statusIcon = <CloudCheck className="w-4 h-4 text-emerald-500" />;
    statusLabel = 'Connecté';
    if (drive.lastSyncAt) {
      statusDetail = `Dernière synchro à ${formatTimeFR(drive.lastSyncAt)}${drive.lastSyncMessage ? ` · ${drive.lastSyncMessage}` : ''}`;
    } else {
      statusDetail = `Connecté au dossier « ${activeFolderLabel} ».`;
    }
  }

  const handleToggleChooser = () => {
    const next = !showFolderChooser;
    setShowFolderChooser(next);
    if (next && isConnected) {
      onLoadFolders();
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    await onCreateFolder(trimmed);
    setNewFolderName('');
  };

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

          {/* Google Drive */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm tracking-tight flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-emerald-500" />
                <span>Google Drive</span>
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {statusIcon}
                <span>{statusLabel}</span>
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {statusDetail}
            </div>

            {/* Sélection du dossier Google Drive */}
            {isConnected && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.09]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                        Dossier synchronisé
                      </p>
                      <p className="text-xs font-semibold truncate">{activeFolderLabel}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleChooser}
                    className="glass-chip-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition whitespace-nowrap flex-shrink-0"
                  >
                    {showFolderChooser ? 'Fermer' : 'Choisir'}
                  </button>
                </div>

                {showFolderChooser && (
                  <div className="p-3 rounded-xl bg-black/[0.035] dark:bg-white/[0.05] border border-black/[0.07] dark:border-white/[0.10] space-y-2.5">
                    <button
                      type="button"
                      onClick={onOpenPicker}
                      disabled={!isOnline}
                      className="w-full glass-chip-btn py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap disabled:opacity-50"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Parcourir Google Drive</span>
                    </button>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
                        <span>Dossiers accessibles</span>
                        <button
                          type="button"
                          onClick={onLoadFolders}
                          disabled={isLoadingFolders}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition"
                        >
                          <RefreshCw className={`w-3 h-3 ${isLoadingFolders ? 'animate-spin' : ''}`} />
                          <span>Actualiser</span>
                        </button>
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {isLoadingFolders ? (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2 text-center">
                            Chargement…
                          </p>
                        ) : folders.length === 0 ? (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 py-2 text-center">
                            Aucun dossier trouvé. Créez-en un ou parcourez Drive.
                          </p>
                        ) : (
                          folders.map((folder) => {
                            const selected = folder.id === drive.folderId;
                            return (
                              <button
                                key={folder.id}
                                type="button"
                                onClick={() => {
                                  onSelectFolder(folder);
                                  setShowFolderChooser(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition ${
                                  selected
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <Folder className="w-3.5 h-3.5 flex-shrink-0 opacity-80" />
                                  <span className="truncate">{folder.name}</span>
                                </span>
                                {selected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleCreateSubmit} className="flex gap-1.5 pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
                      <input
                        type="text"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        placeholder="Nouveau dossier..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-white/70 dark:bg-black/25 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
                      />
                      <button
                        type="submit"
                        disabled={isCreatingFolder || !newFolderName.trim()}
                        className="glass-chip-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap flex-shrink-0 disabled:opacity-50"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{isCreatingFolder ? '…' : 'Créer'}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onConnectToggle}
                disabled={isSyncing}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-white text-slate-900 border border-black/10 shadow-sm hover:bg-slate-50 active:scale-[0.98] transition flex items-center justify-center gap-2.5 whitespace-nowrap disabled:opacity-60"
              >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isConnected ? 'Se déconnecter de Google' : 'Se connecter avec Google'}</span>
              </button>

              {isConnected && (
                <button
                  type="button"
                  disabled={isSyncing || !isOnline}
                  onClick={onSyncNow}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Synchroniser maintenant</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <p className="text-xs font-semibold">Synchro automatique</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Envoie la note sur Drive ~1,5 s après modification ou tâche cochée
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={drive.autoSync}
                aria-label="Activer la synchronisation automatique"
                onClick={() => onUpdateDrive({ autoSync: !drive.autoSync })}
                className={`relative w-10 h-[22px] rounded-full transition-colors flex-shrink-0 ${
                  drive.autoSync ? 'bg-emerald-500' : 'bg-slate-400/50'
                }`}
              >
                <span
                  className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow transition-transform ${
                    drive.autoSync ? 'translate-x-[18px]' : 'translate-x-0'
                  }`}
                />
              </button>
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
          </section>
        </div>
      </div>
    </div>
  );
};
