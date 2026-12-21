import React from 'react';
import { X, VolumeX, Monitor, RefreshCw, Volume2 } from 'lucide-react';

interface AudioHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AudioHelpModal: React.FC<AudioHelpModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-slate-950/80">
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <VolumeX className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                No Arabic Audio on PC?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                How to enable browser Arabic text-to-speech on desktop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio help"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <p>
            MSA Muscle uses your browser&apos;s built-in speech engine rather than
            external audio files. While phones usually include Arabic voices by
            default, PCs often need a quick setup step first:
          </p>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="flex items-start gap-2.5">
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  1. Install Arabic Text-to-Speech in Windows
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Open <span className="font-medium">Settings &rarr; Time &amp; language &rarr; Language &amp; region</span>,
                  add an Arabic language (such as <span className="font-medium">Arabic (Saudi Arabia)</span> or{' '}
                  <span className="font-medium">Arabic (Egypt)</span>), open its{' '}
                  <span className="font-medium">Options</span>, and make sure{' '}
                  <span className="font-medium">Text-to-speech</span> is installed.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  2. Fully restart your browser (or try Edge)
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Close all browser windows completely and reopen so the browser
                  refreshes available system voices. Microsoft Edge also picks
                  up Windows speech voices reliably.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  3. Check PC volume &amp; output device
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Make sure Windows isn&apos;t muted and is sending sound to your
                  active speakers or headphones.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
