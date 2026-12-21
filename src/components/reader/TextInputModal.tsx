import React, { useState } from 'react';
import { X, FilePlus2, Sparkles, Check } from 'lucide-react';
import { SAMPLE_PASSAGES } from '../../data/sampleTexts';
import type { Passage } from '../../types';

interface TextInputModalProps {
  isOpen: boolean;
  editingPassage?: Passage | null;
  onClose: () => void;
  onAddPassage: (
    title: string,
    rawText: string,
    category: Passage['category'],
    translation?: string
  ) => void;
  onUpdatePassage?: (
    id: string,
    updates: {
      title: string;
      rawText: string;
      category: Passage['category'];
      translation?: string;
    }
  ) => void;
}

interface TextInputFormProps {
  editingPassage: Passage | null;
  onClose: () => void;
  onAddPassage: TextInputModalProps['onAddPassage'];
  onUpdatePassage?: TextInputModalProps['onUpdatePassage'];
}

const TextInputForm: React.FC<TextInputFormProps> = ({
  editingPassage,
  onClose,
  onAddPassage,
  onUpdatePassage,
}) => {
  const isEditMode = Boolean(editingPassage);
  const [title, setTitle] = useState(editingPassage ? editingPassage.title : '');
  const [category, setCategory] = useState<Passage['category']>(
    editingPassage?.category ?? 'Custom'
  );
  const [rawText, setRawText] = useState(editingPassage ? editingPassage.rawText : '');
  const [translation, setTranslation] = useState(
    editingPassage?.translation ?? ''
  );
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rawText.trim();
    if (!cleaned) {
      setErrorMsg('Please paste or type some Arabic text first.');
      return;
    }

    setErrorMsg('');

    if (isEditMode && editingPassage && onUpdatePassage) {
      onUpdatePassage(editingPassage.id, {
        title,
        rawText: cleaned,
        category,
        translation,
      });
    } else {
      onAddPassage(title, cleaned, category, translation);
    }

    onClose();
  };

  const handleLoadSample = (sample: Passage) => {
    setErrorMsg('');
    onAddPassage(
      sample.title,
      sample.rawText,
      sample.category ?? 'Custom',
      sample.translation
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-slate-950/80">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {isEditMode ? 'Edit Reading Passage' : 'Add MSA Reading Passage'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEditMode
                ? 'Update the title, Arabic text, harakat, or English translation.'
                : 'Paste voweled or unvoweled Arabic text. Harakat and English translation can be toggled anytime.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Passage Title
              </label>
              <input
                type="text"
                placeholder="e.g., Al Jazeera Headline / Short Story"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Passage['category'])
                }
                className="mt-1 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-emerald-500"
              >
                <option value="Custom">Custom</option>
                <option value="News">News</option>
                <option value="Literature">Literature</option>
                <option value="Everyday">Everyday</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Arabic Text <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={5}
              dir="rtl"
              placeholder="الصق النص العربي هنا..."
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              className="mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-stone-300 bg-stone-50 p-3.5 font-arabic-naskh text-2xl leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-emerald-500"
            />
            {errorMsg && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errorMsg}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              English Translation (optional)
            </label>
            <textarea
              rows={10}
              placeholder="Paste or write the full story translation here (shown when EN toggle is ON)..."
              value={translation}
              onChange={(e) => setTranslation(e.target.value)}
              className="mt-1 min-h-[16rem] max-h-[30rem] w-full overflow-y-auto rounded-xl border border-stone-300 bg-stone-50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-emerald-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-stone-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              {isEditMode ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Save Changes</span>
                </>
              ) : (
                <>
                  <FilePlus2 className="h-4 w-4" />
                  <span>Start Reading</span>
                </>
              )}
            </button>
          </div>
        </form>

        {!isEditMode && (
          <div className="mt-6 border-t border-stone-200 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Or load a sample voweled MSA passage:</span>
            </div>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
              {SAMPLE_PASSAGES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-left transition hover:border-emerald-500/50 hover:bg-white dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-emerald-500/40 dark:hover:bg-slate-950"
                >
                  <span className="inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-slate-800 dark:text-emerald-300">
                    {sample.category}
                  </span>
                  <p
                    dir="rtl"
                    className="mt-1.5 line-clamp-2 font-arabic-naskh text-base text-slate-800 dark:text-slate-200"
                  >
                    {sample.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TextInputModal: React.FC<TextInputModalProps> = ({
  isOpen,
  editingPassage = null,
  onClose,
  onAddPassage,
  onUpdatePassage,
}) => {
  if (!isOpen) return null;

  const formKey = editingPassage ? `edit-${editingPassage.id}` : 'new';

  return (
    <TextInputForm
      key={formKey}
      editingPassage={editingPassage}
      onClose={onClose}
      onAddPassage={onAddPassage}
      onUpdatePassage={onUpdatePassage}
    />
  );
};
