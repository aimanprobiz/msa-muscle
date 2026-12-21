import React, { useMemo, useState } from 'react';
import {
  ListChecks,
  Sparkles,
} from 'lucide-react';
import type { SavedWord } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';
import { stripHarakat } from '../../utils/arabicText';
import { FlashcardInspectorCard } from './FlashcardInspectorCard';

interface FlashcardDeckProps {
  words: SavedWord[];
  showHarakat?: boolean;
  onMarkReviewed: (id: string, knewIt: boolean) => void;
  onSaveWord?: (input: SaveWordInput) => SavedWord;
  onDeleteWord?: (id: string) => void;
  onNoArabicVoice?: () => void;
  activeCardId?: string | null;
  onActiveCardChange?: (cardId: string | null) => void;
  showAllCardsList?: boolean;
  onShowAllCardsListChange?: (open: boolean) => void;
}

function getUnvoweledWord(word: SavedWord): string {
  if (typeof word.unvoweledWord === 'string' && word.unvoweledWord.trim().length > 0) {
    return word.unvoweledWord;
  }
  return stripHarakat(word.rawWord);
}

export const FlashcardDeck: React.FC<FlashcardDeckProps> = ({
  words,
  showHarakat = true,
  onMarkReviewed,
  onSaveWord,
  onDeleteWord,
  onNoArabicVoice,
  activeCardId,
  onActiveCardChange,
  showAllCardsList: controlledAllCardsList,
  onShowAllCardsListChange,
}) => {
  const [revealedCardIds, setRevealedCardIds] = useState<string[]>([]);
  const [currentIndex, setLocalIndex] = useState(0);
  const [localAllCardsList, setLocalAllCardsList] = useState(false);

  const showAllCardsList =
    controlledAllCardsList !== undefined ? controlledAllCardsList : localAllCardsList;

  const setShowAllCardsList = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(showAllCardsList) : next;
    setLocalAllCardsList(resolved);
    onShowAllCardsListChange?.(resolved);
  };

  // Words are passed in the exact Vocab order
  const queue = useMemo(() => [...words], [words]);

  const activeIndexFromId = useMemo(() => {
    if (!activeCardId || queue.length === 0) return -1;
    return queue.findIndex((card) => card.id === activeCardId);
  }, [activeCardId, queue]);

  if (queue.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <Sparkles className="mx-auto h-8 w-8 text-amber-500 dark:text-amber-400" />
        <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
          No Flashcards Yet
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Save words with their 3-letter roots and meanings from the Reader tab.
          Once saved, they automatically appear here for flashcard review.
        </p>
      </div>
    );
  }

  const baseIndex = activeIndexFromId >= 0 ? activeIndexFromId : currentIndex;
  const safeIndex = ((baseIndex % queue.length) + queue.length) % queue.length;
  const currentCard = queue[safeIndex];
  const isCardHidden = !revealedCardIds.includes(currentCard.id);

  const goToCard = (targetIndex: number) => {
    const normalized = ((targetIndex % queue.length) + queue.length) % queue.length;
    setLocalIndex(normalized);
    onActiveCardChange?.(queue[normalized].id);
  };

  const toggleRevealCard = (cardId: string) => {
    setRevealedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const advanceCard = (knewIt: boolean) => {
    onMarkReviewed(currentCard.id, knewIt);
    setRevealedCardIds((prev) => prev.filter((id) => id !== currentCard.id));
    const nextIndex = (safeIndex + 1) % queue.length;
    setLocalIndex(nextIndex);
    onActiveCardChange?.(queue[nextIndex].id);
  };

  void advanceCard;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Flashcards
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Card {safeIndex + 1} of {queue.length} •{' '}
            {currentCard.reviewCount ?? 0} past reviews
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAllCardsList((v) => !v)}
          className={`flex select-none items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            showAllCardsList
              ? 'bg-emerald-600 text-white'
              : 'border border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" />
          <span>All Cards ({queue.length})</span>
        </button>
      </div>

      {showAllCardsList && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
          <div className="mb-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Jump to any card
            </span>
            <span>Click a card to switch</span>
          </div>
          <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto pr-1">
            {queue.map((card, idx) => {
              const isActive = idx === safeIndex;
              const labelText = showHarakat ? card.rawWord : getUnvoweledWord(card);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    goToCard(idx);
                    setShowAllCardsList(false);
                  }}
                  className={`flex select-none items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
                    isActive
                      ? 'border-emerald-600 bg-emerald-600 font-semibold text-white'
                      : 'border-stone-200 bg-stone-50 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-emerald-500/40'
                  }`}
                >
                  <span className="opacity-70">#{idx + 1}</span>
                  <span
                    dir="rtl"
                    className="font-arabic-naskh text-base font-bold"
                  >
                    {labelText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <FlashcardInspectorCard
        key={currentCard.id}
        card={currentCard}
        showHarakat={showHarakat}
        isHidden={isCardHidden}
        onPrevCard={() => goToCard(safeIndex - 1)}
        onNextCard={() => goToCard(safeIndex + 1)}
        onToggleHidden={() => toggleRevealCard(currentCard.id)}
        onSaveWord={onSaveWord}
        onDeleteWord={onDeleteWord}
        onNoArabicVoice={onNoArabicVoice}
      />
    </div>
  );
};
