# Menu Import Format

This project imports real restaurant menu data from a local JSON file. Import is safe by default:

- `pnpm run menu:validate` validates `data/menu.sample.json` and performs no database writes.
- `pnpm run menu:import -- --file <path>` is also dry-run by default.
- `pnpm run menu:import -- --file <path> --apply` is the only write path and requires `DATABASE_URL`.

Do not create `.env` from menu files. Do not put secrets, payment provider credentials, POS credentials, or customer personal data in menu JSON.

## Required Shape

```json
{
  "restaurantSlug": "demo-bistro",
  "currency": "EUR",
  "categories": [],
  "items": []
}
```

Each category needs:

- `key`: stable lowercase import key, for example `starters`.
- `sortOrder`: display order.
- `translations.fr/en/zh.name`: required.
- `translations.fr/en/zh.description`: recommended.

Each menu item needs:

- `sku`: stable uppercase identifier, unique per restaurant.
- `categoryKey`: one of the category keys in the same file.
- `price` or `priceCents`.
- `taxRateName`: one of `TVA 5.5%`, `TVA 10%`, `TVA 20%` unless configured in the database before import.
- `translations.fr/en/zh.name`.
- `translations.fr/en/zh.description`.
- Optional `allergens` using EU allergen codes.
- Optional `dietaryTags`.
- Optional `image.url`; use public placeholder or managed image URLs only.

Prices are stored as integer cents. Do not use floating point values in the database. `price: "12.50"` is normalized to `priceCents: 1250`.

## Allowed Allergen Codes

- `gluten`
- `crustaceans`
- `eggs`
- `fish`
- `peanuts`
- `soybeans`
- `milk`
- `nuts`
- `celery`
- `mustard`
- `sesame`
- `sulfites`
- `lupin`
- `molluscs`

## Allowed Dietary Tags

- `pork`
- `beef`
- `chicken`
- `seafood`
- `vegetarian`
- `vegan`
- `gluten-free-friendly`
- `halal-friendly`
- `spicy`
- `signature`
- `alcohol`

## Validation Rules

The validator rejects:

- missing prices,
- invalid or unconfigured TVA names,
- unknown allergens,
- unknown dietary tags,
- duplicate SKUs,
- duplicate item names within the same locale,
- category keys that do not exist,
- missing `fr/en/zh` item names or descriptions.

Warnings are used for unusual but reviewable cases, such as non-EUR currency.

## Import Commands

```bash
pnpm run menu:validate
pnpm run menu:import -- --file data/menu.sample.json
DATABASE_URL="postgresql://..." pnpm run menu:import -- --file data/menu.sample.json --apply
```

`--apply` updates categories and menu items by stable keys/SKUs. It refreshes translations, images, allergens, and tags for imported items.

## Business Boundaries

Menu import is only for structured restaurant content. It must not:

- create payments,
- connect Stripe,
- connect POS systems,
- call AI,
- invent prices,
- hide allergens,
- write real secrets.
