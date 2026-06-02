import type { PublicDietaryTagDTO } from "@/types/public-menu";

export function DietaryTagBadges({ tags }: { tags: PublicDietaryTagDTO[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="badge-row" aria-label="Dietary tags">
      {tags.map((tag) => (
        <span className="badge" key={tag.code}>
          {tag.name}
        </span>
      ))}
    </div>
  );
}
