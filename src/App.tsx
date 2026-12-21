import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveTab, ArabicFontFamily, ReaderPrefs } from './types';
import { useVocabStore } from './hooks/useVocabStore';
import { usePassages } from './hooks/usePassages';
import { useAuth } from './hooks/useAuth';
import { fetchCloudPrefs, upsertCloudPrefs } from './services/cloudSync';
import {
  buildExportJson,
  DEFAULT_PREFS,
  loadReaderPrefs,
  parseImportJson,
  saveReaderPrefs,
} from './utils/storage';
import { sortVocabWords, type VocabSortOption } from './utils/vocabSort';
import { Navbar } from './components/layout/Navbar';
import type { SyncBadgeStatus } from './components/auth/AccountMenu';
import {
  BackupInfoModal,
  type BackupModalMode,
} from './components/layout/BackupInfoModal';
import { AudioHelpModal } from './components/layout/AudioHelpModal';
import { AuthModal } from './components/auth/AuthModal';
import { ReaderWorkspace } from './components/reader/ReaderWorkspace';
import { RootNotebook } from './components/notebook/RootNotebook';
import { FlashcardDeck } from './components/drills/FlashcardDeck';

interface NavSnapshot {
  tab: ActiveTab;
  passageId: string;
  wordKey: string | null;
  cardId: string | null;
  backupMode: BackupModalMode;
  audioHelp: boolean;
  authModalOpen: boolean;
  settingsOpen: boolean;
  passageModalOpen: boolean;
  passageModalMode: 'new' | 'edit' | null;
  allCardsOpen: boolean;
}

const VALID_TABS: ActiveTab[] = ['reader', 'notebook', 'drills'];

function parseNavFromUrl(fallbackPassageId: string): NavSnapshot {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab') as ActiveTab | null;
  const tab: ActiveTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'reader';
  const passageId = params.get('passage') || fallbackPassageId;
  const wordKey = params.get('word') || null;
  const cardId = params.get('card') || null;
  const rawBackup = params.get('backup');
  const backupMode: BackupModalMode =
    rawBackup === 'export' || rawBackup === 'import' ? rawBackup : null;
  const audioHelp = params.get('audioHelp') === '1';
  const authModalOpen = params.get('authModal') === '1';
  const settingsOpen = params.get('settings') === '1';
  const rawPassageModal = params.get('passageModal');
  const passageModalMode: 'new' | 'edit' | null =
    rawPassageModal === 'new' || rawPassageModal === 'edit' ? rawPassageModal : null;
  const allCardsOpen = params.get('allCards') === '1';

  return {
    tab,
    passageId,
    wordKey,
    cardId,
    backupMode,
    audioHelp,
    authModalOpen,
    settingsOpen,
    passageModalOpen: passageModalMode !== null,
    passageModalMode,
    allCardsOpen,
  };
}

function buildUrlFromSnapshot(snap: NavSnapshot): string {
  const params = new URLSearchParams();
  if (snap.tab !== 'reader') params.set('tab', snap.tab);
  if (snap.passageId) params.set('passage', snap.passageId);
  if (snap.wordKey) params.set('word', snap.wordKey);
  if (snap.cardId) params.set('card', snap.cardId);
  if (snap.backupMode) params.set('backup', snap.backupMode);
  if (snap.audioHelp) params.set('audioHelp', '1');
  if (snap.authModalOpen) params.set('authModal', '1');
  if (snap.settingsOpen) params.set('settings', '1');
  if (snap.passageModalOpen && snap.passageModalMode) {
    params.set('passageModal', snap.passageModalMode);
  }
  if (snap.allCardsOpen) params.set('allCards', '1');

  const query = params.toString();
  return `${window.location.pathname}${query ? `?${query}` : ''}`;
}

function sanitizeDownloadFileName(rawName?: string): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fallbackBase = `msa-muscle-backup-${dateStamp}`;
  const trimmed = (rawName ?? '').trim().replace(/\.json$/i, '');
  const cleaned = trimmed
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const finalBase = cleaned || fallbackBase;
  return `${finalBase}.json`;
}

export function App() {
  const initialPrefs = loadReaderPrefs();
  const auth = useAuth();

  const {
    words,
    wordByNormalizedKey,
    upsertWord,
    deleteWord,
    markWordReviewed,
    importWords,
  } = useVocabStore(auth.user?.id);

  const [vocabSortBy, setVocabSortBy] = useState<VocabSortOption>('recent');
  const orderedVocabWords = useMemo(
    () => sortVocabWords(words, vocabSortBy),
    [words, vocabSortBy]
  );

  const {
    passages,
    activePassage,
    selectPassage,
    addPassage,
    updatePassage,
    movePassage,
    reorderPassages,
    deletePassage,
    importPassages,
  } = usePassages(auth.user?.id);

  const initialNav = parseNavFromUrl(activePassage.id);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialNav.tab);
  const [highlightedWordKey, setHighlightedWordKey] = useState<string | null>(
    initialNav.wordKey
  );
  const [activeCardId, setActiveCardId] = useState<string | null>(
    initialNav.cardId
  );
  const [passageModalMode, setPassageModalMode] = useState<'new' | 'edit' | null>(
    initialNav.passageModalMode
  );
  const [allCardsOpen, setAllCardsOpen] = useState<boolean>(
    initialNav.allCardsOpen
  );

  const [showHarakat, setShowHarakat] = useState<boolean>(
    initialPrefs.showHarakat
  );
  const [showTranslation, setShowTranslation] = useState<boolean>(
    initialPrefs.showTranslation
  );
  const [fontSize, setFontSize] = useState<number>(initialPrefs.fontSize);
  const [uiFontSize, setUiFontSize] = useState<number>(initialPrefs.uiFontSize);
  const [fontFamily, setFontFamily] = useState<ArabicFontFamily>(
    initialPrefs.fontFamily
  );
  const [backupModalMode, setBackupModalMode] = useState<BackupModalMode>(
    initialNav.backupMode
  );
  const [isAudioHelpOpen, setIsAudioHelpOpen] = useState<boolean>(
    initialNav.audioHelp
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(
    initialNav.authModalOpen
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(
    initialNav.settingsOpen
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('msa_muscle_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncError, setSyncError] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const bannerTimeoutRef = useRef<number | null>(null);
  const isPoppingRef = useRef<boolean>(false);
  const prefsHydratedForUserRef = useRef<string | null>(null);
  const prefsRef = useRef<ReaderPrefs>({
    showHarakat,
    showTranslation,
    fontSize,
    uiFontSize,
    fontFamily,
  });
  prefsRef.current = {
    showHarakat,
    showTranslation,
    fontSize,
    uiFontSize,
    fontFamily,
  };

  const currentSnapshotRef = useRef<NavSnapshot>({
    tab: activeTab,
    passageId: activePassage.id,
    wordKey: highlightedWordKey,
    cardId: activeCardId,
    backupMode: backupModalMode,
    audioHelp: isAudioHelpOpen,
    authModalOpen: isAuthModalOpen,
    settingsOpen: isSettingsOpen,
    passageModalOpen: passageModalMode !== null,
    passageModalMode,
    allCardsOpen,
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    currentSnapshotRef.current = {
      tab: activeTab,
      passageId: activePassage.id,
      wordKey: highlightedWordKey,
      cardId: activeCardId,
      backupMode: backupModalMode,
      audioHelp: isAudioHelpOpen,
      authModalOpen: isAuthModalOpen,
      settingsOpen: isSettingsOpen,
      passageModalOpen: passageModalMode !== null,
      passageModalMode,
      allCardsOpen,
    };
  }, [
    activeTab,
    activePassage.id,
    highlightedWordKey,
    activeCardId,
    backupModalMode,
    isAudioHelpOpen,
    isAuthModalOpen,
    isSettingsOpen,
    passageModalMode,
    allCardsOpen,
  ]);

  const commitNavChange = useCallback(
    (
      updater: (prev: NavSnapshot) => NavSnapshot,
      mode: 'push' | 'replace' = 'push'
    ) => {
      const prev = currentSnapshotRef.current;
      const next = updater(prev);
      const prevUrl = buildUrlFromSnapshot(prev);
      const nextUrl = buildUrlFromSnapshot(next);

      currentSnapshotRef.current = next;
      setActiveTab(next.tab);
      setHighlightedWordKey(next.wordKey);
      setActiveCardId(next.cardId);
      setBackupModalMode(next.backupMode);
      setIsAudioHelpOpen(next.audioHelp);
      setIsAuthModalOpen(next.authModalOpen);
      setIsSettingsOpen(next.settingsOpen);
      setPassageModalMode(next.passageModalOpen ? next.passageModalMode : null);
      setAllCardsOpen(next.allCardsOpen);

      if (next.passageId && next.passageId !== prev.passageId) {
        selectPassage(next.passageId);
      }

      if (prevUrl !== nextUrl && !isPoppingRef.current) {
        if (mode === 'push') {
          window.history.pushState({ nav: next }, '', nextUrl);
        } else {
          window.history.replaceState({ nav: next }, '', nextUrl);
        }
      }
    },
    [selectPassage]
  );

  useEffect(() => {
    const startSnap = currentSnapshotRef.current;
    const startUrl = buildUrlFromSnapshot(startSnap);
    if (!window.history.state || !window.history.state.nav) {
      const rootSnap: NavSnapshot = {
        tab: 'reader',
        passageId: passages[0]?.id ?? activePassage.id,
        wordKey: null,
        cardId: null,
        backupMode: null,
        audioHelp: false,
        authModalOpen: false,
        settingsOpen: false,
        passageModalOpen: false,
        passageModalMode: null,
        allCardsOpen: false,
      };
      const rootUrl = buildUrlFromSnapshot(rootSnap);
      if (rootUrl !== startUrl) {
        window.history.replaceState({ nav: rootSnap }, '', rootUrl);
        window.history.pushState({ nav: startSnap }, '', startUrl);
      } else {
        window.history.replaceState({ nav: startSnap }, '', startUrl);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handlePopState = () => {
      isPoppingRef.current = true;
      const snap = parseNavFromUrl(activePassage.id);
      currentSnapshotRef.current = snap;
      setActiveTab(snap.tab);
      setHighlightedWordKey(snap.wordKey);
      setActiveCardId(snap.cardId);
      setBackupModalMode(snap.backupMode);
      setIsAudioHelpOpen(snap.audioHelp);
      setIsAuthModalOpen(snap.authModalOpen);
      setIsSettingsOpen(snap.settingsOpen);
      setPassageModalMode(snap.passageModalOpen ? snap.passageModalMode : null);
      setAllCardsOpen(snap.allCardsOpen);
      if (snap.passageId && snap.passageId !== activePassage.id) {
        selectPassage(snap.passageId);
      }
      requestAnimationFrame(() => {
        isPoppingRef.current = false;
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activePassage.id, selectPassage]);

  useEffect(() => {
    saveReaderPrefs({
      showHarakat,
      showTranslation,
      fontSize,
      uiFontSize,
      fontFamily,
    });
  }, [showHarakat, showTranslation, fontSize, uiFontSize, fontFamily]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${uiFontSize}px`;
  }, [uiFontSize]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('msa_muscle_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

  useEffect(() => {
    return () => {
      if (bannerTimeoutRef.current !== null) {
        window.clearTimeout(bannerTimeoutRef.current);
      }
    };
  }, []);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    if (bannerTimeoutRef.current !== null) {
      window.clearTimeout(bannerTimeoutRef.current);
    }
    setStatusBanner({ type, message });
    bannerTimeoutRef.current = window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.message === message ? null : prev));
      bannerTimeoutRef.current = null;
    }, 3500);
  }, []);

  const activeUserId = auth.user?.id ?? null;

  useEffect(() => {
    if (!activeUserId) {
      prefsHydratedForUserRef.current = null;
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const cloudPrefs = await fetchCloudPrefs(activeUserId);
        if (cancelled) return;
        if (cloudPrefs) {
          if (typeof cloudPrefs.showHarakat === 'boolean') {
            setShowHarakat(cloudPrefs.showHarakat);
          }
          if (typeof cloudPrefs.showTranslation === 'boolean') {
            setShowTranslation(cloudPrefs.showTranslation);
          }
          if (typeof cloudPrefs.fontSize === 'number') {
            setFontSize(cloudPrefs.fontSize);
          }
          if (typeof cloudPrefs.uiFontSize === 'number') {
            setUiFontSize(cloudPrefs.uiFontSize);
          }
          if (cloudPrefs.fontFamily === 'naskh' || cloudPrefs.fontFamily === 'sans') {
            setFontFamily(cloudPrefs.fontFamily);
          }
        } else {
          await upsertCloudPrefs(activeUserId, prefsRef.current);
        }
        if (!cancelled) {
          prefsHydratedForUserRef.current = activeUserId;
          setSyncError(false);
        }
      } catch {
        if (!cancelled) setSyncError(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId || prefsHydratedForUserRef.current !== activeUserId) {
      return;
    }
    if (!isOnline) return;

    void upsertCloudPrefs(activeUserId, {
      showHarakat,
      showTranslation,
      fontSize,
      uiFontSize,
      fontFamily,
    })
      .then(() => setSyncError(false))
      .catch(() => setSyncError(true));
  }, [
    activeUserId,
    isOnline,
    showHarakat,
    showTranslation,
    fontSize,
    uiFontSize,
    fontFamily,
  ]);

  const prevUserIdRef = useRef<string | null>(activeUserId);
  useEffect(() => {
    if (prevUserIdRef.current !== activeUserId) {
      prevUserIdRef.current = activeUserId;
      if (activeUserId) {
        commitNavChange((prev) => ({ ...prev, authModalOpen: false }), 'replace');
        showNotice('success', `Signed in as ${auth.user?.email ?? 'Google account'}.`);
      }
    }
  }, [activeUserId, auth.user?.email, commitNavChange, showNotice]);

  const syncStatus: SyncBadgeStatus = !activeUserId
    ? 'guest'
    : !isOnline
    ? 'offline'
    : auth.isSubmitting
    ? 'syncing'
    : syncError
    ? 'error'
    : 'synced';

  const handleResetDefaults = () => {
    setShowHarakat(DEFAULT_PREFS.showHarakat);
    setShowTranslation(DEFAULT_PREFS.showTranslation);
    setFontSize(DEFAULT_PREFS.fontSize);
    setUiFontSize(DEFAULT_PREFS.uiFontSize);
    setFontFamily(DEFAULT_PREFS.fontFamily);
    setIsDark(false);
    try {
      window.localStorage.setItem('msa_muscle_theme', 'light');
    } catch {
      // Ignore
    }
  };

  const handleTabChange = (tab: ActiveTab) => {
    commitNavChange((prev) => ({
      ...prev,
      tab,
      backupMode: null,
      audioHelp: false,
      authModalOpen: false,
      settingsOpen: false,
      passageModalOpen: false,
      passageModalMode: null,
      allCardsOpen: tab === 'drills' ? prev.allCardsOpen : false,
    }));
  };

  const handleSelectPassageNav = (id: string) => {
    commitNavChange((prev) => ({
      ...prev,
      passageId: id,
      wordKey: null,
    }));
  };

  const handleWordKeyNav = (wordKey: string | null) => {
    commitNavChange((prev) => ({
      ...prev,
      wordKey,
    }));
  };

  const handleActiveCardChange = useCallback(
    (cardId: string | null) => {
      commitNavChange(
        (prev) => ({
          ...prev,
          cardId,
        }),
        'replace'
      );
    },
    [commitNavChange]
  );

  const handlePassageModalChange = (mode: 'new' | 'edit' | null) => {
    commitNavChange((prev) => ({
      ...prev,
      passageModalOpen: mode !== null,
      passageModalMode: mode,
    }));
  };

  const handleBackupModalChange = (mode: BackupModalMode) => {
    commitNavChange((prev) => ({
      ...prev,
      backupMode: mode,
    }));
  };

  const handleAudioHelpChange = (open: boolean) => {
    commitNavChange((prev) => ({
      ...prev,
      audioHelp: open,
    }));
  };

  const handleAuthModalChange = (open: boolean) => {
    if (!open) auth.clearError();
    commitNavChange((prev) => ({
      ...prev,
      authModalOpen: open,
    }));
  };

  const handleSettingsOpenChange = useCallback(
    (open: boolean) => {
      commitNavChange((prev) => ({
        ...prev,
        settingsOpen: open,
      }));
    },
    [commitNavChange]
  );

  const handleSignOut = async () => {
    await auth.signOut();
    showNotice('success', 'Signed out. Local data remains available.');
  };

  const handleAllCardsChange = (open: boolean) => {
    commitNavChange((prev) => ({
      ...prev,
      allCardsOpen: open,
    }));
  };

  const handleJumpToPassage = (passageId: string, normalizedKey: string) => {
    commitNavChange((prev) => ({
      ...prev,
      tab: 'reader',
      passageId,
      wordKey: normalizedKey,
      backupMode: null,
      audioHelp: false,
      authModalOpen: false,
      settingsOpen: false,
      passageModalOpen: false,
      passageModalMode: null,
    }));
  };

  const handleExportJson = (customFileName?: string) => {
    const json = buildExportJson(words, passages);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const finalFileName = sanitizeDownloadFileName(customFileName);
    a.href = url;
    a.download = finalFileName;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(
      'success',
      `Exported ${words.length} saved words and ${passages.length} passages as ${finalFileName}.`
    );
  };

  const handleImportFile = async (file: File) => {
    try {
      const content = await file.text();
      const result = parseImportJson(content);
      if (!result.ok || !result.words) {
        showNotice('error', result.error ?? 'Import failed.');
        return;
      }

      importWords(result.words, 'merge');
      if (result.passages && result.passages.length > 0) {
        importPassages(result.passages);
      }

      handleBackupModalChange(null);
      showNotice(
        'success',
        `Imported ${result.words.length} words and ${result.passages?.length ?? 0} passages.`
      );
    } catch {
      showNotice('error', 'Could not read the selected file.');
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        showHarakat={showHarakat}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        uiFontSize={uiFontSize}
        onUiFontSizeChange={setUiFontSize}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onResetDefaults={handleResetDefaults}
        wordCount={words.length}
        onOpenExportModal={() => handleBackupModalChange('export')}
        onOpenImportModal={() => handleBackupModalChange('import')}
        user={auth.user}
        authLoading={auth.isLoading}
        authSubmitting={auth.isSubmitting}
        onOpenAuthModal={() => handleAuthModalChange(true)}
        onSignOut={handleSignOut}
        syncStatus={syncStatus}
        settingsOpen={isSettingsOpen}
        onSettingsOpenChange={handleSettingsOpenChange}
      />

      {statusBanner && (
        <div className="mx-auto max-w-6xl px-4 pt-4">
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
              statusBanner.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span>{statusBanner.message}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="ml-4 text-[11px] opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {activeTab === 'reader' && (
          <ReaderWorkspace
            passages={passages}
            activePassage={activePassage}
            onSelectPassage={handleSelectPassageNav}
            onAddPassage={addPassage}
            onUpdatePassage={updatePassage}
            onMovePassage={movePassage}
            onReorderPassages={reorderPassages}
            onDeletePassage={deletePassage}
            showHarakat={showHarakat}
            onToggleHarakat={() => setShowHarakat((h) => !h)}
            showTranslation={showTranslation}
            onToggleTranslation={() => setShowTranslation((t) => !t)}
            fontSize={fontSize}
            onFontSizeChange={setFontSize}
            fontFamily={fontFamily}
            onFontFamilyChange={setFontFamily}
            wordByNormalizedKey={wordByNormalizedKey}
            onSaveWord={upsertWord}
            onDeleteWord={deleteWord}
            highlightedNormalizedKey={highlightedWordKey}
            onSelectWordKey={handleWordKeyNav}
            onJumpToPassage={handleJumpToPassage}
            passageModalMode={passageModalMode}
            onPassageModalModeChange={handlePassageModalChange}
          />
        )}

        {activeTab === 'notebook' && (
          <RootNotebook
            words={orderedVocabWords}
            sortBy={vocabSortBy}
            onChangeSort={setVocabSortBy}
            showHarakat={showHarakat}
            onSaveWord={upsertWord}
            onDeleteWord={deleteWord}
            passages={passages}
            onJumpToPassage={handleJumpToPassage}
          />
        )}

        {activeTab === 'drills' && (
          <FlashcardDeck
            words={orderedVocabWords}
            showHarakat={showHarakat}
            onMarkReviewed={(id, knewIt) => markWordReviewed(id, knewIt)}
            onSaveWord={upsertWord}
            onDeleteWord={deleteWord}
            onNoArabicVoice={() => handleAudioHelpChange(true)}
            activeCardId={activeCardId}
            onActiveCardChange={handleActiveCardChange}
            showAllCardsList={allCardsOpen}
            onShowAllCardsListChange={handleAllCardsChange}
          />
        )}
      </main>

      <BackupInfoModal
        mode={backupModalMode}
        onClose={() => handleBackupModalChange(null)}
        onConfirmExport={handleExportJson}
        onSelectImportFile={handleImportFile}
      />

      <AudioHelpModal
        isOpen={isAudioHelpOpen}
        onClose={() => handleAudioHelpChange(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => handleAuthModalChange(false)}
        onSignInGoogle={auth.signInWithGoogle}
        isSubmitting={auth.isSubmitting}
        isConfigured={auth.isConfigured}
        error={auth.error}
        onClearError={auth.clearError}
      />
    </div>
  );
}

export default App;
