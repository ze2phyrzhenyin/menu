# smart-menu-mvp

法国餐厅移动端 Web 扫码点餐系统。This project was generated from the `smart-menu-mvp` blueprint and is developed through the guarded `cx` workflow.

## MVP Boundary

Version 1 is a mobile web QR ordering loop:

- guest scans a table QR code and opens a table session
- guest chooses `fr`, `en`, or `zh`
- guest browses localized menu data, item details, allergens, and sold-out state
- guest adds items to cart and submits an order
- waiter accepts or rejects the order
- kitchen updates preparation status
- guest checks order status
- admin maintains restaurant, tables, QR codes, menu, prices, tax rates, allergens, sold-out state, and staff

Version 1 does not implement real online payment, Stripe, POS integration, a full cash register, delivery, membership, or AI calls. Payment is handled outside this app by the restaurant's existing terminal, POS, or manual process. Database structures for payment, POS, receipts, invoices, loyalty, and AI recommendations are reserved but inactive.

## Commands

```bash
pnpm install
pnpm run db:generate
pnpm run typecheck
pnpm run test
TEST_DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run test:integration
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" E2E_PORT=3100 pnpm run test:e2e
DATABASE_URL="postgresql://user@localhost/smart_menu_au_gascon_e2e" E2E_PORT=3201 pnpm run test:e2e:au-gascon
E2E_BASE_URL="http://localhost:3000" pnpm run test:e2e:smoke
pnpm run lint
pnpm run build
```

Seed data:

```bash
pnpm run db:seed
```

`db:seed`, `db:push`, migrations, and integration tests require PostgreSQL. Use `TEST_DATABASE_URL` for integration tests. Do not create `.env` from automation. Copy `.env.example` manually and keep local secrets outside source control.

Demo local login after seed:

- owner: `owner@example.invalid`
- waiter: `waiter@example.invalid`
- kitchen: `kitchen@example.invalid`
- demo password: `demo-password-replace-before-use`

The demo password is local development data only and must be replaced before staging or production.
For a disposable self-test public demo, seed throwaway accounts with `DEMO_SEED_PASSWORD` and build the login page with the same `NEXT_PUBLIC_DEMO_LOGIN_PASSWORD`. Do not use the local demo password for either value.

## Database And Integration Testing

For local PostgreSQL validation:

```bash
createdb smart_menu_mvp_test
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run db:push
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run db:seed
TEST_DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run test:integration
```

Integration tests use `TEST_DATABASE_URL`, truncate only the disposable test database, and cover login, public order creation, staff accept, kitchen preparing/ready, sold-out blocking, closed-session blocking, and restaurant-scoped authorization.
They also cover staff invitation acceptance, password reset token confirmation, MFA login challenge completion, and session revocation.
The auth integration suite now also covers expired/reused invitations, existing-email invitation rejection, expired/reused reset tokens, MFA wrong-code and reused-challenge rejection, one-time recovery code consumption, MFA factor deletion, disabled-user blocking, login/reset rate limits, and order idempotency through `clientRequestId`.

Mobile smoke E2E uses a running local app:

```bash
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" NEXT_PUBLIC_APP_URL="http://localhost:3000" pnpm dev
E2E_BASE_URL="http://localhost:3000" E2E_PASSWORD="demo-password-replace-before-use" pnpm run test:e2e:smoke
```

The E2E flow checks guest scan/menu/order submit, waiter accept, and kitchen preparing/ready. It does not install dependencies, deploy, push, create PRs, connect payment, connect POS, or call AI.

Browser E2E uses Playwright and starts a local Next.js server automatically:

```bash
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" E2E_PORT=3100 pnpm run test:e2e
```

It resets a local/test disposable DB with `prisma db push --force-reset`, seeds data, then runs a mobile viewport flow through guest order submission, staff handling, kitchen ready, guest status refresh, true admin category/table/user/menu-item form mutations, and sold-out / closed-session negative order checks. The run saves admin screenshots under `test-results/`.

Au Gascon real-menu browser smoke uses the generated restaurant menu import and a separate disposable database:

```bash
createdb smart_menu_au_gascon_e2e
DATABASE_URL="postgresql://user@localhost/smart_menu_au_gascon_e2e" E2E_PORT=3201 pnpm run test:e2e:au-gascon
```

That command resets only the configured local/test database, seeds demo data, creates the `au-gascon` tenant, applies `data/au-gascon-menu.import.json`, and validates a mobile guest order through waiter accept and kitchen ready. It saves `test-results/au-gascon-menu.png` and `test-results/au-gascon-order-status.png`.
It also verifies set-menu choices: a guest selects entrée/plat/dessert options directly on the menu card, sees a compact selected-choice summary before adding to cart, the cart stores those choices, the order status page shows them, and staff/kitchen cards receive the same snapshots. A focused admin test edits a set-menu option and confirms the public menu API plus audit log reflect the change.

## Real Menu Import Preparation

Before importing real restaurant data, validate a local JSON file:

```bash
pnpm run menu:validate
pnpm run menu:import -- --file data/menu.sample.json
```

Both commands are dry-run by default and do not write to the database. A real import requires explicit `--apply` and an exported database URL:

```bash
DATABASE_URL="postgresql://user@localhost/smart_menu_mvp_test" pnpm run menu:import -- --file data/menu.sample.json --apply
```

Menu import validates structured `fr/en/zh` category and item translations, unique SKUs, unique translated item names, cents-safe prices, configured TVA names, EU allergen codes, and dietary tags. See `docs/product/MENU_IMPORT_FORMAT.md` and `docs/product/MENU_ACCEPTANCE_CHECKLIST.md`.

Menu files must not contain secrets, payment credentials, POS credentials, AI prompts, or customer personal data. First version import is only structured menu content.

Au Gascon draft data has been generated from the local Markdown sources:

```bash
pnpm exec tsx scripts/convert-menu-markdown.ts \
  --fr /Users/zephyrsui/Downloads/au_gascon_menu_fr.md \
  --zh /Users/zephyrsui/Downloads/au_gascon_menu_zh.md \
  --restaurant au-gascon \
  --output data/au-gascon-menu.import.json

pnpm run menu:import -- --file data/au-gascon-menu.import.json
pnpm run menu:review:au-gascon
pnpm run menu:export-review:au-gascon
```

See `docs/product/AU_GASCON_MENU_IMPORT_REVIEW.md`, `docs/product/AU_GASCON_MENU_REVIEW_CHECKLIST.md`, and
`docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.md` before applying it to any database. English translations, Chinese alignment, allergens,
dietary tags, TVA assignments, and source price conflicts still need human review.

The review command also writes restaurant-facing exports:

- `docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.csv`
- `docs/product/AU_GASCON_TVA_ALLERGEN_REVIEW.html`

After importing Au Gascon data into a local database, use the focused admin review view to confirm structured labeling:

```bash
pnpm dev
# then open:
# http://localhost:3000/fr/admin/menu-review?restaurantSlug=au-gascon
```

That screen only focuses on menu item name, category, price, TVA, alcohol flag, allergens, dietary tags, and review flags. `TO CONFIRM`
means incomplete data, not allergen-free.

The admin review screen persists restaurant confirmation in `MenuItemComplianceReview`:

- allergens: `NEEDS_REVIEW`, `CONFIRMED`, or `REJECTED`
- dietary tags: `NEEDS_REVIEW`, `CONFIRMED`, or `REJECTED`
- TVA: `NEEDS_REVIEW`, `CONFIRMED`, or `REJECTED`
- notes, reviewer, and reviewed timestamp

Rows with active review flags cannot be marked fully confirmed from that screen; edit the structured menu fields first, then save the
review status. This keeps inferred labels separate from restaurant-approved labels.

For large menus, the review screen also has a `Confirm safe rows` action. It only confirms rows that become flag-free after explicit
restaurant confirmation of allergens, dietary tags, and TVA. Rows with structured conflicts such as alcohol/TVA mismatch, dietary tag
conflicts, or invalid set-menu choices remain blocked and must be edited or individually reviewed. The operation writes one grouped audit
entry with confirmed and blocked samples so a 181-item menu does not flood the audit log.

For electronic records, export the database-backed review log from the admin screen or call:

```bash
# Requires an authenticated admin/owner browser session.
GET /api/admin/menu-review/export?restaurantSlug=au-gascon&format=csv&filter=all
GET /api/admin/menu-review/export?restaurantSlug=au-gascon&format=json&filter=confirmed
GET /api/admin/menu-review/export?restaurantSlug=au-gascon&format=html&filter=needs-attention
GET /api/admin/menu-review/export?restaurantSlug=au-gascon&format=category-summary-csv&filter=all
GET /api/admin/menu-review/publish-gate?restaurantSlug=au-gascon&format=item-summary-csv
```

The export includes per-item review status, notes, reviewer name/email/role, reviewed timestamp, and a sign-off record for rows fully
confirmed in the admin workflow. Supported filters are `all`, `needs-attention`, `unconfirmed`, and `confirmed`. The HTML export is a
printable restaurant review package; `filter=needs-attention` is the pending-only print view for kitchen/accounting confirmation.
The category summary CSV is a compact spreadsheet handoff for owner, kitchen, and accounting review. The publish-gate item summary CSV is
one row per affected dish with blocker count, blocker codes, and grouped messages.

For a compact restaurant sign-off page with one row per category, separate open counts for allergens, dietary tags, TVA, set-menu
issues, and final signature lines for owner, kitchen, and accounting, open:

```bash
# Requires an authenticated admin/owner browser session.
http://localhost:3000/fr/admin/menu-review/sign-off?restaurantSlug=au-gascon
```

The generated offline handoff file `docs/product/AU_GASCON_SIGN_OFF_SUMMARY.md` provides the same category-level review framing for
owner/kitchen/accounting sign-off before production import.
Use `docs/product/AU_GASCON_RESTAURANT_SIGN_OFF_PACKET.md` as the practical role-by-role review workflow for owner, kitchen, and
accounting decisions, and `docs/product/AU_GASCON_HUMAN_DECISION_INPUT.csv` as the fillable decision sheet before entering review
decisions in the admin UI. Use `docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv` first to validate a 10-item Softs review batch, and
`docs/product/AU_GASCON_PILOT_REVIEW_REQUEST.md` as the copy-ready request and field guide for the restaurant reviewers.

The publish gate blocks guest menu publication when active items still have pending/rejected allergen, dietary tag, or TVA review;
unresolved structured review flags; invalid set-menu choice groups; missing supported translations; or invalid prices. Sold-out and inactive rows are counted for
operations but are not blockers by themselves.
The gate page groups blocker codes, lets reviewers filter by a single blocker type, keeps that filter in the URL, and shows an item-level summary before the detailed issue
log so large menus can be triaged by affected dish. Each blocked item links directly to either the focused review row or the structured menu
item editor. Both paths preserve a return link back to the filtered publish-gate context. The editor shows blocker-specific guidance when
opened from the gate, and reviewers can jump from the editor into the focused review row for the same item.

```bash
# Requires an authenticated admin/owner browser session.
http://localhost:3000/fr/admin/menu-review/publish-gate?restaurantSlug=au-gascon
GET /api/admin/menu-review/publish-gate?restaurantSlug=au-gascon
GET /api/admin/menu-review/publish-gate?restaurantSlug=au-gascon&format=csv
GET /api/admin/menu-review/publish-gate?restaurantSlug=au-gascon&format=item-summary-csv
GET /api/admin/menu-review/publish-gate?restaurantSlug=au-gascon&format=html
```

When the gate passes, an owner/manager can lock the reviewed menu as an immutable publication snapshot from the same admin page:

```bash
# Requires an authenticated admin/owner browser session.
POST /api/admin/menu-review/publications?restaurantSlug=au-gascon
GET /api/admin/menu-review/publications?restaurantSlug=au-gascon
GET /api/admin/menu-review/publications/<publicationId>?restaurantSlug=au-gascon&format=snapshot-json
GET /api/admin/menu-review/publications/<publicationId>?restaurantSlug=au-gascon&format=evidence-html
```

Each locked version stores the reviewed menu JSON, gate summary, checksum, version number, item counts, publisher, optional notes, and audit log entry.
The app rejects locking the same current checksum twice. Later menu edits must create a new version instead of mutating an older locked snapshot.
The snapshot JSON export is the machine-readable evidence package for the exact menu version that was approved. The evidence HTML export is
the printable owner/kitchen/accounting sign-off page for that locked version.
The publications list also returns the current candidate checksum, whether it is already locked, and a drift summary against the latest
locked version. The admin UI uses that summary to show QR print readiness: if menu items were added, removed, or changed after the latest
lock, print/handout of new QR materials should wait until restaurant sign-off and a fresh locked version.

Runtime public menu enforcement is enabled by default in `NODE_ENV=production`, or explicitly with:

```bash
SMART_MENU_ENFORCE_MENU_REVIEW=true
```

When enforced, `GET /api/public/restaurants/[slug]/menu` returns `MENU_NOT_READY` until the gate passes.

The Au Gascon browser suite covers the guest order flow and the admin review UI:

```bash
DATABASE_URL="postgresql://user@localhost/smart_menu_au_gascon_e2e" E2E_PORT=3201 pnpm run test:e2e:au-gascon
```

## Implemented In Phase 1

- Complete Prisma model for restaurants, tables, sessions, menu, translations, allergens, dietary tags, modifiers, orders, status logs, kitchen tickets, tax rates, audit logs, and reserved future integrations.
- Idempotent demo seed for `au-gascon`, TVA 10% / 20% / 5.5%, EU major allergens, dietary tags, categories, 24 menu items, 9 tables, QR codes, and demo staff users.
- Core pricing, tax, permissions, i18n, validation, repository, and service foundations.
- Public, staff, and admin API route handlers with `{ data }` success responses and `{ error: { code, message, details? } }` error responses.
- Unit tests for pricing, permissions, i18n, pricing service, and order service business rules.

## Implemented In Phase 2

- Guest URL: `/{locale}/r/{restaurantSlug}/t/{tableCode}`.
- Order status URL: `/{locale}/order/{orderCode}`.
- Public menu API returns restaurant, categories, price cents, sold-out state, structured allergens, dietary tags, and set-menu choice groups.
- Table session API creates or restores an open session for the scanned table.
- Mobile-first guest menu page loads menu data, shows language switching, item details, search, and a category filter so large real menus do not render as one long list.
- Cart state is stored per restaurant/table/session in localStorage and blocks sold-out items.
- Set menus such as entrée/plat/dessert are selected directly on the menu card. Different choices for the same set menu become separate cart lines.
- Order submission uses the public API and redirects to the order status page.
- Order status page polls the public order status API every 8 seconds.

The cart displays tax as an estimate. Authoritative price, tax, and item snapshots are created server-side during order submission.

## Implemented In Overnight Sprint

- Staff order board at `/{locale}/staff` and `/{locale}/staff/orders`.
- Staff can accept submitted orders, reject with a reason, mark ready orders served, and close table sessions.
- Kitchen board at `/{locale}/kitchen` shows accepted/preparing/ready orders with notes and allergens, and can move orders to preparing or ready.
- Admin MVP at `/{locale}/admin` plus section routes for menu, categories, tables, QR codes, users, and orders.
- Admin menu MVP can create and edit structured menu items, set translations, cents pricing, tax rate, image URL, badges, allergens, dietary tags, set-menu choice groups, and toggle sold-out state. Set-menu groups are validated before save so empty choices, invalid counts, duplicate options, and invalid deltas are not silently dropped.
- Admin can create and rename categories, create and enable/disable tables, create staff users with an initial password, enable/disable users, and change the current user's password.
- Admin mutations write `AuditLog` entries and the admin dashboard includes a recent audit view. Menu item updates include before/after snapshots for set-menu choice groups and options.
- Admin QR section lists table QR URLs, shows a printable table card sheet with on-premise payment instructions, and provides a local SVG download for each table.
  The print button stays disabled until the current menu snapshot is locked; after owner/kitchen/accounting review and version lock, each printed card includes the locked menu version/checksum so restaurant handouts can be traced to reviewed data.
- Staff, kitchen, and admin APIs now require a database-backed auth session and enforce restaurant-scoped access.
- Local PostgreSQL integration tests and a mobile smoke E2E script validate the guest-to-kitchen path.
- Formal initial Prisma migration exists under `prisma/migrations/20260527230000_initial_smart_menu`.

## Authentication And Permissions

The MVP uses local email/password login backed by `User.passwordHash` and `AuthSession`.

- Password hashes use Node `scrypt`.
- Sessions are stored as token hashes and sent via HTTP-only cookies.
- Staff, kitchen, and admin APIs require authentication.
- Restaurant-scoped users can only access their own `restaurantId`.
- Platform `ADMIN` / `SUPER_ADMIN` without a restaurant can access cross-restaurant admin surfaces.
- Admin can create staff users with an initial password, invite staff by email, and enable/disable user accounts.
- Users can change their own password from the admin dashboard.
- Users can list active sessions and revoke sessions from the admin dashboard.
- Sessions store hashed user-agent and IP fingerprints plus a coarse device label and last-seen timestamp. Raw user agents and IP addresses are not stored.
- Session management can mark a browser session as trusted. New or unrecognized browser/IP fingerprints are surfaced as medium-risk sessions for manual review.
- Users can request password reset by email. The response is generic and does not reveal whether an account exists.
- Authenticator-app MFA is implemented with encrypted TOTP secrets and a login challenge before session creation.
- MFA recovery codes are generated once, stored only as hashes, and marked used after a successful recovery-code challenge.
- Login, password reset request, and MFA challenge endpoints have persistent hashed-key rate limits.
- Logout UI exists on staff, kitchen, and admin surfaces.
- The local demo password is blocked when the app runs with a non-local production-style runtime.
- Email provider decision: default local mode records delivery attempts without printing tokens; staging/production should use Resend by setting `EMAIL_PROVIDER=resend`, `EMAIL_FROM`, and `RESEND_API_KEY`.
- `AUTH_SECRET` is required before enabling MFA outside local development.
- Device trust, suspicious-login detection, and approval workflows are still future work.

## Runtime Paths

- Guest scan URL: `/{locale}/r/{restaurantSlug}/t/{tableCode}`.
- Guest order status: `/{locale}/order/{orderCode}`.
- Staff board: `/{locale}/staff/orders`.
- Kitchen board: `/{locale}/kitchen`.
- Admin dashboard: `/{locale}/admin`.
- Staff login: `/{locale}/staff/login`.
- Kitchen login: `/{locale}/kitchen/login`.
- Admin login: `/{locale}/admin/login`.
- Accept invitation: `/{locale}/accept-invitation?token=...`.
- Password reset request: `/{locale}/forgot-password`.
- Password reset confirmation: `/{locale}/reset-password?token=...`.
- Demo seed uses restaurant slug `au-gascon` and tables `T01` through `T05`, `BAR01`, `TER01`, `TER02`, and `VIP01`.

## Staging Readiness

Staging is prepared but not automated. See `docs/deployment/STAGING_READINESS.md`, `docs/deployment/MIGRATION_STRATEGY.md`, `docs/deployment/CONFIG_REVIEW.md`, `docs/security/AUTH_HARDENING.md`, `docs/security/WEBAUTHN_PASSKEY_DESIGN.md`, and `.env.staging.example`.

Reviewed migrations currently included:

- `prisma/migrations/20260527230000_initial_smart_menu/migration.sql`
- `prisma/migrations/20260527231000_auth_hardening/migration.sql`
- `prisma/migrations/20260527232000_recovery_codes_rate_limits/migration.sql`
- `prisma/migrations/20260527233000_session_device_and_order_idempotency/migration.sql`
- `prisma/migrations/20260528001000_session_trust_review/migration.sql`
- `prisma/migrations/20260528082000_menu_compliance_review/migration.sql`
- `prisma/migrations/20260528123000_menu_publications/migration.sql`
- `prisma/migrations/20260530145000_recommendation_feedback/migration.sql`

GitHub upload and Vercel demo/staging deployment are allowed only as explicit, user-confirmed operations. A Codex agent must not push, create a PR, or run a Vercel deployment unless the user names the exact target and includes `--yes`. A message with the exact Git remote/branch or Vercel target plus `--yes` is the required confirmation for demo/staging delivery. Before Vercel deployment, run `pnpm run build` and relevant tests, keep environment variables outside the repo, and report any Vercel protection or database blocker without exposing secrets or bypass tokens.

No command in this project merges, releases, connects Stripe, connects POS, or calls external AI. These remain outside the V1 boundary.

## Data Model Rules

- Money is stored as integer cents.
- `TaxRate.rate` is a Decimal.
- `OrderItem` stores item name, unit price, tax rate, tax amount, and line total snapshots at order time.
- Allergen data is structured, not free text.
- Multilingual content uses translation tables.
- `PaymentStatus` is an enum, not a boolean.
- Multi-restaurant SaaS is preserved through `restaurantId`.
- Closed or expired table sessions cannot submit orders.
- Sold-out or inactive menu items cannot be submitted.
- The backend revalidates price, tax, sold-out state, modifiers, and table session before order creation.
- Public order submission accepts an optional `clientRequestId`; repeated submissions for the same table session and client request id return the existing order instead of creating duplicates.

## Order State Flow

Typical flow: `SUBMITTED -> ACCEPTED -> PREPARING -> READY -> SERVED`.

Rejected and cancelled orders require a reason and every status change writes `OrderStatusLog`.

## Next Development Direction

1. Implement WebAuthn/passkey MFA from the reviewed design if the restaurant requires higher assurance.
2. Expand browser E2E coverage for every admin edit form and mobile breakpoint.
3. Polish staff/kitchen/admin UI on real tablet and phone devices.
4. Prepare manual staging deployment after the full checklist and runbook pass.
