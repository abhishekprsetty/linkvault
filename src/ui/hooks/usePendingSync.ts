import { useCallback, useEffect, useRef, useState } from "react";
import { flushPendingLinks } from "../../application/flushPendingLinks";
import { useDeps } from "../deps";

/** Saves queued links when the app opens and whenever the phone comes back online. */
export function usePendingSync(
  onSynced: (message: string) => void,
  onEnriched: () => void,
): { pending: number; refresh(): void } {
  const deps = useDeps();
  const [pending, setPending] = useState(() => deps.queue.peekAll().length);
  const running = useRef(false);
  // Held in a ref so a new callback each render does not re-run the sync effect.
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;
  const onEnrichedRef = useRef(onEnriched);
  onEnrichedRef.current = onEnriched;

  const sync = useCallback(async () => {
    if (running.current || deps.queue.peekAll().length === 0) return;
    running.current = true;
    try {
      const result = await flushPendingLinks(deps);
      if (result.saved > 0) onSyncedRef.current(`Saved ${result.saved} link${result.saved === 1 ? "" : "s"} from offline`);
      if (result.rejected > 0) onSyncedRef.current(`${result.rejected} queued link(s) could not be saved`);
      void result.enrichmentsSettled.then(() => result.saved > 0 && onEnrichedRef.current());
    } finally {
      running.current = false;
      setPending(deps.queue.peekAll().length);
    }
  }, [deps]);

  useEffect(() => {
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [sync]);

  const refresh = useCallback(() => setPending(deps.queue.peekAll().length), [deps]);
  return { pending, refresh };
}
