import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <div className="pb-4 border-b border-black/[0.07] dark:border-white/[0.09]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./pwa-192x192.png"
              alt="Icône LunaMD"
              className="w-9 h-9 rounded-xl shadow-sm flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold">Installer LunaMD</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Accès hors ligne depuis l’écran d’accueil
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void install()}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-sm active:scale-[0.98] transition inline-flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Installer</span>
          </button>
        </div>
      </div>
    );
  }

  if (isIOS) {
    return (
      <div className="pb-4 border-b border-black/[0.07] dark:border-white/[0.09]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./pwa-192x192.png"
              alt="Icône LunaMD"
              className="w-9 h-9 rounded-xl shadow-sm flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold">Installer sur iOS</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ajouter à l’écran d’accueil Safari
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowIOSGuide((v) => !v)}
            className="glass-chip-btn px-3 py-2 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.98] transition inline-flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
            <span>Guide</span>
          </button>
        </div>

        {showIOSGuide && (
          <div className="mt-2.5 p-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-xs leading-relaxed text-slate-600 dark:text-slate-300 flex items-start justify-between gap-2">
            <p>
              1. Touchez le bouton <strong>Partager</strong> dans Safari.
              <br />
              2. Sélectionnez <strong>Sur l’écran d’accueil</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Fermer le guide"
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  return null;
};
