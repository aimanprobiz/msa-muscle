export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

const MALE_VOICE_HINTS = [
  'male',
  'naayf',
  'naif',
  'tariq',
  'tareq',
  'hamed',
  'hamid',
  'salman',
  'zaid',
  'omar',
  'ali',
  'karim',
  'rami',
  'majed',
  'bassel',
  'fahd',
  'mahmoud',
  'hassan',
];

const FEMALE_VOICE_HINTS = [
  'female',
  'salma',
  'hoda',
  'zariyah',
  'layla',
  'laila',
  'fatima',
  'amira',
  'yasmin',
  'yasmeen',
  'noor',
  'nour',
  'mariam',
  'sara',
  'nadia',
  'dina',
  'rana',
];

function scoreArabicVoice(voice: SpeechSynthesisVoice): number {
  const name = (voice.name ?? '').toLowerCase();
  const lang = (voice.lang ?? '').toLowerCase();

  let score = 0;

  if (lang === 'ar-sa' || lang === 'ar-eg') score += 20;
  else if (lang.startsWith('ar')) score += 15;
  else if (name.includes('arabic')) score += 10;

  if (MALE_VOICE_HINTS.some((hint) => name.includes(hint))) {
    score += 50;
  }

  if (FEMALE_VOICE_HINTS.some((hint) => name.includes(hint))) {
    score -= 50;
  }

  if (!voice.localService) {
    score += 3;
  }

  return score;
}

export function pickArabicVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const arabicVoices = voices.filter((v) => {
    const lang = (v?.lang ?? '').toLowerCase();
    const name = (v?.name ?? '').toLowerCase();
    return (
      typeof v?.lang === 'string' &&
      (lang.startsWith('ar') || name.includes('arabic'))
    );
  });

  if (arabicVoices.length === 0) return null;

  return [...arabicVoices].sort(
    (a, b) => scoreArabicVoice(b) - scoreArabicVoice(a)
  )[0];
}

export function speakArabic(
  text: string,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): void {
  if (!isSpeechSupported()) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel quirks in some browsers
  }

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = 'ar-SA';
  utterance.rate = options?.rate ?? 0.92;

  const arabicVoice = pickArabicVoice();
  if (arabicVoice) {
    utterance.voice = arabicVoice;
    if (arabicVoice.lang) {
      utterance.lang = arabicVoice.lang;
    }
  }

  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = () => options?.onEnd?.();

  window.speechSynthesis.speak(utterance);
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
