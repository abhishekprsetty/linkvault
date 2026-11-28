import type { Category } from "../../domain/taxonomy";

interface CategoryChipsProps {
  categories: readonly Category[];
  selected: Category | null;
  onSelect(category: Category | null): void;
}

export function CategoryChips({ categories, selected, onSelect }: CategoryChipsProps) {
  const options: (Category | null)[] = [null, ...categories];
  return (
    <nav className="chips" aria-label="Filter by category">
      {options.map((option) => (
        <button
          key={option ?? "all"}
          type="button"
          className={option === selected ? "chip selectable selected" : "chip selectable"}
          aria-pressed={option === selected}
          onClick={() => onSelect(option)}
        >
          {option ?? "All"}
        </button>
      ))}
    </nav>
  );
}
