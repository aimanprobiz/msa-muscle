// Makes src/sample.json, the short story on the welcome screen. Usage: npx vite-node prepare/sample.ts
// The story was written for this app, so it is free to share. Its tashkil is written by hand, and only the dictionary is asked.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Chapter, Entry, Token } from "../src/book";
import { bare, STOP, tidy, tokenize } from "../src/prep/arabic";
import { nounFits, role, Words, type Explained } from "../src/prep/words";

type Sentence = [arabic: string, english: string];
const STORY: { title: string; titleEn: string; paras: Sentence[][] }[] = [
  {
    title: "الكتاب القديم", titleEn: "The old book",
    paras: [
      [["ذَهَبَ سَالِمٌ إِلَى بَيْتِ جَدِّهِ فِي الصَّبَاحِ.", "Salim went to his grandfather's house in the morning."],
        ["كَانَ الْبَيْتُ صَغِيرًا، وَلَكِنَّ مَكْتَبَتَهُ كَانَتْ كَبِيرَةً.", "The house was small, but its library was big."]],
      [["دَخَلَ سَالِمٌ الْمَكْتَبَةَ وَنَظَرَ إِلَى الْكُتُبِ.", "Salim entered the library and looked at the books."],
        ["وَجَدَ كِتَابًا قَدِيمًا عَلَى الطَّاوِلَةِ، فَفَتَحَهُ وَقَرَأَ الصَّفْحَةَ الْأُولَى.", "He found an old book on the table, so he opened it and read the first page."]],
      [["قَالَ الْجَدُّ: «هَذَا أَوَّلُ كِتَابٍ قَرَأْتُهُ.", "The grandfather said, “This is the first book I read."],
        ["كُنْتُ فِي مِثْلِ عُمْرِكَ، وَلَمْ أَفْهَمْ كُلَّ الْكَلِمَاتِ.»", "I was about your age, and I did not understand all the words.”"]],
      [["سَأَلَ سَالِمٌ: «وَمَاذَا فَعَلْتَ؟»", "Salim asked, “And what did you do?”"],
        ["ضَحِكَ الْجَدُّ وَقَالَ: «كَتَبْتُ كُلَّ كَلِمَةٍ جَدِيدَةٍ فِي دَفْتَرٍ صَغِيرٍ.»", "The grandfather laughed and said, “I wrote every new word in a small notebook.”"]],
    ],
  },
  {
    title: "الدفتر الصغير", titleEn: "The small notebook",
    paras: [
      [["أَخَذَ سَالِمٌ الْكِتَابَ إِلَى غُرْفَتِهِ.", "Salim took the book to his room."],
        ["قَرَأَ صَفْحَةً وَاحِدَةً، وَكَتَبَ خَمْسَ كَلِمَاتٍ فِي دَفْتَرِهِ.", "He read one page, and wrote five words in his notebook."]],
      [["فِي الْيَوْمِ التَّالِي رَجَعَ إِلَى الصَّفْحَةِ نَفْسِهَا.", "The next day he went back to the same page."],
        ["عَرَفَ ثَلَاثَ كَلِمَاتٍ، وَنَسِيَ كَلِمَتَيْنِ.", "He knew three words, and forgot two."]],
      [["لَمْ يَحْزَنْ سَالِمٌ، بَلْ كَتَبَ الْكَلِمَتَيْنِ مَرَّةً أُخْرَى.", "Salim was not sad. Instead, he wrote the two words again."],
        ["وَبَعْدَ أُسْبُوعٍ عَرَفَ الْكَلِمَاتِ كُلَّهَا.", "And after a week he knew all the words."]],
    ],
  },
  {
    title: "الصفحة الأخيرة", titleEn: "The last page",
    paras: [
      [["مَرَّ الشِّتَاءُ وَجَاءَ الرَّبِيعُ.", "Winter passed and spring came."],
        ["كَانَ سَالِمٌ يَقْرَأُ كُلَّ يَوْمٍ، وَكَانَ الدَّفْتَرُ يَكْبُرُ.", "Salim read every day, and the notebook kept growing."]],
      [["وَفِي يَوْمٍ جَمِيلٍ قَرَأَ الصَّفْحَةَ الْأَخِيرَةَ.", "And one beautiful day he read the last page."],
        ["وَجَدَ فِيهَا جُمْلَةً كَتَبَهَا جَدُّهُ قَبْلَ سِتِّينَ سَنَةً:", "On it he found a sentence that his grandfather had written sixty years before:"],
        ["«مَنْ يَقْرَأْ كُلَّ يَوْمٍ صَفْحَةً، يَفْتَحْ كُلَّ يَوْمٍ بَابًا.»", "“Whoever reads a page every day opens a door every day.”"]],
      [["أَغْلَقَ سَالِمٌ الْكِتَابَ وَابْتَسَمَ، ثُمَّ سَأَلَ جَدَّهُ: «أَيْنَ الْكِتَابُ الثَّانِي؟»", "Salim closed the book and smiled. Then he asked his grandfather, “Where is the second book?”"]],
    ],
  },
];

/** What the dictionary gets wrong or says stiffly here, by the word as it is written. */
const adj = (gloss: string) => ({ gloss, kind: "adjective" });
const FIXES: Record<string, Partial<Entry>> = {
  سَالِمٌ: { gloss: "Salim", kind: "name", steps: undefined, form: undefined, wazn: undefined },
  صَغِيرًا: adj("small"), صَغِيرٍ: adj("small"), كَبِيرَةً: adj("big"), جَدِيدَةٍ: adj("new"), جَمِيلٍ: adj("beautiful"), أُخْرَى: adj("another, other"), الْأَخِيرَةَ: adj("last"),
  مَكْتَبَتَهُ: { gloss: "library" }, الْمَكْتَبَةَ: { gloss: "library" }, الصَّفْحَةَ: { gloss: "page" }, الصَّفْحَةِ: { gloss: "page" }, صَفْحَةً: { gloss: "page" },
  وَنَظَرَ: { gloss: "look" }, سَأَلَ: { gloss: "ask" }, أَخَذَ: { gloss: "take" }, فَعَلْتَ: { gloss: "do" }, يَحْزَنْ: { gloss: "be sad" }, وَجَاءَ: { gloss: "come" },
  يَكْبُرُ: { gloss: "grow, get bigger" }, أَغْلَقَ: { gloss: "close" }, مِثْلِ: { gloss: "the like of" }, عُمْرِكَ: { gloss: "age" }, الطَّاوِلَةِ: { kind: "noun", form: undefined, steps: undefined },
  دَفْتَرٍ: { gloss: "notebook" }, دَفْتَرِهِ: { gloss: "notebook" }, الدَّفْتَرُ: { gloss: "notebook" }, غُرْفَتِهِ: { gloss: "room" }, وَاحِدَةً: { gloss: "one", kind: "number", form: undefined },
  التَّالِي: { gloss: "next, following", num: "s" }, نَفْسِهَا: { gloss: "itself: the same page", own: true }, مَرَّةً: { gloss: "time, once" }, الشِّتَاءُ: { gloss: "winter" },
  جُمْلَةً: { gloss: "sentence" }, سِتِّينَ: { gloss: "sixty", kind: "number" }, بَابًا: { gloss: "door" },
};

const words = new Words(gunzipSync(readFileSync("src/tools/words.bin")).toString());
const entries: Entry[] = [];
const index = new Map<string, number>();
const doubts: string[] = [];

const chapters: Chapter[] = STORY.map(({ title, titleEn, paras }) => ({
  title, titleEn,
  paras: paras.map((sentences) => {
    const toks = tokenize(sentences.map((s) => s[0]).join(" "));
    let prev: Explained | undefined;
    return toks.map((t, i): Token => {
      const next = toks[i + 1], word = tidy(t.src);
      const got = words.explain(word, nounFits(prev, t.pre, word, next?.pre ?? t.post ?? "", next && words.explain(tidy(next.src))));
      const fix = FIXES[word];
      const entry = got.entry || fix ? { ...got.entry, ...fix } : undefined;
      if (!fix && (got.doubt || got.word !== word)) doubts.push(`${word} (${got.word})`);
      const r = role(prev, got, i > 0 && !STOP.test(t.pre));
      prev = got;
      const key = JSON.stringify(entry);
      if (entry && !index.has(key)) index.set(key, entries.push(entry) - 1);
      const extra = { ...(r && entry?.kind !== "adjective" && { r }), ...(t.post && { z: t.post }) };
      const token: Token = [t.pre, bare(t.src), word, entry ? index.get(key)! : -1];
      if (Object.keys(extra).length) token.push(extra);
      return token;
    });
  }),
  english: paras.map((sentences) => {
    let at = 0;
    return sentences.map(([ar, en]): [number, string] => {
      const from = at;
      at += tokenize(ar).length;
      return [from, en];
    });
  }),
}));

writeFileSync("src/sample.json", JSON.stringify({
  format: "msa-muscle-book", version: 1, id: "sample-story", title: "مكتبة جدي", titleEn: "My grandfather's library", author: "قصة قصيرة",
  credits: "A short story written for MSA Muscle. Word data from Camel Morph MSA, CAMeL Lab (CC BY 4.0).", entries, chapters,
}) + "\n");
console.log(`${chapters.flatMap((c) => c.paras.flat()).length} words, ${entries.length} entries. Not sure: ${doubts.join(", ") || "none"}`);
