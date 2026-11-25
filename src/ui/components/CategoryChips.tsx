import { CATEGORIES, type Category } from "../../domain/taxonomy";

interface CategoryChipsProps {
  selected: Category | null;
  onSelect(category: Category | null): void;
}

export function CategoryChips({ selected, onSelect }: CategoryChipsProps) {
  const options: (Category | null)[] = [null, ...CATEGORIES];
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
