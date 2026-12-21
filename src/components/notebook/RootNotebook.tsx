import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Library, Search, X } from 'lucide-react';
import type { Passage, SavedWord } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';
import { formatRoot, normalizeArabic, stripHarakat } from '../../utils/arabicText';
import { VOCAB_SORT_OPTIONS, type VocabSortOption } from '../../utils/vocabSort';
import { RootFamilyCard } from './RootFamilyCard';
import { BackToTopFab, VocabSortMenu } from './VocabControls';

const INITIAL_PAGE_SIZE = 20;
const LOAD_MORE_STEP = 20;

interface RootNotebookProps {
  words: SavedWord[];
  sortBy?: VocabSortOption;
  onChangeSort?: (next: VocabSortOption) => void;
  showHarakat: boolean;
  onSaveWord: (input: SaveWordInput) => SavedWord;
  onDeleteWord: (id: string) => void;
  passages?: Passage[];
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
}

interface SearchEntry {
  word: SavedWord;
  passageTitle?: string;
  haystack: string;
  matchedFields: string[];
}

function getMatchedFields(
  word: SavedWord,
  query: string,
  normalizedQuery: string,
  passageTitle?: string
): string[] {
  const fields: string[] = [];
  const rawLower = word.rawWord.toLowerCase();
  const unvoweledLower = (word.unvoweledWord || stripHarakat(word.rawWord)).toLowerCase();
  const normKeyLower = word.normalizedKey.toLowerCase();

  if (
    rawLower.includes(query) ||
    unvoweledLower.includes(query) ||
    (normalizedQuery &&
      (normKeyLower.includes(normalizedQuery) ||
        normalizeArabic(word.rawWord).includes(normalizedQuery)))
  ) {
    fields.push('Word');
  }

  const formattedRoot = formatRoot(word.root);
  if (
    word.root.toLowerCase().includes(query) ||
    formattedRoot.toLowerCase().includes(query) ||
    (normalizedQuery &&
      (normalizeArabic(word.root).includes(normalizedQuery) ||
        normalizeArabic(formattedRoot).includes(normalizedQuery)))
  ) {
    fields.push('Root');
  }

  if (word.rootMeaning && word.rootMeaning.toLowerCase().includes(query)) {
    fields.push('Root meaning');
  }

  if (word.meaning.toLowerCase().includes(query)) {
    fields.push('Meaning');
  }

  if (word.patternTag && word.patternTag.toLowerCase().includes(query)) {
    fields.push('Pattern');
  }

  if (word.notes && word.notes.toLowerCase().includes(query)) {
    fields.push('Notes');
  }

  if (passageTitle && passageTitle.toLowerCase().includes(query)) {
    fields.push('Passage');
  }

  return fields;
}

export const RootNotebook: React.FC<RootNotebookProps> = ({
  words,
  sortBy: controlledSortBy,
  onChangeSort: controlledOnChangeSort,
  showHarakat,
  onSaveWord,
  onDeleteWord,
  passages = [],
  onJumpToPassage,
}) => {
  const [localSortBy, setLocalSortBy] = useState<VocabSortOption>('recent');
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_PAGE_SIZE);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [focusedWordId, setFocusedWordId] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const sortBy = controlledSortBy ?? localSortBy;

  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastScrollYRef = useRef<number>(0);

  const orderedWords = words;

  const passageTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of passages) {
      map.set(p.id, p.title);
    }
    return map;
  }, [passages]);

  const entries: SearchEntry[] = useMemo(() => {
    return orderedWords.map((word) => {
      const passageTitle = word.sourcePassageId
        ? passageTitleById.get(word.sourcePassageId)
        : undefined;
      const formattedRoot = formatRoot(word.root);
      const unvoweled = word.unvoweledWord || stripHarakat(word.rawWord);

      const haystack = [
        word.rawWord,
        unvoweled,
        word.normalizedKey,
        normalizeArabic(word.rawWord),
        word.root,
        formattedRoot,
        normalizeArabic(word.root),
        word.rootMeaning ?? '',
        word.meaning,
        word.patternTag ?? '',
        word.notes ?? '',
        passageTitle ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return {
        word,
        passageTitle,
        haystack,
        matchedFields: [],
      };
    });
  }, [orderedWords, passageTitleById]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const normalizedQuery = normalizeArabic(searchQuery).toLowerCase();

  const matchingEntries: SearchEntry[] = useMemo(() => {
    if (!trimmedQuery) return [];
    return entries
      .filter(
        (item) =>
          item.haystack.includes(trimmedQuery) ||
          (normalizedQuery.length > 0 && item.haystack.includes(normalizedQuery))
      )
      .map((item) => ({
        ...item,
        matchedFields: getMatchedFields(
          item.word,
          trimmedQuery,
          normalizedQuery,
          item.passageTitle
        ),
      }));
  }, [entries, trimmedQuery, normalizedQuery]);

  const effectiveVisibleCount = useMemo(() => {
    if (!focusedWordId) return visibleCount;
    const focusedIndex = orderedWords.findIndex((w) => w.id === focusedWordId);
    if (focusedIndex >= 0) {
      return Math.max(visibleCount, focusedIndex + 1);
    }
    return visibleCount;
  }, [focusedWordId, orderedWords, visibleCount]);

  const visibleWords = useMemo(
    () => orderedWords.slice(0, effectiveVisibleCount),
    [orderedWords, effectiveVisibleCount]
  );

  const hasMore = visibleWords.length < orderedWords.length;

  useEffect(() => {
    const handleOutsideClick = (e: PointerEvent) => {
      if (!searchContainerRef.current?.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    lastScrollYRef.current = Math.max(0, window.scrollY);
    const threshold = 10;

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollYRef.current;

      if (currentY <= 240) {
        setShowBackToTop(false);
        lastScrollYRef.current = currentY;
        return;
      }

      if (delta < -threshold) {
        setShowBackToTop(true);
        lastScrollYRef.current = currentY;
      } else if (delta > threshold) {
        setShowBackToTop(false);
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSelectSuggestion = (word: SavedWord) => {
    setDropdownOpen(false);
    setFocusedWordId(word.id);
    const targetIndex = orderedWords.findIndex((w) => w.id === word.id);
    if (targetIndex >= visibleCount) {
      setVisibleCount(targetIndex + 1);
    }
    requestAnimationFrame(() => {
      const el = cardRefs.current[word.id];
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleScrollToTop = () => {
    setShowBackToTop(false);
    if (topAnchorRef.current) {
      topAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleChangeSort = (nextSort: VocabSortOption) => {
    setLocalSortBy(nextSort);
    controlledOnChangeSort?.(nextSort);
    setVisibleCount(INITIAL_PAGE_SIZE);
    setFocusedWordId(null);
  };

  const activeSortLabel =
    VOCAB_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Recently Updated';

  if (words.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <Library className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-600" />
        <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
          Your Vocab is empty
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Switch to the Reader tab and click any Arabic word to save it to your vocab.
        </p>
      </div>
    );
  }

  return (
    <div ref={topAnchorRef} className="scroll-mt-24 space-y-4">
      <div className="flex items-center gap-2">
        <div ref={searchContainerRef} className="relative min-w-0 flex-1">
          <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 shadow-xs focus-within:border-emerald-600 dark:border-slate-800 dark:bg-slate-900/80 dark:focus-within:border-emerald-500">
            <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim()) setDropdownOpen(true);
              }}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                setDropdownOpen(next.trim().length > 0);
                if (!next.trim()) {
                  setFocusedWordId(null);
                }
              }}
              placeholder="Search words, roots, meanings, patterns, notes..."
              aria-label="Search vocabulary"
              className="min-w-0 flex-1 select-text bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDropdownOpen(false);
                  setFocusedWordId(null);
                }}
                aria-label="Clear search"
                className="select-none rounded-lg p-1 text-slate-400 transition hover:bg-stone-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {dropdownOpen && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 left-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
              {matchingEntries.length === 0 ? (
                <p className="px-3.5 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching words found for &ldquo;{searchQuery.trim()}&rdquo;.
                </p>
              ) : (
                matchingEntries.map(({ word, passageTitle, matchedFields }) => {
                  const labelWord = showHarakat
                    ? word.rawWord
                    : word.unvoweledWord || stripHarakat(word.rawWord);
                  return (
                    <button
                      key={word.id}
                      type="button"
                      onClick={() => handleSelectSuggestion(word)}
                      className="flex w-full items-start justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition hover:bg-stone-100 dark:hover:bg-slate-800/80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            dir="rtl"
                            className="font-arabic-naskh text-lg font-bold text-slate-900 dark:text-slate-100"
                          >
                            {labelWord}
                          </span>
                          <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                            {word.meaning}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          {word.root && (
                            <span
                              dir="rtl"
                              className="font-arabic-naskh font-semibold text-emerald-700 dark:text-emerald-400"
                            >
                              {formatRoot(word.root)}
                            </span>
                          )}
                          {word.patternTag && (
                            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                              {word.patternTag}
                            </span>
                          )}
                          {passageTitle && (
                            <span className="truncate">· {passageTitle}</span>
                          )}
                        </div>
                      </div>

                      {matchedFields.length > 0 && (
                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                          {matchedFields.slice(0, 3).map((field) => (
                            <span
                              key={field}
                              className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {field}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <VocabSortMenu sortBy={sortBy} onChangeSort={handleChangeSort} />
      </div>

      {sortBy !== 'recent' && (
        <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Sorted by: {activeSortLabel}</span>
          <button
            type="button"
            onClick={() => handleChangeSort('recent')}
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Reset
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {visibleWords.map((word) => (
          <div
            key={word.id}
            ref={(el) => {
              cardRefs.current[word.id] = el;
            }}
          >
            <RootFamilyCard
              word={word}
              showHarakat={showHarakat}
              forceExpanded={focusedWordId === word.id}
              onSaveWord={onSaveWord}
              onDeleteWord={onDeleteWord}
              passageTitle={
                word.sourcePassageId
                  ? passageTitleById.get(word.sourcePassageId)
                  : undefined
              }
              onJumpToPassage={onJumpToPassage}
            />
          </div>
        ))}
      </div>

      {hasMore && (
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) =>
                Math.min(orderedWords.length, prev + LOAD_MORE_STEP)
              )
            }
            className="inline-flex select-none items-center bg-transparent px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:text-emerald-600 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            <span>Reveal more</span>
          </button>
        </div>
      )}

      <BackToTopFab visible={showBackToTop} onClick={handleScrollToTop} />
    </div>
  );
};
