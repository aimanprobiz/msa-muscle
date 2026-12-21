import { VocabWordEditModal } from './VocabWordEditModal';
import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Pencil,
  Volume2,
  Trash2,
} from 'lucide-react';
import type { SavedWord } from '../../types';
import type { SaveWordInput } from '../../hooks/useVocabStore';
import { formatRoot, stripHarakat } from '../../utils/arabicText';
import { isSpeechSupported, speakArabic } from '../../utils/speech';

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

interface RootFamilyCardProps {
  word: SavedWord;
  showHarakat: boolean;
  forceExpanded?: boolean;
  onSaveWord?: (input: SaveWordInput) => SavedWord;
  onDeleteWord: (id: string) => void;
  passageTitle?: string;
  onJumpToPassage?: (passageId: string, normalizedKey: string) => void;
}

export const RootFamilyCard: React.FC<RootFamilyCardProps> = ({
  word,
  showHarakat,
  forceExpanded = false,
  onSaveWord,
  onDeleteWord,
  passageTitle,
  onJumpToPassage,
}) => {
  const [userExpanded, setUserExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isNotesFullscreen, setIsNotesFullscreen] = useState(false);
  const skipNotesFocusRef = useRef(false);

  const isExpanded = userExpanded || forceExpanded;

  const [editWord, setEditWord] = useState(word.rawWord);
  const [editRoot, setEditRoot] = useState(word.root);
  const [editRootMeaning, setEditRootMeaning] = useState(word.rootMeaning ?? '');
  const [editMeaning, setEditMeaning] = useState(word.meaning);
  const [editPatternSelect, setEditPatternSelect] = useState('');
  const [editCustomPattern, setEditCustomPattern] = useState('');
  const [editNotes, setEditNotes] = useState(word.notes ?? '');

  useEffect(() => {
    if (!isNotesFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipNotesFocusRef.current = true;
        setIsNotesFullscreen(false);
        setTimeout(() => {
          skipNotesFocusRef.current = false;
        }, 250);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNotesFullscreen]);

  const displayWord = showHarakat
    ? word.rawWord
    : word.unvoweledWord || stripHarakat(word.rawWord);

  const toggleExpanded = () => {
    setConfirmDelete(false);
    setUserExpanded((prev) => (!isExpanded ? true : !prev));
  };

  const openEdit = () => {
    setEditWord(word.rawWord);
    setEditRoot(word.root);
    setEditRootMeaning(word.rootMeaning ?? '');
    setEditMeaning(word.meaning);
    const savedTag = word.patternTag ?? '';
    if (!savedTag) {
      setEditPatternSelect('');
      setEditCustomPattern('');
    } else if (PATTERN_PRESETS.includes(savedTag)) {
      setEditPatternSelect(savedTag);
      setEditCustomPattern('');
    } else {
      setEditPatternSelect(CUSTOM_OPTION);
      setEditCustomPattern(savedTag);
    }
    setEditNotes(word.notes ?? '');
    setIsNotesFullscreen(false);
    setConfirmDelete(false);
    setIsEditing(true);
  };

  const closeEdit = () => {
    setIsNotesFullscreen(false);
    setIsEditing(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editWord.trim() || !editMeaning.trim()) return;

    const resolvedPattern =
      editPatternSelect === CUSTOM_OPTION
        ? editCustomPattern.trim()
        : editPatternSelect;

    if (onSaveWord) {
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
    }

    setIsNotesFullscreen(false);
    setIsEditing(false);
  };

  const hasPassageLink = Boolean(word.sourcePassageId && onJumpToPassage);

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div
          role="button"
          tabIndex={0}
          onClick={toggleExpanded}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleExpanded();
            }
          }}
          aria-expanded={isExpanded}
          className="flex cursor-pointer select-none items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-stone-50/70 dark:hover:bg-slate-900"
        >
          <div className="flex shrink-0 items-center">
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakArabic(word.rawWord);
                }}
                aria-label="Pronounce word"
                title="Pronounce word"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-stone-200/70 hover:text-emerald-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-emerald-400"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <span
            dir="rtl"
            className="min-w-0 flex-1 break-words select-text font-arabic-naskh text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            {displayWord}
          </span>

          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 dark:text-slate-500"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </span>
        </div>

        {isExpanded && (
          <div className="min-w-0 space-y-3 overflow-hidden border-t border-stone-200/70 bg-stone-50/60 px-5 py-4 text-sm dark:border-slate-800/70 dark:bg-slate-950/40">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/70 pb-2.5 dark:border-slate-800/70">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Word Details
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {onSaveWord && (
                  <button
                    type="button"
                    onClick={openEdit}
                    aria-label="Edit word"
                    title="Edit word"
                    className="inline-flex select-none items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-stone-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Delete word"
                    title="Delete word"
                    className="inline-flex select-none items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs dark:border-rose-500/40 dark:bg-rose-500/15">
                    <span className="font-medium text-rose-800 dark:text-rose-200">
                      Delete?
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteWord(word.id)}
                      className="rounded-md bg-rose-600 px-2 py-0.5 font-semibold text-white transition hover:bg-rose-500"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-md px-1.5 py-0.5 font-medium text-slate-600 transition hover:bg-stone-200/80 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      No
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 1. English Meaning */}
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Meaning
              </span>
              <p className="mt-0.5 break-words font-semibold text-slate-900 dark:text-slate-100">
                {word.meaning}
              </p>
            </div>

            {/* 2. 3-Letter Root and Its Meaning */}
            <div className="min-w-0 border-t border-stone-200/70 pt-2.5 dark:border-slate-800/70">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                3-Letter Root
              </span>
              <p
                dir="rtl"
                className="mt-0.5 break-words font-arabic-naskh text-lg font-bold text-emerald-700 dark:text-emerald-400"
              >
                {formatRoot(word.root)}
              </p>
              {word.rootMeaning && (
                <p
                  style={{ overflowWrap: 'anywhere' }}
                  className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  <span className="font-medium text-slate-500 dark:text-slate-400">
                    Root meaning:
                  </span>{' '}
                  {word.rootMeaning}
                </p>
              )}
            </div>

            {/* 3. Pattern / Form and Passage Where Found */}
            {(word.patternTag || hasPassageLink) && (
              <div className="min-w-0 space-y-2 border-t border-stone-200/70 pt-2.5 dark:border-slate-800/70">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Pattern / Form &amp; Passage
                </span>

                {word.patternTag && (
                  <div>
                    <span className="inline-block rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                      {word.patternTag}
                    </span>
                  </div>
                )}

                {hasPassageLink && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToPassage!(word.sourcePassageId!, word.normalizedKey)
                      }
                      className="text-left text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      Found in passage{passageTitle ? `: ${passageTitle}` : ''}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 4. Notes */}
            {word.notes && (
              <div className="min-w-0 border-t border-stone-200/70 pt-2.5 dark:border-slate-800/70">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Notes
                </span>
                <p className="mt-0.5 whitespace-pre-line break-words text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {word.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {onSaveWord && (
        <VocabWordEditModal
          key={word.id}
          word={word}
          isOpen={isEditing}
          onClose={closeEdit}
          onSaveWord={onSaveWord}
        />
      )}
    </>
  );
};
