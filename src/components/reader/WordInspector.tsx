import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Minimize2,
  Volume2,
  X,
} from 'lucide-react';
import type { SavedWord, TextToken } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';
import { formatRoot, stripHarakat } from '../../utils/arabicText';

const PATTERN_PRESETS = [
  'Form I',
  'Form II',
  'Form III',
  'Form IV',
  'Form V',
  'Form VI',
  'Form VII',
  'Form VIII',
  'Form IX',
  'Form X',
  'Broken Plural',
  'Sound Plural',
  'Masdar (Verbal Noun)',
  'Active Participle',
  'Passive Participle',
];

const CUSTOM_OPTION = '__custom__';

type ExpandedField = 'rootMeaning' | 'notes' | null;

interface WordInspectorProps {
  selectedToken: TextToken | null;
  existingWord?: SavedWord;
  sourcePassageId?: string;
  passageTitle?: string;
  showHarakat: boolean;
  onClose: () => void;
  onSaveWord: (input: SaveWordInput) => SavedWord;
  onDeleteWord: (id: string) => void;
  onSpeak: (text: string) => void;
  onScrollToPassage?: () => void;
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
}

interface WordInspectorFormProps {
  selectedToken: TextToken;
  existingWord?: SavedWord;
  sourcePassageId?: string;
  passageTitle?: string;
  showHarakat: boolean;
  onClose: () => void;
  onSaveWord: (input: SaveWordInput) => SavedWord;
  onDeleteWord: (id: string) => void;
  onSpeak: (text: string) => void;
  onScrollToPassage?: () => void;
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
}

const WordInspectorForm: React.FC<WordInspectorFormProps> = ({
  selectedToken,
  existingWord,
  sourcePassageId,
  showHarakat,
  onClose,
  onSaveWord,
  onSpeak,
}) => {
  const initialSavedTag = existingWord?.patternTag || '';
  const isPresetTag =
    Boolean(initialSavedTag) && PATTERN_PRESETS.includes(initialSavedTag);

  const [arabicFormInput, setArabicFormInput] = useState(
    existingWord?.rawWord || selectedToken.raw
  );
  const [rootInput, setRootInput] = useState(existingWord?.root || '');
  const [rootMeaningInput, setRootMeaningInput] = useState(
    existingWord?.rootMeaning || ''
  );
  const [meaningInput, setMeaningInput] = useState(existingWord?.meaning || '');
  const [patternSelect, setPatternSelect] = useState(
    !initialSavedTag ? '' : isPresetTag ? initialSavedTag : CUSTOM_OPTION
  );
  const [customPatternInput, setCustomPatternInput] = useState(
    !initialSavedTag || isPresetTag ? '' : initialSavedTag
  );
  const [notesInput, setNotesInput] = useState(existingWord?.notes || '');
  const [expandedField, setExpandedField] = useState<ExpandedField>(null);

  const meaningRef = useRef<HTMLInputElement | null>(null);
  const arabicWordRef = useRef<HTMLTextAreaElement | null>(null);
  const rootRef = useRef<HTMLTextAreaElement | null>(null);
  const rootMeaningRef = useRef<HTMLTextAreaElement | null>(null);
  const customPatternRef = useRef<HTMLInputElement | null>(null);
  const notesRef = useRef<HTMLTextAreaElement | null>(null);
  const expandedTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const suppressAutoExpandRef = useRef(false);

  const [feedback, setFeedback] = useState<string | null>(null);

  const autoResizeTextarea = useCallback(
    (el: HTMLTextAreaElement | null, minHeightPx: number) => {
      if (!el) return;
      el.style.overflowY = 'hidden';
      el.style.height = 'auto';
      const nextHeight = Math.max(el.scrollHeight, minHeightPx);
      el.style.height = `${nextHeight}px`;
    },
    []
  );

  const activeArabic = arabicFormInput.trim() || selectedToken.raw;
  const displayHeaderArabic = showHarakat
    ? activeArabic
    : stripHarakat(activeArabic);

  useLayoutEffect(() => {
    autoResizeTextarea(arabicWordRef.current, 68);
    autoResizeTextarea(rootRef.current, 52);
    autoResizeTextarea(rootMeaningRef.current, 44);
    autoResizeTextarea(notesRef.current, 56);
  }, [
    displayHeaderArabic,
    rootInput,
    rootMeaningInput,
    notesInput,
    expandedField,
    autoResizeTextarea,
  ]);

  useEffect(() => {
    if (!expandedField) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        suppressAutoExpandRef.current = true;
        setExpandedField(null);
        window.setTimeout(() => {
          suppressAutoExpandRef.current = false;
        }, 250);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedField]);

  const closeExpandedField = () => {
    suppressAutoExpandRef.current = true;
    setExpandedField(null);
    window.setTimeout(() => {
      suppressAutoExpandRef.current = false;
    }, 250);
  };

  const linkedPassageId = existingWord?.sourcePassageId ?? sourcePassageId;
  const resolvedPatternTag =
    patternSelect === CUSTOM_OPTION ? customPatternInput.trim() : patternSelect;
  const formattedRootPreview = rootInput.trim() ? formatRoot(rootInput) : '';
  const showDistinctRootHint =
    Boolean(formattedRootPreview) &&
    rootInput.trim() !== formattedRootPreview &&
    formattedRootPreview !== 'غير محدد';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalMeaning = (meaningRef.current?.value ?? meaningInput).trim();
    const finalRoot = rootRef.current?.value ?? rootInput;
    const finalRootMeaning = rootMeaningRef.current?.value ?? rootMeaningInput;
    const finalArabic = arabicFormInput.trim() || selectedToken.raw;
    const finalCustomPattern =
      customPatternRef.current?.value ?? customPatternInput;
    const finalNotes = notesRef.current?.value ?? notesInput;
    const finalPattern =
      patternSelect === CUSTOM_OPTION ? finalCustomPattern.trim() : patternSelect;

    setMeaningInput(finalMeaning);
    setRootInput(finalRoot);
    setRootMeaningInput(finalRootMeaning);
    setArabicFormInput(finalArabic);
    setCustomPatternInput(finalCustomPattern);
    setNotesInput(finalNotes);

    if (!finalMeaning) {
      setFeedback('Please add a meaning on the card before saving.');
      meaningRef.current?.focus();
      return;
    }

    onSaveWord({
      id: existingWord?.id,
      rawWord: finalArabic,
      root: finalRoot,
      rootMeaning: finalRootMeaning,
      meaning: finalMeaning,
      notes: finalNotes,
      patternTag: finalPattern || undefined,
      sourcePassageId: linkedPassageId,
    });

    setFeedback(existingWord ? 'Updated in Vocab' : 'Saved to Vocab');
  };

  const expandedValue =
    expandedField === 'rootMeaning' ? rootMeaningInput : notesInput;
  const expandedTitle =
    expandedField === 'rootMeaning' ? 'Root Core Meaning' : 'Notes';
  const expandedPlaceholder =
    expandedField === 'rootMeaning'
      ? 'Core senses, shared ideas, or root meaning notes...'
      : 'Verb form, plural, prepositions, grammar, or context notes...';

  return (
    <div
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900/90"
      dir="ltr"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
        <span
          className={
            existingWord
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }
        >
          {existingWord ? 'SAVED IN NOTEBOOK' : 'NEW WORD'}
        </span>

        <div className="flex items-center gap-1.5 font-medium normal-case">
          <button
            type="button"
            onClick={() => onSpeak(activeArabic)}
            className="inline-flex select-none items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Volume2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Pronounce</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close word inspector"
            className="select-none rounded-lg p-1 text-slate-400 transition hover:bg-stone-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        {/* Primary Word + Editable Meaning Card */}
        <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/70">
          <textarea
            ref={arabicWordRef}
            rows={1}
            dir="rtl"
            aria-label="Arabic word"
            value={displayHeaderArabic}
            onChange={(e) => {
              setArabicFormInput(e.target.value);
              autoResizeTextarea(e.currentTarget, 68);
            }}
            className="min-h-[4.25rem] w-full resize-none overflow-hidden select-text rounded-lg bg-transparent px-1 py-2 text-right font-arabic-naskh text-4xl font-bold leading-[1.85] text-slate-900 focus:bg-emerald-500/5 focus:outline-none dark:text-slate-100"
          />

          <div className="mt-1.5 border-t border-stone-100 pt-2.5 dark:border-slate-800/80">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Meaning
            </span>
            <input
              ref={meaningRef}
              type="text"
              aria-label="English meaning"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck={false}
              defaultValue={meaningInput}
              onChange={(e) => {
                setMeaningInput(e.target.value);
                if (feedback) setFeedback(null);
              }}
              onInput={(e) => {
                const val = (e.currentTarget as HTMLInputElement).value;
                setMeaningInput(val);
                if (feedback) setFeedback(null);
              }}
              placeholder="Tap to add meaning..."
              className="mt-0.5 w-full select-text rounded-lg bg-transparent px-0.5 py-1 text-base font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:bg-emerald-500/5 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Root & Root Meaning Card */}
        <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="word-inspector-root"
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              3-Letter Root
            </label>
            {showDistinctRootHint && (
              <span
                dir="rtl"
                className="font-arabic-naskh text-xs font-bold text-emerald-700 dark:text-emerald-400"
              >
                {formattedRootPreview}
              </span>
            )}
          </div>

          <textarea
            id="word-inspector-root"
            ref={rootRef}
            rows={1}
            dir="rtl"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={rootInput}
            onChange={(e) => {
              setRootInput(e.target.value);
              autoResizeTextarea(e.currentTarget, 52);
            }}
            onInput={(e) => {
              const target = e.currentTarget as HTMLTextAreaElement;
              setRootInput(target.value);
              autoResizeTextarea(target, 52);
            }}
            placeholder="ك ت ب"
            className="mt-0.5 min-h-[3.25rem] w-full resize-none overflow-hidden select-text rounded-lg bg-transparent px-1 py-1.5 text-right font-arabic-naskh text-2xl font-bold leading-[1.85] text-emerald-700 placeholder:font-normal placeholder:text-slate-300 focus:bg-emerald-500/5 focus:outline-none dark:text-emerald-400 dark:placeholder:text-slate-600"
          />

          <div className="mt-2 border-t border-stone-100 pt-2.5 dark:border-slate-800/80">
            <label
              htmlFor="word-inspector-root-meaning"
              className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              Root Meaning
            </label>

            <textarea
              id="word-inspector-root-meaning"
              ref={rootMeaningRef}
              rows={2}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={rootMeaningInput}
              onFocus={() => {
                if (
                  !suppressAutoExpandRef.current &&
                  expandedField !== 'rootMeaning'
                ) {
                  setExpandedField('rootMeaning');
                }
              }}
              onChange={(e) => {
                setRootMeaningInput(e.target.value);
                autoResizeTextarea(e.currentTarget, 44);
              }}
              placeholder="Tap to add core root meaning..."
              className="mt-1 min-h-[2.75rem] w-full resize-none overflow-hidden select-text rounded-lg bg-transparent px-0.5 py-0.5 text-xs leading-relaxed text-slate-700 placeholder:text-slate-400 focus:bg-emerald-500/5 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Pattern & Notes Card */}
        <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="word-inspector-pattern"
              className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              Pattern / Form
            </label>
            {resolvedPatternTag && (
              <span className="rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                {resolvedPatternTag}
              </span>
            )}
          </div>

          <select
            id="word-inspector-pattern"
            value={patternSelect}
            onChange={(e) => setPatternSelect(e.target.value)}
            className="mt-1 w-full rounded-lg bg-transparent px-0.5 py-1 text-xs font-medium text-slate-800 focus:bg-emerald-500/5 focus:outline-none dark:text-slate-200"
          >
            <option value="">Tap to choose form or pattern...</option>
            {PATTERN_PRESETS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
            <option value={CUSTOM_OPTION}>Custom pattern or tag...</option>
          </select>

          {patternSelect === CUSTOM_OPTION && (
            <input
              ref={customPatternRef}
              type="text"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              defaultValue={customPatternInput}
              onChange={(e) => setCustomPatternInput(e.target.value)}
              onInput={(e) =>
                setCustomPatternInput(
                  (e.currentTarget as HTMLInputElement).value
                )
              }
              placeholder="Enter custom verb form, plural, or pattern"
              className="mt-1.5 w-full select-text rounded-lg bg-stone-50/80 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none dark:bg-slate-900 dark:text-slate-100"
            />
          )}

          <div className="mt-2.5 border-t border-stone-100 pt-2.5 dark:border-slate-800/80">
            <label
              htmlFor="word-inspector-notes"
              className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
            >
              Notes
            </label>

            <textarea
              id="word-inspector-notes"
              ref={notesRef}
              rows={2}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={notesInput}
              onFocus={() => {
                if (!suppressAutoExpandRef.current && expandedField !== 'notes') {
                  setExpandedField('notes');
                }
              }}
              onChange={(e) => {
                setNotesInput(e.target.value);
                autoResizeTextarea(e.currentTarget, 56);
              }}
              placeholder="Tap to add grammar, plural, or context notes..."
              className="mt-1 min-h-[3.5rem] w-full resize-none overflow-hidden select-text rounded-lg bg-transparent px-0.5 py-0.5 text-xs leading-relaxed text-slate-700 placeholder:text-slate-400 focus:bg-emerald-500/5 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {feedback && (
          <p className="px-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {feedback}
          </p>
        )}

        <button
          type="submit"
          className="inline-flex w-full select-none items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          {existingWord ? (
            <>
              <BookmarkCheck className="h-4 w-4" />
              <span>Update Word</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="h-4 w-4" />
              <span>Save Word</span>
            </>
          )}
        </button>
      </form>

      {expandedField && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Expanded ${expandedTitle} editor`}
          className="fixed inset-0 z-[60] flex flex-col bg-white p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 dark:bg-slate-950"
        >
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 pb-3 dark:border-slate-800">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                {expandedTitle} ·{' '}
                <span dir="rtl" className="font-arabic-naskh text-lg">
                  {displayHeaderArabic}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap Done or press Esc to return
              </p>
            </div>

            <button
              type="button"
              onClick={closeExpandedField}
              className="inline-flex shrink-0 select-none items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Done</span>
            </button>
          </div>

          <textarea
            ref={expandedTextareaRef}
            autoFocus
            value={expandedValue}
            onChange={(e) => {
              const next = e.target.value;
              if (expandedField === 'rootMeaning') {
                setRootMeaningInput(next);
                if (rootMeaningRef.current) rootMeaningRef.current.value = next;
              } else {
                setNotesInput(next);
                if (notesRef.current) notesRef.current.value = next;
              }
            }}
            placeholder={expandedPlaceholder}
            className="mt-3 min-h-0 w-full flex-1 resize-none select-text rounded-2xl border border-stone-300 bg-stone-50/70 p-4 text-sm leading-relaxed text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-900"
          />
        </div>
      )}
    </div>
  );
};

export const WordInspector: React.FC<WordInspectorProps> = (props) => {
  if (!props.selectedToken) return null;

  const formKey = `${props.selectedToken.normalizedKey}-${props.existingWord?.id ?? 'new'}`;

  return (
    <WordInspectorForm
      key={formKey}
      {...props}
      selectedToken={props.selectedToken}
    />
  );
};