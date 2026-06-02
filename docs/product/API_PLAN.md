# API Plan

## Response Shape

Success:

```json
{ "data": {} }
```

Error:

```json
{ "error": { "code": "CODE", "message": "Message", "details": {} } }
```

Standard error codes include `VALIDATION_ERROR`, `NOT_FOUND`, `SOLD_OUT`, `MENU_ITEM_UNAVAILABLE`, `INVALID_QUANTITY`, `TABLE_SESSION_CLOSED`, `INVALID_STATUS_TRANSITION`, `FORBIDDEN`, and `INTERNAL_ERROR`.
Production guest menu readiness can also return `MENU_NOT_READY` when active menu rows still have unresolved allergen, dietary tag, TVA, translation, or price blockers.

## Public APIs

- `GET /api/public/restaurants/[slug]`
- `GET /api/public/restaurants/[slug]/menu`
- `POST /api/public/recommendations`
- `POST /api/public/table-sessions`
- `POST /api/public/orders`
- `GET /api/public/orders/[orderCode]`

Public order submission must never trust client prices, tax rates, sold-out state, modifiers, or table session state.

### `GET /api/public/restaurants/[slug]`

Returns public restaurant fields only: id, slug, name, default locale, supported locales, currency, and timezone.

### `GET /api/public/restaurants/[slug]/menu?locale=fr`

Returns `{ restaurant, categories, recommendedItems }`. Items include price cents, tax rate, sold-out state, badges, allergens, dietary tags, set-menu choice groups, and translated content with fallback. The guest UI currently does not render a separate recommendations block.

When `SMART_MENU_ENFORCE_MENU_REVIEW=true` or `NODE_ENV=production`, this endpoint is blocked until active guest-facing items have
confirmed allergen, dietary tag, and TVA review and no structured publish blockers, including invalid set-menu choice groups. The response error code is `MENU_NOT_READY`.
The admin publish-gate screen groups blocker codes, supports URL-backed filtering by blocker type, shows an item-level blocker summary for large menus,
and links each issue to either a focused review row or the structured menu item editor with return context and blocker-specific guidance.
The menu review screen supports focused item links from the publish gate and editor so reviewers can confirm a single item without scanning the whole table.
It also supports `focusItemIds` for bulk-tagging workflows that need several changed dishes reviewed together.
The review UI surfaces the latest `recommendation_tagging.apply` audit summary so reviewers can see which structured restriction codes were added.
Items with no listed EU major allergens or dietary tags still require an explicit restaurant confirmation; once confirmed, they are treated
as reviewed empty labels rather than permanent blockers.
`GET /api/admin/menu-review/publish-gate?format=csv` exports the current blocker list for spreadsheets.
`GET /api/admin/menu-review/publish-gate?format=item-summary-csv` exports one row per affected dish with blocker count, blocker codes, and grouped messages.
`GET /api/admin/menu-review/publish-gate?format=html` exports a printable restaurant-facing blocker action sheet.

### `POST /api/public/recommendations`

Returns structured order-assistant plans. This is not an open chat endpoint.

Request:

```json
{
  "restaurantSlug": "demo-bistro",
  "tableCode": "T01",
  "sessionToken": "tbl_...",
  "locale": "zh",
  "text": "我们两个人，预算 45 欧，不吃猪肉，不要太辣，想吃特色菜。",
  "peopleCount": 2,
  "budgetCents": 4500,
  "avoid": ["pork", "very_spicy"],
  "avoidAllergens": ["nuts"],
  "preferences": ["signature", "not_too_spicy"]
}
```

The service first normalizes free text into supported structured constraints, then filters active menu data. It excludes sold-out items,
alcohol by default, avoided dietary tags, avoided allergens, and items above the requested spice limit. Returned dish names, modifiers,
allergens, and prices come from the public menu DTO. Explanations are deterministic localized templates until a separate provider task is approved.
The route writes only normalized constraints, selected menu item IDs, and generated explanations to the reserved recommendation audit tables;
it does not persist the raw free-text input.

### `POST /api/public/table-sessions`

Request:

```json
{ "restaurantSlug": "demo-bistro", "tableCode": "T01" }
```

Returns an open session token and table metadata. Closed or inactive restaurant/table records are rejected.

### `POST /api/public/orders`

Request:

```json
{
  "restaurantSlug": "demo-bistro",
  "tableCode": "T01",
  "sessionToken": "tbl_...",
  "locale": "fr",
  "clientRequestId": "browser-generated-retry-key",
  "items": [{ "menuItemId": "item-id", "quantity": 2, "modifiers": ["modifier-option-id"] }]
}
```

Returns `{ orderCode, status, redirectUrl }`. The server reloads table session, menu item, current price, tax rate, and modifiers before creating snapshots.
Required set-menu choice groups are enforced server-side. Client-selected modifier option IDs are validated against the current database state and saved as order item modifier snapshots.

`clientRequestId` is optional but recommended for browser submissions. It is unique per table session; repeating the same value returns the existing order and prevents duplicate orders from double taps, retries, or flaky mobile networks.

### `GET /api/public/orders/[orderCode]`

Returns the public order status DTO. It does not expose staff actors, audit logs, provider payment IDs, or internal metadata.

## Staff APIs

All staff APIs require an authenticated `smart_menu_session` cookie. Restaurant-scoped users must match the restaurant being accessed.

- `GET /api/staff/orders?restaurantSlug=demo-bistro&view=staff`
- `GET /api/staff/orders?restaurantSlug=demo-bistro&view=kitchen`
- `PATCH /api/staff/orders/[orderId]/accept`
- `PATCH /api/staff/orders/[orderId]/reject` with `{ "reason": "..." }`
- `PATCH /api/staff/orders/[orderId]/status` with `{ "status": "PREPARING" | "READY" | "SERVED" }`
- `PATCH /api/staff/order-items/[orderItemId]/status`
- `PATCH /api/staff/menu-items/[itemId]/availability` with `{ "isSoldOut": true }`
- `POST /api/staff/table-sessions/[sessionId]/close`

Staff and kitchen boards consume these APIs. Status updates still write order logs through the order service. Kitchen can move accepted orders to preparing and ready; served remains a waiter action.

## Admin APIs

All admin APIs require an authenticated session and role-based permission checks.

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PATCH /api/auth/password`
- `GET /api/auth/sessions`
- `DELETE /api/auth/sessions`
- `GET /api/auth/mfa/factors`
- `DELETE /api/auth/mfa/factors`
- `GET /api/auth/mfa/recovery-codes`
- `POST /api/auth/mfa/recovery-codes`
- `POST /api/auth/mfa/totp/setup`
- `POST /api/auth/mfa/totp/confirm`
- `POST /api/auth/mfa/challenge`
- `POST /api/auth/password-reset/request`
- `POST /api/auth/password-reset/confirm`
- `POST /api/auth/invitations/accept`
- `GET /api/admin/bootstrap`
- `GET /api/admin/invitations`
- `POST /api/admin/invitations`
- `GET /api/admin/categories`
- `POST /api/admin/categories`
- `PATCH /api/admin/categories/[categoryId]`
- `GET /api/admin/menu-items`
- `POST /api/admin/menu-items`
- `PATCH /api/admin/menu-items/[itemId]`
- `GET /api/admin/recommendation-readiness`
- `POST /api/admin/recommendation-readiness`
- `GET /api/admin/recommendation-tagging`
- `POST /api/admin/recommendation-tagging`
- `GET /api/admin/recommendation-requests`
- `GET /api/admin/recommendation-feedback-summary`
- `PATCH /api/admin/recommendation-results/[resultId]/feedback`
- `GET /api/admin/menu-review/export`
- `POST /api/admin/menu-review/batch-confirm`
- `GET /api/admin/menu-review/publish-gate`
- `GET /api/admin/menu-review/publications`
- `POST /api/admin/menu-review/publications`
- `GET /api/admin/menu-review/publications/[publicationId]`
- `GET /api/admin/tables`
- `POST /api/admin/tables`
- `PATCH /api/admin/tables/[tableId]`
- `GET /api/admin/qrcodes`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PATCH /api/admin/users/[userId]`
- `GET /api/admin/audit-logs`
- `GET /api/admin/reports/basic`

The admin MVP focuses on structured menu maintenance, set-menu choice groups, sold-out state, table metadata, printable QR table cards, users, and basic counts. Menu item updates validate set-menu groups before save and record audit before/after metadata for modifier groups and options. It does not expose payment, POS, receipt, or AI settings.

`GET /api/admin/recommendation-readiness` reports which first-version recommendation filters have backing structured records. `POST /api/admin/recommendation-readiness` creates missing `DietaryTag` / `Allergen` records from the guarded catalog and writes an audit log. It does not tag dishes automatically and does not call an AI provider.

`GET /api/admin/recommendation-tagging?termKey=avoid-garlic` returns restaurant-scoped candidate dishes found from menu translations and
guarded catalog examples. `POST /api/admin/recommendation-tagging` applies the selected term to chosen menu item IDs by creating
`MenuItemTag` / `MenuItemAllergen` links only when the structured rows already exist. It writes grouped audit metadata and does not infer
unreviewed tags automatically. Any item that receives a new dietary tag or allergen link has the corresponding compliance review field reset
to `NEEDS_REVIEW`, so the menu review and publish gate require restaurant confirmation before publication.

`GET /api/admin/recommendation-requests` lists recent restaurant-scoped recommendation audit records for menu managers. It accepts
`createdFrom`, `createdTo`, `tableCode`, `locale`, `feedbackStatus`, `feedbackReason`, and `limit` filters; `limit` is capped at 50. It
returns request IDs, timestamps, normalized constraints, linked table-session metadata when available, result IDs, selected menu item IDs,
localized explanations, structured result feedback, and the current retention policy. Recommendation audit records are pruned to 90 days or
500 records per restaurant after new recommendation audits are written. The route intentionally does not return raw guest free text or
unsupported free-text fragments.

`PATCH /api/admin/recommendation-results/[resultId]/feedback` lets restaurant menu managers mark a recommendation result as `useful` or
`not_useful`. `not_useful` requires one structured reason: `over_budget`, `missed_restriction`, `too_spicy`, `not_enough_food`, `bad_combo`,
or `item_unavailable_now`. The payload is strict and does not accept free-text notes. Feedback is restaurant-scoped and audit-logged with
structured before/after values only.

`GET /api/admin/recommendation-feedback-summary` returns restaurant-scoped structured feedback counts for the last 7 and 30 days. Each window
includes useful/not-useful totals, negative-feedback counts per reason, and deterministic action suggestions such as
`review_structured_tag_coverage` for `missed_restriction` or `add_lower_price_combo` for `over_budget`. It is read-only and does not expose
guest raw text.

The admin recommendations page turns those action suggestions into scoped links. `review_structured_tag_coverage` opens the recommendation
readiness section with `readinessFilter=restriction-coverage` and a matching `taggingTermKey`, while request-quality actions open the recent
request audit section with structured `feedbackStatus=not_useful` and `feedbackReason` filters.

`POST /api/admin/menu-review/batch-confirm` is an authenticated owner/manager helper for large menus. It writes confirmation only for rows
that have no remaining structured flags after proposed allergen, dietary tag, and TVA confirmation. It skips and reports rows with conflicts
instead of auto-approving them, and records one grouped audit entry with counts plus confirmed/blocked samples.

`POST /api/admin/menu-review/publications` locks the current reviewed guest menu only after the publish gate passes. It stores an immutable
snapshot, checksum, version, item counts, publisher, notes, and audit history. Duplicate current checksums return `CONFLICT`; failed gates return
`MENU_NOT_READY`. `GET /api/admin/menu-review/publications` lists locked versions for owner/kitchen/accounting sign-off records.
`GET /api/admin/menu-review/publications/[publicationId]?format=snapshot-json` exports the exact locked menu snapshot with metadata and gate summary.
`GET /api/admin/menu-review/publications/[publicationId]?format=evidence-html` exports a printable locked-version evidence page with checksum,
category snapshot, and owner/kitchen/accounting signature blocks.
The publications list includes the current candidate checksum, latest locked version, whether the current menu is already locked, and a
read-only drift summary. Drift reports added, removed, and changed menu items since the latest locked version and tells staff whether QR
materials are safe to print or should wait for a new restaurant-approved lock.

## Auth Boundary

The MVP now has database-backed session auth using `User.passwordHash` and `AuthSession`.

Implemented auth hardening:

- admin invitation creation stores only hashed invitation tokens and records email delivery status
- invitation acceptance creates a restaurant-scoped user and starts a session
- password reset request is generic and does not reveal account existence
- password reset confirmation revokes existing sessions
- sessions store hashed user-agent and IP fingerprints, a coarse device label, last-seen timestamp, and revocation reason
- sessions expose trust and risk review fields so users can mark known sessions trusted without storing raw IP or user-agent values
- authenticator-app MFA setup stores encrypted TOTP secrets
- MFA-protected users receive no session cookie until the challenge is verified
- one-time MFA recovery codes are shown only at generation, stored as hashes, and consumed after use
- login, password reset request, and MFA challenge routes have persistent hashed-key rate limits

Remaining auth limitations:

- no automatic suspicious-login notifications
- no WebAuthn or hardware-key MFA
- no audit approval workflow
- demo seed password must be replaced before staging or production

The admin API can create staff users with an initial password and enable or disable existing users. The authenticated user can change their own password through `PATCH /api/auth/password`.

Active sessions can be listed, trusted, and revoked through `/api/auth/sessions`. The response includes a device label, trust state, risk state, and short UA/IP fingerprints, not raw user-agent or IP values. Admin write APIs record non-secret `AuditLog` entries for category, menu item, table, user, and invitation mutations, including before/after summaries for changed fields. Email delivery metadata must not contain raw invitation/reset URLs.
