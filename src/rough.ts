import type { Token } from "./book";

/** Cuts a paragraph into sentences for the free translator, each with the word it starts at. */

const MOST = 40;
const END = /[.؟?!؛…]/;

/** The Arabic as today's texts write it: without tashkil, since the translator learned from texts without it. */
const plain = (s: string) =>
  s.replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u200b-\u200f]/g, "").replaceAll("ٱ", "ا").replaceAll("ﷺ", "صلى الله عليه وسلم").replace(/\s+/g, " ").trim();

/** What stands before a word, as the end of the sentence before it and the start of its own. */
function part(pre: string): [string, string] {
  const at = Math.max(...[...pre].map((c, i) => (END.test(c) ? i : -1)));
  const close = /^[»”"')\]}﴾]*/.exec(pre.slice(at + 1))![0].length;
  return [pre.slice(0, at + 1 + close), pre.slice(at + 1 + close)];
}

export function sentencesOf(tokens: Token[]): [start: number, text: string][] {
  const out: [number, string][] = [];
  let from = 0, text = "", comma = -1, before = "";
  const close = (to: number) => {
    if (plain(text)) out.push([from, plain(text)]);
    [from, text, comma] = [to, "", -1];
  };
  tokens.forEach(([pre, word, , , extra], i) => {
    if (i && END.test(pre)) {
      const [a, b] = part(pre);
      text += a;
      close(i);
      text = b;
    } else {
      // text without stops is cut at a comma, or at last between two words
      if (i - from >= MOST) {
        if (comma > from + 10) {
          const rest = text.slice(before.length);
          text = before;
          const at = comma;
          close(at);
          text = rest;
        } else close(i);
      }
      if (i > from && /[،:]/.test(pre)) {
        const cut = pre.search(/[،:]/) + 1;
        [comma, before] = [i, text + pre.slice(0, cut)];
      }
      text += pre;
    }
    text += word + (extra?.z ?? "");
  });
  close(tokens.length);
  return out;
}
