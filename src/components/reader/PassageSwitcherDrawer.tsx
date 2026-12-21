import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SAMPLE_PASSAGES } from '../../data/sampleTexts';
import type { Passage } from '../../types';
import { normalizeArabic, stripHarakat } from '../../utils/arabicText';

interface PassageSwitcherDrawerProps {
  passages: Passage[];
  activePassage: Passage;
  showHarakat: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectPassage: (id: string) => void;
  onAddNewPassage: () => void;
}

const BUILTIN_IDS = new Set(SAMPLE_PASSAGES.map((p) => p.id));

function isBuiltInPassage(passage: Passage): boolean {
  return BUILTIN_IDS.has(passage.id) || passage.id.startsWith('sample-');
}

function getPreviewSnippet(rawText: string, showHarakat: boolean): string {
  const clean = (showHarakat ? rawText : stripHarakat(rawText))
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > 90 ? `${clean.slice(0, 90)}…` : clean;
}

export const PassageSwitcherDrawer: React.FC<PassageSwitcherDrawerProps> = ({
  passages,
  activePassage,
  showHarakat,
  isOpen,
  onOpenChange,
  onSelectPassage,
  onAddNewPassage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);

  // Lock body scroll & support Escape key when open
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setDragOffsetY(0);
      setIsDragging(false);
      dragStartYRef.current = null;
      dragOffsetRef.current = 0;
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onOpenChange]);

  const { builtInPassages, customPassages, totalMatches } = useMemo(() => {
    const rawQuery = searchQuery.trim().toLowerCase();
    const normQuery = normalizeArabic(searchQuery).toLowerCase();

    const matches = (p: Passage): boolean => {
      if (!rawQuery) return true;
      const titleLower = p.title.toLowerCase();
      const categoryLower = (p.category ?? '').toLowerCase();
      const translationLower = (p.translation ?? '').toLowerCase();
      const rawTextLower = p.rawText.toLowerCase();
      const unvoweledLower = stripHarakat(p.rawText).toLowerCase();
      const normTitle = normalizeArabic(p.title).toLowerCase();
      const normText = normalizeArabic(p.rawText).toLowerCase();

      return (
        titleLower.includes(rawQuery) ||
        categoryLower.includes(rawQuery) ||
        translationLower.includes(rawQuery) ||
        rawTextLower.includes(rawQuery) ||
        unvoweledLower.includes(rawQuery) ||
        (normQuery.length > 0 &&
          (normTitle.includes(normQuery) || normText.includes(normQuery)))
      );
    };

    const filtered = passages.filter(matches);
    const builtIn: Passage[] = [];
    const custom: Passage[] = [];

    for (const p of filtered) {
      if (isBuiltInPassage(p)) {
        builtIn.push(p);
      } else {
        custom.push(p);
      }
    }

    return {
      builtInPassages: builtIn,
      customPassages: custom,
      totalMatches: filtered.length,
    };
  }, [passages, searchQuery]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartYRef.current = e.clientY;
    dragOffsetRef.current = 0;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const delta = Math.max(0, e.clientY - dragStartYRef.current);
    dragOffsetRef.current = delta;
    setDragOffsetY(delta);
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalOffset = dragOffsetRef.current;
    dragStartYRef.current = null;
    dragOffsetRef.current = 0;
    setIsDragging(false);

    if (finalOffset > 88) {
      setDragOffsetY(0);
      onOpenChange(false);
    } else {
      setDragOffsetY(0);
    }
  };

  const handleChoosePassage = (id: string) => {
    onSelectPassage(id);
    onOpenChange(false);
  };

  const renderPassageItem = (passage: Passage) => {
    const isActive = passage.id === activePassage.id;
    const snippet = getPreviewSnippet(passage.rawText, showHarakat);

    return (
      <button
        key={passage.id}
        type="button"
        onClick={() => handleChoosePassage(passage.id)}
        aria-current={isActive ? 'true' : undefined}
        className={`group flex w-full select-none items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
          isActive
            ? 'border-emerald-500/60 bg-emerald-500/10 dark:border-emerald-400/50 dark:bg-emerald-500/15'
            : 'border-stone-200/90 bg-stone-50/70 hover:border-emerald-400/60 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-emerald-500/40 dark:hover:bg-slate-900'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {passage.category && (
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {passage.category}
              </span>
            )}
            {isActive && (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Active
              </span>
            )}
          </div>

          <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
            {passage.title}
          </p>

          <p
            dir="rtl"
            className="line-clamp-1 font-arabic-naskh text-base text-slate-600 dark:text-slate-400"
          >
            {snippet}
          </p>
        </div>

        <div
          className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition ${
            isActive
              ? 'bg-emerald-600 text-white'
              : 'border border-stone-300 text-transparent group-hover:border-emerald-400 dark:border-slate-700'
          }`}
        >
          <Check className="h-3.5 w-3.5" />
        </div>
      </button>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Choose reading passage"
        className="group flex min-w-0 flex-1 select-none items-center justify-between gap-2.5 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-left transition hover:border-emerald-500/60 hover:bg-white focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:hover:border-emerald-500/50 dark:hover:bg-slate-900 dark:focus:border-emerald-500"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activePassage.title}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {activePassage.category ?? 'Passage'} · {passages.length}{' '}
              {passages.length === 1 ? 'story' : 'stories'}
            </p>
          </div>
        </div>

        <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:text-emerald-700 dark:text-slate-400 dark:group-hover:text-emerald-400" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select reading passage"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) {
              onOpenChange(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            style={{
              transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
              transition: isDragging ? 'none' : 'transform 180ms ease-out',
            }}
            className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Drag handle & header (swipe down to dismiss on touch/mobile) */}
            <div
              onPointerDown={handleDragStart}
              onPointerMove={handleDragMove}
              onPointerUp={handleDragEnd}
              onPointerCancel={handleDragEnd}
              className="shrink-0 touch-none select-none border-b border-stone-200 px-5 pt-3 pb-4 dark:border-slate-800"
            >
              <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-stone-300 sm:hidden dark:bg-slate-700" />

              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Reading Passages
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Switch story or add your own Arabic text
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      onAddNewPassage();
                    }}
                    className="inline-flex select-none items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    aria-label="Close passage drawer"
                    className="select-none rounded-xl p-1.5 text-slate-500 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Quick search bar */}
              <div className="relative mt-3.5">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Arabic or English title, text, category..."
                  aria-label="Search reading passages"
                  className="w-full select-text rounded-xl border border-stone-300 bg-stone-50 py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-950"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear passage search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-stone-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Grouped passage list */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {totalMatches === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-8 text-center dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    No matching passages
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    No stories matched &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                </div>
              ) : (
                <>
                  {customPassages.length > 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <FileText className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Custom Passages</span>
                        </h3>
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {customPassages.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {customPassages.map(renderPassageItem)}
                      </div>
                    </section>
                  )}

                  {builtInPassages.length > 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <Sparkles className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                          <span>Built-in Stories</span>
                        </h3>
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {builtInPassages.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {builtInPassages.map(renderPassageItem)}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
