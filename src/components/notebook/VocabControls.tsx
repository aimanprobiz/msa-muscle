import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, ListFilter } from 'lucide-react';
import { VOCAB_SORT_OPTIONS, type VocabSortOption } from '../../utils/vocabSort';

export { VOCAB_SORT_OPTIONS, type VocabSortOption };

interface VocabSortMenuProps {
  sortBy: VocabSortOption;
  onChangeSort: (next: VocabSortOption) => void;
}

export const VocabSortMenu: React.FC<VocabSortMenuProps> = ({
  sortBy,
  onChangeSort,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeLabel =
    VOCAB_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Sort';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Sort vocabulary (current: ${activeLabel})`}
        title={`Sort: ${activeLabel}`}
        className={`flex h-10 w-10 select-none items-center justify-center rounded-2xl border transition active:scale-95 ${
          open || sortBy !== 'recent'
            ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 shadow-2xs dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300'
            : 'border-stone-200 bg-white text-slate-700 shadow-2xs hover:border-stone-300 hover:bg-stone-50 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800'
        }`}
      >
        <ListFilter className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Sort vocabulary by"
          className="absolute right-0 z-30 mt-2 w-52 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          {VOCAB_SORT_OPTIONS.map((opt) => {
            const isSelected = opt.value === sortBy;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  onChangeSort(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full select-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                  isSelected
                    ? 'bg-emerald-500/12 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-700 hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface BackToTopFabProps {
  visible: boolean;
  onClick: () => void;
}

export const BackToTopFab: React.FC<BackToTopFabProps> = ({
  visible,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Back to top"
      title="Back to top"
      className={`fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 inline-flex h-11 w-11 select-none items-center justify-center rounded-full border border-emerald-600/30 bg-emerald-600 text-white shadow-lg ring-2 ring-white/80 transition-all duration-200 hover:bg-emerald-500 active:scale-95 dark:border-emerald-400/30 dark:bg-emerald-500 dark:text-slate-950 dark:ring-slate-950/80 dark:hover:bg-emerald-400 ${
        visible
          ? 'translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-3 opacity-0'
      }`}
    >
      <ArrowUp className="h-5 w-5 stroke-[2.25]" />
    </button>
  );
};
