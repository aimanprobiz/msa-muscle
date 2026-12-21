import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BookOpen,
  Library,
  Layers,
  Download,
  Upload,
  Sun,
  Moon,
  Dumbbell,
  UserCircle2,
  Minus,
  Plus,
  Type,
  RotateCcw,
  X,
  LogOut,
  UserCheck,
  WifiOff,
  AlertCircle,
  Check,
  Loader2,
} from 'lucide-react';
import type { ActiveTab, ArabicFontFamily } from '../../types';
import { stripHarakat } from '../../utils/arabicText';
import type { SyncBadgeStatus } from '../auth/AccountMenu';

const SAMPLE_ARABIC_VOWELEDS = 'الْعِلْمُ نُورٌ وَالْقِرَاءَةُ مِفْتَاحُ الْفَهْمِ';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.5-1.14 2.77-2.4 3.62v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.26v3.11A11.99 11.99 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.26A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.02-3.11Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.26 6.61l4.02 3.11c.95-2.85 3.6-4.97 6.72-4.97Z"
    />
  </svg>
);

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  showHarakat: boolean;
  fontSize: number;
  onFontSizeChange: (next: number) => void;
  uiFontSize: number;
  onUiFontSizeChange: (next: number) => void;
  fontFamily: ArabicFontFamily;
  onFontFamilyChange: (next: ArabicFontFamily) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onResetDefaults: () => void;
  wordCount: number;
  onOpenExportModal: () => void;
  onOpenImportModal: () => void;
  user: User | null;
  authLoading: boolean;
  authSubmitting: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => Promise<void>;
  syncStatus: SyncBadgeStatus;
  settingsOpen: boolean;
  onSettingsOpenChange: (open: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  showHarakat,
  fontSize,
  onFontSizeChange,
  uiFontSize,
  onUiFontSizeChange,
  fontFamily,
  onFontFamilyChange,
  isDark,
  onToggleTheme,
  onResetDefaults,
  wordCount,
  onOpenExportModal,
  onOpenImportModal,
  user,
  authLoading,
  authSubmitting,
  onOpenAuthModal,
  onSignOut,
  syncStatus,
  settingsOpen,
  onSettingsOpenChange,
}) => {
  const lastScrollYRef = useRef<number>(0);
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [showStyleSample, setShowStyleSample] = useState<boolean>(false);
  const [showSizeSample, setShowSizeSample] = useState<boolean>(false);

  useEffect(() => {
    if (!settingsOpen) {
      setShowStyleSample(false);
      setShowSizeSample(false);
      setConfirmResetOpen(false);
    }
  }, [settingsOpen]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const threshold = 12;

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollYRef.current;

      if (currentY <= 24) {
        setIsVisible(true);
        lastScrollYRef.current = currentY;
        return;
      }

      if (delta > threshold) {
        setIsVisible(false);
        lastScrollYRef.current = currentY;
      } else if (delta < -threshold) {
        setIsVisible(true);
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmResetOpen) {
          setConfirmResetOpen(false);
        } else {
          onSettingsOpenChange(false);
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen, confirmResetOpen, onSettingsOpenChange]);

  const decreaseArabicSize = () => {
    setShowSizeSample(true);
    onFontSizeChange(Math.max(20, fontSize - 2));
  };

  const increaseArabicSize = () => {
    setShowSizeSample(true);
    onFontSizeChange(Math.min(56, fontSize + 2));
  };

  const decreaseUiSize = () => onUiFontSizeChange(Math.max(14, uiFontSize - 1));
  const increaseUiSize = () => onUiFontSizeChange(Math.min(22, uiFontSize + 1));

  const sampleArabicText = showHarakat
    ? SAMPLE_ARABIC_VOWELEDS
    : stripHarakat(SAMPLE_ARABIC_VOWELEDS);
  const arabicFontClass =
    fontFamily === 'sans' ? 'font-arabic-sans' : 'font-arabic-naskh';

  const statusDotClass = !user
    ? null
    : syncStatus === 'offline'
    ? 'bg-amber-500'
    : syncStatus === 'error'
    ? 'bg-rose-500'
    : 'bg-emerald-500';

  const userDisplayName =
    user &&
    typeof user.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : 'Google Account';

  return (
    <>
      <header
        className={`sticky top-0 z-30 border-b border-stone-200 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur transition-transform duration-200 ease-out dark:border-slate-800 dark:bg-slate-950/90 ${
          isVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onTabChange('reader')}
              className="flex min-w-0 select-none items-center gap-2.5 text-left transition hover:opacity-80"
            >
              <div className="flex shrink-0 items-center justify-center text-slate-900 dark:text-slate-100">
                <Dumbbell className="h-9 w-9 sm:h-10 sm:w-10" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-slate-100">
                  MSA Muscle
                </h1>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  Offline Active Reader &amp; Root Trainer
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSettingsOpenChange(true)}
              aria-expanded={settingsOpen}
              aria-label="Open account and settings"
              title={user ? `Account & Settings · ${syncStatus}` : 'Account & Settings'}
              className="relative flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-lg text-slate-600 transition hover:bg-stone-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
            >
              <UserCircle2 className="h-5 w-5" />
              {statusDotClass && (
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-950 ${statusDotClass}`}
                />
              )}
            </button>
          </div>

          <div className="flex justify-center">
            <nav
              aria-label="Primary sections"
              className="grid w-full max-w-xl select-none grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1 ring-1 ring-stone-200 sm:gap-1.5 sm:p-1.5 dark:bg-slate-900 dark:ring-slate-800"
            >
              <button
                type="button"
                onClick={() => onTabChange('reader')}
                className={`flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-[15px] ${
                  activeTab === 'reader'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                <span className="truncate">Reader</span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('notebook')}
                className={`flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-[15px] ${
                  activeTab === 'notebook'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Library className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                <span className="truncate">Vocab</span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 sm:px-2 sm:text-xs dark:bg-slate-800 dark:text-slate-300">
                  {wordCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onTabChange('drills')}
                className={`flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-[15px] ${
                  activeTab === 'drills'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" />
                <span className="truncate">Flashcards</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Account and Settings"
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-stone-50 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-slate-900 dark:bg-slate-950 dark:text-slate-100"
        >
          <div className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Account &amp; Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customize account sync, typography, theme, and local backups
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSettingsOpenChange(false)}
                aria-label="Close account and settings"
                className="inline-flex select-none items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-100 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-stone-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
                <span>Done</span>
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-slate-600 ring-1 ring-stone-200 dark:bg-slate-950 dark:text-slate-300 dark:ring-slate-800">
                    <UserCircle2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Account &amp; Cloud Sync
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {authLoading
                        ? 'Checking account session...'
                        : user
                        ? user.email ?? 'Signed in with Google'
                        : 'Local reading and vocab work offline; sign in to sync across devices.'}
                    </p>
                  </div>
                </div>

                {!authLoading && user && (
                  <span
                    title={`Sync status: ${syncStatus}`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                      syncStatus === 'syncing'
                        ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200'
                        : syncStatus === 'offline'
                        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                        : syncStatus === 'error'
                        ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {syncStatus === 'syncing' && <Loader2 className="h-3 w-3 animate-spin" />}
                    {syncStatus === 'synced' && (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {syncStatus === 'offline' && <WifiOff className="h-3 w-3" />}
                    {syncStatus === 'error' && <AlertCircle className="h-3 w-3" />}
                    <span>
                      {syncStatus === 'syncing'
                        ? 'Syncing'
                        : syncStatus === 'offline'
                        ? 'Offline'
                        : syncStatus === 'error'
                        ? 'Retry soon'
                        : 'Synced'}
                    </span>
                  </span>
                )}
              </div>

              {authLoading ? (
                <div className="h-10 w-full animate-pulse rounded-xl bg-stone-100 dark:bg-slate-800" />
              ) : user ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-3 dark:border-slate-800">
                  <div className="flex min-w-0 items-center gap-2 text-xs">
                    <UserCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {userDisplayName}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={authSubmitting}
                    onClick={() => void onSignOut()}
                    aria-label="Sign out"
                    className="inline-flex select-none items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-stone-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{authSubmitting ? 'Signing out...' : 'Sign Out'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-3 dark:border-slate-800">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Guest · Local only
                  </span>
                  <button
                    type="button"
                    disabled={authSubmitting}
                    onClick={() => {
                      onSettingsOpenChange(false);
                      onOpenAuthModal();
                    }}
                    className="inline-flex select-none items-center gap-2.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-stone-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-stone-200/80">
                      <GoogleMark className="h-3.5 w-3.5" />
                    </span>
                    <span>Sign in with Google</span>
                  </button>
                </div>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Typography &amp; Reading Size
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Adjust Arabic script rendering independently from overall interface and non-Arabic text.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Arabic Font Style
                </span>
                <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1 ring-1 ring-stone-200 dark:bg-slate-950 dark:ring-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowStyleSample(true);
                      onFontFamilyChange('naskh');
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      fontFamily === 'naskh'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Naskh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowStyleSample(true);
                      onFontFamilyChange('sans');
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      fontFamily === 'sans'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Modern Sans
                  </button>
                </div>

                {showStyleSample && (
                  <div className="mt-2.5 overflow-x-auto rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/70">
                    <p
                      dir="rtl"
                      style={{ fontSize: '28px' }}
                      className={`select-text text-right leading-relaxed text-slate-900 dark:text-slate-100 ${arabicFontClass}`}
                    >
                      {sampleArabicText}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-stone-200 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Arabic Text Size
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Passage &amp; Arabic reading font size (20px–56px)
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-stone-100 px-2.5 py-1.5 ring-1 ring-stone-200 dark:bg-slate-950 dark:ring-slate-800">
                    <button
                      type="button"
                      onClick={decreaseArabicSize}
                      disabled={fontSize <= 20}
                      aria-label="Decrease Arabic font size"
                      className="rounded-lg p-1 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-[3.5rem] text-center font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {fontSize}px
                    </span>
                    <button
                      type="button"
                      onClick={increaseArabicSize}
                      disabled={fontSize >= 56}
                      aria-label="Increase Arabic font size"
                      className="rounded-lg p-1 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {showSizeSample && (
                  <div className="mt-2.5 overflow-x-auto rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/70">
                    <p
                      dir="rtl"
                      style={{ fontSize: `${fontSize}px` }}
                      className={`select-text text-right leading-relaxed text-slate-900 dark:text-slate-100 ${arabicFontClass}`}
                    >
                      {sampleArabicText}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 dark:border-slate-800">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Type className="h-3.5 w-3.5 text-slate-500" />
                    <span>Non-Arabic Text Size</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Overall UI &amp; non-Arabic text scale (14px–22px)
                  </span>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-stone-100 px-2.5 py-1.5 ring-1 ring-stone-200 dark:bg-slate-950 dark:ring-slate-800">
                  <button
                    type="button"
                    onClick={decreaseUiSize}
                    disabled={uiFontSize <= 14}
                    aria-label="Decrease non-Arabic text size"
                    className="rounded-lg p-1 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[3.5rem] text-center font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {uiFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={increaseUiSize}
                    disabled={uiFontSize >= 22}
                    aria-label="Increase non-Arabic text size"
                    className="rounded-lg p-1 text-slate-700 hover:bg-stone-200 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Appearance
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Switch between light and dark surfaces
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex select-none items-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-semibold text-slate-800 ring-1 ring-stone-200 transition hover:bg-stone-200 dark:bg-slate-950 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800"
              >
                {isDark ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400" />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-700" />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>
            </section>

            <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900/80">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Backup &amp; Restore
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Export your saved words and passages to a JSON file or merge an existing backup
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onSettingsOpenChange(false);
                    onOpenExportModal();
                  }}
                  className="flex select-none items-center justify-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-semibold text-slate-800 ring-1 ring-stone-200 transition hover:bg-stone-200 dark:bg-slate-950 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800"
                >
                  <Upload className="h-4 w-4" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSettingsOpenChange(false);
                    onOpenImportModal();
                  }}
                  className="flex select-none items-center justify-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-semibold text-slate-800 ring-1 ring-stone-200 transition hover:bg-stone-200 dark:bg-slate-950 dark:text-slate-200 dark:ring-slate-800 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  <span>Import JSON</span>
                </button>
              </div>
            </section>

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 sm:p-6 dark:border-amber-500/25 dark:bg-amber-500/10">
              <div>
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  Reset to Defaults
                </h3>
                <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-200/80">
                  Reset Harakat, EN translation, Arabic font, text sizes, and theme back to their default values. Saved words and passages stay intact.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex select-none items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-xs font-semibold text-amber-950 shadow-2xs transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset to Defaults</span>
              </button>
            </section>
          </div>

          {confirmResetOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm reset to defaults"
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs"
            >
              <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Reset settings to defaults?
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  This will restore Harakat (ON), EN (OFF), Naskh font, 32px Arabic text, 16px non-Arabic text, and Light Mode. Your saved words and passages will not be changed.
                </p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(false)}
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetOpen(false);
                      onResetDefaults();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
