/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** the Supabase project for sync. Without these two, the app has no sign-in. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
