import React from 'react';
import { FileArchive, Image as ImageIcon, Loader2, Upload } from 'lucide-react';

export interface TransferOverlayState {
  kind: 'export' | 'import' | 'background';
  title: string;
  subtitle: string;
}

interface TransferLoadingOverlayProps {
  state: TransferOverlayState | null;
}

export const TransferLoadingOverlay: React.FC<TransferLoadingOverlayProps> = ({ state }) => {
  if (!state) return null;

  const Icon =
    state.kind === 'export'
      ? FileArchive
      : state.kind === 'background'
        ? ImageIcon
        : Upload;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="anim-fade-in absolute inset-0 bg-black/45 backdrop-blur-md" />
      <div className="anim-modal-in glass-modal relative w-full max-w-[260px] rounded-2xl px-6 py-5 flex flex-col items-center text-center gap-3.5 text-slate-900 dark:text-slate-100">
        <div className="relative w-12 h-12 flex items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center">
            <Icon className="w-5 h-5 text-emerald-500" />
          </div>
          <Loader2
            className="w-14 h-14 text-emerald-500/75 animate-spin absolute -inset-1"
            strokeWidth={1.75}
          />
        </div>

        <div className="space-y-1">
          <p className="font-display font-bold text-sm tracking-tight">{state.title}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {state.subtitle}
          </p>
        </div>

        <div className="w-full h-1 rounded-full bg-black/[0.08] dark:bg-white/[0.10] overflow-hidden">
          <div className="luna-loading-bar h-full w-2/5 rounded-full bg-emerald-500" />
        </div>
      </div>
    </div>
  );
};
