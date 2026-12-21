import { useCallback, useMemo } from 'react';
import {
  getAdjacentPassagesInDropdownOrder,
  type OrderedPassageItem,
} from '../utils/passageOrder';

export interface UseDropdownPassageNavOptions<T extends OrderedPassageItem> {
  dropdownPassages: readonly T[];
  activePassageId: string;
  onSelectPassage: (id: string) => void;
}

export function useDropdownPassageNav<T extends OrderedPassageItem>({
  dropdownPassages,
  activePassageId,
  onSelectPassage,
}: UseDropdownPassageNavOptions<T>) {
  const { orderedPassages, currentIndex, prevPassage, nextPassage } = useMemo(
    () => getAdjacentPassagesInDropdownOrder(dropdownPassages, activePassageId),
    [dropdownPassages, activePassageId]
  );

  const goToPrevPassage = useCallback(() => {
    if (prevPassage) {
      onSelectPassage(prevPassage.id);
    }
  }, [prevPassage, onSelectPassage]);

  const goToNextPassage = useCallback(() => {
    if (nextPassage) {
      onSelectPassage(nextPassage.id);
    }
  }, [nextPassage, onSelectPassage]);

  return {
    orderedPassages,
    currentIndex,
    prevPassage,
    nextPassage,
    canGoPrev: prevPassage !== null,
    canGoNext: nextPassage !== null,
    goToPrevPassage,
    goToNextPassage,
  };
}
