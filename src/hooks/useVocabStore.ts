import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SavedWord } from '../types';
import { formatRoot, normalizeArabic, stripHarakat } from '../utils/arabicText';
import { loadSavedWords, saveWordsToStorage } from '../utils/storage';
import {
  deleteCloudWord,
  fetchCloudWords,
  mergeWordsList,
  upsertCloudWords,
} from '../services/cloudSync';

export interface SaveWordInput {
  id?: string;
  rawWord: string;
  root: string;
  rootMeaning?: string;
  meaning: string;
  notes?: string;
  patternTag?: string;
  sourcePassageId?: string;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useVocabStore(userId?: string | null) {
  const [words, setWords] = useState<SavedWord[]>(() => loadSavedWords());
  const wordsRef = useRef<SavedWord[]>(words);
  wordsRef.current = words;

  useEffect(() => {
    saveWordsToStorage(words);
  }, [words]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      try {
        const cloudWords = await fetchCloudWords(userId);
        if (cancelled) return;
        const { merged, toPush } = mergeWordsList(wordsRef.current, cloudWords);
        setWords(merged);
        if (toPush.length > 0) {
          await upsertCloudWords(userId, toPush);
        }
      } catch (err) {
        console.error('Failed to sync words on sign-in:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const wordByNormalizedKey = useMemo(() => {
    const map = new Map<string, SavedWord>();
    for (const w of words) {
      map.set(w.normalizedKey, w);
    }
    return map;
  }, [words]);

  const upsertWord = useCallback(
    (input: SaveWordInput): SavedWord => {
      const now = Date.now();
      const cleanedRaw = input.rawWord.trim();
      const unvoweledWord = stripHarakat(cleanedRaw);
      const normalizedKey = normalizeArabic(cleanedRaw);
      const formattedRoot = formatRoot(input.root);
      const cleanedRootMeaning = input.rootMeaning?.trim() || undefined;
      const cleanedMeaning = input.meaning.trim();
      const cleanedNotes = input.notes?.trim() || undefined;
      const cleanedPatternTag = input.patternTag?.trim() || undefined;

      const existing = wordsRef.current.find((item) =>
        input.id ? item.id === input.id : item.normalizedKey === normalizedKey
      );

      const savedResult: SavedWord = existing
        ? {
            ...existing,
            rawWord: cleanedRaw,
            unvoweledWord,
            normalizedKey,
            root: formattedRoot,
            rootMeaning: cleanedRootMeaning,
            meaning: cleanedMeaning,
            notes: cleanedNotes,
            patternTag: cleanedPatternTag,
            sourcePassageId: input.sourcePassageId ?? existing.sourcePassageId,
            updatedAt: now,
          }
        : {
            id: createId(),
            rawWord: cleanedRaw,
            unvoweledWord,
            normalizedKey,
            root: formattedRoot,
            rootMeaning: cleanedRootMeaning,
            meaning: cleanedMeaning,
            notes: cleanedNotes,
            patternTag: cleanedPatternTag,
            sourcePassageId: input.sourcePassageId,
            createdAt: now,
            updatedAt: now,
            reviewCount: 0,
          };

      setWords((prev) => {
        const existingIndex = prev.findIndex((item) =>
          input.id ? item.id === input.id : item.normalizedKey === normalizedKey
        );
        if (existingIndex >= 0) {
          const next = [...prev];
          next[existingIndex] = savedResult;
          return next;
        }
        return [savedResult, ...prev];
      });

      if (userId) {
        void upsertCloudWords(userId, [savedResult]).catch((err) => {
          console.error('Failed to sync upserted word:', err);
        });
      }

      return savedResult;
    },
    [userId]
  );

  const deleteWord = useCallback(
    (id: string) => {
      const target = wordsRef.current.find((w) => w.id === id);
      setWords((prev) => prev.filter((w) => w.id !== id));

      if (userId && target?.normalizedKey) {
        void deleteCloudWord(userId, target.normalizedKey).catch((err) => {
          console.error('Failed to delete cloud word:', err);
        });
      }
    },
    [userId]
  );

  const markWordReviewed = useCallback(
    (id: string, knewIt = true) => {
      const now = Date.now();
      let updatedWord: SavedWord | null = null;

      setWords((prev) =>
        prev.map((w) => {
          if (w.id !== id) return w;
          updatedWord = {
            ...w,
            reviewCount: (w.reviewCount ?? 0) + 1,
            lastReviewedAt: now,
            nextReviewAt: now + (knewIt ? 86_400_000 : 600_000),
            updatedAt: now,
          };
          return updatedWord;
        })
      );

      if (userId && updatedWord) {
        void upsertCloudWords(userId, [updatedWord]).catch((err) => {
          console.error('Failed to sync reviewed word:', err);
        });
      }
    },
    [userId]
  );

  const importWords = useCallback(
    (incoming: SavedWord[], mode: 'merge' | 'replace' = 'merge') => {
      const normalizedIncoming = incoming.map((item) => {
        const key = item.normalizedKey || normalizeArabic(item.rawWord);
        return {
          ...item,
          normalizedKey: key,
          unvoweledWord: item.unvoweledWord || stripHarakat(item.rawWord),
          root: formatRoot(item.root),
          rootMeaning: item.rootMeaning?.trim() || undefined,
          patternTag: item.patternTag?.trim() || undefined,
        };
      });

      if (mode === 'replace') {
        setWords(normalizedIncoming);
        if (userId && normalizedIncoming.length > 0) {
          void upsertCloudWords(userId, normalizedIncoming).catch((err) => {
            console.error('Failed to sync replaced words:', err);
          });
        }
        return;
      }

      setWords((prev) => {
        const map = new Map<string, SavedWord>();
        for (const item of prev) {
          map.set(item.normalizedKey, item);
        }
        for (const item of normalizedIncoming) {
          map.set(item.normalizedKey, item);
        }
        return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
      });

      if (userId && normalizedIncoming.length > 0) {
        void upsertCloudWords(userId, normalizedIncoming).catch((err) => {
          console.error('Failed to sync imported words:', err);
        });
      }
    },
    [userId]
  );

  return {
    words,
    wordByNormalizedKey,
    upsertWord,
    deleteWord,
    markWordReviewed,
    importWords,
  };
}

