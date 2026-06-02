# Structured AI Recommendations

This stage adds a guarded order-assistant flow. It is not an open chat bot and must not invent menu data.

## Product Contract

Guest entry labels:

- `AI帮我点`
- `Assistant de commande`
- `Help me choose`

The assistant collects structured dining constraints:

- people count
- budget
- avoid-list such as pork, alcohol, very spicy, or specific EU allergens
- preferred style such as signature, light, sharing, vegetarian, or not too spicy
- whether the guest wants signature dishes
- response language: `fr`, `en`, or `zh`

Guests may tap chips or type free text. Free text must be normalized into supported structured fields before recommendation rules run.

## Hard Rules

The recommendation service must:

- use only active menu items from the requested restaurant
- exclude sold-out items
- exclude supported dietary tags requested in `avoid`
- exclude supported allergens requested in `avoidAllergens`
- respect `maxSpiceLevel` for not-spicy / not-too-spicy requests
- use database menu names and prices only
- calculate totals from integer cents
- return 2-3 plans when enough menu data exists
- include allergen notices from structured allergen rows

The service must not:

- generate dish names
- generate prices
- override sold-out state
- infer unsupported ingredient exclusions as guaranteed
- expose payment, POS, receipt, invoice, or AI provider settings to guests

## AI Boundary

Rules choose the dishes. An explanation layer may later call an AI provider with only:

- normalized constraints
- selected real menu item names
- selected item quantities
- calculated totals
- structured allergen labels

Until an explicit provider task is approved, explanations use deterministic localized templates. This keeps the flow testable without secrets and keeps the menu-selection authority in application code.

Raw free-text input must not be persisted by default. The first implementation stores normalized constraints, selected menu item IDs, and
localized explanations in `AiRecommendationRequest` / `AiRecommendationResult` for audit/debugging only.

The admin recommendation screen exposes recent recommendation audit records as normalized constraints and result/menu-item IDs only. It does
not show raw guest free text or unsupported free-text fragments. Admins can filter the audit view by time range, table code, and locale.
Recommendation audit storage is bounded to 90 days or 500 records per restaurant, and the list endpoint is capped at 50 rows per request.
Admins can also mark individual recommendation results as useful or not useful. Negative feedback is limited to structured reasons
(`over_budget`, `missed_restriction`, `too_spicy`, `not_enough_food`, `bad_combo`, `item_unavailable_now`) and cannot include free-text notes.
The audit view can filter recent problem recommendations by those reasons. The admin summary groups the same structured feedback into 7-day
and 30-day windows so restaurants can see whether recent issues are mostly budget fit, missed restrictions, spice level, portion size, combo
quality, or temporary item availability. The summary also maps those reasons to fixed action suggestions, for example checking structured
tag coverage when `missed_restriction` appears or adding lower-price combinations when `over_budget` appears.

## Supported First-Version Normalization

Supported avoid values:

- `pork`
- `beef`
- `chicken`
- `seafood`
- `alcohol`
- `spicy`
- `very_spicy`
- `cilantro`
- `garlic`
- `onion`

Supported allergen values are the EU major allergen codes already stored in `Allergen`. Shellfish-style free text maps to both
`crustaceans` and `molluscs`.

The admin recommendation readiness screen checks that supported restriction codes exist as structured `DietaryTag` or `Allergen`
records. It can create missing first-version records such as `cilantro`, `garlic`, `onion`, `crustaceans`, and `molluscs`; staff still
need to tag actual dishes before those filters can exclude matching items.

The same admin screen includes a bulk tagging helper. It searches menu names/descriptions for guarded examples such as garlic, onion,
cilantro, shrimp, gambas, moules, escargots, and related shellfish words, then lets staff choose which candidate dishes receive the
structured tag or allergen links. The helper is deterministic and review-driven; it does not let AI invent or auto-approve dish metadata.
When new links are applied, the affected allergen or dietary-tag review status is reset to `NEEDS_REVIEW`, keeping restaurant confirmation
and publish-gate blocking in the existing compliance workflow. The admin screen links directly to the affected menu-review rows so staff can
confirm only the newly changed dishes. The menu-review screen also shows the latest bulk-tagging audit summary with the added dietary/allergen
codes and affected dish names.

Feedback action suggestions on the admin recommendations page are clickable. For missed restrictions, the link opens the readiness section
with the restriction-coverage filter already applied and the bulk-tagging selector focused on the matching structured term; other negative
feedback actions open the recent request audit with the corresponding structured reason filter.

Supported preference values:

- `signature`
- `recommended`
- `not_too_spicy`
- `light`
- `sharing`
- `vegetarian`
- `vegetable`

Unsupported free-text ingredient exclusions are returned as `unsupportedAvoidTerms` and shown as not guaranteed. They must not be treated
as hard filters until the restaurant adds structured tags/allergen data for them.

## Acceptance Criteria

- A guest can enter people count, budget, and avoid-list.
- The API returns only real menu items.
- Returned item names and prices match the database.
- Sold-out items are never included.
- Pork-tagged items are excluded when pork is avoided.
- Cilantro, garlic, and onion tagged items are excluded when those ingredients are avoided.
- Shellfish-style restrictions exclude items tagged with `crustaceans` or `molluscs` allergens.
- High-spice items are excluded for not-too-spicy requests.
- The guest can add a full recommendation plan to the cart.
- Explanations are localized for French, English, and Chinese.
