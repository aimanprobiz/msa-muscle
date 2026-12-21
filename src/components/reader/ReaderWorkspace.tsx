import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Languages,
  ArrowUp,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import type {
  ArabicFontFamily,
  Passage,
  SavedWord,
  TextToken,
} from '../../types';
import { tokenizePassage } from '../../utils/arabicText';
import { computePopoverPlacement, type PopoverPlacement } from '../../utils/popoverPosition';
import { isSpeechSupported, speakArabic, stopSpeech } from '../../utils/speech';
import { InteractiveWord } from './InteractiveWord';
import { WordInspectorSheet } from './WordInspectorSheet';
import { TextInputModal } from './TextInputModal';
import { PassageSwitcherSheet } from './PassageSwitcherSheet';
import {
  ReaderBottomActionDock,
  ReaderCanvasPills,
  ReaderPassageHeaderBar,
} from './ReaderBottomDock';

interface ReaderWorkspaceProps {
  passages: Passage[];
  activePassage: Passage;
  onSelectPassage: (id: string) => void;
  onAddPassage: (
    title: string,
    rawText: string,
    category: Passage['category'],
    translation?: string
  ) => void;
  onUpdatePassage: (
    id: string,
    updates: {
      title: string;
      rawText: string;
      category: Passage['category'];
      translation?: string;
    }
  ) => void;
  onMovePassage?: (id: string, direction: -1 | 1) => void;
  onReorderPassages?: (fromIndex: number, toIndex: number) => void;
  onDeletePassage: (id: string) => void;
  showHarakat: boolean;
  onToggleHarakat: () => void;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  fontFamily: ArabicFontFamily;
  onFontFamilyChange: (family: ArabicFontFamily) => void;
  wordByNormalizedKey: Map<string, SavedWord>;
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
  highlightedNormalizedKey?: string | null;
  onSelectWordKey?: (wordKey: string | null) => void;
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
  passageModalMode?: 'new' | 'edit' | null;
  onPassageModalModeChange?: (mode: 'new' | 'edit' | null) => void;
}

type PopoverPosition = PopoverPlacement;

export const ReaderWorkspace: React.FC<ReaderWorkspaceProps> = ({
  passages,
  activePassage,
  onSelectPassage,
  onAddPassage,
  onUpdatePassage,
  onMovePassage,
  onReorderPassages,
  onDeletePassage,
  showHarakat,
  onToggleHarakat,
  showTranslation,
  onToggleTranslation,
  fontSize,
  fontFamily,
  wordByNormalizedKey,
  onSaveWord,
  onDeleteWord,
  highlightedNormalizedKey,
  onSelectWordKey,
  onJumpToPassage,
  passageModalMode = null,
  onPassageModalModeChange,
}) => {
  const [highlightedToken, setHighlightedToken] = useState<TextToken | null>(null);
  const [localInspectedToken, setLocalInspectedToken] = useState<TextToken | null>(null);
  const [measuredPopoverPos, setMeasuredPopoverPos] = useState<{
    tokenIndex: number;
    pos: PopoverPosition;
  } | null>(null);
  const [localModalOpen, setLocalModalOpen] = useState(false);
  const [editingPassageOverride, setEditingPassageOverride] = useState<Passage | null>(null);
  const [isSpeakingPassage, setIsSpeakingPassage] = useState(false);
  const [confirmDeletePassage, setConfirmDeletePassage] = useState(false);
  const [isPassageSheetOpen, setIsPassageSheetOpen] = useState(false);

  const passageRef = useRef<HTMLElement | null>(null);
  const wordElementRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLButtonElement | null>(null);
  const translationRef = useRef<HTMLElement | null>(null);
  const prevShowTranslationRef = useRef<boolean>(showTranslation);

  const tokens = useMemo(
    () => tokenizePassage(activePassage.rawText),
    [activePassage.rawText]
  );

  const tokenFromUrlKey = useMemo(() => {
    if (!highlightedNormalizedKey) return null;
    return tokens.find((t) => t.kind === 'word' && t.normalizedKey === highlightedNormalizedKey) ?? null;
  }, [highlightedNormalizedKey, tokens]);

  const inspectedToken =
    localInspectedToken &&
    (!highlightedNormalizedKey || localInspectedToken.normalizedKey === highlightedNormalizedKey)
      ? localInspectedToken
      : tokenFromUrlKey;

  const isModalOpen = onPassageModalModeChange ? passageModalMode !== null : localModalOpen;
  const editingPassage =
    onPassageModalModeChange !== undefined
      ? passageModalMode === 'edit'
        ? activePassage
        : null
      : editingPassageOverride;

  const inspectedExistingWord = inspectedToken
    ? wordByNormalizedKey.get(inspectedToken.normalizedKey)
    : undefined;

  const fontClass =
    fontFamily === 'sans' ? 'font-arabic-sans' : 'font-arabic-naskh';

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const clearHighlight = useCallback(() => {
    setHighlightedToken(null);
    setMeasuredPopoverPos(null);
    wordElementRef.current = null;
  }, []);

  const setInspected = useCallback(
    (token: TextToken | null) => {
      setLocalInspectedToken(token);
      if (onSelectWordKey) {
        onSelectWordKey(token ? token.normalizedKey : null);
      }
    },
    [onSelectWordKey]
  );

  const updatePopoverPosition = useCallback(() => {
    const articleEl = passageRef.current;
    const wordEl = wordElementRef.current;
    if (!articleEl || !wordEl || !highlightedToken) {
      setMeasuredPopoverPos(null);
      return;
    }

    const articleRect = articleEl.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();

    const pos = computePopoverPlacement(articleRect, wordRect);
    setMeasuredPopoverPos({
      tokenIndex: highlightedToken.index,
      pos,
    });
  }, [highlightedToken]);

  useLayoutEffect(() => {
    if (!highlightedToken) return;
    updatePopoverPosition();
  }, [highlightedToken, showHarakat, fontSize, fontFamily, updatePopoverPosition]);

  useEffect(() => {
    if (!highlightedToken) return;

    const handleReposition = () => updatePopoverPosition();
    window.addEventListener('resize', handleReposition, { passive: true });
    window.addEventListener('scroll', handleReposition, { passive: true });

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (wordElementRef.current?.contains(target)) return;
      clearHighlight();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearHighlight();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [highlightedToken, updatePopoverPosition, clearHighlight]);

  useEffect(() => {
    const wasShown = prevShowTranslationRef.current;
    prevShowTranslationRef.current = showTranslation;

    if (!wasShown && showTranslation) {
      const frame = requestAnimationFrame(() => {
        translationRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [showTranslation]);

  const popoverPos =
    highlightedToken && measuredPopoverPos?.tokenIndex === highlightedToken.index
      ? measuredPopoverPos.pos
      : null;

  const handleSpeakWord = useCallback((text: string) => {
    speakArabic(text);
  }, []);

  const handleWordSelect = (token: TextToken, buttonEl: HTMLButtonElement) => {
    const isHighlighted = highlightedToken?.index === token.index;

    if (inspectedToken?.index === token.index) {
      setInspected(null);
      clearHighlight();
      return;
    }

    if (isHighlighted) {
      clearHighlight();
      return;
    }

    if (inspectedToken) {
      setInspected(null);
    }

    wordElementRef.current = buttonEl;
    setHighlightedToken(token);
  };

  const handleOpenInspectorFromPopover = () => {
    if (!highlightedToken) return;
    setInspected(highlightedToken);
    clearHighlight();
  };

  const handleTogglePassageSpeech = () => {
    if (isSpeakingPassage) {
      stopSpeech();
      setIsSpeakingPassage(false);
      return;
    }

    speakArabic(activePassage.rawText, {
      onStart: () => setIsSpeakingPassage(true),
      onEnd: () => setIsSpeakingPassage(false),
    });
  };

  const handleConfirmDeletePassage = () => {
    clearHighlight();
    setInspected(null);
    setConfirmDeletePassage(false);
    onDeletePassage(activePassage.id);
  };

  const activePassageIndex = useMemo(
    () => passages.findIndex((p) => p.id === activePassage.id),
    [passages, activePassage.id]
  );

  const handlePassageChange = (id: string) => {
    stopSpeech();
    setIsSpeakingPassage(false);
    setConfirmDeletePassage(false);
    clearHighlight();
    setLocalInspectedToken(null);
    onSelectPassage(id);
  };

  const stepPassage = (delta: -1 | 1) => {
    if (passages.length <= 1) return;
    const baseIndex = activePassageIndex >= 0 ? activePassageIndex : 0;
    const targetIndex = (baseIndex + delta + passages.length) % passages.length;
    handlePassageChange(passages[targetIndex].id);
  };

  const scrollToPassage = () => {
    passageRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const openNewPassageModal = () => {
    setEditingPassageOverride(null);
    if (onPassageModalModeChange) {
      onPassageModalModeChange('new');
    } else {
      setLocalModalOpen(true);
    }
  };

  const openEditPassageModal = () => {
    setEditingPassageOverride(activePassage);
    if (onPassageModalModeChange) {
      onPassageModalModeChange('edit');
    } else {
      setLocalModalOpen(true);
    }
  };

  const closePassageModal = () => {
    if (onPassageModalModeChange) {
      onPassageModalModeChange(null);
    } else {
      setLocalModalOpen(false);
    }
    setEditingPassageOverride(null);
  };

  return (
    <div className="space-y-4">
      <ReaderPassageHeaderBar
        activePassage={activePassage}
        passagesCount={passages.length}
        isPassageSheetOpen={isPassageSheetOpen}
        onOpenPassageSheet={() => setIsPassageSheetOpen(true)}
        onAddNewPassage={openNewPassageModal}
        onEditPassage={openEditPassageModal}
        onRequestDeletePassage={() => setConfirmDeletePassage((prev) => !prev)}
        canDeletePassage={passages.length > 1}
      />

      {confirmDeletePassage && passages.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50/95 px-4 py-3 text-xs text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              Delete <strong>&ldquo;{activePassage.title}&rdquo;</strong>?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleConfirmDeletePassage}
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white transition hover:bg-rose-500"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeletePassage(false)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="relative">
          <article
            ref={passageRef}
            dir="rtl"
            className={`scroll-mt-20 rounded-2xl border border-stone-200/90 bg-white px-5 py-6 leading-[2.35] shadow-sm sm:px-7 dark:border-slate-800 dark:bg-slate-900/55 dark:shadow-inner ${fontClass}`}
            style={{ fontSize: `${fontSize}px` }}
          >
            <ReaderCanvasPills
              showHarakat={showHarakat}
              onToggleHarakat={onToggleHarakat}
              showTranslation={showTranslation}
              onToggleTranslation={onToggleTranslation}
            />

            {tokens.map((token) => {
              if (token.kind === 'whitespace') {
                return <React.Fragment key={token.index}>{token.raw}</React.Fragment>;
              }

              if (token.kind === 'punctuation') {
                return (
                  <span key={token.index} className="text-slate-500 dark:text-slate-400">
                    {showHarakat ? token.raw : token.unvoweled}
                  </span>
                );
              }

              const isSaved = wordByNormalizedKey.has(token.normalizedKey);
              const isSelected =
                highlightedToken?.index === token.index ||
                inspectedToken?.index === token.index;

              return (
                <InteractiveWord
                  key={token.index}
                  token={token}
                  showHarakat={showHarakat}
                  isSaved={isSaved}
                  isSelected={
                    isSelected ||
                    Boolean(
                      highlightedNormalizedKey &&
                        token.normalizedKey === highlightedNormalizedKey
                    )
                  }
                  onSelect={handleWordSelect}
                />
              );
            })}
          </article>

          {highlightedToken && popoverPos && (
            <button
              ref={popoverRef}
              type="button"
              dir="ltr"
              onClick={handleOpenInspectorFromPopover}
              style={{
                top: `${popoverPos.top}px`,
                left: `${popoverPos.left}px`,
                transform: 'translate(-50%, -100%)',
              }}
              className="font-sans absolute z-30 flex select-none items-center gap-1 rounded-xl border border-emerald-500/40 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 transition hover:bg-emerald-600 dark:border-emerald-400/40 dark:bg-slate-950 dark:hover:bg-emerald-600"
            >
              <span>Inspect</span>
              <ChevronRight className="h-3.5 w-3.5 text-emerald-300" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-full left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-b border-emerald-500/40 bg-slate-900 dark:bg-slate-950"
              />
            </button>
          )}
        </div>

        <ReaderBottomActionDock
          hasMultiplePassages={passages.length > 1}
          currentIndex={activePassageIndex}
          totalCount={passages.length}
          onPreviousPassage={() => stepPassage(-1)}
          onNextPassage={() => stepPassage(1)}
          speechSupported={isSpeechSupported()}
          isSpeakingPassage={isSpeakingPassage}
          onTogglePassageSpeech={handleTogglePassageSpeech}
          onEditPassage={openEditPassageModal}
          isHidden={Boolean(inspectedToken) || isPassageSheetOpen || isModalOpen}
        />

        {showTranslation && (
          <section
            ref={translationRef}
            className="scroll-mt-20 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-5 shadow-xs dark:border-sky-500/25 dark:bg-slate-900/70"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                <Languages className="h-3.5 w-3.5" />
                <span>English Translation</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={openEditPassageModal}
                  className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-300"
                >
                  {activePassage.translation ? 'Edit translation' : 'Add translation'}
                </button>
                <button
                  type="button"
                  onClick={scrollToPassage}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-sky-800 transition hover:bg-sky-200/60 dark:text-sky-200 dark:hover:bg-slate-800"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  <span>Arabic</span>
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {activePassage.translation ||
                'No English translation was added for this passage yet.'}
            </p>
          </section>
        )}
      </div>

      <WordInspectorSheet
        selectedToken={inspectedToken}
        existingWord={inspectedExistingWord}
        showHarakat={showHarakat}
        sourcePassageId={activePassage.id}
        passageTitle={activePassage.title}
        onScrollToPassage={scrollToPassage}
        onJumpToPassage={onJumpToPassage}
        onClose={() => {
          clearHighlight();
          setInspected(null);
        }}
        onSaveWord={onSaveWord}
        onDeleteWord={onDeleteWord}
        onSpeak={handleSpeakWord}
      />

      <PassageSwitcherSheet
        isOpen={isPassageSheetOpen}
        onClose={() => setIsPassageSheetOpen(false)}
        passages={passages}
        activePassageId={activePassage.id}
        onSelectPassage={handlePassageChange}
        onMovePassage={onMovePassage}
        onReorderPassages={onReorderPassages}
        wordByNormalizedKey={wordByNormalizedKey}
      />

      <TextInputModal
        isOpen={isModalOpen}
        editingPassage={editingPassage}
        onClose={closePassageModal}
        onAddPassage={onAddPassage}
        onUpdatePassage={(id, updates) => {
          clearHighlight();
          setInspected(null);
          onUpdatePassage(id, updates);
        }}
      />
    </div>
  );
};


