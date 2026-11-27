import { useEffect, useRef } from "react";
import { catchUpTagging, linksToCatchUp } from "../../application/catchUpTagging";
import type { Link } from "../../domain/link";
import { useDeps } from "../deps";

/**
 * When the library shows recent links that are still untagged (the AI provider was busy when they
 * were saved), re-tag them quietly and refresh the list if any succeeded.
 */
export function useCatchUpTagging(links: readonly Link[], loading: boolean, onTagged: () => void): void {
  const { enricher } = useDeps();
  const tried = useRef(new Set<string>());
  const running = useRef(false);
  const onTaggedRef = useRef(onTagged);
  onTaggedRef.current = onTagged;

  useEffect(() => {
    if (loading || running.current) return;
    const due = linksToCatchUp(links, tried.current, Date.now());
    if (due.length === 0) return;
    running.current = true;
    void catchUpTagging(enricher, due, tried.current)
      .then((tagged) => tagged > 0 && onTaggedRef.current())
      .finally(() => {
        running.current = false;
      });
  }, [links, loading, enricher]);
}
