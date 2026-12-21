import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MoreVertical, Pencil, Trash2 } from 'lucide-react';

interface PassageStepButtonsProps {
  onPreviousPassage: () => void;
  onNextPassage: () => void;
  hasMultiplePassages: boolean;
  currentIndex?: number;
  totalCount?: number;
  variant?: 'pill' | 'dock';
}

export const PassageStepButtons: React.FC<PassageStepButtonsProps> = ({
  onPreviousPassage,
  onNextPassage,
  hasMultiplePassages,
  currentIndex,
  totalCount,
  variant = 'pill',
}) => {
  if (!hasMultiplePassages) return null;

  const showCounter =
    typeof currentIndex === 'number' &&
    currentIndex >= 0 &&
    typeof totalCount === 'number' &&
    totalCount > 1;

  const isDock = variant === 'dock';

  return (
    <div
      className={`inline-flex shrink-0 items-center gap-1 rounded-2xl border border-stone-200/90 p-1 shadow-2xs dark:border-slate-800 ${
        isDock
          ? 'bg-white/95 backdrop-blur dark:bg-slate-900/95'
          : 'bg-stone-50/90 dark:bg-slate-900/90'
      }`}
    >
      <button
        type="button"
        onClick={onPreviousPassage}
        aria-label="Previous passage"
        title="Previous passage"
        className="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-xl text-slate-700 transition hover:bg-stone-100 hover:text-emerald-700 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
      >
        <ChevronLeft className="h-4 w-4 stroke-[2.25]" />
      </button>

      {showCounter && (
        <span
          aria-live="polite"
          className="select-none px-2 font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300"
        >
          {currentIndex + 1} / {totalCount}
        </span>
      )}

      <button
        type="button"
        onClick={onNextPassage}
        aria-label="Next passage"
        title="Next passage"
        className="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-xl text-slate-700 transition hover:bg-stone-100 hover:text-emerald-700 active:scale-95 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
      >
        <ChevronRight className="h-4 w-4 stroke-[2.25]" />
      </button>
    </div>
  );
};

interface PassageOverflowMenuProps {
  onEditPassage: () => void;
  onRequestDeletePassage: () => void;
  canDeletePassage: boolean;
}

export const PassageOverflowMenu: React.FC<PassageOverflowMenuProps> = ({
  onEditPassage,
  onRequestDeletePassage,
  canDeletePassage,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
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

  if (!canDeletePassage) return null;

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More passage actions"
        title="More passage actions"
        className="flex h-9 w-9 select-none items-center justify-center rounded-lg text-slate-600 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Passage actions"
          className="absolute right-0 z-30 mt-1.5 w-44 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEditPassage();
            }}
            className="flex w-full select-none items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-stone-100 dark:text-slate-200 dark:hover:bg-slate-800/80"
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>Edit passage</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRequestDeletePassage();
            }}
            className="flex w-full select-none items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete passage</span>
          </button>
        </div>
      )}
    </div>
  );
};
