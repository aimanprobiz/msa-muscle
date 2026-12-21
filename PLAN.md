# PLAN.md — MSA Muscle Account Sign-In & Cloud Sync

## 1. Problem, User & Scope Boundaries

### Primary Outcome
Allow learners using MSA Muscle to sign in with a free Google OAuth account so their saved vocabulary (SavedWord), reading passages (Passage), and display/reading preferences (ReaderPrefs) persist in the cloud and stay available across devices and browser resets.

### Scope Boundaries
- In Scope:
  - Guest-first / offline-first usage backed by localStorage without requiring an account.
  - Google OAuth sign-in and sign-out (avoiding email magic-link rate limits and SMTP setup for initial testing).
  - User-scoped cloud persistence for words, passages, and prefs (Supabase Free tier with Row-Level Security).
  - Merging local guest data into the user's account upon sign-in while preserving deduplication and timestamp rules.
  - Retaining existing localStorage persistence and JSON export/import backup (src/utils/storage.ts and BackupInfoModal.tsx).
- Out of Scope (for initial milestones):
  - Custom backend servers or paid cloud tiers.
  - Email magic links or passwordless email templates/SMTP setup.
  - Multi-user sharing, public decks, or real-time collaborative editing.

## 2. User Flows, States & Data Contracts

### Key User Journeys
1. Guest / Offline Mode: User opens the app and uses Reader, Vocab, and Flashcards immediately via localStorage. Sign-in remains accessible from the header or Settings without blocking core reading/training flows.
2. Sign In & Local-to-Cloud Merge: User chooses Continue with Google, completes OAuth, and returns to the app. The app loads the user's cloud data, merges any local guest words and passages not already present in the cloud, pushes local additions/newer edits up, and keeps localStorage updated as an offline cache.
3. Ongoing Mutations & Reviews: Creating/editing/deleting words, marking flashcards reviewed (reviewCount, lastReviewedAt, nextReviewAt), adding/editing/deleting passages, and changing ReaderPrefs update UI state immediately and sync to the user's account.
4. Sign Out: Ends the authenticated session and returns to guest/local behavior safely without exposing another user's cloud rows on a shared browser.

### Screen & Sync States
- Session Restoring / Auth Loading: Non-intrusive loading state on startup while checking session state so tabs and URL state do not jump unexpectedly.
- Auth Modal States: Idle (Google sign-in button + guest note), loading/redirecting, and error state with clear retry guidance.
- Sync Status & Errors: Lightweight status indicator (synced, syncing, offline / pending, or error) and a dismissible notice if a cloud write fails, while keeping local state intact.
- Empty Account State: Clean empty states for new accounts with zero words/passages, plus easy access to sample passages (src/data/sampleTexts.ts).

### Data & Sync Contract
All cloud records are scoped to user_id (auth.uid()):
- SavedWord (user_words): Deduplicated by normalizedKey; compare updatedAt for word updates and preserve review progress (reviewCount, lastReviewedAt, nextReviewAt).
- Passage (user_passages): Matched by id; compare lastOpenedAt / createdAt when merging local and cloud passages.
- ReaderPrefs (user_prefs): Single per-user record covering showHarakat, showTranslation, fontSize, uiFontSize, and fontFamily.

## 3. Architecture Boundaries & Proposed Folder Structure

msa-muscle/
├── PLAN.md
├── index.html
├── package.json
├── vercel.json
└── src/
    ├── components/
    │   ├── auth/
    │   │   ├── AccountMenu.tsx
    │   │   └── AuthModal.tsx
    │   ├── drills/
    │   │   └── FlashcardDeck.tsx
    │   ├── layout/
    │   │   ├── AudioHelpModal.tsx
    │   │   ├── BackupInfoModal.tsx
    │   │   ├── FontControls.tsx
    │   │   └── Navbar.tsx
    │   ├── notebook/
    │   │   ├── RootFamilyCard.tsx
    │   │   └── RootNotebook.tsx
    │   └── reader/
    │       ├── InteractiveWord.tsx
    │       ├── ReaderWorkspace.tsx
    │       ├── TextInputModal.tsx
    │       └── WordInspector.tsx
    ├── data/
    │   └── sampleTexts.ts
    ├── hooks/
    │   ├── useAuth.ts
    │   ├── usePassages.ts
    │   └── useVocabStore.ts
    ├── services/
    │   ├── cloudSync.ts
    │   └── supabaseClient.ts
    ├── types/
    │   └── index.ts
    ├── utils/
    │   ├── arabicText.ts
    │   ├── speech.ts
    │   └── storage.ts
    ├── App.css
    ├── App.tsx
    ├── index.css
    └── main.tsx

## 4. Vertical Build Sequence & Handoff

### Milestone 1 — Google OAuth & Account Shell
- Add src/services/supabaseClient.ts, src/hooks/useAuth.ts, src/components/auth/AuthModal.tsx, and src/components/auth/AccountMenu.tsx.
- Wire URL-driven modal state (authModal, settings) and PWA viewport/safe-area polish.

### Milestone 2 — Words & Passages Cloud Sync + Merge
- Add user-scoped tables/RLS policies and src/services/cloudSync.ts, then connect useVocabStore and usePassages.

### Milestone 3 — Preferences Sync, Offline Polish & Edge Cases
- Sync ReaderPrefs, surface sync/offline status feedback, and verify back/forward navigation and JSON export/import.

