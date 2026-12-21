import React from 'react';
import type { TextToken } from '../../types';

interface InteractiveWordProps {
  token: TextToken;
  showHarakat: boolean;
  isSaved: boolean;
  isSelected: boolean;
  onSelect: (token: TextToken, element: HTMLButtonElement) => void;
}

export const InteractiveWord: React.FC<InteractiveWordProps> = ({
  token,
  showHarakat,
  isSaved,
  isSelected,
  onSelect,
}) => {
  const displayText = showHarakat ? token.raw : token.unvoweled;

  return (
    <button
      type="button"
      onClick={(e) => onSelect(token, e.currentTarget)}
      className={`group relative mx-0.5 inline select-none rounded-lg px-1.5 py-0.5 leading-relaxed box-decoration-clone transition duration-150 focus:outline-none ${
        isSelected
          ? 'bg-amber-400/28 text-slate-950 ring-2 ring-amber-500/75 dark:bg-amber-400/25 dark:text-white dark:ring-amber-400/80'
          : isSaved
          ? 'bg-amber-500/15 text-slate-900 underline decoration-amber-500/80 decoration-2 underline-offset-4 hover:bg-amber-500/22 dark:bg-amber-400/15 dark:text-slate-100 dark:decoration-amber-400/75 dark:hover:bg-amber-400/22'
          : 'text-slate-900 hover:bg-emerald-500/12 hover:text-emerald-900 dark:text-slate-100 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-200'
      }`}
    >
      <span>{displayText}</span>
    </button>
  );
};
