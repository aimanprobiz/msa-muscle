import type { SavedWord, TextToken } from '../types';

// Arabic diacritics (fatha, damma, kasra, sukun, shadda, tanwin, superscript alef, etc.)
const HARAKAT_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
// Kashida / tatweel elongation character
const TATWEEL_REGEX = /\u0640/g;
// Arabic letters + diacritics for word detection
const ARABIC_WORD_REGEX = /^[\u0621-\u064A\u0671-\u06D3][\u0621-\u065F\u0670-\u06ED]*$/;
// Whitespace
const WHITESPACE_REGEX = /^\s+$/;

/**
 * Removes short vowel markings (harakat/tashkeel) and tatweel elongation.
 */
export function stripHarakat(text: string): string {
  return text.replace(HARAKAT_REGEX, '').replace(TATWEEL_REGEX, '');
}

/**
 * Normalizes common orthographic variants for lookup & search matching.
 * Note: Used for matching/search keys, NOT for altering display text.
 */
export function normalizeArabic(text: string): string {
  return stripHarakat(text)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

/**
 * Normalizes a 3-letter (or 4-letter) Arabic root into a consistent dash-separated format,
 * e.g. "كتب" or "ك ت ب" -> "ك-ت-ب".
 */
export function formatRoot(input: string): string {
  const cleaned = stripHarakat(input)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي');

  const letters = cleaned.match(/[\u0621-\u064A\u0671-\u06D3]/g) ?? [];
  if (letters.length === 0) return 'غير محدد';
  return letters.slice(0, 4).join('-');
}

/**
 * Splits a passage into renderable tokens while preserving spacing and line breaks.
 */
export function tokenizePassage(rawText: string): TextToken[] {
  // Split by whitespace while keeping delimiters
  const parts = rawText.split(/(\s+)/);
  const tokens: TextToken[] = [];
  let idx = 0;

  for (const part of parts) {
    if (!part) continue;

    if (WHITESPACE_REGEX.test(part)) {
      tokens.push({
        index: idx++,
        kind: 'whitespace',
        raw: part,
        unvoweled: part,
        normalizedKey: '',
      });
      continue;
    }

    // Separate leading/trailing punctuation from an Arabic word if attached
    const match = part.match(/^([^\u0621-\u064A\u0671-\u06D3]*)([\u0621-\u064A\u0671-\u06D3][\u0621-\u065F\u0670-\u06ED]*)([^\u0621-\u064A\u0671-\u06D3]*)$/);

    if (match && ARABIC_WORD_REGEX.test(match[2])) {
      const [, leadingPunct, coreWord, trailingPunct] = match;

      if (leadingPunct) {
        tokens.push({
          index: idx++,
          kind: 'punctuation',
          raw: leadingPunct,
          unvoweled: leadingPunct,
          normalizedKey: '',
        });
      }

      tokens.push({
        index: idx++,
        kind: 'word',
        raw: coreWord,
        unvoweled: stripHarakat(coreWord),
        normalizedKey: normalizeArabic(coreWord),
      });

      if (trailingPunct) {
        tokens.push({
          index: idx++,
          kind: 'punctuation',
          raw: trailingPunct,
          unvoweled: trailingPunct,
          normalizedKey: '',
        });
      }
    } else {
      tokens.push({
        index: idx++,
        kind: 'punctuation',
        raw: part,
        unvoweled: stripHarakat(part),
        normalizedKey: '',
      });
    }
  }

  return tokens;
}
/**
 * Adapts a SavedWord entry into a TextToken so WordInspector can render it inline.
 */
export function savedWordToToken(word: SavedWord): TextToken {
  const raw = word.rawWord.trim();
  return {
    index: 0,
    kind: 'word',
    raw,
    unvoweled: word.unvoweledWord || stripHarakat(raw),
    normalizedKey: word.normalizedKey || normalizeArabic(raw),
  };
}

