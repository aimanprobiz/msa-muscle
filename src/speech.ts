import type { Token } from "./book";
import { isQuran, standard } from "./prep/quran";

/** Reads Arabic aloud with the voice of the phone or computer. Nothing is downloaded or sent by the app. */

/** Marks that only a Quran text has. A computer voice doesn't recite, so it isn't offered for verses. */
export const isVerse = (tokens: Token[]) => tokens.some((t) => /[\u0671\u06d6-\u06ed\u08f0-\u08f2]/.test(t[2]));

/** The words in a spelling that voices know, with the pauses of the text. */
export function spoken(tokens: Token[]): string {
  return tokens.map((t, i) => {
    const pause = i ? (t[0].match(/[.،؛:؟!?]/)?.[0] ?? "") + " " : "";
    if (!isQuran(t[2])) return pause + t[2];
    const { word, call } = standard(t[2]);
    const at = call && /^[وف]/.test(t[1]) ? (word.match(/^.[\u064b-\u0652]*/)?.[0].length ?? 0) : 0;
    return pause + word.slice(0, at) + (call ? `${call[0]} ` : "") + word.slice(at);
  }).join("");
}

type Voice = Pick<SpeechSynthesisVoice, "lang" | "name" | "localService">;
/** The best Arabic voice: one that works now, then the clearer ones, then the Arabic of the news. */
export function pickVoice<V extends Voice>(voices: V[], online: boolean): V | undefined {
  const score = (v: V) => (online || v.localService ? 8 : 0) + (/natural|premium|enhanced|neural/i.test(v.name) ? 4 : 0) + (/^ar[-_](SA|001)/i.test(v.lang) ? 2 : 0) + Number(v.localService);
  return voices.filter((v) => /^ar(?:$|[-_])/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0];
}

const engine = typeof window === "undefined" ? undefined : window.speechSynthesis;
engine?.getVoices(); // some browsers fill the list only after it was asked for

let current: SpeechSynthesisUtterance | undefined; // kept, or some browsers drop it before the end

export function stop() {
  current = undefined;
  engine?.cancel();
}

/** Starts to read. `end` gets true when there is no Arabic voice, or it failed. */
export function speak(text: string, end: (failed: boolean) => void) {
  if (!engine) return end(true);
  stop();
  const voices = engine.getVoices();
  const voice = pickVoice(voices, navigator.onLine);
  if (voices.length && !voice) return end(true);
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang.replace("_", "-") ?? "ar-SA";
  u.rate = 0.8; // for a learner
  const over = (failed: boolean) => {
    if (current !== u) return; // stopped, or another one started
    current = undefined;
    end(failed);
  };
  u.onend = () => over(false);
  u.onerror = () => over(true);
  current = u;
  engine.speak(u);
  // without any voice some browsers stay silent and say nothing about it
  if (!voices.length) setTimeout(() => current === u && !engine.speaking && !engine.getVoices().length && over(true), 3000);
}
