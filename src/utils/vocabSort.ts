import type { SavedWord } from '../types';
import { formatRoot } from './arabicText';

export type VocabSortOption =
  | 'recent'
  | 'root'
  | 'meaning'
  | 'review_soon'
  | 'most_reviewed';

export const VOCAB_SORT_OPTIONS: { value: VocabSortOption; label: string }[] = [
  { value: 'recent', label: 'Recently Updated' },
  { value: 'root', label: '3-Letter Root (A-Z)' },
  { value: 'meaning', label: 'English Meaning (A-Z)' },
  { value: 'review_soon', label: 'Needs Review First' },
  { value: 'most_reviewed', label: 'Most Reviewed' },
];

export function compareVocabWords(
  a: SavedWord,
  b: SavedWord,
  sortBy: VocabSortOption
): number {
  switch (sortBy) {
    case 'root': {
      const rootA = formatRoot(a.root);
      const rootB = formatRoot(b.root);
      const unsetA = rootA === 'غير محدد' ? 1 : 0;
      const unsetB = rootB === 'غير محدد' ? 1 : 0;
      if (unsetA !== unsetB) return unsetA - unsetB;
      const cmp = rootA.localeCompare(rootB, 'ar', { sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      return b.updatedAt - a.updatedAt;
    }
    case 'meaning': {
      const cmp = a.meaning.trim().localeCompare(b.meaning.trim(), undefined, {
        sensitivity: 'base',
      });
      if (cmp !== 0) return cmp;
      return b.updatedAt - a.updatedAt;
    }
    case 'review_soon': {
      const dueA = a.nextReviewAt ?? 0;
      const dueB = b.nextReviewAt ?? 0;
      if (dueA !== dueB) return dueA - dueB;
      const countA = a.reviewCount ?? 0;
      const countB = b.reviewCount ?? 0;
      if (countA !== countB) return countA - countB;
      return b.updatedAt - a.updatedAt;
    }
    case 'most_reviewed': {
      const countDiff = (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
      if (countDiff !== 0) return countDiff;
      return b.updatedAt - a.updatedAt;
    }
    case 'recent':
    default:
      return b.updatedAt - a.updatedAt;
  }
}

export function sortVocabWords(
  words: readonly SavedWord[],
  sortBy: VocabSortOption
): SavedWord[] {
  return [...words].sort((a, b) => compareVocabWords(a, b, sortBy));
}
