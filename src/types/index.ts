export type ActiveTab = 'reader' | 'notebook' | 'drills';

export type ArabicFontFamily = 'naskh' | 'sans';

export interface Passage {
  id: string;
  title: string;
  category?: 'News' | 'Literature' | 'Everyday' | 'Custom';
  rawText: string;
  translation?: string;
  order?: number;
  orderUpdatedAt?: number;
  createdAt: number;
  lastOpenedAt: number;
}

export interface SavedWord {
  id: string;
  rawWord: string;
  unvoweledWord: string;
  normalizedKey: string;
  root: string;
  rootMeaning?: string;
  meaning: string;
  notes?: string;
  patternTag?: string;
  sourcePassageId?: string;
  createdAt: number;
  updatedAt: number;
  reviewCount: number;
  lastReviewedAt?: number;
  nextReviewAt?: number;
}

export interface RootGroup {
  root: string;
  words: SavedWord[];
}

export type TextTokenKind = 'word' | 'punctuation' | 'whitespace';

export interface TextToken {
  index: number;
  kind: TextTokenKind;
  raw: string;
  unvoweled: string;
  normalizedKey: string;
}

export interface ReaderPrefs {
  showHarakat: boolean;
  showTranslation: boolean;
  fontSize: number;
  uiFontSize: number;
  fontFamily: ArabicFontFamily;
}
