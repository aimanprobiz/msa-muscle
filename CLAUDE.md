# MSA Muscle

A reading app for Arabic books, where every word can be tapped. React and TypeScript, built with Vite, hosted on Vercel. Books, words and settings live in the browser (IndexedDB). With a Google sign-in they are also copied to Supabase (`src/sync.ts`), which is the only server. The app must keep working without it. See README.md for what each file does.

## Commands

- `npm install`, then `npm run dev`
- `npm test`: unit tests. `npm run build`: type check and build.
- `node e2e/read.mjs` (also `review`, `english`, `quran`, `correct`, `listen`, `scan`, `photo`, `rough`, `sync`): tests in Chrome of the last build, so build first. `CHROME=` names another browser.
- To run several of them at once, start one `npx vite preview --port 4300` and set `APP=http://localhost:4300/` for each.
- `python prepare/quran.py`: checks the Python side of the Quran spelling rules.

## Rules

- A push to `main` goes live on msa-muscle.vercel.app. Work on a branch, and get the owner's yes before it goes to `main`.
- The word rules exist twice: `src/prep/` in the app and `prepare/` in Python. Change both. `arabic.ts` and `words.ts` match `prepare.py`, `chain.ts` matches `chain.py`, `quran.ts` matches `quran.py`.
- What people have on their devices must keep working. Add to the shapes in `src/book.ts`, `src/store.ts` and `src/saved.ts`, and don't rename or remove. Anything new that is stored also goes in the backup (`src/backup.ts`), unless the device can make it again, like counted pages and rough English.
- All writes go through `write` in `src/store.ts`, which notes what sync has to send. Something new that is stored needs a place in `synced` there and in `merge` in `src/sync.ts`.
- `supabase/schema.sql` is what the Supabase project has. A change needs a migration there too, and old versions of the app must keep working with it.
- `wordId` in `src/saved.ts` is made from the lemma. A change to how lemmas are written cuts saved words off from their books.
- Quran text is shown as it was written. Only the lookup uses today's spelling.

## Traps

- `src/Reader.tsx` is the most delicate file: layout, page turning, the word card and the saved place meet there. Keep changes small and run `e2e/read.mjs`.
- On Windows, files can have `\r\n` line endings, so split on `/\r?\n/`.
- `e2e/sync.mjs` needs a build with `VITE_SUPABASE_URL=https://sync.test VITE_SUPABASE_ANON_KEY=test`. Without the two, the build has no sign-in. The real ones are in the settings of the Vercel project.
- `prepare/parity.test.ts` is skipped unless `prepare/parity.py` has made its file.
- The repository is public. No keys, and no books that others own.
