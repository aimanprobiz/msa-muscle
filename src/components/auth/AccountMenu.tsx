import React from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, Check, Loader2, LogIn, LogOut, UserCheck, WifiOff } from 'lucide-react';

export type SyncBadgeStatus = 'guest' | 'syncing' | 'synced' | 'offline' | 'error';

interface AccountMenuProps {
  user: User | null;
  isLoading: boolean;
  isSubmitting: boolean;
  syncStatus: SyncBadgeStatus;
  onOpenAuthModal: () => void;
  onSignOut: () => Promise<void>;
}

export const AccountMenu: React.FC<AccountMenuProps> = ({
  user,
  isLoading,
  isSubmitting,
  syncStatus,
  onOpenAuthModal,
  onSignOut,
}) => {
  if (isLoading) {
    return (
      <div className="h-9 w-24 animate-pulse rounded-xl bg-stone-100 dark:bg-slate-900" />
    );
  }

  if (user) {
    const label =
      (typeof user.user_metadata?.full_name === 'string' &&
        user.user_metadata.full_name.trim()) ||
      user.email ||
      'Account';

    return (
      <div className="flex items-center gap-1.5">
        <div
          title={user.email ?? label}
          className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 sm:flex dark:text-emerald-300"
        >
          <UserCheck className="h-3.5 w-3.5 shrink-0" />
          <span className="max-w-28 truncate">{label}</span>
        </div>

        <span
          title={`Sync status: ${syncStatus}`}
          className={`hidden items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold md:inline-flex ${
            syncStatus === 'syncing'
              ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200'
              : syncStatus === 'offline'
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
              : syncStatus === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
              : 'border-stone-200 bg-stone-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          {syncStatus === 'syncing' && <Loader2 className="h-3 w-3 animate-spin" />}
          {syncStatus === 'synced' && <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />}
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

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void onSignOut()}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex h-9 select-none items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-stone-100 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={isSubmitting}
      onClick={onOpenAuthModal}
      aria-label="Sign in"
      className="inline-flex h-9 select-none items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-slate-800 transition hover:border-emerald-500/50 hover:bg-emerald-50/60 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
    >
      <LogIn className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
      <span>Sign In</span>
    </button>
  );
};
