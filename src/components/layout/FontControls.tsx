import React from 'react';
import { Minus, Plus, Type } from 'lucide-react';
import type { ArabicFontFamily } from '../../types';

interface FontControlsProps {
  fontSize: number;
  onFontSizeChange: (next: number) => void;
  fontFamily: ArabicFontFamily;
  onFontFamilyChange: (next: ArabicFontFamily) => void;
}

export const FontControls: React.FC<FontControlsProps> = ({
  fontSize,
  onFontSizeChange,
  fontFamily,
  onFontFamilyChange,
}) => {
  const decrease = () => onFontSizeChange(Math.max(20, fontSize - 2));
  const increase = () => onFontSizeChange(Math.min(56, fontSize + 2));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-lg bg-stone-100 p-0.5 ring-1 ring-stone-200 dark:bg-slate-900 dark:ring-slate-800">
        <button
          type="button"
          onClick={() => onFontFamilyChange('naskh')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            fontFamily === 'naskh'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Naskh
        </button>
        <button
          type="button"
          onClick={() => onFontFamilyChange('sans')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
            fontFamily === 'sans'
              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Modern Sans
        </button>
      </div>

      <div className="flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 ring-1 ring-stone-200 dark:bg-slate-900 dark:ring-slate-800">
        <Type className="mr-1 h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
        <button
          type="button"
          onClick={decrease}
          disabled={fontSize <= 20}
          aria-label="Decrease Arabic font size"
          className="rounded p-0.5 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[2.5rem] text-center font-mono text-xs text-slate-700 dark:text-slate-300">
          {fontSize}px
        </span>
        <button
          type="button"
          onClick={increase}
          disabled={fontSize >= 56}
          aria-label="Increase Arabic font size"
          className="rounded p-0.5 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
