import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Minimize2, X } from 'lucide-react';
import type { SavedWord } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';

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
const ROOT_MEANING_MIN_HEIGHT = 96;
const NOTES_MIN_HEIGHT = 96;

type ExpandedField = 'rootMeaning' | 'notes' | null;

interface VocabWordEditModalProps {
  word: SavedWord;
  isOpen: boolean;
  onClose: () => void;
  onSaveWord: (input: SaveWordInput) => SavedWord;
}

export const VocabWordEditModal: React.FC<VocabWordEditModalProps> = ({
  word,
  isOpen,
  onClose,
  onSaveWord,
}) => {
  const [expandedField, setExpandedField] = useState<ExpandedField>(null);
  const skipExpandFocusRef = useRef(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const rootMeaningRef = useRef<HTMLTextAreaElement | null>(null);
  const notesRef = useRef<HTMLTextAreaElement | null>(null);

  const initialTag = word.patternTag ?? '';
  const isPreset = Boolean(initialTag) && PATTERN_PRESETS.includes(initialTag);

  const [editWord, setEditWord] = useState(word.rawWord);
  const [editRoot, setEditRoot] = useState(word.root);
  const [editRootMeaning, setEditRootMeaning] = useState(word.rootMeaning ?? '');
  const [editMeaning, setEditMeaning] = useState(word.meaning);
  const [editPatternSelect, setEditPatternSelect] = useState(
    !initialTag ? '' : isPreset ? initialTag : CUSTOM_OPTION
  );
  const [editCustomPattern, setEditCustomPattern] = useState(
    !initialTag || isPreset ? '' : initialTag
  );
  const [editNotes, setEditNotes] = useState(word.notes ?? '');

  const autoGrowTextarea = useCallback(
    (el: HTMLTextAreaElement | null, minHeightPx: number) => {
      if (!el) return;
      el.style.overflowY = 'hidden';
      el.style.height = 'auto';
      el.style.height = `${Math.max(el.scrollHeight, minHeightPx)}px`;
    },
    []
  );

  useLayoutEffect(() => {
    if (!isOpen || expandedField) return;
    autoGrowTextarea(rootMeaningRef.current, ROOT_MEANING_MIN_HEIGHT);
    autoGrowTextarea(notesRef.current, NOTES_MIN_HEIGHT);
  }, [isOpen, expandedField, editRootMeaning, editNotes, autoGrowTextarea]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (expandedField) {
          skipExpandFocusRef.current = true;
          setExpandedField(null);
          window.setTimeout(() => {
            skipExpandFocusRef.current = false;
          }, 250);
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
  }, [isOpen, expandedField, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    setExpandedField(null);
    onClose();
  };

  const closeExpandedField = () => {
    skipExpandFocusRef.current = true;
    setExpandedField(null);
    window.setTimeout(() => {
      skipExpandFocusRef.current = false;
    }, 250);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editWord.trim() || !editMeaning.trim()) return;

    const resolvedPattern =
      editPatternSelect === CUSTOM_OPTION
        ? editCustomPattern.trim()
        : editPatternSelect;

    onSaveWord({
      id: word.id,
      rawWord: editWord.trim(),
      root: editRoot.trim(),
      rootMeaning: editRootMeaning.trim() || undefined,
      meaning: editMeaning.trim(),
      patternTag: resolvedPattern || undefined,
      notes: editNotes.trim() || undefined,
      sourcePassageId: word.sourcePassageId,
    });

    setExpandedField(null);
    onClose();
  };

  const triggerFormSubmit = () => {
    const form = formRef.current;
    if (!form) return;
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };

  const expandedTitle =
    expandedField === 'rootMeaning' ? 'Root Core Meaning' : 'Notes';
  const expandedValue =
    expandedField === 'rootMeaning' ? editRootMeaning : editNotes;
  const expandedPlaceholder =
    expandedField === 'rootMeaning'
      ? 'Core meaning or senses shared across this root...'
      : 'Write grammar notes, patterns, context, or examples...';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit Word"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-2xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-xl sm:max-w-md sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <header className="shrink-0 border-b border-stone-200 px-5 pt-3 pb-3.5 dark:border-slate-800">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-stone-300 sm:hidden dark:bg-slate-700" />
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Edit Word
            </h2>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close edit modal"
              title="Close"
              className="select-none rounded-lg p-1.5 text-slate-500 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Arabic Word
            </label>
            <input
              type="text"
              dir="rtl"
              value={editWord}
              onChange={(e) => setEditWord(e.target.value)}
              required
              className="w-full select-text rounded-lg border border-stone-300 bg-white px-3 py-2 text-right font-arabic-naskh text-lg text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              3-Letter Root
            </label>
            <input
              type="text"
              dir="rtl"
              value={editRoot}
              onChange={(e) => setEditRoot(e.target.value)}
              className="w-full select-text rounded-lg border border-stone-300 bg-white px-3 py-2 text-right font-arabic-naskh text-base text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Root Core Meaning
            </label>
            <textarea
              ref={rootMeaningRef}
              rows={3}
              value={editRootMeaning}
              onFocus={() => {
                if (!skipExpandFocusRef.current && expandedField !== 'rootMeaning') {
                  setExpandedField('rootMeaning');
                }
              }}
              onChange={(e) => {
                setEditRootMeaning(e.target.value);
                autoGrowTextarea(e.currentTarget, ROOT_MEANING_MIN_HEIGHT);
              }}
              placeholder="Core meaning or senses shared across this root..."
              className="min-h-24 w-full resize-none overflow-hidden select-text rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Meaning
            </label>
            <input
              type="text"
              value={editMeaning}
              onChange={(e) => setEditMeaning(e.target.value)}
              required
              className="w-full select-text rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Pattern / Form / Type
            </label>
            <select
              value={editPatternSelect}
              onChange={(e) => setEditPatternSelect(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">None / Unspecified</option>
              {PATTERN_PRESETS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
              <option value={CUSTOM_OPTION}>Custom pattern or tag...</option>
            </select>
            {editPatternSelect === CUSTOM_OPTION && (
              <input
                type="text"
                value={editCustomPattern}
                onChange={(e) => setEditCustomPattern(e.target.value)}
                placeholder="Enter custom verb form, plural, or pattern"
                className="mt-2 w-full select-text rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Notes
            </label>
            <textarea
              ref={notesRef}
              rows={3}
              value={editNotes}
              onFocus={() => {
                if (!skipExpandFocusRef.current && expandedField !== 'notes') {
                  setExpandedField('notes');
                }
              }}
              onChange={(e) => {
                setEditNotes(e.target.value);
                autoGrowTextarea(e.currentTarget, NOTES_MIN_HEIGHT);
              }}
              className="min-h-24 w-full resize-none overflow-hidden select-text rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </form>

        <footer className="shrink-0 border-t border-stone-200 bg-stone-50/95 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 dark:border-slate-800 dark:bg-slate-950/90">
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="select-none rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={triggerFormSubmit}
              className="select-none rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Save
            </button>
          </div>
        </footer>
      </div>

      {expandedField && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Expanded ${expandedTitle} editor`}
          className="fixed inset-0 z-[60] flex flex-col bg-white p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6 dark:bg-slate-950"
        >
          <div className="mb-3 flex items-center justify-between border-b border-stone-200 pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {expandedTitle} ·{' '}
                <span dir="rtl" className="font-arabic-naskh">
                  {editWord}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Press Esc or exit fullscreen to return to the word editor
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeExpandedField}
                aria-label={`Exit fullscreen ${expandedTitle.toLowerCase()}`}
                title={`Exit fullscreen ${expandedTitle.toLowerCase()}`}
                className="inline-flex select-none items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-stone-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Done</span>
              </button>
            </div>
          </div>

          <textarea
            autoFocus
            value={expandedValue}
            onChange={(e) => {
              if (expandedField === 'rootMeaning') {
                setEditRootMeaning(e.target.value);
              } else {
                setEditNotes(e.target.value);
              }
            }}
            placeholder={expandedPlaceholder}
            className="w-full flex-1 resize-none select-text rounded-xl border border-stone-300 bg-stone-50/50 p-4 text-sm leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      )}
    </div>
  );
};
