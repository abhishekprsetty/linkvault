import { useCallback, useEffect, useState } from "react";
import { type AddCategoryResult, addCategory, removeCategory } from "../../application/manageCategories";
import { type Category, DEFAULT_CATEGORIES, FALLBACK_CATEGORY } from "../../domain/taxonomy";
import { useDeps } from "../deps";

export interface Categories {
  readonly names: readonly Category[];
  add(raw: string): Promise<AddCategoryResult>;
  remove(name: Category): Promise<void>;
  reload(): void;
}

/** The signed-in person's own category list; the defaults show until it loads. */
export function useCategories(): Categories {
  const { categories: repo } = useDeps();
  const [names, setNames] = useState<readonly Category[]>(DEFAULT_CATEGORIES);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let active = true;
    repo.list().then((list) => active && list.length > 0 && setNames(otherLast(list))).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [repo, version]);

  const add = useCallback(
    async (raw: string) => {
      const result = await addCategory(repo, names, raw);
      if (result.kind === "added") reload();
      return result;
    },
    [repo, names, reload],
  );

  const remove = useCallback(
    async (name: Category) => {
      await removeCategory(repo, name);
      reload();
    },
    [repo, reload],
  );

  return { names, add, remove, reload };
}

/** Other is the catch-all, so it reads best at the end however recently the others were added. */
function otherLast(names: readonly Category[]): Category[] {
  const isOther = (n: Category) => n.toLowerCase() === FALLBACK_CATEGORY.toLowerCase();
  return [...names.filter((n) => !isOther(n)), ...names.filter(isOther)];
}
