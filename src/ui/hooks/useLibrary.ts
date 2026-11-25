import { useCallback, useEffect, useState } from "react";
import { searchLinks } from "../../application/manageLinks";
import type { Link } from "../../domain/link";
import type { Category } from "../../domain/taxonomy";
import { useDeps } from "../deps";
import { useDebouncedValue } from "./useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 250;

export interface Library {
  readonly links: Link[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly text: string;
  readonly category: Category | null;
  setText(text: string): void;
  setCategory(category: Category | null): void;
  reload(): void;
}

export function useLibrary(): Library {
  const { repository } = useDeps();
  const [text, setText] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ links: [] as Link[], loading: true, error: null as string | null });
  const debouncedText = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    let active = true;
    setResult((r) => ({ ...r, loading: true }));
    searchLinks(repository, { text: debouncedText, category })
      .then((links) => active && setResult({ links, loading: false, error: null }))
      .catch((e: Error) => active && setResult((r) => ({ ...r, loading: false, error: e.message })));
    return () => {
      active = false;
    };
  }, [repository, debouncedText, category, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...result, text, category, setText, setCategory, reload };
}
