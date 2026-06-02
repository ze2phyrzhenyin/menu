# Data Model

## Principles

- Scope all business data by `restaurantId` from day one.
- Store money as integer cents, never as floating-point persisted prices.
- Store TVA rates as structured Decimal values.
- Store order item snapshots at order time: name, unit price cents, tax rate, tax amount cents, and line total cents.
- Store selected set-menu choices as `OrderItemModifier` snapshots, not as free-text cart notes.
- Display specific allergens and dietary tags.
- Use explicit `PaymentStatus` values; payment state is not a boolean.
- Validate active table session, sold-out state, active state, price, modifiers, and tax rate before order submission.

## Core Tables

- Restaurant and RestaurantSettings
- DiningTable, QRCode, TableSession
- User and role
- AuthSession for HTTP-only cookie sessions
- Category and CategoryTranslation
- MenuItem, MenuItemTranslation, MenuItemImage
- Allergen, MenuItemAllergen
- DietaryTag, MenuItemTag
- Modifier, ModifierOption, MenuItemModifier for set-menu choices such as entrée/plat/dessert
- Order, OrderItem, OrderItemModifier, OrderStatusLog
- KitchenTicket
- TaxRate
- AuditLog
- MenuPublication for locked, checksumed guest-menu release snapshots

## Reserved Tables

- Payment and PaymentAttempt
- Receipt and ReceiptDeliveryPreference
- Invoice
- PosIntegration and ExternalOrderMapping
- AiRecommendationRequest and AiRecommendationResult
- CustomerPreference
- Promotion
- LoyaltyMember

These tables are schema reservations only. Version 1 does not process payment, connect to POS, issue electronic receipts, or call AI.

## Snapshots

`OrderItem` is immutable business evidence for what the guest ordered. It stores:

- `itemNameSnapshot`
- `unitPriceCentsAtOrder`
- `taxRateAtOrder`
- `taxAmountCents`
- `totalPriceCents`

Later menu edits must not change historical order totals.

`OrderItemModifier` snapshots preserve selected set-menu choices and option price deltas at order time. Later edits to a menu formula must not change what staff, kitchen, or the guest saw for a submitted order.

`MenuPublication` is an immutable operational snapshot of a reviewed guest menu. It stores the current structured menu JSON, publish-gate summary,
checksum, version number, item counts, publisher, and optional notes. The same restaurant cannot lock the same checksum twice. Later menu edits
must produce a new publication version instead of changing an older snapshot.
The snapshot JSON export is intended for owner, kitchen, and accounting records and should be retained alongside the signed category summary.

## Table Sessions

Guests submit orders against an open `TableSession`. Closed or expired sessions must be rejected server-side. A QR code points to a table, but the session controls whether ordering is currently allowed.

## Multilingual Menu

Menu categories and items use translation tables for `fr`, `en`, and `zh`. Missing translations should fall back to French or the first available translation.

## Menu Import

Real menu data should enter the system through the structured JSON import format documented in `docs/product/MENU_IMPORT_FORMAT.md`. The import layer validates:

- unique SKUs per import,
- unique translated item names per locale,
- configured TVA names,
- allowed EU allergen codes,
- allowed dietary tags,
- cents-safe prices,
- complete `fr/en/zh` guest-facing translations.

The importer is dry-run by default. Database writes require explicit `--apply`, and imported records still use the same structured tables for translations, prices, tax rates, allergens, dietary tags, images, and sold-out state.

## Indexes And Constraints

- `Restaurant.slug` is unique.
- `DiningTable` has unique `restaurantId + code`.
- `Order` has unique `restaurantId + orderCode`.
- Category and item translations are unique per parent and locale.
- Menu items can use unique `restaurantId + sku` when a SKU exists.
- QR code `code` is unique.

## Authentication

`AuthSession` stores only token hashes, not raw session tokens. Staff, kitchen, and admin API requests must resolve an authenticated actor and enforce `restaurantId` scope before returning or mutating operational data.
