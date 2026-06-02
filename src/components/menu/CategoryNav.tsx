"use client";

import type { PublicCategoryDTO } from "@/types/public-menu";

export function CategoryNav({
  categories,
  activeCategoryId,
  onSelectCategory
}: {
  categories: PublicCategoryDTO[];
  activeCategoryId?: string | null;
  onSelectCategory?: (categoryId: string) => void;
}) {
  return (
    <nav className="category-nav" aria-label="Menu categories">
      {categories.map((category) => (
        <button
          aria-pressed={category.id === activeCategoryId}
          className={`pill category-pill ${category.id === activeCategoryId ? "pill-active" : ""}`}
          key={category.id}
          type="button"
          onClick={() => onSelectCategory?.(category.id)}
        >
          <span>{category.name}</span>
          <span className="category-pill-count">{category.items.length}</span>
        </button>
      ))}
    </nav>
  );
}
