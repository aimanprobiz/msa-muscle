export interface OrderedPassageItem {
  id: string;
  title?: string;
  order?: number;
  orderUpdatedAt?: number;
  createdAt?: number;
}

export interface AdjacentPassageResult<T extends OrderedPassageItem> {
  orderedPassages: T[];
  currentIndex: number;
  prevPassage: T | null;
  nextPassage: T | null;
}

export interface ReorderOptions {
  orderUpdatedAt?: number;
}

function getCanonicalSortKey<T extends OrderedPassageItem>(
  item: T,
  fallbackIndex: number
): { order: number; createdAt: number; index: number } {
  const order =
    typeof item.order === 'number' && Number.isFinite(item.order)
      ? item.order
      : fallbackIndex;
  const createdAt =
    typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
      ? item.createdAt
      : fallbackIndex;
  return { order, createdAt, index: fallbackIndex };
}

export function sortPassagesCanonically<T extends OrderedPassageItem>(
  items: readonly T[]
): T[] {
  return items
    .map((item, idx) => ({ item, key: getCanonicalSortKey(item, idx) }))
    .sort((a, b) => {
      if (a.key.order !== b.key.order) return a.key.order - b.key.order;
      if (a.key.createdAt !== b.key.createdAt) return a.key.createdAt - b.key.createdAt;
      return a.key.index - b.key.index;
    })
    .map(({ item }) => item);
}

export function normalizePassageOrder<T extends OrderedPassageItem>(
  items: readonly T[]
): T[] {
  return sortPassagesCanonically(items).map((item, idx) => ({
    ...item,
    order: idx,
  }));
}

export function reorderPassageByIndices<T extends OrderedPassageItem>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
  options?: ReorderOptions
): T[] {
  const ordered = normalizePassageOrder(items);
  if (
    fromIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex < 0 ||
    toIndex >= ordered.length ||
    fromIndex === toIndex
  ) {
    return ordered;
  }

  const copy = [...ordered];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  const stamp = options?.orderUpdatedAt;
  return copy.map((item, idx) =>
    typeof stamp === 'number'
      ? { ...item, order: idx, orderUpdatedAt: stamp }
      : { ...item, order: idx }
  );
}

export function movePassageInCanonicalOrder<T extends OrderedPassageItem>(
  items: readonly T[],
  passageId: string,
  direction: -1 | 1,
  options?: ReorderOptions
): T[] {
  const ordered = normalizePassageOrder(items);
  const currentIdx = ordered.findIndex((p) => p.id === passageId);
  if (currentIdx === -1) return ordered;
  return reorderPassageByIndices(ordered, currentIdx, currentIdx + direction, options);
}

export function getAdjacentPassagesInDropdownOrder<T extends OrderedPassageItem>(
  dropdownPassages: readonly T[],
  activePassageId: string
): AdjacentPassageResult<T> {
  const orderedPassages = sortPassagesCanonically(dropdownPassages);
  const currentIndex = orderedPassages.findIndex((p) => p.id === activePassageId);

  if (currentIndex === -1) {
    return {
      orderedPassages,
      currentIndex: -1,
      prevPassage: null,
      nextPassage: orderedPassages[0] ?? null,
    };
  }

  return {
    orderedPassages,
    currentIndex,
    prevPassage: currentIndex > 0 ? orderedPassages[currentIndex - 1] : null,
    nextPassage:
      currentIndex < orderedPassages.length - 1
        ? orderedPassages[currentIndex + 1]
        : null,
  };
}
