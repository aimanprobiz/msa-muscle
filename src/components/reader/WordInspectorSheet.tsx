import React, { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { SavedWord, TextToken } from '../../types';
import { WordInspector } from './WordInspector';

interface WordInspectorSheetProps {
  selectedToken: TextToken | null;
  existingWord: SavedWord | undefined;
  showHarakat: boolean;
  sourcePassageId: string;
  passageTitle: string;
  onScrollToPassage: () => void;
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
  onClose: () => void;
  onSaveWord: (input: {
    id?: string;
    rawWord: string;
    root: string;
    meaning: string;
    notes?: string;
    patternTag?: string;
    sourcePassageId?: string;
  }) => SavedWord;
  onDeleteWord: (id: string) => void;
  onSpeak: (text: string) => void;
}

export const WordInspectorSheet: React.FC<WordInspectorSheetProps> = ({
  selectedToken,
  existingWord,
  showHarakat,
  sourcePassageId,
  passageTitle,
  onScrollToPassage,
  onJumpToPassage,
  onClose,
  onSaveWord,
  onDeleteWord,
  onSpeak,
}) => {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  const isOpen = Boolean(selectedToken);

  useEffect(() => {
    setConfirmDelete(false);
  }, [existingWord?.id, selectedToken?.index]);

  useEffect(() => {
    if (!isOpen) return;
    setDragOffsetY(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !selectedToken) return null;

  const handleHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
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

  const triggerFormSubmit = () => {
    const form = bodyScrollRef.current?.querySelector('form') as HTMLFormElement | null;
    if (!form) return;
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };

  const handleConfirmDelete = () => {
    if (!existingWord) return;
    onDeleteWord(existingWord.id);
    setConfirmDelete(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Word inspector"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
    >
      <div
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
        }}
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-2xl sm:max-h-[82dvh] sm:max-w-lg sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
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
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              Word Inspector
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400" dir="auto">
              {passageTitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close word inspector"
            className="select-none rounded-xl p-1.5 text-slate-500 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={bodyScrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 [&_.sticky]:static [&_button[type=submit]]:hidden"
        >
          <WordInspector
            key={`${selectedToken.index}-${selectedToken.normalizedKey}`}
            selectedToken={selectedToken}
            existingWord={existingWord}
            showHarakat={showHarakat}
            sourcePassageId={sourcePassageId}
            passageTitle={passageTitle}
            onScrollToPassage={onScrollToPassage}
            onJumpToPassage={onJumpToPassage}
            onClose={onClose}
            onSaveWord={onSaveWord}
            onDeleteWord={onDeleteWord}
            onSpeak={onSpeak}
          />
        </div>

        <div className="shrink-0 border-t border-stone-200 bg-stone-50/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:pb-3 dark:border-slate-800 dark:bg-slate-950/90">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={triggerFormSubmit}
              className="flex-1 select-none rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 active:scale-[0.99]"
            >
              {existingWord ? 'Update Word' : 'Save Word'}
            </button>

            {existingWord &&
              (!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete saved word"
                  title="Delete word"
                  className="select-none rounded-xl border border-rose-200 p-2.5 text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="select-none rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                >
                  Confirm
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
