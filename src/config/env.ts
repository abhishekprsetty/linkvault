export interface AppConfig {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
}

/** Returns null when the app has not been configured yet, so the UI can explain what to set. */
export function readConfig(env: Record<string, string | undefined> = import.meta.env): AppConfig | null {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim();
  const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  return supabaseUrl && supabaseAnonKey ? { supabaseUrl, supabaseAnonKey } : null;
}
