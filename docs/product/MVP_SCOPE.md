# MVP Scope

## In Scope

- Phase 2 complete: QR table entry and table session validation.
- Phase 2 complete: Locale selection for `fr`, `en`, and `zh`.
- Phase 2 complete: Multilingual categories and menu items.
- Phase 2 complete: Item details, allergens, dietary tags, and sold-out state.
- Phase 2 complete: Cart, set-menu choice selection, and order submission.
- Phase 2 complete: Guest order status page with polling.
- Current UX pass complete: large real menus use a mobile category filter so guests browse one category at a time without a separate recommendation block.
- Overnight sprint complete: waiter order board, accept/reject, served action, and table-session close.
- Overnight sprint complete: kitchen board for accepted/preparing/ready orders and status updates.
- Overnight sprint complete: admin maintenance for menu items, prices, tax rates, allergens, dietary tags, set-menu choice groups, sold-out state, tables, QR URLs/SVG downloads, users, and basic reports.
- Current phase complete: PostgreSQL integration coverage for login, order submit, staff accept, kitchen status, sold-out blocking, closed-session blocking, and restaurant-scoped authorization.
- Current phase complete: Playwright browser E2E for scan/menu/order submit, staff accept, kitchen ready, and admin category/table/user mutations.
- Current phase complete: admin audit log API/view and active auth session management.
- Current phase complete: menu compliance review exports, sign-off summary, and publish gate for guest menu readiness.
- Current phase complete: locked menu publication snapshots with version, checksum, gate summary, and audit history.
- Current AI recommendation phase started: guest order assistant collects structured constraints, returns rule-selected real menu plans, and can add a full plan to the cart without open-ended chat or external AI calls.
- Current AI recommendation phase extended: admin recommendation readiness can create missing structured restriction records for cilantro, garlic, onion, and shellfish-style filters.
- Current AI recommendation phase extended: admin recommendation tagging can filter candidate dishes, bulk apply selected structured restriction tags/allergens, and require fresh restaurant review before publication.
- Current AI recommendation phase extended: bulk-tagged dishes link directly into focused multi-item restaurant confirmation rows.
- Current AI recommendation phase extended: menu review shows the latest bulk-tagging audit summary for changed restriction codes and affected dishes.
- Current AI recommendation phase extended: admin recommendations show recent structured request audit records and selected result/menu item IDs without exposing raw guest text, with time/table/locale filters and bounded retention.
- Current AI recommendation phase extended: admin recommendation results can be marked useful or not useful with structured negative reasons, restaurant-scoped audit logging, 7/30-day feedback summaries, and fixed action suggestions.
- Current AI recommendation phase extended: feedback action suggestions link into scoped readiness or recent-request filters, so missed restrictions can jump directly to tag coverage checks.

## Not Yet Complete

- Production-grade auth hardening remains incomplete: invitations, password reset email, MFA, advanced device trust, and audit approval.
- Full admin audit history and advanced reporting.
- Browser-rendered mobile E2E with screenshots and device matrix.
- External AI provider integration for recommendation explanations.

## Out Of Scope

- Online payment.
- Full POS or cash register functions.
- Deep POS integration.
- Complex AI.
- Loyalty, delivery, B2B invoices, and statistics reports.

## Future Reservations

Payment, POS, receipt, invoice, and AI tables may exist as inactive reserved structures. They must not trigger real external integrations in v1.
