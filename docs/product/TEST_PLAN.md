# Test Plan

## Existing Unit Coverage

- Pricing cents arithmetic, quantity multiplication, tax calculations for 10%, 20%, and 5.5%, rounding, line totals, and order totals.
- Permissions for owner, manager, waiter, kitchen, and admin-like roles.
- i18n locale normalization and translation fallback.
- Pricing service modifier deltas.
- Order service rejection of sold-out items, inactive items, closed sessions, invalid transitions, and snapshot creation.
- Order service enforcement of required set-menu choice groups and order item modifier snapshots.
- Admin menu choice draft validation for empty names, invalid min/max counts, duplicate options, inactive required groups, and negative price deltas.
- Publish gate coverage for invalid set-menu groups with required options unavailable.
- Cart add/remove/quantity behavior, sold-out prevention, total calculation, and localStorage key shape.
- Menu service public DTO mapping for sold-out state, allergens, and translation fallback.
- Table session service create/reuse and closed-session rejection.
- Public order status DTO mapping without internal logs.
- Staff permission gates for accept, reject, and sold-out toggles.
- Admin price conversion from euro form input to integer cents.
- Menu item schema validation for structured set-menu choice groups.
- Password hashing and verification.
- TOTP generation and verification for authenticator-app MFA.
- Menu import validation for legal sample data, missing prices, unknown allergens, unconfigured TVA names, duplicate SKUs, duplicate translated names, and dry-run no-write behavior.
- Publish-gate CSV/HTML export escaping, item-level blocker summary CSV grouping, production/override enforcement switch behavior, safe batch confirmation of flag-free review rows with grouped audit metadata, menu publication snapshot checksum stability, drift summary classification, QR print readiness, and printable publication evidence HTML escaping.
- Structured recommendation parsing and plan building: Chinese and English free-text criteria normalization, budget parsing, pork, cilantro, garlic, onion, shellfish-style, and spice avoidance, sold-out/alcohol exclusion, default required modifier selection, localized explanation text, French/English/Chinese warning and reason snapshots, and vegetable quick-action prioritization.

## Next Unit Tests

- Admin API tests for menu create/update, category create/update, table create/update, and QR listing.
- More status transition combinations.
- Staff/kitchen API tests for accept, reject, preparing, ready, served, and close-session paths.
- Component tests for menu cards, cart drawer, and order timeline once a React component test harness is configured.
- More end-to-end coverage for the scan-to-submit-to-status guest journey.

## Integration Tests

- Prisma-backed service tests against a disposable PostgreSQL database.
- Auth login creates a scoped actor from the database session.
- Public order submission creates `Order`, `OrderItem`, `OrderStatusLog`, and `KitchenTicket`.
- Staff accept updates logs and timestamps.
- Kitchen status updates move accepted orders to preparing and ready.
- Admin/staff sold-out toggles block future public order submissions.
- Closed table sessions block future public order submissions.
- Auth session creation, restaurant-scope enforcement, and forbidden cross-restaurant access are covered.
- Auth session listing, trust marking, risk metadata redaction, and revocation are covered.
- Invitation creation/acceptance, email delivery metadata redaction, password reset confirmation, session revocation after reset, and MFA challenge completion are covered.
- Auth negative paths cover expired/reused invitations, existing-email invitation rejection, expired/reused reset tokens, wrong MFA codes, reused MFA challenges, one-time recovery code consumption, MFA factor deletion, disabled-user blocking, and login/reset rate limits.
- Repeated public order submissions with the same table-session `clientRequestId` return the existing order and create only one `OrderStatusLog` plus one `KitchenTicket`.
- Admin category, table, user, and menu item PATCH routes are covered with audit-log before/after assertions.
- Public recommendation route covers real menu plans, no-plan warnings for too-low budgets, structured ingredient/shellfish-style filtering, sold-out filtering after availability changes, invalid payload rejection, unknown restaurant handling, closed-session audit boundaries, admin audit visualization without raw guest free text, audit filters, retention pruning, structured result feedback, feedback reason filters, 7/30-day feedback summaries, reason-to-action suggestions, restaurant-scoped feedback writes, and privacy-safe audit rows.
- Admin recommendation readiness route checks missing structured restriction codes and completes missing `DietaryTag` / `Allergen` rows with audit metadata.
- Admin recommendation tagging route lists guarded text-match candidates, bulk applies selected `MenuItemTag` / `MenuItemAllergen` links, resets affected compliance review fields to `NEEDS_REVIEW`, and writes grouped audit metadata.
- `src/server/integration` tests are guarded by `TEST_DATABASE_URL` and must run against a disposable PostgreSQL database.

## UI Tests

- Guest pages show locale, table, menu, cart, allergens, and sold-out state.
- Guest order assistant shows structured recommendation entry, returns real menu plans, and can add a full plan to the cart.
- Staff board exposes accept/reject/served/table close actions.
- Kitchen board exposes preparing/ready actions and allergen notes.
- Admin dashboard exposes structured menu creation, sold-out toggles, QR URLs, users, and basic report counts.
- Admin dashboard exposes recommendation readiness for structured restriction filters.
- Admin dashboard exposes candidate filtering and bulk tagging for recommendation restriction filters.
- Admin dashboard links feedback action suggestions into scoped readiness or recent-request filters, including missed-restriction readiness focus.
- Admin review focus helpers cover multi-item review links from bulk recommendation tagging back into the menu-review table.
- Admin tagging audit summary helpers cover the latest bulk-tagging audit codes, affected item names, and review reset fields shown in menu review.
- Browser E2E uses Playwright in `e2e/smart-menu-flow.spec.ts` and starts a local Next.js server.
- Mobile smoke script exists at `e2e/mobile-smoke.ts` and requires `E2E_BASE_URL`.
- The current mobile smoke covers guest page load, table session creation, public order submit, waiter accept, kitchen preparing/ready, staff served, table-session close, and old-session submission rejection through real HTTP requests.
- The ops pressure Playwright flow in `e2e/ops-pressure.spec.ts` creates dense multi-table service queues, verifies staff visibility, accepts a subset, verifies kitchen queue visibility, moves part of the kitchen queue to preparing, checks search/sort controls, and writes `test-results/ops-pressure-staff.png` plus `test-results/ops-pressure-kitchen.png`.
- The Playwright flow covers mobile guest order submission, explicit set-menu option selection with the selected-choice summary visible on the menu card, staff accept, kitchen ready, guest status refresh, true admin category/table/user/menu-item form mutations, QR print-sheet controls with menu-publication readiness, QR print enablement after locking a reviewed menu version, and sold-out / closed-session negative checks. It writes screenshots to `test-results/admin-users-editing.png` and `test-results/admin-menu-item-editing.png`.
- The recommendation admin Playwright flow covers readiness completion, guarded bulk tagging, focused affected review rows, restaurant confirmation, and publish-gate recovery.
- The recommendation guest Playwright flow covers admin-tagged restrictions reaching the public assistant, Chinese free-text budget/person/avoid parsing, real unsold menu item recommendations, one-click cart insertion without the tagged restricted dish, no-plan warnings for too-low budget and excessive restrictions, and stale recommendation protection when a dish becomes sold out before cart insertion.
- The Au Gascon Playwright suite covers real menu import, guest set-menu choices, admin allergen/TVA review, safe batch confirmation controls, admin set-menu option editing with price deltas, public API propagation, and audit-log details.
- Staff and kitchen boards expose attention-only filters for stale operational work, with server-derived attention messages for slow acceptance, kitchen start, preparing, ready-to-serve, and long-open table sessions.
- Staff can cancel active exception orders only with a reason, and cancellation is recorded through the order status log.
- Guest order status exposes the current rejected/cancelled restaurant reason without exposing internal status logs or staff identity.
- Admin tables expose an open-session center with active-order counts, latest order, long-session highlighting, and guarded manual close.
- Table sessions created from QR entry have a local V1 expiry and expired open sessions are not silently reused.
- Staff and kitchen boards show last refresh time, refresh warnings, manual refresh controls, optional attention sound, and kitchen table/order search plus sorting.
- Guest menu E2E covers the mobile availability filter controls alongside search, category navigation, allergens, sold-out state, and cart submission.
- Publish-gate E2E covers the final publication checklist before a locked menu snapshot can be treated as print-ready.
- Admin basic reports include service timing metrics for average accept and served durations.

## Readiness Tests

- `pnpm run readiness` checks local configuration and sign-off blockers without connecting to external services.
- `pnpm run readiness:strict` fails for staging-style blockers such as placeholder secrets, local-only app URLs, shared test database URLs, demo E2E passwords, local-only email delivery, and unfinished Au Gascon sign-off sheets.
- `pnpm run pilot:handoff:strict` fails while restaurant sign-off, staging strict readiness, real phone QR evidence, staging account cleanup, or operations pressure evidence remains incomplete.
- Auth boundary tests reject mock actor helper imports from API routes.

## Menu Import Validation

Before real menu data is imported, run:

```bash
pnpm run menu:validate
pnpm run menu:import -- --file <real-menu.json>
```

Both commands are dry-run by default. Import writes require explicit `--apply` and a disposable or reviewed database URL. Validation rejects missing prices, unknown allergens, unknown dietary tags, duplicate SKUs, duplicate translated names, and unconfigured TVA names.

## Out Of Scope For V1 Tests

- Real payment provider callbacks.
- POS webhooks.
- AI-generated content.
- Deployment checks.
