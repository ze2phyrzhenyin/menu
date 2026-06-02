# Au Gascon Menu Import Review

Source files:

- `/Users/zephyrsui/Downloads/au_gascon_menu_fr.md`
- `/Users/zephyrsui/Downloads/au_gascon_menu_zh.md`

Generated file:

- `data/au-gascon-menu.import.json`

## Current Import Status

Dry-run validation passes:

```bash
pnpm run menu:import -- --file data/au-gascon-menu.import.json
```

Generated content:

- 15 categories
- 181 menu items
- 85 items marked as alcohol
- 71 items still have no inferred allergen
- 181 English descriptions are placeholders and need human translation review
- 12 items have explicit modeling notes because they were split or expanded from source rows

## Disposable Database Rehearsal

Local PostgreSQL rehearsal completed on a disposable database:

- database: `smart_menu_modeling_rehearsal_20260528071616`
- migrations: all 5 migrations applied successfully
- seed: completed successfully
- rehearsal restaurant: `au-gascon`
- import mode: explicit `--apply`

Result for `au-gascon`:

- categories: 15
- category translations: 45
- menu items: 181
- menu item translations: 543
- allergen links: 126
- dietary tag links: 120
- items with `TVA 10%`: 96
- items with `TVA 20%`: 85
- side items: 6
- sauce items: 8

The rehearsal database is local/disposable only. It is not staging or production.

## Browser Smoke Rehearsal

The imported Au Gascon menu has also been exercised through a mobile Playwright smoke test on a disposable local database:

```bash
DATABASE_URL="postgresql://zephyrsui@localhost/smart_menu_au_gascon_e2e_20260528072108" E2E_PORT=3201 pnpm run test:e2e:au-gascon
```

Validated scope:

- creates a fresh local/test database schema with `prisma db push --force-reset`
- seeds baseline demo data
- creates the `au-gascon` restaurant, TVA rates, tables, QR records, and local demo users
- applies `data/au-gascon-menu.import.json`
- verifies the public menu API has 15 categories and at least 181 items
- verifies split categories/items such as `Accompagnements`, `Sauces maison`, `Café gourmand`, and `Thé gourmand`
- opens `/fr/r/au-gascon/t/T01` in a mobile viewport
- adds an item to cart and submits an order
- verifies no online payment button is shown
- logs in as Au Gascon waiter and accepts the order
- logs in as Au Gascon kitchen user and marks the order ready
- verifies the guest order status page reaches ready

Screenshots are saved to:

- `test-results/au-gascon-menu.png`
- `test-results/au-gascon-order-status.png`

The browser smoke is still local-only evidence. It does not replace human menu, allergen, TVA, or production readiness review.

## Categories

- Menus
- Starters
- Mains
- Sides
- House sauces
- Fish
- Burgers and kids menu
- Desserts
- Soft drinks
- Mocktails
- Hot drinks
- Irish coffee
- Digestifs
- Wine by the glass
- Bottled wines

## Required Human Review Before Apply

- English translations are generated as a first-pass draft and still require restaurant review before production import.
- Chinese names and descriptions must be checked against the French source row by row before production import.
- Allergens are inferred only from explicit menu words such as cheese, egg, fish, shellfish, nuts, gluten-bearing dishes, and alcohol/sulfites. A restaurant owner or qualified staff member must review every item.
- TVA assignment is automatic: alcohol uses `TVA 20%`; other items use `TVA 10%`. Confirm with accounting before production use.
- `Perrier 33cl` has a source price conflict: the source note mentions both `3,00€` and `3,60€`; the generated import keeps the first listed price.
- Combo rows such as `Café gourmand / Thé gourmand`, `Café / Café allongé`, and `Ginger beer 20cl / Red Bull 25cl` are split into separate SKUs.
- Priced side groups such as `Supplément avec vos entrées — 4,50€` and `Nos accompagnements maison — 4,50€` are expanded into separate side items.
- Sauce rows are isolated under `Sauces maison`, but the MVP still represents them as ordinary menu items. A later modifier model may be better for production ordering.
- Some menu formulas include broad choice descriptions. Confirm whether these should be orderable items, disabled informational items, or represented as modifiers later.

## Apply Command

Only after review, run against the intended database:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:import -- --file data/au-gascon-menu.import.json --apply
```

The target restaurant with slug `au-gascon` must exist before apply, or use:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:import -- --file data/au-gascon-menu.import.json --restaurant demo-bistro --apply
```

Use a disposable database first. Do not apply directly to staging or production without a backup and manual review.
