# Real Menu Acceptance Checklist

Use this checklist before importing real restaurant menu data.

## Content

- Every category has `fr`, `en`, and `zh` names.
- Every menu item has `fr`, `en`, and `zh` names and descriptions.
- Every item has a stable SKU.
- Every item is assigned to an existing category key.
- Every item has a cents-safe price.
- Every item has a configured TVA rate.
- Sold-out items are marked explicitly.
- Recommended, signature, new, and alcohol flags are reviewed.

## Allergens And Tags

- EU major allergens are selected from the allowed code list.
- Allergen display has been reviewed by the restaurant.
- Dietary tags are factual and not over-promised.
- Alcohol items are marked with `isAlcohol` and the `alcohol` tag.

## Pricing And TVA

- Prices are entered as `price` strings or `priceCents` integers.
- No database price is derived from frontend cart data.
- TVA names match configured tax rates.
- Imported items can be submitted only after backend price and tax revalidation.

## Dry Run

Run:

```bash
pnpm run menu:import -- --file <real-menu.json>
```

Confirm:

- status is `pass`,
- category count is expected,
- item count is expected,
- warnings are reviewed,
- no database writes occurred.

## Apply

Only after dry-run passes, run with an explicit database URL:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:import -- --file <real-menu.json> --apply
```

After apply:

- open the guest menu page,
- verify categories,
- verify item details,
- verify allergens,
- verify sold-out disabled state,
- submit one test order on a disposable table session,
- confirm order item snapshots save name, price, and tax.

## No-Go

Do not import if:

- any price is missing,
- any TVA rate is unknown,
- allergen data is incomplete,
- a menu file contains secrets,
- a menu file contains payment or POS credentials,
- restaurant staff have not reviewed allergen and TVA content.
