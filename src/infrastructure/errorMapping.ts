import { BackendError, OfflineError } from "../domain/errors";

interface SupabaseLikeError {
  message: string;
  code?: string;
}

export const UNIQUE_VIOLATION = "23505";

// supabase-js reports a dropped connection as an error with no Postgres code and a fetch message.
const NETWORK_FAILURE = /failed to fetch|fetch failed|networkerror|load failed|network request failed/i;

export function isOffline(error: SupabaseLikeError, online: boolean = navigatorOnline()): boolean {
  return !online || (!error.code && NETWORK_FAILURE.test(error.message));
}

export function toDomainError(error: SupabaseLikeError, online: boolean = navigatorOnline()): Error {
  return isOffline(error, online) ? new OfflineError(error) : new BackendError(error.message, error);
}

function navigatorOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}
