import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CloudCheck,
  CloudOff,
  Copy,
  ExternalLink,
  FolderPlus,
  HardDrive,
  HelpCircle,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { formatTimeFR, type DriveConfig, type DriveScopeMode } from '../lib/luna';

interface SettingsModalProps {
  open: boolean;
  darkMode: boolean;
  drive: DriveConfig;
  isConnected: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  isCreatingFolder: boolean;
  onClose: () => void;
  onToggleTheme: () => void;
  onUpdateDrive: (patch: Partial<DriveConfig>) => void;
  onScopeChange: (mode: DriveScopeMode) => void;
  onConnectToggle: () => void;
  onCreateFolder: () => void;
  onSyncNow: () => void;
  onCopyFolderId: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  darkMode,
  drive,
  isConnected,
  isOnline,
  isSyncing,
  isCreatingFolder,
  onClose,
  onToggleTheme,
  onUpdateDrive,
  onScopeChange,
  onConnectToggle,
  onCreateFolder,
  onSyncNow,
  onCopyFolderId,
}) => {
  const [showTutorial, setShowTutorial] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyOrigin = () => {
    if (!origin) return;
    navigator.clipboard
      ?.writeText(origin)
      .then(() => {
        setCopiedOrigin(true);
        window.setTimeout(() => setCopiedOrigin(false), 1800);
      })
      .catch(() => {});
  };

  let statusIcon = <CloudOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
  let statusLabel = 'Non connecté';
  let statusDetail = drive.lastSyncAt
    ? `Déconnecté (dernière synchro : ${formatTimeFR(drive.lastSyncAt)}). Vos notes restent enregistrées en local.`
    : 'Non connecté : vos notes restent sauvegardées localement sur cet appareil.';

  if (isSyncing) {
    statusIcon = <RefreshCw className="w-4 h-4 text-emerald-500 animate-spin" />;
    statusLabel = 'Synchro en cours…';
    statusDetail = 'Synchronisation bidirectionnelle avec Google Drive en cours…';
  } else if (!isOnline) {
    statusIcon = <WifiOff className="w-4 h-4 text-amber-500" />;
    statusLabel = 'Hors ligne';
    statusDetail = 'Connexion réseau absente. LunaMD continue de sauvegarder vos notes en local.';
  } else if (drive.lastSyncStatus === 'error' && drive.lastSyncMessage) {
    statusIcon = <AlertCircle className="w-4 h-4 text-rose-500" />;
    statusLabel = 'Erreur';
    statusDetail = `Erreur : ${drive.lastSyncMessage}`;
  } else if (isConnected) {
    statusIcon = <CloudCheck className="w-4 h-4 text-emerald-500" />;
    statusLabel = 'Connecté';
    if (drive.lastSyncAt) {
      statusDetail = `Dernière synchronisation réussie à ${formatTimeFR(drive.lastSyncAt)}. ${drive.lastSyncMessage}`.trim();
    } else if (drive.folderId) {
      statusDetail =
        'Connecté à Google Drive. Cliquez sur « Synchroniser maintenant » pour lancer la première synchro.';
    } else {
      statusDetail =
        'Connecté à Google Drive. Collez un folderId ou cliquez sur « Créer le dossier ».';
    }
  }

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
      <div className="glass-modal relative w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100">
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

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="drive-client-id" className="block text-xs font-semibold">
                  Client ID Google Cloud
                </label>
                <button
                  type="button"
                  onClick={() => setShowTutorial((prev) => !prev)}
                  aria-expanded={showTutorial}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                    showTutorial
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{showTutorial ? 'Masquer le tutoriel' : 'Tutoriel'}</span>
                </button>
              </div>
              <input
                id="drive-client-id"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={drive.clientId}
                onChange={(e) => onUpdateDrive({ clientId: e.target.value })}
                placeholder="123456789-abc.apps.googleusercontent.com"
                className="w-full px-3 py-2.5 text-xs font-mono rounded-xl bg-white/70 dark:bg-black/25 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
              />

              {showTutorial && (
                <div className="p-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.055] border border-black/[0.07] dark:border-white/[0.10] space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Configurer Google Drive (2 min)
                    </p>
                    <a
                      href="https://console.cloud.google.com/apis/credentials"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                    >
                      <span>Ouvrir la console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <ol className="list-decimal pl-4 space-y-1.5 text-[11.5px]">
                    <li>
                      Créez ou sélectionnez un projet dans <span className="font-semibold">Google Cloud Console</span>.
                    </li>
                    <li>
                      Dans <span className="font-semibold">API et services → Bibliothèque</span>, activez <span className="font-semibold">Google Drive API</span>.
                    </li>
                    <li>
                      Dans <span className="font-semibold">Écran de consentement OAuth</span> (<em>Externe</em>), remplissez les champs requis et ajoutez votre adresse Google dans <span className="font-semibold">Utilisateurs tests</span>.
                    </li>
                    <li className="space-y-1">
                      <span>
                        Dans <span className="font-semibold">Identifiants → Créer → ID client OAuth</span> (<em>Application Web</em>), ajoutez cette URL dans <span className="font-semibold">Origines JavaScript autorisées</span> :
                      </span>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <code className="flex-1 min-w-0 truncate px-2 py-1 rounded-lg bg-white/70 dark:bg-black/30 border border-black/[0.08] dark:border-white/[0.10] font-mono text-[11px] select-all">
                          {origin}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyOrigin}
                          className="glass-chip-btn px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap flex-shrink-0"
                        >
                          {copiedOrigin ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span>Copié</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copier</span>
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                    <li>
                      Collez le <span className="font-semibold">Client ID</span> (<span className="font-mono">*.apps.googleusercontent.com</span>) ci-dessus, connectez-vous puis cliquez sur <span className="font-semibold">Créer le dossier</span> (ou passez le scope sur <span className="font-mono">drive</span> pour coller l'ID d'un dossier existant).
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="drive-scope-mode" className="block text-xs font-semibold">
                Portée d'accès (scope)
              </label>
              <select
                id="drive-scope-mode"
                value={drive.scopeMode}
                onChange={(e) => onScopeChange(e.target.value as DriveScopeMode)}
                className="w-full px-3 py-2.5 text-xs rounded-xl bg-white/70 dark:bg-slate-900/75 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
              >
                <option value="drive.file">drive.file — Restreint aux fichiers LunaMD (recommandé)</option>
                <option value="drive">drive — Accès complet (pour un dossier déjà existant)</option>
              </select>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Avec <span className="font-mono">drive.file</span>, créez le dossier depuis LunaMD ci-dessous. Pour un dossier déjà créé manuellement dans Drive, sélectionnez <span className="font-mono">drive</span>.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="drive-folder-id" className="block text-xs font-semibold">
                Dossier unique cible (folderId)
              </label>
              <div className="flex gap-2">
                <input
                  id="drive-folder-id"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={drive.folderId}
                  onChange={(e) => onUpdateDrive({ folderId: e.target.value })}
                  placeholder="Ex. 1AbCdeFgHiJkLmNoPqRsTuVwXyZ"
                  className="flex-1 min-w-0 px-3 py-2.5 text-xs font-mono rounded-xl bg-white/70 dark:bg-black/25 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
                />
                <button
                  type="button"
                  onClick={onCopyFolderId}
                  title="Copier folderId"
                  aria-label="Copier folderId"
                  className="glass-chip-btn px-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition flex-shrink-0"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="drive-folder-name"
                  type="text"
                  autoComplete="off"
                  value={drive.folderName}
                  onChange={(e) => onUpdateDrive({ folderName: e.target.value })}
                  placeholder="Notes quotidienne"
                  className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl bg-white/70 dark:bg-black/25 border border-black/[0.10] dark:border-white/[0.12] focus:border-emerald-500 outline-none transition"
                />
                <button
                  type="button"
                  disabled={isCreatingFolder}
                  onClick={onCreateFolder}
                  className="glass-chip-btn px-3 py-2 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap flex items-center gap-1.5 flex-shrink-0 disabled:opacity-50"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isCreatingFolder ? 'Création…' : 'Créer le dossier'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onConnectToggle}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold bg-white text-slate-900 border border-black/10 shadow-sm hover:bg-slate-50 active:scale-[0.98] transition flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isConnected ? 'Se déconnecter' : 'Se connecter à Google'}</span>
              </button>
              <button
                type="button"
                disabled={isSyncing || !isOnline || !isConnected || !drive.folderId.trim()}
                onClick={onSyncNow}
                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>Synchroniser maintenant</span>
              </button>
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

            <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate block">
                Origine : <span className="font-mono select-all text-slate-700 dark:text-slate-200">{origin}</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
