import type { PublicAllergenDTO } from "@/types/public-menu";

export function AllergenBadges({ allergens }: { allergens: PublicAllergenDTO[] }) {
  if (allergens.length === 0) return null;
  return (
    <div className="badge-row" aria-label="Allergens">
      {allergens.map((allergen) => (
        <span className="badge" key={allergen.code}>
          {allergen.name}
        </span>
      ))}
    </div>
  );
}
