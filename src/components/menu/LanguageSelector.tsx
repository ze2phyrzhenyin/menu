import Link from "next/link";

export function LanguageSelector({
  locale,
  restaurantSlug,
  tableCode
}: {
  locale: string;
  restaurantSlug: string;
  tableCode: string;
}) {
  return (
    <nav className="language-selector" aria-label="Language">
      {["fr", "en", "zh"].map((option) => (
        <Link
          className={`pill ${option === locale ? "pill-active" : ""}`}
          href={`/${option}/r/${restaurantSlug}/t/${tableCode}`}
          key={option}
          prefetch={false}
        >
          {option.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}
