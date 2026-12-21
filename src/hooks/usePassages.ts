import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_PASSAGES } from '../data/sampleTexts';
import type { Passage } from '../types';
import {
  loadActivePassageId,
  loadPassages,
  saveActivePassageId,
  savePassagesToStorage,
} from '../utils/storage';
import {
  movePassageInCanonicalOrder,
  normalizePassageOrder,
  reorderPassageByIndices,
  sortPassagesCanonically,
} from '../utils/passageOrder';
import {
  deleteCloudPassage,
  fetchCloudPassages,
  mergePassagesList,
  upsertCloudPassages,
} from '../services/cloudSync';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function usePassages(userId?: string | null) {
  const [passages, setPassages] = useState<Passage[]>(() => {
    const stored = loadPassages();
    const base = stored.length > 0 ? stored : SAMPLE_PASSAGES;
    return normalizePassageOrder(base);
  });

  const passagesRef = useRef<Passage[]>(passages);
  passagesRef.current = passages;

  const [activePassageId, setActivePassageId] = useState<string>(() => {
    const storedId = loadActivePassageId();
    const initialList = loadPassages();
    const pool = normalizePassageOrder(
      initialList.length > 0 ? initialList : SAMPLE_PASSAGES
    );
    if (storedId && pool.some((p) => p.id === storedId)) {
      return storedId;
    }
    return pool[0]?.id ?? SAMPLE_PASSAGES[0].id;
  });

  useEffect(() => {
    savePassagesToStorage(passages);
  }, [passages]);

  useEffect(() => {
    saveActivePassageId(activePassageId);
  }, [activePassageId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      try {
        const cloudPassages = await fetchCloudPassages(userId);
        if (cancelled) return;
        const { merged, toPush } = mergePassagesList(
          passagesRef.current,
          cloudPassages
        );
        const normalizedMerged = normalizePassageOrder(merged);
        if (normalizedMerged.length > 0) {
          setPassages(normalizedMerged);
        }
        if (toPush.length > 0) {
          await upsertCloudPassages(userId, toPush);
        }
      } catch (err) {
        console.error('Failed to sync passages on sign-in:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const orderedPassages = useMemo(
    () => sortPassagesCanonically(passages),
    [passages]
  );

  const activePassage = useMemo(() => {
    return (
      orderedPassages.find((p) => p.id === activePassageId) ??
      orderedPassages[0] ??
      SAMPLE_PASSAGES[0]
    );
  }, [orderedPassages, activePassageId]);

  const selectPassage = useCallback(
    (id: string) => {
      const now = Date.now();
      let updated: Passage | null = null;
      setActivePassageId(id);
      setPassages((prev) =>
        prev.map((p, idx) => {
          if (p.id !== id) return p;
          updated = {
            ...p,
            order: typeof p.order === 'number' ? p.order : idx,
            lastOpenedAt: now,
          };
          return updated;
        })
      );

      if (userId && updated) {
        void upsertCloudPassages(userId, [updated]).catch((err) => {
          console.error('Failed to sync opened passage:', err);
        });
      }
    },
    [userId]
  );

  const addPassage = useCallback(
    (
      title: string,
      rawText: string,
      category: Passage['category'] = 'Custom',
      translation?: string
    ) => {
      const now = Date.now();
      const cleanedTranslation = translation?.trim();
      const currentMaxOrder = passagesRef.current.reduce(
        (max, p, idx) => Math.max(max, typeof p.order === 'number' ? p.order : idx),
        -1
      );
      const newPassage: Passage = {
        id: createId(),
        title: title.trim() || `Custom Passage (${new Date(now).toLocaleDateString()})`,
        category,
        rawText: rawText.trim(),
        translation: cleanedTranslation || undefined,
        order: currentMaxOrder + 1,
        createdAt: now,
        lastOpenedAt: now,
      };
      setPassages((prev) => normalizePassageOrder([...prev, newPassage]));
      setActivePassageId(newPassage.id);

      if (userId) {
        void upsertCloudPassages(userId, [newPassage]).catch((err) => {
          console.error('Failed to sync new passage:', err);
        });
      }

      return newPassage;
    },
    [userId]
  );

  const updatePassage = useCallback(
    (
      id: string,
      updates: {
        title: string;
        rawText: string;
        category: Passage['category'];
        translation?: string;
      }
    ) => {
      const now = Date.now();
      const cleanedTranslation = updates.translation?.trim();
      let updatedPassage: Passage | null = null;

      setPassages((prev) =>
        prev.map((p, idx) => {
          if (p.id !== id) return p;
          updatedPassage = {
            ...p,
            title: updates.title.trim() || p.title,
            rawText: updates.rawText.trim(),
            category: updates.category,
            translation: cleanedTranslation || undefined,
            order: typeof p.order === 'number' ? p.order : idx,
            lastOpenedAt: now,
          };
          return updatedPassage;
        })
      );

      if (userId && updatedPassage) {
        void upsertCloudPassages(userId, [updatedPassage]).catch((err) => {
          console.error('Failed to sync updated passage:', err);
        });
      }
    },
    [userId]
  );

  const movePassage = useCallback(
    (id: string, direction: -1 | 1) => {
      const now = Date.now();
      const reordered = movePassageInCanonicalOrder(
        passagesRef.current,
        id,
        direction,
        { orderUpdatedAt: now }
      );
      setPassages(reordered);

      if (userId && reordered.some((p) => p.orderUpdatedAt === now)) {
        void upsertCloudPassages(userId, reordered).catch((err) => {
          console.error('Failed to sync reordered passages:', err);
        });
      }
    },
    [userId]
  );

  const reorderPassages = useCallback(
    (fromIndex: number, toIndex: number) => {
      const now = Date.now();
      const reordered = reorderPassageByIndices(
        passagesRef.current,
        fromIndex,
        toIndex,
        { orderUpdatedAt: now }
      );
      setPassages(reordered);

      if (userId && reordered.some((p) => p.orderUpdatedAt === now)) {
        void upsertCloudPassages(userId, reordered).catch((err) => {
          console.error('Failed to sync dragged passages:', err);
        });
      }
    },
    [userId]
  );

  const deletePassage = useCallback(
    (id: string) => {
      setPassages((prev) => {
        const filtered = prev.filter((p) => p.id !== id);
        const nextList = normalizePassageOrder(
          filtered.length > 0 ? filtered : SAMPLE_PASSAGES
        );
        if (id === activePassageId) {
          setActivePassageId(nextList[0].id);
        }
        return nextList;
      });

      if (userId) {
        void deleteCloudPassage(userId, id).catch((err) => {
          console.error('Failed to delete cloud passage:', err);
        });
      }
    },
    [activePassageId, userId]
  );

  const importPassages = useCallback(
    (incoming: Passage[]) => {
      if (!incoming || incoming.length === 0) return;
      const mergedList = normalizePassageOrder([
        ...passagesRef.current.filter(
          (existing) => !incoming.some((item) => item.id === existing.id)
        ),
        ...incoming,
      ]);
      setPassages(mergedList);

      if (userId) {
        void upsertCloudPassages(userId, mergedList).catch((err) => {
          console.error('Failed to sync imported passages:', err);
        });
      }
    },
    [userId]
  );

  return {
    passages: orderedPassages,
    activePassage,
    selectPassage,
    addPassage,
    updatePassage,
    movePassage,
    reorderPassages,
    deletePassage,
    importPassages,
  };
}
