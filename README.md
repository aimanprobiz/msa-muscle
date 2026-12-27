# MSA Muscle

Read Arabic books with every word explained. Works offline once a book is loaded.

- `src/` the app: React and TypeScript. Books, settings and your place are kept in the browser's own storage.
- `prepare/` turns a plain text into a prepared book. Run it on a computer, once per book.
- `e2e/read.mjs` opens the built app in Chrome at phone and computer sizes, online and offline.

## Run

```
npm install
npm run dev
npm test
npm run build && node e2e/read.mjs path/to/book.json
```

## Prepare a book

```
pip install -r prepare/requirements.txt
python prepare/raheeq.fixes.py fixes.json
python prepare/prepare.py book.txt book.json --db camel_morph_msa_v1.0.db --fixes fixes.json
```

`camel_morph_msa_v1.0.db` comes from https://github.com/CAMeL-Lab/camel_morph
(`official_releases/lrec-coling2024_release/databases/camel-morph-msa/`).
Prepared books are not part of the app or this repository: load them with "Add a book file".

## Credits

Tashkil: CATT (Apache 2.0). Word data: Camel Morph MSA, CAMeL Lab (CC BY 4.0). Font: Scheherazade New (OFL).
