export interface FlashcardItem {
  id: string;
}

export interface FlashcardSessionState {
  orderedIds: string[];
  activeCardId: string | null;
  revealedCardIds: string[];
}

/**
 * Resolves the active flashcard ordering:
 * - Always matches `vocabOrderIds` when starting fresh or when no mid-session card is active.
 * - Preserves an in-progress ("halfway") deck order while the user is mid-session,
 *   while dropping any deleted IDs and appending any newly added vocab IDs in Vocab order.
 * - Defaults all flashcards to hidden (empty `revealedCardIds`).
 */
export function resolveFlashcardSession<T extends FlashcardItem>(
  vocabItems: readonly T[],
  currentSession: FlashcardSessionState | null,
  options?: { resetSession?: boolean }
): {
  cards: T[];
  orderedIds: string[];
  revealedCardIds: string[];
} {
  const vocabIds = vocabItems.map((item) => item.id);
  const vocabIdSet = new Set(vocabIds);
  const itemMap = new Map(vocabItems.map((item) => [item.id, item]));

  const isMidSession =
    !options?.resetSession &&
    Boolean(currentSession?.activeCardId) &&
    currentSession!.orderedIds.length > 0;

  let nextOrderedIds: string[];

  if (!isMidSession) {
    nextOrderedIds = [...vocabIds];
  } else {
    const keptExisting = currentSession!.orderedIds.filter((id) => vocabIdSet.has(id));
    const existingSet = new Set(keptExisting);
    const newlyAdded = vocabIds.filter((id) => !existingSet.has(id));
    nextOrderedIds = [...keptExisting, ...newlyAdded];
  }

  const cards = nextOrderedIds
    .map((id) => itemMap.get(id))
    .filter((item): item is T => Boolean(item));

  const nextRevealedIds = isMidSession
    ? (currentSession?.revealedCardIds ?? []).filter((id) => vocabIdSet.has(id))
    : [];

  return {
    cards,
    orderedIds: nextOrderedIds,
    revealedCardIds: nextRevealedIds,
  };
}
