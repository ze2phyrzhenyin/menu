# Compliance Notes

This document records product and engineering boundaries. It is not legal advice.

## Version 1 Boundary

- The app records guest orders and operational order status.
- It does not act as a complete cash register.
- It does not process online payment.
- It does not connect to Stripe or any payment provider.
- It does not connect to a POS.
- Payment is handled by the restaurant's existing POS, card terminal, or manual process.
- Guest pages must not show an online payment button in Version 1.
- Staff, kitchen, and admin MVP screens may show order totals and payment status, but they must not initiate collection, card authorization, POS sync, refunds, receipts, or invoices.

## Allergens

Allergens must be stored as structured records and shown specifically on guest-facing item detail pages. Do not replace allergen data with a generic text paragraph.

Guest menu cards and item details must show concrete allergen labels. If allergen data is missing, treat that as a data quality issue rather than inventing a generic warning.

Allergen labels inferred from an import are draft data. The admin menu review view stores restaurant confirmation in `MenuItemComplianceReview`, with separate status for allergens, dietary tags, and TVA plus notes, reviewer, and reviewed timestamp. The sign-off summary separates open allergen, dietary tag, TVA, and set-menu structure counts before owner/kitchen/accounting signature.

Rows with missing labels or contradictory dietary tags must be corrected in structured fields before being marked fully confirmed. `TO CONFIRM` means unknown, not allergen-free.

## TVA

TVA rates must be structured in `TaxRate` and snapshotted onto `OrderItem` at order time. Historical order tax snapshots must not change when menu tax settings change later.

Order submission must also snapshot current item names and price cents. Client cart prices are display-only and are not authoritative.

## Receipts And Invoices

Receipt, delivery preference, and B2B invoice tables are reserved for future work. They are inactive in Version 1 and require separate product and compliance review before implementation.

## AI Privacy

The structured order assistant does not call external AI systems in its first version. It normalizes guest input into supported
constraints, applies deterministic menu rules, and uses localized template explanations. It must only recommend real active menu items
with database prices, structured allergens, and sold-out state.

Future external explanation generation requires explicit design, consent, privacy review, and safeguards against invented menu items or
prices. Raw free-text guest input should not be persisted by default; persist normalized constraints only when operationally needed.

## Operational Screens

The staff and kitchen boards are operational convenience views. They do not replace authentication, labor process controls, allergen review, or payment/cash-register procedures. Admin changes to price, tax, allergens, and sold-out state require restaurant-side review before real use.
