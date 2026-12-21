import type { Passage, ReaderPrefs, SavedWord } from '../types';

const KEYS = {
  WORDS: 'msa_muscle_words_v1',
  PASSAGES: 'msa_muscle_passages_v1',
  ACTIVE_PASSAGE: 'msa_muscle_active_passage_v1',
  PREFS: 'msa_muscle_prefs_v1',
};

export const DEFAULT_PREFS: ReaderPrefs = {
  showHarakat: true,
  showTranslation: false,
  fontSize: 32,
  uiFontSize: 16,
  fontFamily: 'naskh',
};

function isValidSavedWord(item: unknown): item is SavedWord {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<SavedWord>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.rawWord === 'string' &&
    candidate.rawWord.trim().length > 0 &&
    typeof candidate.meaning === 'string' &&
    candidate.meaning.trim().length > 0 &&
    typeof candidate.updatedAt === 'number' &&
    Number.isFinite(candidate.updatedAt)
  );
}

function isValidPassage(item: unknown): item is Passage {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<Passage>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.rawText === 'string' &&
    candidate.rawText.trim().length > 0 &&
    typeof candidate.lastOpenedAt === 'number' &&
    Number.isFinite(candidate.lastOpenedAt)
  );
}

export function loadSavedWords(): SavedWord[] {
  try {
    const raw = window.localStorage.getItem(KEYS.WORDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidSavedWord) : [];
  } catch {
    return [];
  }
}

export function saveWordsToStorage(words: SavedWord[]): void {
  try {
    window.localStorage.setItem(KEYS.WORDS, JSON.stringify(words));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function loadPassages(): Passage[] {
  try {
    const raw = window.localStorage.getItem(KEYS.PASSAGES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidPassage) : [];
  } catch {
    return [];
  }
}

export function savePassagesToStorage(passages: Passage[]): void {
  try {
    window.localStorage.setItem(KEYS.PASSAGES, JSON.stringify(passages));
  } catch {
    // Ignore
  }
}

export function loadActivePassageId(): string | null {
  try {
    return window.localStorage.getItem(KEYS.ACTIVE_PASSAGE);
  } catch {
    return null;
  }
}

export function saveActivePassageId(id: string): void {
  try {
    window.localStorage.setItem(KEYS.ACTIVE_PASSAGE, id);
  } catch {
    // Ignore
  }
}

export function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = window.localStorage.getItem(KEYS.PREFS);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const clampedUiSize =
      typeof parsed.uiFontSize === 'number' && Number.isFinite(parsed.uiFontSize)
        ? Math.min(22, Math.max(14, parsed.uiFontSize))
        : DEFAULT_PREFS.uiFontSize;
    return {
      showHarakat:
        typeof parsed.showHarakat === 'boolean'
          ? parsed.showHarakat
          : DEFAULT_PREFS.showHarakat,
      showTranslation:
        typeof parsed.showTranslation === 'boolean'
          ? parsed.showTranslation
          : DEFAULT_PREFS.showTranslation,
      fontSize:
        typeof parsed.fontSize === 'number'
          ? parsed.fontSize
          : DEFAULT_PREFS.fontSize,
      uiFontSize: clampedUiSize,
      fontFamily:
        parsed.fontFamily === 'sans' || parsed.fontFamily === 'naskh'
          ? parsed.fontFamily
          : DEFAULT_PREFS.fontFamily,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs): void {
  try {
    window.localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function buildExportJson(words: SavedWord[], passages: Passage[]): string {
  return JSON.stringify(
    {
      app: 'MSA Muscle',
      version: 1,
      exportedAt: new Date().toISOString(),
      words,
      passages,
    },
    null,
    2
  );
}

export function parseImportJson(jsonString: string): {
  ok: boolean;
  error?: string;
  words?: SavedWord[];
  passages?: Passage[];
} {
  try {
    const data = JSON.parse(jsonString);
    if (!data || !Array.isArray(data.words)) {
      return {
        ok: false,
        error: 'Invalid backup JSON: missing "words" array.',
      };
    }
    const validWords = data.words.filter(isValidSavedWord);
    if (validWords.length === 0 && data.words.length > 0) {
      return {
        ok: false,
        error: 'Invalid backup JSON: no valid word entries found.',
      };
    }
    const validPassages = Array.isArray(data.passages)
      ? data.passages.filter(isValidPassage)
      : [];
    return {
      ok: true,
      words: validWords,
      passages: validPassages,
    };
  } catch {
    return {
      ok: false,
      error: 'Could not parse JSON file. Please check the file format.',
    };
  }
}
