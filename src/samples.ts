import { parseBook, type Book } from "./book";

/** Short readings from older works, checked by hand. They come with the app, so they open without internet. */
export const SAMPLES = [
  { file: "fusul", id: "al-fusul-a-short-seerah", title: "الفصول في سيرة الرسول ﷺ", about: "Ibn Kathir, on the Prophet's ﷺ birth and early life", words: 497 },
  { file: "riyad", id: "riyad-as-salihin-hadith", title: "رياض الصالحين", about: "An-Nawawi, three hadith on sincerity and intention", words: 254 },
  { file: "bidaya", id: "bidayat-al-hidayah-on-worship", title: "بداية الهداية", about: "Al-Ghazali, on worship and being mindful of Allah", words: 204 },
];

export async function loadSample(file: string): Promise<Book> {
  const got = await fetch(`/samples/${file}.json`);
  if (!got.ok) throw new Error(String(got.status));
  return parseBook(await got.text());
}
