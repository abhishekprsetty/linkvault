import { useCallback, useEffect, useRef, useState } from "react";
import { flushPendingLinks, pendingCountFor } from "../../application/flushPendingLinks";
import { useDeps } from "../deps";

interface SyncCallbacks {
  onSynced(message: string): void;
  onEnriched(): void;
}

/**
 * Saves the signed-in account's queued links when the app opens and whenever the device comes back
 * online. Links another account queued on this device are left for that account.
 */
export function usePendingSync(ownerId: string, callbacks: SyncCallbacks): { pending: number; refresh(): void } {
  const deps = useDeps();
  const countMine = useCallback(() => pendingCountFor(deps.queue, ownerId), [deps, ownerId]);
  const [pending, setPending] = useState(countMine);
  const running = useRef(false);
  // Held in a ref so new callbacks each render do not re-run the sync effect.
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const sync = useCallback(async () => {
    if (running.current || countMine() === 0) return;
    running.current = true;
    try {
      const result = await flushPendingLinks(deps, ownerId);
      const { onSynced } = callbacksRef.current;
      if (result.saved > 0) onSynced(`Saved ${result.saved} link${result.saved === 1 ? "" : "s"} from offline`);
      if (result.rejected > 0) onSynced(`${result.rejected} queued link(s) could not be saved`);
      void result.enrichmentsSettled.then(() => result.saved > 0 && callbacksRef.current.onEnriched());
    } finally {
      running.current = false;
      setPending(countMine());
    }
  }, [deps, ownerId, countMine]);

  useEffect(() => {
    void sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [sync]);

  const refresh = useCallback(() => setPending(countMine()), [countMine]);
  return { pending, refresh };
}
