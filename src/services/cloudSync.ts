import type { Passage, ReaderPrefs, SavedWord } from '../types';
import { normalizeArabic } from '../utils/arabicText';
import { normalizePassageOrder } from '../utils/passageOrder';
import { isSupabaseConfigured, supabase } from './supabaseClient';

interface WordRow {
  normalized_key: string;
  payload: SavedWord;
  updated_at: number;
}

interface PassageRow {
  id: string;
  payload: Passage;
  updated_at: number;
}

interface PrefsRow {
  payload: Partial<ReaderPrefs>;
  updated_at: number;
}

function getWordTimestamp(word: SavedWord): number {
  return Math.max(word.updatedAt ?? 0, word.lastReviewedAt ?? 0, word.createdAt ?? 0, 0);
}

function getPassageTimestamp(passage: Passage): number {
  return Math.max(passage.lastOpenedAt ?? 0, passage.createdAt ?? 0, 0);
}

function getMaxOrderTimestamp(passages: Passage[]): number {
  return passages.reduce(
    (max, p) => Math.max(max, typeof p.orderUpdatedAt === 'number' ? p.orderUpdatedAt : 0),
    0
  );
}

function getMaxOrderIndex(passages: Passage[]): number {
  return passages.reduce(
    (max, p, idx) => Math.max(max, typeof p.order === 'number' ? p.order : idx),
    -1
  );
}

export function mergeWordsList(
  localWords: SavedWord[],
  cloudWords: SavedWord[]
): { merged: SavedWord[]; toPush: SavedWord[] } {
  const byKey = new Map<string, SavedWord>();
  const toPush: SavedWord[] = [];

  for (const cw of cloudWords) {
    const key = cw.normalizedKey || normalizeArabic(cw.rawWord);
    if (!key) continue;
    byKey.set(key, { ...cw, normalizedKey: key });
  }

  for (const lw of localWords) {
    const key = lw.normalizedKey || normalizeArabic(lw.rawWord);
    if (!key) continue;
    const normalizedLocal: SavedWord = { ...lw, normalizedKey: key };
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, normalizedLocal);
      toPush.push(normalizedLocal);
      continue;
    }

    const localTs = getWordTimestamp(normalizedLocal);
    const cloudTs = getWordTimestamp(existing);
    const maxReviews = Math.max(normalizedLocal.reviewCount ?? 0, existing.reviewCount ?? 0);
    const latestReviewedAt = Math.max(normalizedLocal.lastReviewedAt ?? 0, existing.lastReviewedAt ?? 0);

    const winner: SavedWord =
      localTs > cloudTs
        ? {
            ...existing,
            ...normalizedLocal,
            normalizedKey: key,
            reviewCount: maxReviews,
            lastReviewedAt: latestReviewedAt || undefined,
          }
        : {
            ...normalizedLocal,
            ...existing,
            normalizedKey: key,
            reviewCount: maxReviews,
            lastReviewedAt: latestReviewedAt || undefined,
          };

    byKey.set(key, winner);
    if (localTs > cloudTs || maxReviews > (existing.reviewCount ?? 0)) {
      toPush.push(winner);
    }
  }

  const merged = Array.from(byKey.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  return { merged, toPush };
}

export function mergePassagesList(
  localPassages: Passage[],
  cloudPassages: Passage[]
): { merged: Passage[]; toPush: Passage[] } {
  const byId = new Map<string, Passage>();
  const toPush: Passage[] = [];

  const localMaxOrderTs = getMaxOrderTimestamp(localPassages);
  const cloudMaxOrderTs = getMaxOrderTimestamp(cloudPassages);
  const winnerIsLocal = localMaxOrderTs > cloudMaxOrderTs;
  const winnerMaxOrder = winnerIsLocal
    ? getMaxOrderIndex(localPassages)
    : getMaxOrderIndex(cloudPassages);
  let appendCursor = winnerMaxOrder + 1;

  for (const cp of cloudPassages) {
    if (!cp.id) continue;
    byId.set(cp.id, cp);
  }

  for (const lp of localPassages) {
    if (!lp.id) continue;
    const existing = byId.get(lp.id);

    if (!existing) {
      const added: Passage = winnerIsLocal
        ? lp
        : { ...lp, order: appendCursor++ };
      byId.set(lp.id, added);
      toPush.push(added);
      continue;
    }

    const localTs = getPassageTimestamp(lp);
    const cloudTs = getPassageTimestamp(existing);

    const resolvedOrder = winnerIsLocal
      ? typeof lp.order === 'number'
        ? lp.order
        : existing.order
      : typeof existing.order === 'number'
      ? existing.order
      : lp.order;

    const resolvedOrderUpdatedAt = winnerIsLocal
      ? lp.orderUpdatedAt ?? existing.orderUpdatedAt
      : existing.orderUpdatedAt ?? lp.orderUpdatedAt;

    const baseWinner = localTs > cloudTs ? lp : existing;
    const winner: Passage = {
      ...baseWinner,
      order: resolvedOrder,
      ...(typeof resolvedOrderUpdatedAt === 'number'
        ? { orderUpdatedAt: resolvedOrderUpdatedAt }
        : {}),
    };

    byId.set(lp.id, winner);

    const orderChangedFromCloud =
      winnerIsLocal &&
      (winner.order !== existing.order ||
        winner.orderUpdatedAt !== existing.orderUpdatedAt);

    if (localTs > cloudTs || orderChangedFromCloud) {
      toPush.push(winner);
    }
  }

  // If local won ordering, ensure cloud-only passages append after local's order
  if (winnerIsLocal) {
    const localIds = new Set(localPassages.map((p) => p.id));
    for (const cp of cloudPassages) {
      if (!cp.id || localIds.has(cp.id)) continue;
      const appended: Passage = { ...cp, order: appendCursor++ };
      byId.set(cp.id, appended);
      toPush.push(appended);
    }
  }

  const merged = normalizePassageOrder(Array.from(byId.values()));
  return { merged, toPush };
}

export async function fetchCloudWords(userId: string): Promise<SavedWord[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('user_words')
    .select('normalized_key, payload, updated_at')
    .eq('user_id', userId);

  if (error) throw error;
  return ((data ?? []) as WordRow[]).map((row) => ({
    ...row.payload,
    normalizedKey: row.payload.normalizedKey || row.normalized_key,
  }));
}

export async function upsertCloudWords(
  userId: string,
  words: SavedWord[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || words.length === 0) return;

  const rows = words
    .map((word) => {
      const key = word.normalizedKey || normalizeArabic(word.rawWord);
      if (!key) return null;
      const normalizedWord: SavedWord = { ...word, normalizedKey: key };
      return {
        user_id: userId,
        normalized_key: key,
        payload: normalizedWord,
        updated_at: getWordTimestamp(normalizedWord) || Date.now(),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (rows.length === 0) return;

  const { error } = await supabase
    .from('user_words')
    .upsert(rows, { onConflict: 'user_id,normalized_key' });

  if (error) throw error;
}

export async function deleteCloudWord(
  userId: string,
  normalizedKey: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !normalizedKey) return;
  const { error } = await supabase
    .from('user_words')
    .delete()
    .eq('user_id', userId)
    .eq('normalized_key', normalizedKey);

  if (error) throw error;
}

export async function fetchCloudPassages(userId: string): Promise<Passage[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('user_passages')
    .select('id, payload, updated_at')
    .eq('user_id', userId);

  if (error) throw error;
  return ((data ?? []) as PassageRow[]).map((row) => row.payload);
}

export async function upsertCloudPassages(
  userId: string,
  passages: Passage[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || passages.length === 0) return;

  const rows = passages
    .filter((p) => Boolean(p.id))
    .map((passage) => ({
      user_id: userId,
      id: passage.id,
      payload: passage,
      updated_at: Math.max(
        getPassageTimestamp(passage),
        passage.orderUpdatedAt ?? 0,
        Date.now()
      ),
    }));

  if (rows.length === 0) return;

  const { error } = await supabase
    .from('user_passages')
    .upsert(rows, { onConflict: 'user_id,id' });

  if (error) throw error;
}

export async function deleteCloudPassage(
  userId: string,
  passageId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !passageId) return;
  const { error } = await supabase
    .from('user_passages')
    .delete()
    .eq('user_id', userId)
    .eq('id', passageId);

  if (error) throw error;
}

export async function fetchCloudPrefs(
  userId: string
): Promise<Partial<ReaderPrefs> | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('user_prefs')
    .select('payload, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  const row = data as PrefsRow | null;
  return row?.payload ?? null;
}

export async function upsertCloudPrefs(
  userId: string,
  prefs: ReaderPrefs
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from('user_prefs')
    .upsert(
      {
        user_id: userId,
        payload: prefs,
        updated_at: Date.now(),
      },
      { onConflict: 'user_id' }
    );

  if (error) throw error;
}
