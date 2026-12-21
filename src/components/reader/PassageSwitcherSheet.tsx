import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  GripVertical,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Passage, SavedWord } from '../../types';
import { normalizeArabic, tokenizePassage } from '../../utils/arabicText';
import {
  reorderPassageByIndices,
  sortPassagesCanonically,
} from '../../utils/passageOrder';

interface PassageSwitcherSheetProps {
  isOpen: boolean;
  onClose: () => void;
  passages: Passage[];
  activePassageId: string;
  onSelectPassage: (id: string) => void;
  onMovePassage?: (id: string, direction: -1 | 1) => void;
  onReorderPassages?: (fromIndex: number, toIndex: number) => void;
  wordByNormalizedKey: Map<string, SavedWord>;
}

interface DragState {
  sourceIndex: number;
  targetIndex: number;
  startY: number;
  currentY: number;
}

function getPassageWordCount(passage: Passage): number {
  return tokenizePassage(passage.rawText).filter((t) => t.kind === 'word').length;
}

function getPassageCategory(passage: Passage): NonNullable<Passage['category']> {
  return passage.category ?? 'Custom';
}

export const PassageSwitcherSheet: React.FC<PassageSwitcherSheetProps> = ({
  isOpen,
  onClose,
  passages,
  activePassageId,
  onSelectPassage,
  onMovePassage,
  onReorderPassages,
}) => {
  const [query, setQuery] = useState('');
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const dragStartYRef = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragStateRef = useRef<DragState | null>(null);
  const suppressClickUntilRef = useRef<number>(0);
  dragStateRef.current = dragState;

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setDragOffsetY(0);
      setDragState(null);
      dragStartYRef.current = null;
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dragStateRef.current) {
          setDragState(null);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const canonicalPassages = useMemo(
    () => sortPassagesCanonically(passages),
    [passages]
  );

  const previewPassages = useMemo(() => {
    if (!isReorderMode || !dragState || dragState.sourceIndex === dragState.targetIndex) {
      return canonicalPassages;
    }
    return reorderPassageByIndices(
      canonicalPassages,
      dragState.sourceIndex,
      dragState.targetIndex
    );
  }, [canonicalPassages, dragState]);

  const trimmedQuery = query.trim().toLowerCase();
  const normalizedQuery = normalizeArabic(query).toLowerCase();

  const filteredPassages = useMemo(() => {
    return previewPassages
      .map((passage, displayIndex) => ({ passage, displayIndex }))
      .filter(({ passage }) => {
        if (!trimmedQuery && !normalizedQuery) return true;

        const category = getPassageCategory(passage);
        const titleMatch = passage.title.toLowerCase().includes(trimmedQuery);
        const categoryMatch = category.toLowerCase().includes(trimmedQuery);
        const textMatch =
          passage.rawText.toLowerCase().includes(trimmedQuery) ||
          (normalizedQuery.length > 0 &&
            normalizeArabic(passage.rawText).toLowerCase().includes(normalizedQuery));
        const translationMatch = (passage.translation ?? '')
          .toLowerCase()
          .includes(trimmedQuery);
        return titleMatch || categoryMatch || textMatch || translationMatch;
      });
  }, [previewPassages, trimmedQuery, normalizedQuery]);

  if (!isOpen) return null;

  const canArrange = isReorderMode && Boolean(onReorderPassages) && !trimmedQuery && !normalizedQuery;

  const computeTargetIndexAtY = (clientY: number, fallbackIndex: number): number => {
    const rows = rowRefs.current.slice(0, previewPassages.length);
    for (let i = 0; i < rows.length; i++) {
      const el = rows[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (clientY < midY) {
        return i;
      }
    }
    return rows.length > 0 ? rows.length - 1 : fallbackIndex;
  };

  const handleGripPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (!canArrange) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const initialDrag: DragState = {
      sourceIndex: index,
      targetIndex: index,
      startY: e.clientY,
      currentY: e.clientY,
    };
    dragStateRef.current = initialDrag;
    setDragState(initialDrag);

    const prevTouchAction = document.body.style.touchAction;
    document.body.style.touchAction = 'none';

    const cleanup = () => {
      document.body.style.touchAction = prevTouchAction;
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
    };

    const onWindowPointerMove = (moveEvent: PointerEvent) => {
      const current = dragStateRef.current;
      if (!current) return;
      if (moveEvent.cancelable) moveEvent.preventDefault();
      const movedEnough = Math.abs(moveEvent.clientY - current.startY) >= 8;
      const nextTarget = movedEnough
        ? computeTargetIndexAtY(moveEvent.clientY, current.targetIndex)
        : current.sourceIndex;
      const updated: DragState = {
        ...current,
        targetIndex: nextTarget,
        currentY: moveEvent.clientY,
      };
      dragStateRef.current = updated;
      setDragState(updated);
    };

    const onWindowPointerUp = (upEvent: PointerEvent) => {
      const current = dragStateRef.current;
      cleanup();
      if (!current) return;

      const passageId = canonicalPassages[current.sourceIndex]?.id;
      suppressClickUntilRef.current = Date.now() + 200;
      setDragState(null);
      dragStateRef.current = null;

      if (isReorderMode && onReorderPassages && current.sourceIndex !== current.targetIndex) {
        onReorderPassages(current.sourceIndex, current.targetIndex);
        return;
      }

      const deltaY = upEvent.clientY - current.startY;
      if (passageId && onMovePassage && Math.abs(deltaY) >= 24) {
        onMovePassage(passageId, deltaY < 0 ? -1 : 1);
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
  };

  const handleHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) return;
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null || dragStateRef.current) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    setDragOffsetY(delta);
  };

  const finishHandleDrag = () => {
    if (dragStartYRef.current === null) return;
    const shouldClose = dragOffsetY > 110;
    dragStartYRef.current = null;
    setDragOffsetY(0);
    if (shouldClose) {
      onClose();
    }
  };

  const draggedPassageId = dragState
    ? canonicalPassages[dragState.sourceIndex]?.id
    : null;

  const renderPassageRow = (passage: Passage, displayIndex: number) => {
    const isSelected = passage.id === activePassageId;
    const isDraggedItem = draggedPassageId === passage.id;
    const totalWords = getPassageWordCount(passage);
    const category = getPassageCategory(passage);
    const canMoveUp = canArrange && displayIndex > 0;
    const canMoveDown = canArrange && displayIndex < canonicalPassages.length - 1;
    const deltaY =
      isDraggedItem && dragState
        ? Math.max(-180, Math.min(180, dragState.currentY - dragState.startY))
        : 0;

    return (
      <div
        key={passage.id}
        ref={(el) => {
          rowRefs.current[displayIndex] = el;
        }}
        style={
          isDraggedItem
            ? {
                transform: `translateY(${deltaY * 0.12}px) scale(1.015)`,
              }
            : undefined
        }
        className={`flex items-stretch gap-1 rounded-2xl border p-2 transition duration-150 ${
          isDraggedItem
            ? 'z-10 border-emerald-500 bg-emerald-50 shadow-lg ring-2 ring-emerald-500/30 dark:border-emerald-400 dark:bg-slate-800'
            : isSelected
            ? 'border-emerald-500/70 bg-emerald-50/90 shadow-2xs dark:border-emerald-500/50 dark:bg-emerald-500/12'
            : 'border-stone-200 bg-stone-50/75 hover:border-stone-300 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700 dark:hover:bg-slate-900'
        }`}
      >
        {canArrange && (
          <button
            type="button"
            onPointerDown={(e) => handleGripPointerDown(e, displayIndex)}
            aria-label={`Drag to reorder ${passage.title}`}
            title="Drag to arrange order"
            className="flex w-8 shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-xl text-slate-500 transition hover:bg-stone-200/70 hover:text-slate-800 active:cursor-grabbing dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (dragStateRef.current || Date.now() < suppressClickUntilRef.current) return;
            onSelectPassage(passage.id);
            onClose();
          }}
          className="min-w-0 flex-1 select-none rounded-xl p-1.5 text-left"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <p
                dir="auto"
                className="break-words text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100"
              >
                {passage.title}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="rounded-md bg-stone-200/80 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {category}
                </span>
                <span>{totalWords} words</span>
              </div>
            </div>

            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-stone-300 bg-white dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              {isSelected && <Check className="h-3 w-3" />}
            </span>
          </div>
        </button>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose reading passage"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !dragStateRef.current) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-2xs sm:items-center sm:p-4"
    >
      <div
        ref={sheetRef}
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
        }}
        className="flex h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl transition-transform duration-150 ease-out sm:h-[85dvh] sm:max-w-xl sm:rounded-2xl sm:pb-0 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          onPointerDown={handleHandlePointerDown}
          onPointerMove={handleHandlePointerMove}
          onPointerUp={finishHandleDrag}
          onPointerCancel={finishHandleDrag}
          className="cursor-grab touch-none select-none pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
        >
          <div className="mx-auto h-1.5 w-11 rounded-full bg-stone-300 dark:bg-slate-700" />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Select Passage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {canonicalPassages.length} in fixed order · Drag grip or tap to open
            </p>
          </div>
          <button
              type="button"
              onClick={onClose}
              aria-label="Close passage switcher"
              className="select-none rounded-xl p-1.5 text-slate-500 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
        </div>

        <div className="border-b border-stone-200/80 px-4 py-3 sm:px-5 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 focus-within:border-emerald-600 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-emerald-500">
              <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => { const next = e.target.value; setQuery(next); if (next.trim()) setIsReorderMode(false); }}
                placeholder="Search titles, Arabic text, category, or translation..."
                aria-label="Search passages"
                className="w-full select-text bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear passage search"
                  className="select-none rounded-lg p-0.5 text-slate-400 hover:bg-stone-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {Boolean(onReorderPassages) && !trimmedQuery && !normalizedQuery && (
              <button
                type="button"
                onClick={() => {
                  setDragState(null);
                  dragStateRef.current = null;
                  setIsReorderMode((prev) => !prev);
                }}
                aria-pressed={isReorderMode}
                aria-label={isReorderMode ? 'Finish reordering passages' : 'Reorder passages'}
                title={isReorderMode ? 'Done reordering' : 'Reorder passages'}
                className={`flex h-8 w-8 select-none items-center justify-center rounded-xl transition ${
                  isReorderMode
                    ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'text-slate-500 hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <ArrowUpDown className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {filteredPassages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 p-8 text-center dark:border-slate-800 dark:bg-slate-950/40">
              <Sparkles className="mx-auto h-6 w-6 text-slate-400 dark:text-slate-600" />
              <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                No matching passages
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Try another keyword or clear your search filter.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredPassages.map(({ passage, displayIndex }) =>
                renderPassageRow(passage, displayIndex)
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface PassageTriggerButtonProps {
  title: string;
  onClick: () => void;
}

export const PassageTriggerButton: React.FC<PassageTriggerButtonProps> = ({
  title,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Switch reading passage"
      className="flex min-w-0 flex-1 select-none items-center justify-between gap-2.5 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-left transition hover:border-emerald-500/60 hover:bg-white focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:hover:border-emerald-500/50 dark:hover:bg-slate-900"
    >
      <span
        dir="auto"
        className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
      >
        {title}
      </span>
      <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
    </button>
  );
};