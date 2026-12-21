import React, { useRef, useState } from 'react';
import { X, Download, Upload, HardDrive, ShieldCheck } from 'lucide-react';

export type BackupModalMode = 'export' | 'import' | null;

interface BackupInfoModalProps {
  mode: BackupModalMode;
  onClose: () => void;
  onConfirmExport: (customFileName?: string) => void;
  onSelectImportFile: (file: File) => void;
}

function getDefaultBackupName(): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  return `msa-muscle-backup-${dateStamp}`;
}

export const BackupInfoModal: React.FC<BackupInfoModalProps> = ({
  mode,
  onClose,
  onConfirmExport,
  onSelectImportFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>(getDefaultBackupName);

  if (!mode) return null;

  const isExport = mode === 'export';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectImportFile(file);
      e.target.value = '';
    }
  };

  const handleExportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmExport(fileName);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-slate-950/80">
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
              {isExport ? (
                <Upload className="h-4 w-4" />
              ) : (
                <Download className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isExport ? 'Export JSON Backup' : 'Import JSON Backup'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isExport
                  ? 'Save a copy of your words, roots, and passages'
                  : 'Restore or merge a saved MSA Muscle backup file'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isExport ? (
          <form onSubmit={handleExportSubmit} className="mt-4 space-y-4">
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              MSA Muscle stores your saved words, root families, and passages in
              your browser&apos;s{' '}
              <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                localStorage
              </code>
              —no account or server required.
            </p>

            <div>
              <label
                htmlFor="backup-file-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Backup File Name
              </label>
              <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-stone-300 bg-stone-50 focus-within:border-emerald-600 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-emerald-500">
                <input
                  id="backup-file-name"
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="msa-muscle-backup"
                  className="w-full bg-transparent px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600"
                />
                <span className="border-l border-stone-200 bg-stone-100 px-3 py-2 font-mono text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  .json
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-950/70">
              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  What gets exported
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Downloads a <span className="font-mono">.json</span> file
                  containing your saved vocabulary, 3-letter root groupings, and
                  reading passages so you can back them up or move them to
                  another device.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Clearing browser site data can erase{' '}
                <span className="font-mono">localStorage</span>. Keeping periodic
                JSON backups protects your study progress.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <p>
              MSA Muscle stores your saved words, root families, and passages in
              your browser&apos;s{' '}
              <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                localStorage
              </code>
              —no account or server required.
            </p>

            <div className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
              <Download className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  How importing works
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                  Choose a previously exported{' '}
                  <span className="font-mono">.json</span> backup file. Your
                  current words and passages in this browser are kept and merged
                  with the imported entries.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Clearing browser site data can erase{' '}
                <span className="font-mono">localStorage</span>. Keeping periodic
                JSON backups protects your study progress.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Choose Backup File</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
