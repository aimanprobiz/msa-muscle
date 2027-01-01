# MSA Muscle

Read Arabic books with every word explained. Works offline once a book is loaded.

- `src/` the app: React and TypeScript. Books, settings and your place are kept in the browser's own storage.
- `src/prep/` prepares a PDF, a scan or pasted text on the device: reads the PDF, repairs its text, adds tashkil and word details.
- `src/prep/scan.ts` reads scans: it removes the tashkil from the picture, reads the page four ways, and lets the dictionary settle where they differ.
- `src/prep/photo.ts` makes a photo of a page look like a scan: it cuts the page out, evens the light and straightens the lines. `src/Photos.tsx` is the screen for taking and ordering the photos, and `src/prep/shot.ts` opens them.
- `src/useRough.ts` makes rough English for books that came without any: `src/rough.ts` cuts the text into sentences, and `src/prep/english-worker.ts` translates them on the device. It stays on that device and is neither synced nor backed up.
- `src/tools/` holds the dictionary, the tashkil model and the letters for scans (`letters.bin` is `ara` from tesseract-ocr/tessdata_fast, `letters2.bin` from npm's @tesseract.js-data/ara 4.0.0_best_int), fetched once by the app. The three `english-*.bin` files are Mozilla's `ar-en` base-memory model for Firefox, `retrain_base-memory_X9fDxFreTOCslPKzb1CXTg` in its [model list](https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json). `scripts/pdf-worker.mjs` puts a changed pdf.js there on `npm install`.
- `src/prep/quran.ts` turns Quran spelling into the spelling that the dictionary knows. The page still shows the word as it was written. Its twin is `prepare/quran.py`, and `python prepare/quran.py` checks that both agree on the examples in `prepare/quran.json`.
- `prepare/` turns a plain text into a prepared book. Run it on a computer, once per book.
- `src/saved.ts` holds the words you save and decides when each one comes back.
- `src/account.ts` signs in with Google and says when to sync, `src/sync.ts` keeps the device and the account the same, and `supabase/schema.sql` has the table and the rules on the server. Each person can only reach their own rows.
- `src/speech.ts` reads words and sentences aloud with the Arabic voice of the device.
- `src/fixes.ts` lays the words you corrected over the text of a book. The book itself stays as it was.
- `src/sample.json` is the short story on the welcome screen. `npx vite-node prepare/sample.ts` makes it again after a change to the story or the dictionary.
- `src/meaning.ts`: what a word says as it stands, "he went" where the dictionary has "go"
- `src/edits.ts` does the same for English that you wrote or pasted over the rough English (`src/EditEnglish.tsx`). It belongs to words, not pages, and is synced and backed up.
- `src/backup.ts` puts books, places, bookmarks, words and settings in one file, and brings them back without removing anything newer.
- `src/pages.ts` cuts a book into pages.
- `src/english.ts` picks the English of one page. A translated chapter in a book file has `titleEn` and, for each paragraph, its sentences with the word each starts at (`english`). The same can come in a small file of its own (`EnglishFile` in `src/book.ts`), which is added to a book that is already on the device.
- `src/roots.txt` gives each root a short meaning. `prepare/roots.py` makes it from `prepare/roots.txt`, written by hand, and the dictionary.
- `e2e/` holds the tests in Chrome, with a small book of three hadith. `read.mjs` opens the built app in Chrome at phone and computer sizes, online and offline.

## Run

```
npm install
npm run dev
npm test
npm run build && node e2e/read.mjs
node e2e/review.mjs
node e2e/quran.mjs
node e2e/correct.mjs
node e2e/listen.mjs
VITE_SUPABASE_URL=https://sync.test VITE_SUPABASE_ANON_KEY=test npm run build && node e2e/sync.mjs
node e2e/import.mjs path/to/text.pdf path/to/scan.pdf
```

## Prepare a book

```
pip install -r prepare/requirements.txt
python prepare/raheeq.fixes.py fixes.json
python prepare/prepare.py book.txt book.json --db camel_morph_msa_v1.0.db --fixes fixes.json
```

`camel_morph_msa_v1.0.db` comes from https://github.com/CAMeL-Lab/camel_morph
(`official_releases/lrec-coling2024_release/databases/camel-morph-msa/`).
`python prepare/compact.py camel_morph_msa_v1.0.db fixes.json src/tools/words.bin` makes the app's own dictionary from the same file.
`prepare/parity.py` checks that the app and `prepare.py` explain words alike.
`prepare/classical.fixes.py fixes.json all.json` adds corrections found in older works; build `words.bin` from `all.json`.
In the text, `## ` starts a part of the book, `# ` a chapter and `### ` a smaller heading.
Prepared books are not part of the app or this repository: load them with "Add a book file".

## Credits

Tashkil: CATT (Apache 2.0), made smaller for the browser. PDF reading: pdf.js (Apache 2.0). Scan reading: Tesseract and its Arabic letters (Apache 2.0). Rough English: the [Firefox translation model](https://github.com/mozilla/firefox-translations-models) and [Bergamot Translator](https://github.com/browsermt/bergamot-translator) (MPL 2.0). Model engine: ONNX Runtime Web (MIT). Word data: Camel Morph MSA, CAMeL Lab (CC BY 4.0). Font: Scheherazade New (OFL).
