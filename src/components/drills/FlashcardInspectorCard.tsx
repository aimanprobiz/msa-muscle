import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Volume2,
} from 'lucide-react';
import type { SavedWord } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';
import { savedWordToToken, stripHarakat } from '../../utils/arabicText';
import { isSpeechSupported, speakArabic } from '../../utils/speech';
import { WordInspector } from '../reader/WordInspector';

interface FlashcardInspectorCardProps {
  card: SavedWord;
  showHarakat: boolean;
  isHidden: boolean;
  onToggleHidden: () => void;
  onPrevCard?: () => void;
  onNextCard?: () => void;
  onSaveWord?: (input: SaveWordInput) => SavedWord;
  onDeleteWord?: (id: string) => void;
  onNoArabicVoice?: () => void;
}

export const FlashcardInspectorCard: React.FC<FlashcardInspectorCardProps> = ({
  card,
  showHarakat,
  isHidden,
  onToggleHidden,
  onPrevCard,
  onNextCard,
  onSaveWord,
  onDeleteWord,
  onNoArabicVoice,
}) => {
  const isRevealed = !isHidden;
  const effectiveHarakat = isRevealed && showHarakat;
  const token = savedWordToToken(card);
  const cardArabic = isRevealed ? card.rawWord : stripHarakat(card.rawWord);

  const handleSpeak = (text: string) => {
    speakArabic(text);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900/80">
        {isSpeechSupported() && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => handleSpeak(card.rawWord)}
              className="inline-flex select-none items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-stone-200 transition hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-700"
            >
              <Volume2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>Pronounce</span>
            </button>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 sm:gap-4">
          {onPrevCard ? (
            <button
              type="button"
              onClick={onPrevCard}
              aria-label="Previous card"
              title="Previous card"
              className="flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full text-slate-500 transition hover:bg-emerald-500/10 hover:text-emerald-700 active:scale-95 dark:text-slate-400 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400"
            >
              <ChevronLeft className="h-7 w-7 stroke-[2.25]" />
            </button>
          ) : (
            <div className="h-12 w-12 shrink-0" />
          )}

          <p
            dir="rtl"
            className="font-arabic-naskh min-w-0 flex-1 break-words text-4xl font-bold leading-relaxed text-slate-900 sm:text-5xl dark:text-slate-100"
          >
            {cardArabic}
          </p>

          {onNextCard ? (
            <button
              type="button"
              onClick={onNextCard}
              aria-label="Next card"
              title="Next card"
              className="flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full text-slate-500 transition hover:bg-emerald-500/10 hover:text-emerald-700 active:scale-95 dark:text-slate-400 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400"
            >
              <ChevronRight className="h-7 w-7 stroke-[2.25]" />
            </button>
          ) : (
            <div className="h-12 w-12 shrink-0" />
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onToggleHidden}
            className="inline-flex select-none items-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-semibold text-slate-800 ring-1 ring-stone-300 transition hover:bg-stone-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:hover:bg-slate-700"
          >
            {isRevealed ? (
              <>
                <EyeOff className="h-4 w-4" />
                <span>Hide Card</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                <span>Reveal Card</span>
              </>
            )}
          </button>
        </div>

        {isSpeechSupported() && onNoArabicVoice && (
          <button
            type="button"
            onClick={onNoArabicVoice}
            className="mt-3 block w-full text-center text-[11px] text-slate-400 transition hover:text-emerald-700 hover:underline dark:text-slate-500 dark:hover:text-emerald-400"
          >
            Not hearing any audio?
          </button>
        )}
      </div>

      {isRevealed && onSaveWord && (
        <WordInspector
          key={`${card.id}-${effectiveHarakat ? 'voweled' : 'plain'}`}
          selectedToken={token}
          existingWord={card}
          sourcePassageId={card.sourcePassageId}
          showHarakat={effectiveHarakat}
          onClose={onToggleHidden}
          onSaveWord={onSaveWord}
          onDeleteWord={onDeleteWord ?? (() => {})}
          onSpeak={handleSpeak}
        />
      )}
    </div>
  );
};
