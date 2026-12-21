import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Languages,
  Pencil,
  Plus,
  Square,
  Volume2,
} from 'lucide-react';
import type { Passage } from '../../types';
import { PassageTriggerButton } from './PassageSwitcherSheet';
import { PassageOverflowMenu } from './PassageStepButtons';

interface ReaderPassageHeaderBarProps {
  activePassage: Passage;
  passagesCount: number;
  isPassageSheetOpen: boolean;
  onOpenPassageSheet: () => void;
  onAddNewPassage: () => void;
  onEditPassage: () => void;
  onRequestDeletePassage: () => void;
  canDeletePassage: boolean;
}

export const ReaderPassageHeaderBar: React.FC<ReaderPassageHeaderBarProps> = ({
  activePassage,
  passagesCount,
  isPassageSheetOpen,
  onOpenPassageSheet,
  onAddNewPassage,
  onEditPassage,
  onRequestDeletePassage,
  canDeletePassage,
}) => {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-stone-200/90 bg-white/95 p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <PassageTriggerButton
          title={activePassage.title}
          onClick={onOpenPassageSheet}
        />
        <span
          aria-expanded={isPassageSheetOpen}
          className="hidden shrink-0 rounded-xl bg-stone-100 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-600 sm:inline-block dark:bg-slate-800 dark:text-slate-300"
        >
          {passagesCount} {passagesCount === 1 ? 'story' : 'stories'}
        </span>
      </div>

      <button
        type="button"
        onClick={onAddNewPassage}
        aria-label="Add new passage"
        title="Add new passage"
        className="flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-slate-700 transition hover:border-emerald-500/50 hover:bg-emerald-50/70 hover:text-emerald-700 active:scale-95 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
      >
        <Plus className="h-4 w-4" />
      </button>

      <PassageOverflowMenu
        onEditPassage={onEditPassage}
        onRequestDeletePassage={onRequestDeletePassage}
        canDeletePassage={canDeletePassage}
      />
    </div>
  );
};

interface ReaderCanvasPillsProps {
  showHarakat: boolean;
  onToggleHarakat: () => void;
  showTranslation: boolean;
  onToggleTranslation: () => void;
}

export const ReaderCanvasPills: React.FC<ReaderCanvasPillsProps> = ({
  showHarakat,
  onToggleHarakat,
  showTranslation,
  onToggleTranslation,
}) => {
  return (
    <div dir="ltr" className="mb-5 flex flex-wrap items-center justify-center gap-2.5 font-sans">
      <button
        type="button"
        onClick={onToggleHarakat}
        title="Toggle short vowel markings (Tashkeel)"
        className={`inline-flex select-none items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ring-1 active:scale-95 ${
          showHarakat
            ? 'bg-amber-500/15 text-amber-800 ring-amber-400/50 hover:bg-amber-500/22 dark:text-amber-300 dark:ring-amber-400/35'
            : 'bg-stone-100 text-slate-700 ring-stone-200 hover:bg-stone-200/80 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
        }`}
      >
        {showHarakat ? (
          <Eye className="h-3.5 w-3.5" />
        ) : (
          <EyeOff className="h-3.5 w-3.5" />
        )}
        <span>Harakat: {showHarakat ? 'ON' : 'OFF'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleTranslation}
        title="Toggle English translation for the active passage"
        className={`inline-flex select-none items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ring-1 active:scale-95 ${
          showTranslation
            ? 'bg-sky-500/15 text-sky-800 ring-sky-400/50 hover:bg-sky-500/22 dark:text-sky-300 dark:ring-sky-400/35'
            : 'bg-stone-100 text-slate-700 ring-stone-200 hover:bg-stone-200/80 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800'
        }`}
      >
        <Languages className="h-3.5 w-3.5" />
        <span>EN: {showTranslation ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
};

interface ReaderBottomActionDockProps {
  hasMultiplePassages: boolean;
  currentIndex: number;
  totalCount: number;
  onPreviousPassage: () => void;
  onNextPassage: () => void;
  speechSupported: boolean;
  isSpeakingPassage: boolean;
  onTogglePassageSpeech: () => void;
  onEditPassage: () => void;
  isHidden?: boolean;
}

export const ReaderBottomActionDock: React.FC<ReaderBottomActionDockProps> = ({
  hasMultiplePassages,
  currentIndex,
  totalCount,
  onPreviousPassage,
  onNextPassage,
  speechSupported,
  isSpeakingPassage,
  onTogglePassageSpeech,
  onEditPassage,
  isHidden = false,
}) => {
  const safeIndex = currentIndex >= 0 ? currentIndex : 0;

  if (isHidden) return null;

  return (
    <div
      dir="ltr"
      aria-label="Passage controls"
      className="sticky bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex w-fit max-w-full items-center gap-1.5 rounded-full border border-stone-200/90 bg-white/95 p-1.5 font-sans shadow-lg ring-1 ring-black/5 backdrop-blur-md transition-all duration-200 dark:border-slate-800 dark:bg-slate-900/95 dark:ring-white/10"
    >
      {hasMultiplePassages && (
        <>
          <button
            type="button"
            onClick={onPreviousPassage}
            aria-label="Previous passage"
            title="Previous passage"
            className="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full text-slate-700 transition hover:bg-stone-100 hover:text-emerald-700 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
          >
            <ChevronLeft className="h-4 w-4 stroke-[2.25]" />
          </button>

          <span
            aria-live="polite"
            className="min-w-[3.25rem] select-none px-1 text-center font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200"
          >
            {safeIndex + 1} / {totalCount}
          </span>

          <button
            type="button"
            onClick={onNextPassage}
            aria-label="Next passage"
            title="Next passage"
            className="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full text-slate-700 transition hover:bg-stone-100 hover:text-emerald-700 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
          >
            <ChevronRight className="h-4 w-4 stroke-[2.25]" />
          </button>

          <span
            aria-hidden="true"
            className="mx-0.5 h-5 w-px shrink-0 bg-stone-200 dark:bg-slate-800"
          />
        </>
      )}

      {speechSupported && (
        <button
          type="button"
          onClick={onTogglePassageSpeech}
          aria-label={isSpeakingPassage ? 'Stop pronunciation' : 'Listen to passage'}
          title={isSpeakingPassage ? 'Stop' : 'Listen'}
          className={`inline-flex h-10 select-none items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition active:scale-95 ${
            isSpeakingPassage
              ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-slate-950'
              : 'text-slate-700 hover:bg-stone-100 hover:text-emerald-700 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-400'
          }`}
        >
          {isSpeakingPassage ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" />
              <span className="hidden sm:inline">Listen</span>
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={onEditPassage}
        aria-label="Edit passage"
        title="Edit passage"
        className="inline-flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full text-slate-700 transition hover:bg-stone-100 hover:text-emerald-700 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
      >
        <Pencil className="h-4 w-4" />
      </button>
    </div>
  );
};
