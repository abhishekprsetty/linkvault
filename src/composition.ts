import { createClient } from "@supabase/supabase-js";
import type { LinkRepository } from "./application/ports";
import type { SaveLinkDeps } from "./application/saveLink";
import type { AppConfig } from "./config/env";
import { type AuthService, SupabaseAuth } from "./infrastructure/supabaseAuth";
import { SupabaseEnricher } from "./infrastructure/supabaseEnricher";
import { SupabaseLinkRepository } from "./infrastructure/supabaseLinkRepository";
import { StoragePendingQueue } from "./infrastructure/storagePendingQueue";

export interface AppDeps extends SaveLinkDeps {
  readonly repository: LinkRepository;
  readonly auth: AuthService;
}

/** The only place that knows which concrete adapters the app runs on. */
export function createAppDeps(config: AppConfig): AppDeps {
  const db = createClient(config.supabaseUrl, config.supabaseAnonKey);
  return {
    repository: new SupabaseLinkRepository(db),
    enricher: new SupabaseEnricher(db),
    queue: new StoragePendingQueue(safeLocalStorage()),
    auth: new SupabaseAuth(db, window.location.origin),
  };
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
